import { execFileSync, fork } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AUTOMATIC_VOICE_LANGUAGE,
  isLocalVoiceModelId,
  type LocalVoiceModelId,
  VOICE_MODELS,
  type VoiceLanguage,
} from "@openbot/contracts/ipc";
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
  WHISPER_TURBO_MODEL_DIRECTORY,
  ZIPFORMER_THAI_MODEL_DIRECTORY,
} from "../src/main/voice-model-service";
import { VoicePreferenceStore } from "../src/main/voice-preference-store";
import type {
  VoiceTranscriptionFailure,
  VoiceTranscriptionHostProcess,
  VoiceTranscriptionResponse,
} from "../src/main/voice-transcription-protocol";
import { VoiceTranscriptionService } from "../src/main/voice-transcription-service";

const RESOURCES_ROOT = resolve(".openbot-build/voice");
const OUTPUT = resolve(".openbot-build/voice-transcription-smoke");
const HOST = resolve("src/main/voice-transcription-host.ts");
const ELECTRON = resolve("node_modules/electron/dist/Electron.app/Contents/MacOS/Electron");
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
const NO_SPEECH_MODELS: readonly LocalVoiceModelId[] = ["whisper-turbo", "qwen3-asr-0.6b", "lomasub-open"];
const THAI_ONLY_MODELS: readonly LocalVoiceModelId[] = ["zipformer-thai", "lomasub-open"];
const CHARACTER_LANGUAGES: readonly VoiceLanguage[] = ["th"];
const FIRST_WORD_CHARACTERS = 4;
const MAXIMUM_WORD_ERROR_RATE = 0.15;
const PCM_FROM_JSON = `data:text/javascript,process.prependListener("message",(m)=>{if(m&&typeof m==="object"&&Array.isArray(m.pcm))m.pcm=Uint8Array.from(m.pcm)});`;
const FAILURES: readonly VoiceTranscriptionFailure[] = ["runtime-unavailable", "model-load-failed", "inference-failed"];

const logger = createOpenBotLogger("voice-transcription-smoke");

const BRIEFING_SENTENCES = [
  "Please open the settings and turn on dark mode.",
  "Read the latest reply from the team and summarize it for me.",
  "Yes, send the report to everyone on the project.",
  "Can you check why the build failed on the main branch this morning? I think the new test for the login page is flaky, so please run it again and tell me what you find.",
];
const NO_SPEECH_SECONDS = 3;
const noise = (index: number) => (Math.sin(index * 12.9898) * 43_758.5453) % 1;
const NO_SPEECH_SAMPLES: Readonly<Record<string, (index: number) => number>> = {
  silence: () => 0,
  "room noise": (index) => 0.02 * noise(index),
  hum: (index) => 0.1 * Math.sin((2 * Math.PI * 120 * index) / 16_000) + 0.01 * noise(index),
  "noise bursts": (index) => (Math.floor(index / 3_200) % 3 === 0 ? 0.3 : 0.005) * noise(index),
};
const NO_SPEECH_LANGUAGES: readonly VoiceLanguage[] = ["pt", AUTOMATIC_VOICE_LANGUAGE];
const BRIEFING = Array.from({ length: 27 }, () => BRIEFING_SENTENCES).flat();
const BRIEFING_MINIMUM_SECONDS = 500;
const WAV_BYTES_PER_SECOND = 32_000;

interface Sample {
  name: string;
  text: string;
  spoken?: string;
  minimumSeconds?: number;
  voice: string;
  language: VoiceLanguage;
}

const SAMPLES: readonly Sample[] = [
  {
    name: "settings",
    text: "Please open the settings and turn on dark mode.",
    voice: "Samantha",
    language: AUTOMATIC_VOICE_LANGUAGE,
  },
  {
    name: "reply",
    text: "Read the latest reply from the team and summarize it for me.",
    voice: "Samantha",
    language: AUTOMATIC_VOICE_LANGUAGE,
  },
  {
    name: "report",
    text: "Yes, send the report to everyone on the project.",
    voice: "Samantha",
    language: AUTOMATIC_VOICE_LANGUAGE,
  },
  {
    name: "long",
    text: "Can you check why the build failed on the main branch this morning? I think the new test for the login page is flaky, so please run it again and tell me what you find.",
    voice: "Samantha",
    language: AUTOMATIC_VOICE_LANGUAGE,
  },
  {
    name: "german",
    text: "Bitte öffne die Einstellungen und schalte den dunklen Modus ein.",
    voice: "Anna",
    language: "de",
  },
  {
    name: "polish",
    text: "Proszę otworzyć ustawienia i włączyć tryb ciemny.",
    voice: "Ewa",
    language: "pl",
  },
  {
    name: "thai settings",
    text: "กรุณาเปิดการตั้งค่าแล้วเปิดโหมดมืด",
    voice: "Kanya",
    language: "th",
  },
  {
    name: "thai report",
    text: "ส่งรายงานนี้ให้ทุกคนในโครงการด้วยนะคะ",
    voice: "Kanya",
    language: "th",
  },
  {
    name: "briefing",
    text: BRIEFING.join(" "),
    spoken: BRIEFING.join(" [[slnc 700]] "),
    minimumSeconds: BRIEFING_MINIMUM_SECONDS,
    voice: "Samantha",
    language: AUTOMATIC_VOICE_LANGUAGE,
  },
];

