import { execFileSync, fork } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { VOICE_MODELS } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { joinTranscriptText, liveSegmentEnd } from "@openbot/ui/voice-segments";
import {
  TRANSCRIPTION_SESSION_CONFIGS,
  transcriptionHostThreads,
  VOICE_RUNTIME_ADDON,
  VOICE_SPEECH_DETECTOR,
} from "../src/main/voice-model-service";
import type { VoiceTranscriptionRequest, VoiceTranscriptionResponse } from "../src/main/voice-transcription-protocol";
import { MODEL_ENGINES } from "../src/main/voice-transcription-service";

const RESOURCES_ROOT = resolve(".openbot-build/voice");
const RUNTIME = join(RESOURCES_ROOT, "runtime");
const MODEL_DIRECTORY = join(RESOURCES_ROOT, "model");
const MODEL_ID = "parakeet-tdt-0.6b-v3";
const OUTPUT = resolve(".openbot-build/voice-dictation-preview-bench");
const TRANSCRIPTION_HOST = resolve("src/main/voice-transcription-host.ts");
const ELECTRON = resolve("node_modules/electron/dist/Electron.app/Contents/MacOS/Electron");
const PCM_FROM_JSON = `data:text/javascript,process.prependListener("message",(m)=>{if(m&&typeof m==="object"&&Array.isArray(m.pcm))m.pcm=Uint8Array.from(m.pcm)});`;
const SAMPLE_RATE = 16_000;
const ONE_PASS_SAMPLES = (VOICE_MODELS.find((model) => model.id === MODEL_ID)?.onePassSeconds ?? 0) * SAMPLE_RATE;
const CHUNK_MS = 1_000;
const SPEECH =
  "Can you check why the build failed on the main branch this morning? I think the new test for the login page is flaky, so please run it again and tell me what you find. If it fails a second time, open an issue with the log, assign it to me, and add the release label so that we look at it before the next version ships. After that, read the latest reply from the team and summarize it for me, then send the report to everyone on the project. Also look at the open pull requests that wait for my review, sort them by age, and tell me which of them touch the voice settings or the speech model, because I want to test those first on the Windows laptop before the release goes out on Friday afternoon. When you finish, write a short note in the release channel that says which tests you ran, which of them failed, and what you changed to fix them. Then check the open bugs about slow dictation on Windows, read the logs that the users sent, and tell me if the same pass of the speech model runs two times after the user stops the recording.";

type Strategy = "full-preview" | "segmented-preview" | "one-pass-stop";

const logger = createOpenBotLogger("voice-dictation-preview-bench");

function option(name: string, fallback: string): string {
  return process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
}

