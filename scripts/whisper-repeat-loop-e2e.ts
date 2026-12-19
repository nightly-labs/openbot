import { execFileSync, fork } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { deflateSync } from "node:zlib";
import { DEFAULT_SPEECH_SETTINGS, type SpeechAudio, type VoiceLanguage } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Result } from "effect";
import { parseSpeechInput } from "../src/main/ipc/voice-inputs";
import { SpeechPreferenceStore } from "../src/main/speech-preference-store";
import { VoiceApiKeyStore } from "../src/main/voice-api-key-store";
import {
  BARK_PLUS_MODEL_DIRECTORY,
  COHERE_TRANSCRIBE_MODEL_DIRECTORY,
  LOMASUB_OPEN_MODEL_DIRECTORY,
  PARAKEET_ULTRA_MODEL_DIRECTORY,
  PARAKEET_UNIFIED_MODEL_DIRECTORY,
  QWEN3_ASR_MODEL_DIRECTORY,
  SENSE_VOICE_MODEL_DIRECTORY,
  SUPERTONIC_MODEL_DIRECTORY,
  WHISPER_TURBO_MODEL_DIRECTORY,
  ZIPFORMER_THAI_MODEL_DIRECTORY,
} from "../src/main/voice-model-service";
import { VoicePreferenceStore } from "../src/main/voice-preference-store";
import type {
  VoiceSpeechFailure,
  VoiceSpeechHostProcess,
  VoiceSpeechResponse,
} from "../src/main/voice-speech-protocol";
import { VoiceSpeechService } from "../src/main/voice-speech-service";
import type {
  VoiceTranscriptionFailure,
  VoiceTranscriptionHostProcess,
  VoiceTranscriptionResponse,
} from "../src/main/voice-transcription-protocol";
import { VoiceTranscriptionService } from "../src/main/voice-transcription-service";