function spawnHost(): VoiceTranscriptionHostProcess {
  const child = fork(HOST, [], {
    execPath: ELECTRON,
    execArgv: ["--import", PCM_FROM_JSON],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    serialization: "json",
    stdio: "inherit",
  });
  return {
    send: (request) => child.send({ ...request, pcm: Array.from(request.pcm) }),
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

function responseFromJson(message: unknown): VoiceTranscriptionResponse {
  if (typeof message !== "object" || message === null || !("id" in message) || typeof message.id !== "number")
    throw new Error("The host sent a message with no id.");
  if ("error" in message) {
    const failure = FAILURES.find((category) => category === message.error);
    if (!failure) throw new Error("The host sent an unknown error.");
    return { id: message.id, error: failure };
  }
  if ("speech" in message && typeof message.speech === "boolean") return { id: message.id, speech: message.speech };
  if (!("text" in message) || typeof message.text !== "string") throw new Error("The host sent no text.");
  return { id: message.id, text: message.text };
}

async function spokenWav(text: string, voice: string, directory: string): Promise<Uint8Array> {
  const path = join(directory, "sample.wav");
  execFileSync("say", ["-v", voice, "-o", path, "--data-format=LEI16@16000", "--channels=1", text]);
  const file = await readFile(path);
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let offset = 12;
  while (offset + 8 <= file.byteLength) {
    const id = file.toString("ascii", offset, offset + 4);
    const size = view.getUint32(offset + 4, true);
    if (id === "data") return wav(file.subarray(offset + 8, offset + 8 + size));
    offset += 8 + size + (size % 2);
  }
  throw new Error("`say` wrote a WAV file with no data chunk.");
}

function wav(pcm: Uint8Array): Uint8Array {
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
  header.setUint32(24, 16_000, true);
  header.setUint32(28, 32_000, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  ascii(36, "data");
  header.setUint32(40, pcm.byteLength, true);
  const file = new Uint8Array(44 + pcm.byteLength);
  file.set(new Uint8Array(header.buffer), 0);
  file.set(pcm, 44);
  return file;
}

function noSpeechWav(sample: (index: number) => number): Uint8Array {
  const pcm = new Uint8Array(NO_SPEECH_SECONDS * WAV_BYTES_PER_SECOND);
  const view = new DataView(pcm.buffer);
  for (let index = 0; index < pcm.byteLength / 2; index += 1)
    view.setInt16(index * 2, Math.round(Math.max(-1, Math.min(1, sample(index))) * 32_767), true);
  return wav(pcm);
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function units(text: string, language: VoiceLanguage): string[] {
  if (!CHARACTER_LANGUAGES.includes(language)) return words(text);
  return Array.from(text.replace(/[^\p{L}\p{M}\p{N}]/gu, ""));
}

function firstWord(text: string, language: VoiceLanguage): string {
  const count = CHARACTER_LANGUAGES.includes(language) ? FIRST_WORD_CHARACTERS : 1;
  return units(text, language).slice(0, count).join("");
}

function samplesFor(modelId: LocalVoiceModelId): readonly Sample[] {
  if (THAI_ONLY_MODELS.includes(modelId)) return SAMPLES.filter((sample) => sample.language === "th");
  const supportsLanguage = VOICE_MODELS.find((model) => model.id === modelId)?.supportsLanguage === true;
  return SAMPLES.filter(
    (sample) => sample.language !== "th" && (supportsLanguage || sample.language === AUTOMATIC_VOICE_LANGUAGE),
  );
}

function errorRate(expected: string, actual: string, language: VoiceLanguage): number {
  const reference = units(expected, language);
  const hypothesis = units(actual, language);
  let previous = Array.from({ length: hypothesis.length + 1 }, (_, index) => index);
  for (let row = 1; row <= reference.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= hypothesis.length; column += 1) {
      const substitution = (previous[column - 1] ?? 0) + (reference[row - 1] === hypothesis[column - 1] ? 0 : 1);
      current.push(Math.min(substitution, (previous[column] ?? 0) + 1, (current[column - 1] ?? 0) + 1));
    }
    previous = current;
  }
  return (previous[hypothesis.length] ?? 0) / reference.length;
}

async function main(): Promise<void> {
  const requested = process.argv.slice(2);
  const modelIds = requested.length === 0 ? ["parakeet-unified-en-0.6b"] : requested;
  const unknown = modelIds.find((modelId) => !isLocalVoiceModelId(modelId));
  if (unknown) throw new Error(`Not a local dictation model: ${unknown}`);
  await mkdir(OUTPUT, { recursive: true });
  const temporary = await mkdtemp(join(tmpdir(), "openbot-transcription-smoke-"));
  const voice = new VoiceTranscriptionService({
    resourcesRoot: RESOURCES_ROOT,
    modelDirectories: MODEL_DIRECTORIES,
    preferences: new VoicePreferenceStore(join(temporary, "voice-preference.json")),
    apiKeys: {
      elevenlabs: new VoiceApiKeyStore({
        path: join(temporary, "voice-api-key.json"),
        cipher: { canPersist: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" },
      }),
      groq: new VoiceApiKeyStore({
        path: join(temporary, "groq-api-key.json"),
        cipher: { canPersist: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" },
      }),
    },
    spawnHost,
    openStreamSocket: openScribeSocket,
  });
  const results: unknown[] = [];
  let failed = false;
  try {
    const audio = new Map<string, Uint8Array>();
    for (const modelId of modelIds.filter(isLocalVoiceModelId)) {
      const samples = samplesFor(modelId);
      const downloadStartedAt = Date.now();
      const status = await Effect.runPromise(voice.downloadModel(modelId));
      if (status.phase !== "ready") throw new Error(`${modelId} is not ready: ${status.phase} ${status.message ?? ""}`);
      const downloadMs = Date.now() - downloadStartedAt;
      for (const sample of samples) {
        const wavBytes =
          audio.get(sample.name) ?? (await spokenWav(sample.spoken ?? sample.text, sample.voice, temporary));
        audio.set(sample.name, wavBytes);
        await Effect.runPromise(voice.setSettings({ modelId, language: sample.language, preferredLanguages: null }));
        const startedAt = Date.now();
        const { text } = await Effect.runPromise(voice.transcribe(wavBytes));
        const transcriptionMs = Date.now() - startedAt;
        const wer = errorRate(sample.text, text, sample.language);
        const firstWordMatches = firstWord(text, sample.language) === firstWord(sample.text, sample.language);
        const audioSeconds = (wavBytes.byteLength - 44) / WAV_BYTES_PER_SECOND;
        const longEnough = audioSeconds >= (sample.minimumSeconds ?? 0);
        const ok = wer <= MAXIMUM_WORD_ERROR_RATE && firstWordMatches && longEnough;
        failed ||= !ok;
        results.push({
          modelId,
          sample: sample.name,
          language: sample.language,
          expected: sample.text,
          text,
          wer,
          firstWord: firstWordMatches,
          audioSeconds,
          longEnough,
          ok,
          transcriptionMs,
          downloadMs,
        });
        logger.info(
          `${modelId} ${sample.name} ${audioSeconds.toFixed(1)} s: "${text}" (WER ${(wer * 100).toFixed(1)} %, ${transcriptionMs} ms)`,
        );
      }
      if (!NO_SPEECH_MODELS.includes(modelId)) continue;
      for (const language of NO_SPEECH_LANGUAGES) {
        await Effect.runPromise(voice.setSettings({ modelId, language, preferredLanguages: null }));
        for (const [name, sample] of Object.entries(NO_SPEECH_SAMPLES)) {
          const { text } = await Effect.runPromise(voice.transcribe(noSpeechWav(sample)));
          const ok = text === "";
          failed ||= !ok;
          results.push({ modelId, sample: name, language, expected: "", text, ok });
          logger.info(`${modelId} ${name} (${language}) with no speech: "${text}"`);
        }
      }
    }
    await writeFile(
      join(OUTPUT, "report.json"),
      `${JSON.stringify({ ok: !failed, at: new Date().toISOString(), maximumWordErrorRate: MAXIMUM_WORD_ERROR_RATE, results }, null, 2)}\n`,
    );
    logger.info(`Report: ${join(OUTPUT, "report.json")}`);
  } finally {
    await Effect.runPromise(voice.shutdown());
    await rm(temporary, { recursive: true, force: true });
  }
  if (failed)
    throw new Error(
      "A transcription missed its first word, had too many word errors, had too little audio, or wrote words from a recording with no speech.",
    );
}

await main();
