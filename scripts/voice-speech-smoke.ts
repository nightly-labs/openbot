import { fork } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  DEFAULT_SPEECH_SETTINGS,
  KOKORO_SPEECH_MODEL_ID,
  type LocalSpeechModelId,
  SPEECH_MODEL_ID,
  type SpeechAudio,
  type SpeechLanguage,
  type SpeechVoice,
} from "@openbot/contracts/ipc";
import { speechLanguageOf, writtenInChinese } from "@openbot/contracts/speech-language";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Result } from "effect";
import { SpeechPreferenceStore } from "../src/main/speech-preference-store";
import { VoiceApiKeyStore } from "../src/main/voice-api-key-store";
import { KOKORO_MODEL_DIRECTORY, SUPERTONIC_MODEL_DIRECTORY } from "../src/main/voice-model-service";
import type { VoiceSpeechHostProcess, VoiceSpeechResponse } from "../src/main/voice-speech-protocol";
import { VoiceSpeechService } from "../src/main/voice-speech-service";

const RESOURCES_ROOT = resolve(".openbot-build/voice");
const NO_CIPHER = { canPersist: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" };
const OUTPUT = resolve(".openbot-build/voice-speech-smoke");
const HOST = resolve("src/main/voice-speech-host.ts");
const ELECTRON = resolve(
  process.platform === "darwin"
    ? "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
    : process.platform === "win32"
      ? "node_modules/electron/dist/electron.exe"
      : "node_modules/electron/dist/electron",
);
const MODEL_DIRECTORIES: Record<LocalSpeechModelId, string> = {
  [SPEECH_MODEL_ID]: join(RESOURCES_ROOT, SUPERTONIC_MODEL_DIRECTORY),
  [KOKORO_SPEECH_MODEL_ID]: join(RESOURCES_ROOT, KOKORO_MODEL_DIRECTORY),
};

const logger = createOpenBotLogger("voice-speech-smoke");

interface Sample {
  name: string;
  modelId: LocalSpeechModelId;
  language: SpeechLanguage | null;
  voice: SpeechVoice;
  text: string;
}

const SAMPLES: readonly Sample[] = [
  {
    name: "en-f1",
    modelId: SPEECH_MODEL_ID,
    language: "en",
    voice: "F1",
    text: "I found two failing tests. Both read the old settings file, so I updated the fixture and they pass now.",
  },
  {
    name: "pl-m1",
    modelId: SPEECH_MODEL_ID,
    language: "pl",
    voice: "M1",
    text: "Znalazłem dwa testy, które nie przechodzą. Poprawiłem plik z danymi i teraz oba działają.",
  },
  {
    name: "kokoro-zh-f1",
    modelId: KOKORO_SPEECH_MODEL_ID,
    language: null,
    voice: "F1",
    text: "我找到了两个失败的测试。它们都读取了旧的设置文件，所以我更新了测试数据，现在都通过了。",
  },
  {
    name: "kokoro-zh-en-m1",
    modelId: KOKORO_SPEECH_MODEL_ID,
    language: null,
    voice: "M1",
    text: "我已经把 README 更新好了，GitHub 上的 pull request 也通过了检查。明天上午十点我们再讨论。",
  },
  {
    name: "kokoro-en-f2",
    modelId: KOKORO_SPEECH_MODEL_ID,
    language: "en",
    voice: "F2",
    text: "I found two failing tests. Both read the old settings file, so I updated the fixture and they pass now.",
  },
];

const REFUSALS: readonly Omit<Sample, "voice">[] = [
  {
    name: "supertonic-zh",
    modelId: SPEECH_MODEL_ID,
    language: null,
    text: "我找到了两个失败的测试。",
  },
  {
    name: "kokoro-pl",
    modelId: KOKORO_SPEECH_MODEL_ID,
    language: "pl",
    text: "Znalazłem dwa testy, które nie przechodzą.",
  },
];

function spawnHost(): VoiceSpeechHostProcess {
  const child = fork(HOST, [], {
    execPath: ELECTRON,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    serialization: "json",
    stdio: "inherit",
  });
  return {
    send: (request) => child.send(request),
    onResponse: (listener) => {
      child.on("message", (message: unknown) => listener(responseFromJson(message)));
    },
    onExit: (listener) => {
      child.once("exit", () => listener());
    },
    kill: () => {
      child.kill();
    },
  };
}

function responseFromJson(message: unknown): VoiceSpeechResponse {
  if (typeof message !== "object" || message === null || !("id" in message) || typeof message.id !== "number")
    throw new Error("The host sent a message with no id.");
  if ("error" in message) {
    const error = message.error;
    if (error === "runtime-unavailable" || error === "model-load-failed" || error === "inference-failed")
      return { id: message.id, error };
    throw new Error("The host sent an unknown error.");
  }
  if (!("pcm" in message) || typeof message.pcm !== "object" || message.pcm === null)
    throw new Error("The host sent no audio.");
  if (!("sampleRate" in message) || typeof message.sampleRate !== "number")
    throw new Error("The host sent no sample rate.");
  const bytes = Object.values(message.pcm);
  if (!bytes.every((byte) => typeof byte === "number")) throw new Error("The host sent audio that is not bytes.");
  return { id: message.id, pcm: Uint8Array.from(bytes), sampleRate: message.sampleRate };
}

function wav({ pcm, sampleRate }: SpeechAudio): Uint8Array {
  const header = new DataView(new ArrayBuffer(44));
  const ascii = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) header.setUint8(offset + index, text.charCodeAt(index));
  };
  ascii(0, "RIFF");
  header.setUint32(4, 36 + pcm.byteLength, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, sampleRate, true);
  header.setUint32(28, sampleRate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  ascii(36, "data");
  header.setUint32(40, pcm.byteLength, true);
  const file = new Uint8Array(44 + pcm.byteLength);
  file.set(new Uint8Array(header.buffer), 0);
  file.set(pcm, 44);
  return file;
}

