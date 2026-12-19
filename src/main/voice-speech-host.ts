import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import type {
  VoiceSpeechEngine,
  VoiceSpeechFailure,
  VoiceSpeechRequest,
  VoiceSpeechResponse,
} from "./voice-speech-protocol";

const DENOISING_STEPS = 8;
const FAST_DENOISING_STEPS = 5;
const VOICE_LEAD_SECONDS = 0.04;
const SELECTION_LEAD_SECONDS = 0.08;
const SELECTION_TAIL_SECONDS = 0.16;
const VOICE_ONSET_PEAK = 0.005;
const VIETNAMESE_MODEL_SPEED = 1.4;
const MAXIMUM_THREADS = 64;
const SESSION_CONFIG_PATTERN = /^(?:[a-z0-9-]+\.cfg)?$/u;
const REPLY_GAIN_LIMIT = 10 ** (7 / 20);
const REPLY_PEAK_LIMIT = 10 ** (-1 / 20);
const NEAR_SILENT_PEAK = 0.01;

interface SupertonicModelConfig {
  supertonic: {
    durationPredictor: string;
    textEncoder: string;
    vectorEstimator: string;
    vocoder: string;
    ttsJson: string;
    unicodeIndexer: string;
    voiceStyle: string;
  };
}

interface KokoroModelConfig {
  kokoro: {
    model: string;
    voices: string;
    tokens: string;
    lexicon: string;
  };
}

interface TtsConfig {
  model: (SupertonicModelConfig | KokoroModelConfig) & {
    numThreads: number;
    provider: string;
    debug: number;
  };
  ruleFsts?: string;
  maxNumSentences: number;
}

interface GenerationRequest {
  text: string;
  generationConfig: { sid: number; speed: number; numSteps?: number; extra?: { lang: string } };
  enableExternalBuffer: false;
}

interface SherpaOnnxAddon {
  createOfflineTtsAsync(config: TtsConfig): Promise<unknown>;
  offlineTtsGenerateAsyncWithConfig(
    tts: unknown,
    request: GenerationRequest,
  ): Promise<{ samples: Float32Array; sampleRate: number }>;
}

interface LoadedTts {
  key: string;
  addon: SherpaOnnxAddon;
  tts: unknown;
}

class HostFailure extends Error {
  readonly category: VoiceSpeechFailure;

  constructor(category: VoiceSpeechFailure) {
    super(category);
    this.category = category;
  }
}

let loading: { key: string; promise: Promise<LoadedTts> } | null = null;
let queue: Promise<void> = Promise.resolve();

function isAddon(value: unknown): value is SherpaOnnxAddon {
  return (
    typeof value === "object" &&
    value !== null &&
    "createOfflineTtsAsync" in value &&
    typeof value.createOfflineTtsAsync === "function" &&
    "offlineTtsGenerateAsyncWithConfig" in value &&
    typeof value.offlineTtsGenerateAsyncWithConfig === "function"
  );
}

function loadAddon(path: string): SherpaOnnxAddon {
  const module: { exports: unknown } = { exports: {} };
  try {
    process.dlopen(module, path);
  } catch {
    throw new HostFailure("runtime-unavailable");
  }
  if (!isAddon(module.exports)) throw new HostFailure("runtime-unavailable");
  return module.exports;
}

function providerFor(addonPath: string, sessionConfig: string): string {
  if (sessionConfig === "") return "cpu";
  const directory = dirname(addonPath);
  if (!existsSync(join(directory, sessionConfig))) return "cpu";
  try {
    process.chdir(directory);
  } catch {
    return "cpu";
  }
  return `cpu:${sessionConfig}`;
}

