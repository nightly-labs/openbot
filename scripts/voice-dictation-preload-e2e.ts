import { fork } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isLocalVoiceModelId, type LocalVoiceModelId } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { VoiceApiKeyStore } from "../src/main/voice-api-key-store";
import { openScribeSocket } from "../src/main/voice-cloud-stream";
import {
  BARK_PLUS_MODEL_DIRECTORY,
  COHERE_TRANSCRIBE_MODEL_DIRECTORY,
  LOMASUB_OPEN_MODEL_DIRECTORY,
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
const OUTPUT = resolve(".openbot-build/voice-dictation-preload-e2e");
const HOST = resolve("src/main/voice-transcription-host.ts");
const ELECTRON_BINARIES: Partial<Record<NodeJS.Platform, string>> = {
  darwin: "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron",
  linux: "node_modules/electron/dist/electron",
  win32: "node_modules/electron/dist/electron.exe",
};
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
  "lomasub-open": join(RESOURCES_ROOT, LOMASUB_OPEN_MODEL_DIRECTORY),
};
const PCM_FROM_JSON = `data:text/javascript,process.prependListener("message",(m)=>{if(m&&typeof m==="object"&&Array.isArray(m.pcm))m.pcm=Uint8Array.from(m.pcm)});`;
const WAV_HEADER_BYTES = 44;
const ONE_SECOND_BYTES = 32_000;
const NO_CIPHER = { canPersist: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" };

const logger = createOpenBotLogger("voice-dictation-preload-e2e");

interface HostRecord {
  spawns: number;
  requests: number;
  responses: VoiceTranscriptionResponse[];
  waiters: (() => void)[];
}

function hostFactory(electron: string, record: HostRecord): () => VoiceTranscriptionHostProcess {
  return () => {
    record.spawns += 1;
    const child = fork(HOST, [], {
      execPath: electron,
      execArgv: ["--import", PCM_FROM_JSON],
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
      serialization: "json",
      stdio: "inherit",
    });
    child.on("message", () => {
      for (const wake of record.waiters.splice(0)) wake();
    });
    return {
      send: (request) => {
        record.requests += 1;
        child.send({ ...request, pcm: Array.from(request.pcm) });
      },
      onResponse: (listener) => {
        child.on("message", (message) => {
          const response = hostResponse(message);
          record.responses.push(response);
          listener(response);
        });
      },
      onExit: (listener) => {
        child.once("exit", () => listener());
      },
      kill: () => {
        child.kill();
      },
    };
  };
}

function hostResponse(message: unknown): VoiceTranscriptionResponse {
  if (typeof message !== "object" || message === null || !("id" in message) || typeof message.id !== "number")
    throw new Error("The host sent a message with no id.");
  if ("text" in message && typeof message.text === "string") return { id: message.id, text: message.text };
  if ("speech" in message && typeof message.speech === "boolean") return { id: message.id, speech: message.speech };
  return { id: message.id, error: "inference-failed" };
}

function nextResponse(record: HostRecord, count: number): Promise<void> {
  if (record.responses.length >= count) return Promise.resolve();
  return new Promise<void>((wake) => record.waiters.push(wake)).then(() => nextResponse(record, count));
}

function silentWav(): Uint8Array {
  return new Uint8Array(WAV_HEADER_BYTES + ONE_SECOND_BYTES);
}

async function checkModel(modelId: LocalVoiceModelId, electron: string, temporary: string) {
  const record: HostRecord = { spawns: 0, requests: 0, responses: [], waiters: [] };
  const voice = new VoiceTranscriptionService({
    resourcesRoot: RESOURCES_ROOT,
    modelDirectories: MODEL_DIRECTORIES,
    preferences: new VoicePreferenceStore(join(temporary, `${modelId}-preference.json`)),
    apiKeys: {
      elevenlabs: new VoiceApiKeyStore({ path: join(temporary, "elevenlabs.json"), cipher: NO_CIPHER }),
      groq: new VoiceApiKeyStore({ path: join(temporary, "groq.json"), cipher: NO_CIPHER }),
    },
    spawnHost: hostFactory(electron, record),
    openStreamSocket: openScribeSocket,
  });
  try {
    await Effect.runPromise(voice.setSettings({ modelId, language: "automatic", preferredLanguages: null }));
    const status = await Effect.runPromise(voice.downloadModel(modelId));
    if (status.phase !== "ready") throw new Error(`${modelId} is not ready: ${status.phase}`);
    const prepareStartedAt = performance.now();
    const prepared = await Effect.runPromise(voice.prepareModel());
    const prepareMs = Math.round(performance.now() - prepareStartedAt);
    const answeredWhenPrepareReturned = record.responses.length;
    const spawnsAfterPrepare = record.spawns;
    const requestsAfterPrepare = record.requests;
    await nextResponse(record, 1);
    const loadMs = Math.round(performance.now() - prepareStartedAt);
    const loadAnswer = record.responses[0];
    const transcribeStartedAt = performance.now();
    await Effect.runPromise(voice.transcribe(silentWav()));
    const firstTranscriptionMs = Math.round(performance.now() - transcribeStartedAt);
    const requestsBeforeSecondPrepare = record.requests;
    await Effect.runPromise(voice.prepareModel());
    const checks = {
      prepareIsReady: prepared.phase === "ready",
      prepareStartsTheHost: spawnsAfterPrepare === 1 && requestsAfterPrepare === 1,
      loadSucceeds: loadAnswer !== undefined && "text" in loadAnswer,
      transcriptionReusesTheLoadedHost: record.spawns === 1,
      secondPrepareSendsNoLoad: record.requests === requestsBeforeSecondPrepare,
    };
    return {
      modelId,
      prepareMs,
      answeredWhenPrepareReturned,
      loadMs,
      firstTranscriptionMs,
      checks,
      ok: Object.values(checks).every(Boolean),
    };
  } finally {
    await Effect.runPromise(voice.shutdown());
  }
}

async function main(): Promise<void> {
  const requested = process.argv.slice(2);
  const modelIds = requested.length === 0 ? ["parakeet-tdt-0.6b-v3"] : requested;
  const unknown = modelIds.find((modelId) => !isLocalVoiceModelId(modelId));
  if (unknown) throw new Error(`Not a local dictation model: ${unknown}`);
  const electron = ELECTRON_BINARIES[process.platform];
  if (!electron || !existsSync(resolve(electron))) throw new Error("Electron is not installed. Run bun install.");
  if (!existsSync(join(RESOURCES_ROOT, "runtime", VOICE_RUNTIME_ADDON)))
    throw new Error("The voice runtime is missing. Run bun run voice:prepare.");
  await mkdir(OUTPUT, { recursive: true });
  const temporary = await mkdtemp(join(tmpdir(), "openbot-dictation-preload-"));
  const results = [];
  try {
    for (const modelId of modelIds.filter(isLocalVoiceModelId)) {
      const result = await checkModel(modelId, resolve(electron), temporary);
      logger.info(
        `${modelId}: prepare ${result.prepareMs} ms, load ${result.loadMs} ms, first transcription ${result.firstTranscriptionMs} ms, ${result.ok ? "pass" : "fail"}`,
      );
      results.push(result);
    }
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
  const reportPath = join(OUTPUT, "report.json");
  await writeFile(reportPath, `${JSON.stringify({ platform: process.platform, results }, null, 2)}\n`);
  logger.info(`Report: ${reportPath}`);
  if (results.some((result) => !result.ok)) process.exit(1);
  process.exit(0);
}

void main().catch((error: unknown) => {
  logger.error("The dictation preload check failed.", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