async function spokenSamples(text: string): Promise<Float32Array> {
  const directory = await mkdtemp(join(tmpdir(), "openbot-dictation-bench-"));
  try {
    const path = join(directory, "speech.wav");
    execFileSync("say", ["-v", "Samantha", "-r", "170", "-o", path, "--data-format=LEI16@16000", "--channels=1", text]);
    const file = await readFile(path);
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
    let offset = 12;
    while (offset + 8 <= file.byteLength) {
      const size = view.getUint32(offset + 4, true);
      if (file.toString("ascii", offset, offset + 4) === "data") {
        const start = file.byteOffset + offset + 8;
        return Float32Array.from(new Int16Array(file.buffer.slice(start, start + size)), (value) => value / 32_768);
      }
      offset += 8 + size + (size % 2);
    }
    throw new Error("`say` wrote a WAV file with no data chunk.");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function pcm16(samples: Float32Array): Uint8Array {
  const output = new Uint8Array(samples.length * 2);
  const view = new DataView(output.buffer);
  samples.forEach((sample, index) => {
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(index * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  });
  return output;
}

function startHost(numThreads: number) {
  const child = fork(TRANSCRIPTION_HOST, [], {
    execPath: ELECTRON,
    execArgv: ["--import", PCM_FROM_JSON],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    serialization: "json",
    stdio: "inherit",
  });
  const waiting = new Map<number, { resolve: (text: string) => void; reject: (error: Error) => void }>();
  child.on("message", (response: VoiceTranscriptionResponse) => {
    const pending = waiting.get(response.id);
    waiting.delete(response.id);
    if ("text" in response) pending?.resolve(response.text);
    else pending?.reject(new Error("error" in response ? response.error : "The host sent no text."));
  });
  let nextId = 0;
  let busyMs = 0;
  return {
    get busyMs() {
      return busyMs;
    },
    resetBusy() {
      busyMs = 0;
    },
    async transcribe(samples: Float32Array): Promise<string> {
      const started = performance.now();
      const request: VoiceTranscriptionRequest = {
        id: nextId++,
        addonPath: join(RUNTIME, VOICE_RUNTIME_ADDON),
        modelDirectory: MODEL_DIRECTORY,
        engine: MODEL_ENGINES[MODEL_ID],
        language: "",
        leadingSilenceSamples: 0,
        numThreads,
        sessionConfig: TRANSCRIPTION_SESSION_CONFIGS[MODEL_ID],
        speechDetector: join(RUNTIME, VOICE_SPEECH_DETECTOR),
        pcm: pcm16(samples),
      };
      const text = await new Promise<string>((resolve, reject) => {
        waiting.set(request.id, { resolve, reject });
        child.send({ ...request, pcm: Array.from(request.pcm) });
      });
      busyMs += performance.now() - started;
      return text.trim();
    },
    stop() {
      child.kill();
    },
  };
}

type Host = ReturnType<typeof startHost>;

type BenchRow = Awaited<ReturnType<typeof dictate>> & {
  numThreads: number;
  fullPassMs: number;
  referenceWords: number;
  wordsDifferentFromFullPass: number;
};

async function dictate(host: Host, audio: Float32Array, strategy: Strategy) {
  const seconds = audio.length / SAMPLE_RATE;
  const committed = { samples: 0, text: "" };
  let inFlight: Promise<void> | undefined;
  let previews = 0;
  let longestPreviewMs = 0;
  let previewAudioSeconds = 0;
  const preview = async (recorded: Float32Array) => {
    const started = performance.now();
    previews += 1;
    if (strategy === "full-preview") {
      previewAudioSeconds += recorded.length / SAMPLE_RATE;
      await host.transcribe(recorded);
    } else {
      const end = liveSegmentEnd(recorded, committed.samples);
      const part = recorded.subarray(committed.samples, end ?? recorded.length);
      previewAudioSeconds += part.length / SAMPLE_RATE;
      const text = await host.transcribe(part);
      if (end !== null) {
        committed.text = joinTranscriptText(committed.text, text);
        committed.samples = end;
      }
    }
    longestPreviewMs = Math.max(longestPreviewMs, performance.now() - started);
  };
  host.resetBusy();
  const began = performance.now();
  for (let chunk = 1; chunk <= Math.floor((seconds * 1_000) / CHUNK_MS); chunk += 1) {
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, began + chunk * CHUNK_MS - performance.now())));
    if (inFlight) continue;
    inFlight = preview(audio.subarray(0, (chunk * CHUNK_MS * SAMPLE_RATE) / 1_000)).finally(() => {
      inFlight = undefined;
    });
  }
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, began + seconds * 1_000 - performance.now())));
  const busyWhileRecordingMs = host.busyMs;
  const stoppedAt = performance.now();
  await inFlight;
  const previewWaitMs = performance.now() - stoppedAt;
  const onePass = strategy === "full-preview" || (strategy === "one-pass-stop" && audio.length <= ONE_PASS_SAMPLES);
  const text = onePass
    ? await host.transcribe(audio)
    : joinTranscriptText(committed.text, await host.transcribe(audio.subarray(committed.samples)));
  return {
    strategy,
    audioSeconds: Math.round(seconds * 10) / 10,
    stopWaitMs: Math.round(performance.now() - stoppedAt),
    previewWaitMs: Math.round(previewWaitMs),
    previews,
    longestPreviewMs: Math.round(longestPreviewMs),
    previewAudioSeconds: Math.round(previewAudioSeconds),
    hostBusyShareWhileRecording: Math.round((busyWhileRecordingMs / (seconds * 1_000)) * 100) / 100,
    committedSeconds: committed.samples / SAMPLE_RATE,
    text,
  };
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function wordDistance(reference: string, hypothesis: string): number {
  const left = words(reference);
  const right = words(hypothesis);
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const substitution = (previous[column - 1] ?? 0) + (left[row - 1] === right[column - 1] ? 0 : 1);
      current.push(Math.min((previous[column] ?? 0) + 1, (current[column - 1] ?? 0) + 1, substitution));
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}

const threadCounts = option("threads", String(transcriptionHostThreads())).split(",").map(Number);
const lengths = option("seconds", "15,30,60").split(",").map(Number);
const strategies: Strategy[] = ["full-preview", "segmented-preview", "one-pass-stop"];
const speech = await spokenSamples(SPEECH);
logger.info(`speech clip: ${(speech.length / SAMPLE_RATE).toFixed(1)} s`);
const rows: BenchRow[] = [];
for (const numThreads of threadCounts) {
  const host = startHost(numThreads);
  try {
    await host.transcribe(speech.subarray(0, 2 * SAMPLE_RATE));
    for (const length of lengths) {
      const audio = speech.subarray(0, Math.min(speech.length, length * SAMPLE_RATE));
      const fullPassStarted = performance.now();
      const reference = await host.transcribe(audio);
      const fullPassMs = Math.round(performance.now() - fullPassStarted);
      for (const strategy of strategies) {
        const result = await dictate(host, audio, strategy);
        const row = {
          numThreads,
          fullPassMs,
          ...result,
          referenceWords: words(reference).length,
          wordsDifferentFromFullPass: wordDistance(reference, result.text),
        };
        const { text: _text, ...shown } = row;
        logger.info(JSON.stringify(shown));
        rows.push(row);
      }
    }
  } finally {
    host.stop();
  }
}
await mkdir(OUTPUT, { recursive: true });
const reportPath = join(OUTPUT, "report.json");
await writeFile(reportPath, `${JSON.stringify({ modelId: MODEL_ID, chunkMs: CHUNK_MS, rows }, null, 2)}\n`);
logger.info(`report: ${reportPath}`);
process.exit(0);