function supertonicModel(file: (name: string) => string): SupertonicModelConfig {
  return {
    supertonic: {
      durationPredictor: file("duration_predictor.int8.onnx"),
      textEncoder: file("text_encoder.int8.onnx"),
      vectorEstimator: file("vector_estimator.int8.onnx"),
      vocoder: file("vocoder.int8.onnx"),
      ttsJson: file("tts.json"),
      unicodeIndexer: file("unicode_indexer.bin"),
      voiceStyle: file("voice.bin"),
    },
  };
}

function kokoroModel(file: (name: string) => string): KokoroModelConfig {
  return {
    kokoro: {
      model: file("model.int8.onnx"),
      voices: file("voices.bin"),
      tokens: file("tokens.txt"),
      lexicon: [file("lexicon-us-en.txt"), file("lexicon-zh.txt")].join(","),
    },
  };
}

function ttsConfig(request: VoiceSpeechRequest): TtsConfig {
  const file = (name: string) => join(request.modelDirectory, name);
  const runtime = {
    numThreads: request.numThreads,
    provider: providerFor(request.addonPath, request.sessionConfig),
    debug: 0,
  };
  if (request.engine === "kokoro")
    return {
      model: { ...kokoroModel(file), ...runtime },
      ruleFsts: [file("phone-zh.fst"), file("date-zh.fst"), file("number-zh.fst")].join(","),
      maxNumSentences: 1,
    };
  return { model: { ...supertonicModel(file), ...runtime }, maxNumSentences: 1 };
}

async function createTts(request: VoiceSpeechRequest, key: string): Promise<LoadedTts> {
  const addon = loadAddon(request.addonPath);
  try {
    return { key, addon, tts: await addon.createOfflineTtsAsync(ttsConfig(request)) };
  } catch {
    throw new HostFailure("model-load-failed");
  }
}

function ttsFor(request: VoiceSpeechRequest): Promise<LoadedTts> {
  const key = [
    request.engine,
    request.addonPath,
    request.modelDirectory,
    request.numThreads,
    request.sessionConfig,
  ].join("\n");
  if (loading?.key === key) return loading.promise;
  const promise = createTts(request, key);
  loading = { key, promise };
  promise.catch(() => {
    if (loading?.promise === promise) loading = null;
  });
  return promise;
}

function replyGain(samples: Float32Array): number {
  let peak = 0;
  for (const sample of samples) {
    if (!Number.isFinite(sample)) return 1;
    peak = Math.max(peak, Math.abs(sample));
  }
  if (peak < NEAR_SILENT_PEAK) return 1;
  return Math.max(1, Math.min(REPLY_GAIN_LIMIT, REPLY_PEAK_LIMIT / peak));
}

function voiceStart(samples: Float32Array, sampleRate: number, gain: number): number {
  const onset = samples.subarray(0, sampleRate / 2).findIndex((sample) => Math.abs(sample * gain) >= VOICE_ONSET_PEAK);
  return Math.max(0, onset - Math.round(sampleRate * VOICE_LEAD_SECONDS));
}

function trimSilence(samples: Float32Array, sampleRate: number, gain: number): Float32Array {
  const audible = (sample: number) => Math.abs(sample * gain) >= VOICE_ONSET_PEAK;
  const first = samples.subarray(0, sampleRate).findIndex(audible);
  const tail = samples.subarray(-sampleRate);
  const last = tail.findLastIndex(audible);
  const start = first < 0 ? 0 : Math.max(0, first - Math.round(sampleRate * SELECTION_LEAD_SECONDS));
  const end =
    last < 0
      ? samples.length
      : samples.length - tail.length + last + 1 + Math.round(sampleRate * SELECTION_TAIL_SECONDS);
  return samples.subarray(start, end);
}

function toPcm(samples: Float32Array, sampleRate: number, request: VoiceSpeechRequest): Uint8Array {
  const gain = replyGain(samples);
  const start = request.startOfVoiceReply ? voiceStart(samples, sampleRate, gain) : 0;
  const audio = request.selectionSpeed === undefined ? samples.subarray(start) : trimSilence(samples, sampleRate, gain);
  const pcm = new Int16Array(audio.length);
  for (let index = 0; index < pcm.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, (audio[index] ?? 0) * gain));
    pcm[index] = Math.round(sample < 0 ? sample * 32_768 : sample * 32_767);
  }
  return new Uint8Array(pcm.buffer);
}