const RESOURCES_ROOT = resolve(".openbot-build/voice");
const OUTPUT = resolve(".openbot-build/whisper-repeat-loop-e2e");
const TRANSCRIPTION_HOST = resolve(process.env.WHISPER_LOOP_HOST ?? "src/main/voice-transcription-host.ts");
const SPEECH_HOST = resolve("src/main/voice-speech-host.ts");
const ELECTRON = resolve(
  process.platform === "darwin"
    ? "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
    : process.platform === "win32"
      ? "node_modules/electron/dist/electron.exe"
      : "node_modules/electron/dist/electron",
);
const FLEURS_LAO = "https://huggingface.co/datasets/google/fleurs/resolve/main/data/lo_la/audio/dev.tar.gz";
const LAO_LOOPS = ["10087815345881577091", "10141832205632175762", "10506846278524011447"];
const LAO_SPEECH = ["10060950461775789376", "10087309486377060867", "10450894317823681384"];
const SAMPLE_RATE = 16_000;
const NO_CIPHER = { canPersist: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" };
const PCM_FROM_JSON = `data:text/javascript,process.prependListener("message",(m)=>{if(m&&typeof m==="object"&&Array.isArray(m.pcm))m.pcm=Uint8Array.from(m.pcm)});`;
const NOT_UNDERSTOOD = sourceText("error.voice.notUnderstood");

const logger = createOpenBotLogger("whisper-repeat-loop-e2e");

type Expectation = "text" | "not-understood" | "observed";

interface Case {
  name: string;
  language: VoiceLanguage;
  audio: Float32Array;
  expect: Expectation;
}

function forkHost(path: string, convertPcm: boolean) {
  return fork(path, [], {
    execPath: ELECTRON,
    execArgv: convertPcm ? ["--import", PCM_FROM_JSON] : [],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    serialization: "json",
    stdio: "inherit",
  });
}

const TRANSCRIPTION_FAILURES: readonly VoiceTranscriptionFailure[] = [
  "runtime-unavailable",
  "model-load-failed",
  "inference-failed",
  "not-understood",
];
const SPEECH_FAILURES: readonly VoiceSpeechFailure[] = ["runtime-unavailable", "model-load-failed", "inference-failed"];

function messageId(message: unknown): number {
  if (typeof message !== "object" || message === null || !("id" in message) || typeof message.id !== "number")
    throw new Error("A voice host sent a message with no id.");
  return message.id;
}

function transcriptionResponse(message: unknown): VoiceTranscriptionResponse {
  const id = messageId(message);
  if (typeof message !== "object" || message === null) throw new Error("The transcription host sent no object.");
  if ("error" in message) {
    const failure = TRANSCRIPTION_FAILURES.find((category) => category === message.error);
    if (!failure) throw new Error("The transcription host sent an unknown error.");
    return { id, error: failure };
  }
  if ("speech" in message && typeof message.speech === "boolean") return { id, speech: message.speech };
  if (!("text" in message) || typeof message.text !== "string") throw new Error("The transcription host sent no text.");
  return { id, text: message.text };
}

function speechResponse(message: unknown): VoiceSpeechResponse {
  const id = messageId(message);
  if (typeof message !== "object" || message === null) throw new Error("The speech host sent no object.");
  if ("error" in message) {
    const failure = SPEECH_FAILURES.find((category) => category === message.error);
    if (!failure) throw new Error("The speech host sent an unknown error.");
    return { id, error: failure };
  }
  if (!("pcm" in message) || typeof message.pcm !== "object" || message.pcm === null)
    throw new Error("The speech host sent no audio.");
  if (!("sampleRate" in message) || typeof message.sampleRate !== "number")
    throw new Error("The speech host sent no sample rate.");
  const bytes = Object.values(message.pcm).filter((byte): byte is number => typeof byte === "number");
  return { id, pcm: Uint8Array.from(bytes), sampleRate: message.sampleRate };
}

function transcriptionHost(): VoiceTranscriptionHostProcess {
  const child = forkHost(TRANSCRIPTION_HOST, true);
  return {
    send: (request) => child.send({ ...request, pcm: Array.from(request.pcm) }),
    onResponse: (listener) => child.on("message", (message: unknown) => listener(transcriptionResponse(message))),
    onExit: (listener) => child.once("exit", () => listener()),
    kill: () => child.kill(),
  };
}

function speechHost(): VoiceSpeechHostProcess {
  const child = forkHost(SPEECH_HOST, false);
  return {
    send: (request) => child.send(request),
    onResponse: (listener) => child.on("message", (message: unknown) => listener(speechResponse(message))),
    onExit: (listener) => child.once("exit", () => listener()),
    kill: () => child.kill(),
  };
}

function floatWav(file: Buffer): Float32Array {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let offset = 12;
  let format = 1;
  while (offset + 8 <= file.byteLength) {
    const id = file.toString("ascii", offset, offset + 4);
    const size = view.getUint32(offset + 4, true);
    if (id === "fmt ") format = view.getUint16(offset + 8, true);
    if (id === "data") {
      const count = format === 3 ? size / 4 : size / 2;
      return Float32Array.from({ length: count }, (_, index) =>
        format === 3
          ? view.getFloat32(offset + 8 + index * 4, true)
          : view.getInt16(offset + 8 + index * 2, true) / 32_768,
      );
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error("The WAV file has no data chunk.");
}

function resampled({ pcm, sampleRate }: SpeechAudio): Float32Array {
  const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  const input = Float32Array.from(
    { length: pcm.byteLength / 2 },
    (_, index) => view.getInt16(index * 2, true) / 32_768,
  );
  const step = sampleRate / SAMPLE_RATE;
  return Float32Array.from({ length: Math.floor(input.length / step) }, (_, index) => {
    const position = index * step;
    const left = Math.floor(position);
    const right = Math.min(left + 1, input.length - 1);
    return (input[left] ?? 0) + ((input[right] ?? 0) - (input[left] ?? 0)) * (position - left);
  });
}

function wav(samples: Float32Array): Uint8Array {
  const file = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(file.buffer);
  const ascii = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
  };
  ascii(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (const [index, sample] of samples.entries())
    view.setInt16(44 + index * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32_767), true);
  return file;
}

function joined(...parts: Float32Array[]): Float32Array {
  const gap = new Float32Array(SAMPLE_RATE / 2);
  const pieces = parts.flatMap((part, index) => (index === 0 ? [part] : [gap, part]));
  const result = new Float32Array(pieces.reduce((total, piece) => total + piece.length, 0));
  let offset = 0;
  for (const piece of pieces) {
    result.set(piece, offset);
    offset += piece.length;
  }
  return result;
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

async function laoClips(): Promise<Map<string, Float32Array>> {
  const directory = join(OUTPUT, "fleurs-lo_la");
  const archive = join(directory, "dev.tar.gz");
  await mkdir(directory, { recursive: true });
  if (!existsSync(archive)) {
    logger.info("Downloading the FLEURS Lao dev recordings…");
    const response = await fetch(FLEURS_LAO);
    if (!response.ok) throw new Error(`Unable to download the FLEURS Lao recordings (${response.status}).`);
    await writeFile(archive, Buffer.from(await response.arrayBuffer()));
  }
  const names = [...LAO_LOOPS, ...LAO_SPEECH];
  execFileSync("tar", ["-xzf", archive, "-C", directory, ...names.map((name) => `dev/${name}.wav`)]);
  const clips = new Map<string, Float32Array>();
  for (const name of names) clips.set(name, floatWav(await readFile(join(directory, "dev", `${name}.wav`))));
  return clips;
}

async function englishSpeech(temporary: string, texts: readonly string[]): Promise<Float32Array[]> {
  const speech = new VoiceSpeechService({
    resourcesRoot: RESOURCES_ROOT,
    modelDirectory: join(RESOURCES_ROOT, SUPERTONIC_MODEL_DIRECTORY),
    preferences: new SpeechPreferenceStore(join(temporary, "speech-preference.json")),
    spawnHost: speechHost,
    apiKeys: {
      elevenlabs: new VoiceApiKeyStore({ path: join(temporary, "speech-elevenlabs.json"), cipher: NO_CIPHER }),
      xai: new VoiceApiKeyStore({ path: join(temporary, "speech-xai.json"), cipher: NO_CIPHER }),
    },
  });
  try {
    const status = await Effect.runPromise(speech.downloadModel());
    if (status.phase !== "ready") throw new Error(`The speech model is not ready: ${status.phase}`);
    await Effect.runPromise(
      speech.setSettings({
        ...DEFAULT_SPEECH_SETTINGS,
        readReplies: true,
        voice: "F1",
        speed: 1,
        codexLive: false,
        codexLiveVoice: null,
      }),
    );
    const audio: Float32Array[] = [];
    for (const text of texts)
      audio.push(resampled(await Effect.runPromise(speech.speak(parseSpeechInput({ text, language: "en" })))));
    return audio;
  } finally {
    await Effect.runPromise(speech.shutdown());
  }
}

async function main(): Promise<void> {
  await mkdir(OUTPUT, { recursive: true });
  const temporary = await mkdtemp(join(tmpdir(), "openbot-whisper-loop-e2e-"));
  const voice = new VoiceTranscriptionService({
    resourcesRoot: RESOURCES_ROOT,
    modelDirectories: {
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
    },
    preferences: new VoicePreferenceStore(join(temporary, "voice-preference.json")),
    apiKeys: {
      elevenlabs: new VoiceApiKeyStore({ path: join(temporary, "elevenlabs.json"), cipher: NO_CIPHER }),
      groq: new VoiceApiKeyStore({ path: join(temporary, "groq.json"), cipher: NO_CIPHER }),
    },
    spawnHost: transcriptionHost,
    openStreamSocket: () => {
      throw new Error("This check uses no cloud model.");
    },
  });
  const results: unknown[] = [];
  const failures: string[] = [];
  try {
    const [sentence, shortRepeat, longRepeat] = await englishSpeech(temporary, [
      "Please open the settings and turn on dark mode.",
      `${Array.from({ length: 6 }, () => "Yes").join(", ")}.`,
      `${Array.from({ length: 20 }, () => "Yes").join(", ")}.`,
    ]);
    const clips = await laoClips();
    const clip = (name: string) => clips.get(name) ?? new Float32Array();
    const cases: Case[] = [
      ...LAO_LOOPS.map(
        (name): Case => ({ name: `lao loop ${name}`, language: "lo", audio: clip(name), expect: "not-understood" }),
      ),
      ...LAO_SPEECH.map(
        (name): Case => ({ name: `lao speech ${name}`, language: "lo", audio: clip(name), expect: "text" }),
      ),
      {
        name: "lao speech then loop",
        language: "lo",
        audio: joined(clip(LAO_SPEECH[0] ?? ""), clip(LAO_SPEECH[1] ?? ""), clip(LAO_LOOPS[0] ?? "")),
        expect: "text",
      },
      { name: "english sentence", language: "en", audio: sentence ?? new Float32Array(), expect: "text" },
      { name: "english yes 6 times", language: "en", audio: shortRepeat ?? new Float32Array(), expect: "text" },
      { name: "english yes 20 times", language: "en", audio: longRepeat ?? new Float32Array(), expect: "observed" },
    ];
    const status = await Effect.runPromise(voice.downloadModel("whisper-turbo"));
    if (status.phase !== "ready") throw new Error(`Whisper turbo is not ready: ${status.phase}`);
    for (const item of cases) {
      await Effect.runPromise(
        voice.setSettings({ modelId: "whisper-turbo", language: item.language, preferredLanguages: null }),
      );
      const result = await Effect.runPromise(Effect.result(voice.transcribe(wav(item.audio))));
      const text = Result.isSuccess(result) ? result.success.text : "";
      const error = Result.isSuccess(result)
        ? null
        : result.failure.cause instanceof Error
          ? result.failure.cause.message
          : String(result.failure.cause);
      const ratio = compressionRatio(text);
      const outcome = error === NOT_UNDERSTOOD ? "not-understood" : error === null && text !== "" ? "text" : "other";
      const ok = item.expect === "observed" || (outcome === item.expect && (item.expect !== "text" || ratio <= 2.4));
      if (!ok) failures.push(item.name);
      results.push({
        name: item.name,
        language: item.language,
        seconds: item.audio.length / SAMPLE_RATE,
        expect: item.expect,
        outcome,
        ok,
        ratio,
        text,
        error,
      });
      logger.info(`${item.name}: ${outcome} (${ok ? "ok" : "FAILED"}) "${text.slice(0, 120)}"`);
    }
  } finally {
    await writeFile(
      join(OUTPUT, "report.json"),
      `${JSON.stringify({ ok: failures.length === 0, at: new Date().toISOString(), host: TRANSCRIPTION_HOST, failures, results }, null, 2)}\n`,
    );
    await Effect.runPromise(voice.shutdown());
    await rm(temporary, { recursive: true, force: true });
  }
  logger.info(`Report: ${join(OUTPUT, "report.json")}`);
  if (failures.length > 0) throw new Error(`These Whisper loop checks failed: ${failures.join(", ")}`);
}

await main();
