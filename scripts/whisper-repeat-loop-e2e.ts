import { type ChildProcess, fork } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { deflateSync } from "node:zlib";
import { createOpenBotLogger } from "@openbot/logging";
import { SUPERTONIC_MODEL_DIRECTORY, WHISPER_TURBO_MODEL_DIRECTORY } from "../src/main/voice-model-service";
import type { VoiceSpeechRequest } from "../src/main/voice-speech-protocol";
import type { VoiceTranscriptionRequest } from "../src/main/voice-transcription-protocol";

const ROOT = resolve(import.meta.dirname, "..");
const RESOURCES_ROOT = join(ROOT, ".openbot-build/voice");
const OUTPUT = join(ROOT, ".openbot-build/whisper-repeat-loop-e2e");
const ADDON = join(RESOURCES_ROOT, "runtime", "sherpa-onnx.node");
const SPEECH_DETECTOR = join(RESOURCES_ROOT, "runtime", "silero_vad_v5.onnx");
const ELECTRON = join(
  ROOT,
  "node_modules",
  "electron",
  "dist",
  readFileSync(join(ROOT, "node_modules", "electron", "path.txt"), "utf8").trim(),
);
const PCM_FROM_JSON = `data:text/javascript,process.prependListener("message",(m)=>{if(m&&typeof m==="object"&&Array.isArray(m.pcm))m.pcm=Uint8Array.from(m.pcm)});`;
const SAMPLE_RATE = 16_000;
const REPETITIVE_COMPRESSION_RATIO = 2.4;

const logger = createOpenBotLogger("whisper-repeat-loop-e2e");

interface Case {
  name: string;
  spoken: string;
  language: string;
  expectedWords: readonly string[];
}

const CASES: readonly Case[] = [
  {
    name: "english-with-fillers-thai-language",
    spoken: "Hello na, ah, ah, ah, ah, ah, I want to, ah, open the, ah, settings.",
    language: "th",
    expectedWords: ["want", "open", "settings"],
  },
  {
    name: "english-question-with-fillers-thai-language",
    spoken: "Okay na, um, ah, can you, ah, check the build, ah, ah, ah, for me?",
    language: "th",
    expectedWords: ["check", "build"],
  },
  {
    name: "english-with-fillers-automatic",
    spoken: "Hello na, ah, ah, ah, ah, ah, I want to, ah, open the, ah, settings.",
    language: "",
    expectedWords: ["want", "open", "settings"],
  },
  {
    name: "clean-english-thai-language",
    spoken: "Hello, please open the settings and turn on dark mode for me.",
    language: "th",
    expectedWords: ["settings", "dark", "mode"],
  },
];

function host(path: string, execArgv: string[]): ChildProcess {
  return fork(path, [], {
    execPath: ELECTRON,
    execArgv,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    serialization: "json",
    stdio: "inherit",
  });
}

type JsonTranscriptionRequest = Omit<VoiceTranscriptionRequest, "pcm"> & { pcm: number[] };

function ask(child: ChildProcess, request: VoiceSpeechRequest | JsonTranscriptionRequest): Promise<object> {
  return new Promise((resolveAnswer, reject) => {
    const listener = (message: unknown) => {
      if (typeof message !== "object" || message === null || !("id" in message) || message.id !== request.id) return;
      child.off("message", listener);
      if ("error" in message) reject(new Error(`The host failed: ${String(message.error)}`));
      else resolveAnswer(message);
    };
    child.on("message", listener);
    child.send(request);
  });
}

function toPcm16k(bytes: Uint8Array, sampleRate: number): Uint8Array {
  const input = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 1);
  const output = new Int16Array(Math.floor((input.length * SAMPLE_RATE) / sampleRate));
  for (let index = 0; index < output.length; index += 1)
    output[index] = input[Math.floor((index * sampleRate) / SAMPLE_RATE)] ?? 0;
  return new Uint8Array(output.buffer);
}

function compressionRatio(text: string): number {
  const codes = new Map<string, number>();
  const characters = Uint8Array.from(text, (character) => {
    const code = codes.get(character) ?? codes.size % 256;
    codes.set(character, code);
    return code;
  });
  return characters.byteLength === 0 ? 0 : characters.byteLength / deflateSync(characters).byteLength;
}

function spokenHash(spoken: string): string {
  return createHash("sha256").update(spoken).digest("hex").slice(0, 12);
}

async function main(): Promise<void> {
  for (const path of [ADDON, SPEECH_DETECTOR, join(RESOURCES_ROOT, WHISPER_TURBO_MODEL_DIRECTORY)])
    if (!existsSync(path)) throw new Error(`Run "bun run voice:prepare" and download Whisper turbo first: ${path}`);
  await mkdir(OUTPUT, { recursive: true });
  const speech = host(join(ROOT, "src/main/voice-speech-host.ts"), []);
  const transcription = host(join(ROOT, "src/main/voice-transcription-host.ts"), ["--import", PCM_FROM_JSON]);
  const results: unknown[] = [];
  let failed = false;
  let id = 0;
  try {
    for (const sample of CASES) {
      const recording = join(OUTPUT, `${sample.name}-${spokenHash(sample.spoken)}.pcm`);
      if (!existsSync(recording)) {
        id += 1;
        const spoken = await ask(speech, {
          id,
          addonPath: ADDON,
          modelDirectory: join(RESOURCES_ROOT, SUPERTONIC_MODEL_DIRECTORY),
          text: sample.spoken,
          language: "en",
          speakerId: 0,
          loadOnly: false,
          numThreads: 4,
          sessionConfig: "",
        });
        if (!("pcm" in spoken) || typeof spoken.pcm !== "object" || spoken.pcm === null || !("sampleRate" in spoken))
          throw new Error("The speech host sent no audio.");
        const audio = Uint8Array.from(Object.values(spoken.pcm).map(Number));
        await writeFile(recording, toPcm16k(audio, Number(spoken.sampleRate)));
      }
      const pcm = new Uint8Array(await readFile(recording));
      id += 1;
      const startedAt = Date.now();
      const answer = await ask(transcription, {
        id,
        addonPath: ADDON,
        modelDirectory: join(RESOURCES_ROOT, WHISPER_TURBO_MODEL_DIRECTORY),
        engine: "whisper",
        language: sample.language,
        leadingSilenceSamples: 0,
        numThreads: 4,
        sessionConfig: "",
        speechDetector: SPEECH_DETECTOR,
        pcm: Array.from(pcm),
      });
      const text = "text" in answer ? String(answer.text) : "";
      const ratio = compressionRatio(text);
      const missing = sample.expectedWords.filter((word) => !text.toLowerCase().includes(word));
      const ok = ratio <= REPETITIVE_COMPRESSION_RATIO && missing.length === 0;
      failed ||= !ok;
      results.push({
        name: sample.name,
        language: sample.language || "automatic",
        audioSeconds: pcm.byteLength / (SAMPLE_RATE * 2),
        text,
        compressionRatio: Number(ratio.toFixed(2)),
        missing,
        transcriptionMs: Date.now() - startedAt,
        ok,
      });
      logger.info(`${sample.name}: "${text}" (ratio ${ratio.toFixed(2)}, ${ok ? "ok" : "FAILED"})`);
    }
  } finally {
    speech.kill();
    transcription.kill();
  }
  const report = join(OUTPUT, "report.json");
  await writeFile(report, `${JSON.stringify({ ok: !failed, at: new Date().toISOString(), results }, null, 2)}\n`);
  logger.info(`Report: ${report}`);
  if (failed) throw new Error("A Whisper transcript repeated a word or lost the spoken words.");
}

await main();
