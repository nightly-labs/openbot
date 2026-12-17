import {
  LOMASUB_OPEN_MODEL_DIRECTORY,
  LOMASUB_OPEN_MODEL_FILES,
  PARAKEET_MODEL_DIRECTORY,
  PARAKEET_MODEL_FILES,
  PARAKEET_ULTRA_MODEL_DIRECTORY,
  PARAKEET_ULTRA_MODEL_FILES,
  PARAKEET_UNIFIED_MODEL_DIRECTORY,
  PARAKEET_UNIFIED_MODEL_FILES,
  QWEN3_ASR_MODEL_DIRECTORY,
  QWEN3_ASR_MODEL_FILES,
  SENSE_VOICE_MODEL_DIRECTORY,
  SENSE_VOICE_MODEL_FILES,
  WHISPER_TURBO_MODEL_DIRECTORY,
  WHISPER_TURBO_MODEL_FILES,
  ZIPFORMER_THAI_MODEL_DIRECTORY,
  ZIPFORMER_THAI_MODEL_FILES,
} from "@openbot/contracts/speech-models";
import * as Device from "expo-device";
import { createModelDownload, type ModelDownload } from "./model-download";
import { speechNative } from "./speech-native";

const unload = async () => {
  await speechNative?.unloadRecognizer?.();
};

const parakeetModel = createModelDownload({
  directory: PARAKEET_MODEL_DIRECTORY,
  files: PARAKEET_MODEL_FILES,
  unload,
});

const parakeetUnifiedModel = createModelDownload({
  directory: PARAKEET_UNIFIED_MODEL_DIRECTORY,
  files: PARAKEET_UNIFIED_MODEL_FILES,
  unload,
});

const qwenModel = createModelDownload({
  directory: QWEN3_ASR_MODEL_DIRECTORY,
  files: QWEN3_ASR_MODEL_FILES,
  unload,
});

const whisperModel = createModelDownload({
  directory: WHISPER_TURBO_MODEL_DIRECTORY,
  files: WHISPER_TURBO_MODEL_FILES,
  unload,
});

const parakeetUltraModel = createModelDownload({
  directory: PARAKEET_ULTRA_MODEL_DIRECTORY,
  files: PARAKEET_ULTRA_MODEL_FILES,
  unload,
});

const zipformerThaiModel = createModelDownload({
  directory: ZIPFORMER_THAI_MODEL_DIRECTORY,
  files: ZIPFORMER_THAI_MODEL_FILES,
  unload,
});

const lomasubOpenModel = createModelDownload({
  directory: LOMASUB_OPEN_MODEL_DIRECTORY,
  files: LOMASUB_OPEN_MODEL_FILES,
  unload,
});

const senseVoiceModel = createModelDownload({
  directory: SENSE_VOICE_MODEL_DIRECTORY,
  files: SENSE_VOICE_MODEL_FILES,
  unload,
});

export const useParakeetModel = parakeetModel.useModel;
export const useParakeetUnifiedModel = parakeetUnifiedModel.useModel;
export const useQwenModel = qwenModel.useModel;
export const useWhisperModel = whisperModel.useModel;

export type LocalRecognition =
  | "parakeet"
  | "parakeet-unified"
  | "qwen3-asr"
  | "whisper-turbo"
  | "parakeet-ultra"
  | "zipformer-thai"
  | "lomasub-open"
  | "sense-voice";

const MODELS: Record<LocalRecognition, ModelDownload> = {
  parakeet: parakeetModel,
  "parakeet-unified": parakeetUnifiedModel,
  "qwen3-asr": qwenModel,
  "whisper-turbo": whisperModel,
  "parakeet-ultra": parakeetUltraModel,
  "zipformer-thai": zipformerThaiModel,
  "lomasub-open": lomasubOpenModel,
  "sense-voice": senseVoiceModel,
};

export const isLocalRecognition = (engine: string): engine is LocalRecognition => Object.hasOwn(MODELS, engine);

export function localModelOf(engine: LocalRecognition): ModelDownload {
  return MODELS[engine];
}

export function useLocalModelReady(engine: LocalRecognition): boolean {
  return MODELS[engine].useModel((state) => state.phase === "ready");
}

export function checkRecognitionModels(): void {
  for (const model of Object.values(MODELS)) if (model.useModel.getState().phase === "unknown") model.check();
}

const LOCAL_MODEL_MINIMUM_MEMORY_BYTES = 5 * 1024 ** 3;
const WHISPER_MINIMUM_MEMORY_BYTES = 6 * 1024 ** 3;

function loaderOf(engine: LocalRecognition) {
  switch (engine) {
    case "qwen3-asr":
      return speechNative?.loadQwenRecognizer;
    case "whisper-turbo":
    case "lomasub-open":
      return speechNative?.loadWhisperRecognizer;
    case "zipformer-thai":
      return speechNative?.loadZipformerRecognizer;
    case "sense-voice":
      return speechNative?.loadSenseVoiceRecognizer;
    default:
      return speechNative?.loadRecognizer;
  }
}

export const localRecognitionInBinary = (engine: LocalRecognition): boolean => typeof loaderOf(engine) === "function";

export function localRecognitionSupported(engine: LocalRecognition): boolean {
  if (!localRecognitionInBinary(engine)) return false;
  const minimum = engine === "whisper-turbo" ? WHISPER_MINIMUM_MEMORY_BYTES : LOCAL_MODEL_MINIMUM_MEMORY_BYTES;
  return Device.totalMemory === null || Device.totalMemory >= minimum;
}

export async function loadLocalRecognizer(engine: LocalRecognition, threads: number): Promise<void> {
  const directory = localModelOf(engine).uri();
  const load = loaderOf(engine);
  if (!directory || !load) throw new Error("The model is not downloaded.");
  await load.call(speechNative, directory, threads);
}
