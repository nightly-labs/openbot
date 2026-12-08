import { fork } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { LocalVoiceModelId } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Result } from "effect";
import { VoiceApiKeyStore } from "../src/main/voice-api-key-store";
import { openScribeSocket } from "../src/main/voice-cloud-stream";
import {
  BARK_PLUS_MODEL_DIRECTORY,
  COHERE_TRANSCRIBE_MODEL_DIRECTORY,
  PARAKEET_ULTRA_MODEL_DIRECTORY,
  PARAKEET_UNIFIED_MODEL_DIRECTORY,
  QWEN3_ASR_MODEL_DIRECTORY,
  SENSE_VOICE_MODEL_DIRECTORY,
  VOICE_RUNTIME_ADDON,
  WHISPER_TURBO_MODEL_DIRECTORY,
  ZIPFORMER_THAI_MODEL_DIRECTORY,
} from "../src/main/voice-model-service";
import { VoicePreferenceStore } from "../src/main/voice-preference-store";
import type {
  VoiceTranscriptionHostProcess,
  VoiceTranscriptionResponse,
} from "../src/main/voice-transcription-protocol";
import { VoiceTranscriptionService } from "../src/main/voice-transcription-service";

const RESOURCES_ROOT = resolve(".openbot-build/voice");
const OUTPUT = resolve(".openbot-build/voice-transcription-deadline-e2e");
const HOST = resolve("src/main/voice-transcription-host.ts");
const ELECTRON_BINARIES: Partial<Record<NodeJS.Platform, string>> = {
  darwin: "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron",
  linux: "node_modules/electron/dist/electron",
  win32: "node_modules/electron/dist/electron.exe",
};
const MODEL_ID: LocalVoiceModelId = "zipformer-thai";
const MODEL_DIRECTORIES: Record<LocalVoiceModelId, string> = {
  "parakeet-tdt-0.6b-v3": join(RESOURCES_ROOT, "model"),
  "parakeet-unified-en-0.6b": join(RESOURCES_ROOT, PARAKEET_UNIFIED_MODEL_DIRECTORY),
  "bark-3.0-plus": join(RESOURCES_ROOT, BARK_PLUS_MODEL_DIRECTORY),
  "whisper-turbo": join(RESOURCES_ROOT, WHISPER_TURBO_MODEL_DIRECTORY),
  "cohere-transcribe-03-2026": join(RESOURCES_ROOT, COHERE_TRANSCRIBE_MODEL_DIRECTORY),
  "parakeet-ultra": join(RESOURCES_ROOT, PARAKEET_ULTRA_MODEL_DIRECTORY),
  "qwen3-asr-0.6b": join(RESOURCES_ROOT, QWEN3_ASR_MODEL_DIRECTORY),
  "sense-voice-small": join(RESOURCES_ROOT, SENSE_VOICE_MODEL_DIRECTORY),
  "zipformer-thai": join(RESOURCES_ROOT, ZIPFORMER_THAI_MODEL_DIRECTORY),
};
const PCM_FROM_JSON = `data:text/javascript,process.prependListener("message",(m)=>{if(m&&typeof m==="object"&&Array.isArray(m.pcm))m.pcm=Uint8Array.from(m.pcm)});`;
const WAV_HEADER_BYTES = 44;
const SAMPLE_RATE = 16_000;
const RECORDING_SECONDS = 80;
const OLD_WHOLE_RECORDING_DEADLINE_MS = 180_000;
const SLOW_PART_MS = 100_000;
const NO_CIPHER = { canPersist: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" };

const logger = createOpenBotLogger("voice-transcription-deadline-e2e");

type SlowHost = "slow-parts" | "stalled";

interface HostRecord {
  kills: number;
  partsDone: number;
}

function slowHostFactory(electron: string, mode: SlowHost, record: HostRecord): () => VoiceTranscriptionHostProcess {
  return () => {
    const child = fork(HOST, [], {
      execPath: electron,
      execArgv: ["--import", PCM_FROM_JSON],
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
      serialization: "json",
      stdio: "inherit",
    });
    let released = Promise.resolve();
    const delay = () => new Promise<void>((wake) => setTimeout(wake, SLOW_PART_MS));
    return {
      send: (request) => child.send({ ...request, pcm: Array.from(request.pcm) }),
      onResponse: (listener) => {
        child.on("message", (message) => {
          const response = hostResponse(message);
          if ("partDone" in response) record.partsDone += 1;
          if (mode === "stalled") return;
          released = released.then(delay).then(() => listener(response));
        });
      },
      onExit: (listener) => {
        child.once("exit", () => listener());
      },
      kill: () => {
        record.kills += 1;
        child.kill();
      },
    };
  };
}

function hostResponse(message: unknown): VoiceTranscriptionResponse {
  if (typeof message !== "object" || message === null || !("id" in message) || typeof message.id !== "number")
    throw new Error("The host sent a message with no id.");
  if ("partDone" in message) return { id: message.id, partDone: true };
  if ("text" in message && typeof message.text === "string") return { id: message.id, text: message.text };
  if ("speech" in message && typeof message.speech === "boolean") return { id: message.id, speech: message.speech };
  return { id: message.id, error: "inference-failed" };
}

function quietNoiseWav(seconds: number): Uint8Array {
  const samples = seconds * SAMPLE_RATE;
  const file = new Uint8Array(WAV_HEADER_BYTES + samples * 2);
  const view = new DataView(file.buffer);
  let seed = 1;
  for (let index = 0; index < samples; index += 1) {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    view.setInt16(WAV_HEADER_BYTES + index * 2, (seed % 400) - 200, true);
  }
  return file;
}

async function runScenario(mode: SlowHost, electron: string, temporary: string) {
  const record: HostRecord = { kills: 0, partsDone: 0 };
  const voice = new VoiceTranscriptionService({
    resourcesRoot: RESOURCES_ROOT,
    modelDirectories: MODEL_DIRECTORIES,
    preferences: new VoicePreferenceStore(join(temporary, `${mode}-preference.json`)),
    apiKeys: {
      elevenlabs: new VoiceApiKeyStore({ path: join(temporary, "elevenlabs.json"), cipher: NO_CIPHER }),
      groq: new VoiceApiKeyStore({ path: join(temporary, "groq.json"), cipher: NO_CIPHER }),
    },
    spawnHost: slowHostFactory(electron, mode, record),
    openStreamSocket: openScribeSocket,
  });
  try {
    await Effect.runPromise(voice.setSettings({ modelId: MODEL_ID, language: "automatic", preferredLanguages: null }));
    const status = await Effect.runPromise(voice.downloadModel(MODEL_ID));
    if (status.phase !== "ready") throw new Error(`${MODEL_ID} is not ready: ${status.phase}`);
    const startedAt = performance.now();
    const result = await Effect.runPromise(Effect.result(voice.transcribe(quietNoiseWav(RECORDING_SECONDS))));
    const elapsedMs = Math.round(performance.now() - startedAt);
    const failure = Result.isFailure(result)
      ? result.failure.cause instanceof Error
        ? result.failure.cause.message
        : String(result.failure.cause)
      : null;
    return { mode, elapsedMs, partsDone: record.partsDone, kills: record.kills, failure };
  } finally {
    await Effect.runPromise(voice.shutdown());
  }
}

async function main(): Promise<void> {
  const electron = ELECTRON_BINARIES[process.platform];
  if (!electron || !existsSync(resolve(electron))) throw new Error("Electron is not installed. Run bun install.");
  if (!existsSync(join(RESOURCES_ROOT, "runtime", VOICE_RUNTIME_ADDON)))
    throw new Error("The voice runtime is missing. Run bun run voice:prepare -- --runtime-only.");
  await mkdir(OUTPUT, { recursive: true });
  const temporary = await mkdtemp(join(tmpdir(), "openbot-transcription-deadline-"));
  let ok = false;
  try {
    const slow = await runScenario("slow-parts", resolve(electron), temporary);
    logger.info(`slow parts: ${JSON.stringify(slow)}`);
    const stalled = await runScenario("stalled", resolve(electron), temporary);
    logger.info(`stalled part: ${JSON.stringify(stalled)}`);
    const timedOut = sourceText("error.voice.transcriptionTimedOut");
    const checks = {
      longRecordingHasSeveralParts: slow.partsDone >= 2,
      slowPartsFinishAfterTheOldDeadline: slow.failure === null && slow.elapsedMs > OLD_WHOLE_RECORDING_DEADLINE_MS,
      stalledPartTimesOut: stalled.failure === timedOut,
      stalledPartStopsAtThePartDeadline:
        stalled.elapsedMs >= OLD_WHOLE_RECORDING_DEADLINE_MS - 1_000 && stalled.elapsedMs < SLOW_PART_MS * 2.5,
      stalledHostIsStopped: stalled.kills >= 1,
    };
    ok = Object.values(checks).every(Boolean);
    const reportPath = join(OUTPUT, "report.json");
    await writeFile(
      reportPath,
      `${JSON.stringify({ platform: process.platform, modelId: MODEL_ID, slow, stalled, checks, ok }, null, 2)}\n`,
    );
    logger.info(`Report: ${reportPath}`);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
  process.exit(ok ? 0 : 1);
}

void main().catch((error: unknown) => {
  logger.error("The transcription deadline check failed.", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