function generationConfig(request: VoiceSpeechRequest): GenerationRequest["generationConfig"] {
  if (request.engine === "kokoro") return { sid: request.speakerId, speed: 1 };
  const fast = request.startOfVoiceReply || request.selectionSpeed === 2;
  return {
    sid: request.speakerId,
    speed: request.language === "vi" ? VIETNAMESE_MODEL_SPEED : 1,
    numSteps: fast ? FAST_DENOISING_STEPS : DENOISING_STEPS,
    extra: { lang: request.language },
  };
}

async function speak(request: VoiceSpeechRequest): Promise<{ pcm: Uint8Array; sampleRate: number }> {
  const { addon, tts } = await ttsFor(request);
  if (request.loadOnly) return { pcm: new Uint8Array(0), sampleRate: 0 };
  try {
    const audio = await addon.offlineTtsGenerateAsyncWithConfig(tts, {
      text: request.text,
      generationConfig: generationConfig(request),
      enableExternalBuffer: false,
    });
    return {
      pcm: toPcm(audio.samples, audio.sampleRate, request),
      sampleRate: audio.sampleRate,
    };
  } catch {
    throw new HostFailure("inference-failed");
  }
}

function isEngine(value: unknown): value is VoiceSpeechEngine {
  return value === "supertonic" || value === "kokoro";
}

function isRequest(value: unknown): value is VoiceSpeechRequest {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "number" &&
    "engine" in value &&
    isEngine(value.engine) &&
    "addonPath" in value &&
    typeof value.addonPath === "string" &&
    "modelDirectory" in value &&
    typeof value.modelDirectory === "string" &&
    "text" in value &&
    typeof value.text === "string" &&
    "language" in value &&
    typeof value.language === "string" &&
    "speakerId" in value &&
    typeof value.speakerId === "number" &&
    "loadOnly" in value &&
    typeof value.loadOnly === "boolean" &&
    (!("startOfVoiceReply" in value) || typeof value.startOfVoiceReply === "boolean") &&
    (!("selectionSpeed" in value) ||
      (typeof value.selectionSpeed === "number" && Number.isFinite(value.selectionSpeed))) &&
    "numThreads" in value &&
    typeof value.numThreads === "number" &&
    Number.isInteger(value.numThreads) &&
    value.numThreads >= 1 &&
    value.numThreads <= MAXIMUM_THREADS &&
    "sessionConfig" in value &&
    typeof value.sessionConfig === "string" &&
    SESSION_CONFIG_PATTERN.test(value.sessionConfig)
  );
}

function accept(value: unknown, respond: (response: VoiceSpeechResponse) => void): void {
  if (!isRequest(value)) return;
  queue = queue.then(async () => {
    try {
      respond({ id: value.id, ...(await speak(value)) });
    } catch (error) {
      respond({ id: value.id, error: error instanceof HostFailure ? error.category : "inference-failed" });
    }
  });
}

interface ParentPort {
  on(event: "message", listener: (message: { data: unknown }) => void): void;
  postMessage(value: unknown): void;
  start(): void;
}

function isParentPort(value: unknown): value is ParentPort {
  return typeof value === "object" && value !== null && "postMessage" in value && "start" in value;
}

const parentPort: ParentPort | undefined = isParentPort(process.parentPort) ? process.parentPort : undefined;

if (parentPort) {
  parentPort.on("message", (message) => accept(message.data, (response) => parentPort.postMessage(response)));
  parentPort.start();
} else if (process.send) {
  const send = process.send.bind(process);
  process.on("message", (message: unknown) => accept(message, (response) => send(response)));
  process.on("disconnect", () => process.exit(0));
}