function peak({ pcm }: SpeechAudio): number {
  const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let loudest = 0;
  for (let offset = 0; offset + 1 < pcm.byteLength; offset += 2)
    loudest = Math.max(loudest, Math.abs(view.getInt16(offset, true)));
  return loudest / 32_768;
}

async function main(): Promise<void> {
  await mkdir(OUTPUT, { recursive: true });
  const preferencesDirectory = await mkdtemp(join(tmpdir(), "openbot-speech-smoke-"));
  const preferences = new SpeechPreferenceStore(join(preferencesDirectory, "speech-preference.json"));
  const speech = new VoiceSpeechService({
    resourcesRoot: RESOURCES_ROOT,
    modelDirectories: MODEL_DIRECTORIES,
    preferences,
    spawnHost,
    apiKeys: {
      elevenlabs: new VoiceApiKeyStore({ path: join(preferencesDirectory, "elevenlabs-key.json"), cipher: NO_CIPHER }),
      xai: new VoiceApiKeyStore({ path: join(preferencesDirectory, "xai-key.json"), cipher: NO_CIPHER }),
    },
  });
  const results: unknown[] = [];
  try {
    const downloadMs: Partial<Record<LocalSpeechModelId, number>> = {};
    for (const sample of SAMPLES) {
      const detected = speechLanguageOf(sample.text, "en");
      if (detected !== sample.language || (sample.language === null && !writtenInChinese(sample.text)))
        throw new Error(`${sample.name} is detected as ${detected ?? "no language"}.`);
      await Effect.runPromise(
        speech.setSettings({
          ...DEFAULT_SPEECH_SETTINGS,
          readReplies: true,
          modelId: sample.modelId,
          voice: sample.voice,
          speed: 1,
          codexLive: false,
          codexLiveVoice: null,
        }),
      );
      if (downloadMs[sample.modelId] === undefined) {
        const downloadStartedAt = Date.now();
        const status = await Effect.runPromise(speech.downloadModel());
        if (status.modelId !== sample.modelId || status.phase !== "ready")
          throw new Error(`${sample.modelId} is not ready: ${status.phase} ${status.message ?? ""}`);
        downloadMs[sample.modelId] = Date.now() - downloadStartedAt;
      }
      const startedAt = Date.now();
      const audio = await Effect.runPromise(speech.speak({ text: sample.text, language: sample.language }));
      const synthesisMs = Date.now() - startedAt;
      const seconds = audio.pcm.byteLength / 2 / audio.sampleRate;
      const loudest = peak(audio);
      if (seconds < 1 || loudest < 0.05) throw new Error(`${sample.name} is silent or too short.`);
      const file = join(OUTPUT, `${sample.name}.wav`);
      await writeFile(file, wav(audio));
      results.push({ ...sample, file, sampleRate: audio.sampleRate, seconds, peak: loudest, synthesisMs });
      logger.info(`${sample.name}: ${seconds.toFixed(1)}s of audio in ${synthesisMs}ms.`);
    }
    const refusals = [];
    for (const refusal of REFUSALS) {
      await Effect.runPromise(speech.setSettings({ ...DEFAULT_SPEECH_SETTINGS, modelId: refusal.modelId }));
      const refused = await Effect.runPromise(
        Effect.result(speech.speak({ text: refusal.text, language: refusal.language })),
      );
      if (!Result.isFailure(refused)) throw new Error(`${refusal.name} was read, but the model cannot read it.`);
      refusals.push({ ...refusal, refused: true });
    }
    await writeFile(
      join(OUTPUT, "report.json"),
      `${JSON.stringify({ ok: true, at: new Date().toISOString(), downloadMs, results, refusals }, null, 2)}\n`,
    );
    logger.info(`Report: ${join(OUTPUT, "report.json")}`);
  } finally {
    await Effect.runPromise(speech.shutdown());
    await rm(preferencesDirectory, { recursive: true, force: true });
  }
}

await main();
