import type { SpeechModelFile } from "@openbot/contracts/speech-models";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import * as LockedKeychain from "@/shared/lib/locked-keychain";
import { createModelDownload } from "./model-download";
import { speechNative } from "./speech-native";

const SPEAKER_MODEL_REVISION = "a8055d6daef723a6a4ecf4de233708575bf4994f";
const SPEAKER_MODEL_FILE = "campplus-zh-en-advanced.onnx";
const SPEAKER_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: SPEAKER_MODEL_FILE,
    url: `https://huggingface.co/csukuangfj/speaker-embedding-models/resolve/${SPEAKER_MODEL_REVISION}/3dspeaker_speech_campplus_sv_zh_en_16k-common_advanced.onnx`,
    bytes: 28_281_165,
    sha256: "53cab20ba8f2eb2f6e2d89ecc18e88ef3222169b61b4419cbc13666744a4574b",
  },
];
const SPEAKER_THREADS = 2;
const VOICE_MATCH_THRESHOLD = 0.35;
const PROFILE_KEY = "openbot.mobile.voice-profile.v2";
const OLD_PROFILE_KEY = "openbot.mobile.voice-profile.v1";
const CAR_PROFILE_KEY = "openbot.mobile.voice-profile.car.v1";

export const speakerModelSupported =
  typeof speechNative?.loadSpeakerModel === "function" &&
  typeof speechNative?.speakerEmbedding === "function" &&
  typeof speechNative?.setVoiceProfile === "function";

let loadedModel: Promise<boolean> | null = null;

export const speakerModel = createModelDownload({
  directory: "speaker-campplus-zh-en-advanced",
  files: SPEAKER_MODEL_FILES,
  unload: async () => {
    loadedModel = null;
    await speechNative?.unloadSpeakerModel?.();
  },
});

export const useSpeakerModel = speakerModel.useModel;

function loadSpeakerModel(): Promise<boolean> {
  const directory = speakerModel.uri();
  const load = speechNative?.loadSpeakerModel;
  if (!directory || !load) return Promise.resolve(false);
  loadedModel ??= load(`${directory.replace(/\/$/u, "")}/${SPEAKER_MODEL_FILE}`, SPEAKER_THREADS).then(
    () => true,
    () => {
      loadedModel = null;
      return false;
    },
  );
  return loadedModel;
}

interface VoiceProfileState {
  ready: boolean;
  embedding: number[] | null;
}

export const useVoiceProfile = create<VoiceProfileState>(() => ({ ready: false, embedding: null }));

function isEmbedding(value: unknown): value is number[] {
  return (
    Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "number" && Number.isFinite(item))
  );
}

function decodeProfile(raw: string | null): number[] | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  return isEmbedding(value) ? value : null;
}

export async function loadVoiceProfile(): Promise<void> {
  if (useVoiceProfile.getState().ready) return;
  speakerModel.check();
  void SecureStore.deleteItemAsync(OLD_PROFILE_KEY).catch(() => undefined);
  try {
    useVoiceProfile.setState({ embedding: decodeProfile(await SecureStore.getItemAsync(PROFILE_KEY)) });
  } finally {
    useVoiceProfile.setState({ ready: true });
  }
}

export async function saveVoiceProfile(embedding: number[]): Promise<void> {
  await SecureStore.setItemAsync(PROFILE_KEY, JSON.stringify(embedding));
  useVoiceProfile.setState({ embedding });
}

export async function deleteVoiceProfile(): Promise<void> {
  await SecureStore.deleteItemAsync(PROFILE_KEY);
  useVoiceProfile.setState({ embedding: null });
  await applyVoiceProfile(null);
}

export const useCarVoiceProfile = create<VoiceProfileState>(() => ({ ready: false, embedding: null }));

export async function loadCarVoiceProfile(): Promise<void> {
  if (useCarVoiceProfile.getState().ready) return;
  speakerModel.check();
  try {
    useCarVoiceProfile.setState({ embedding: decodeProfile(await LockedKeychain.getItemAsync(CAR_PROFILE_KEY)) });
  } finally {
    useCarVoiceProfile.setState({ ready: true });
  }
}

export async function saveCarVoiceProfile(embedding: number[]): Promise<void> {
  await LockedKeychain.setItemAsync(CAR_PROFILE_KEY, JSON.stringify(embedding));
  useCarVoiceProfile.setState({ embedding });
}

export async function deleteCarVoiceProfile(): Promise<void> {
  await LockedKeychain.deleteItemAsync(CAR_PROFILE_KEY);
  useCarVoiceProfile.setState({ embedding: null });
  await applyVoiceProfile(null);
}

export async function voiceEmbedding(pcm: Uint8Array): Promise<number[]> {
  const embed = speechNative?.speakerEmbedding;
  if (!embed || !(await loadSpeakerModel())) throw new Error("speaker-model");
  return embed(pcm);
}

let profileRequest = 0;

export async function applyVoiceProfile(embedding: number[] | null): Promise<void> {
  const setProfile = speechNative?.setVoiceProfile;
  if (!setProfile) return;
  profileRequest += 1;
  const own = profileRequest;
  const ready = embedding !== null && (await loadSpeakerModel());
  if (own !== profileRequest) return;
  if (embedding && ready) setProfile(embedding, VOICE_MATCH_THRESHOLD);
  else setProfile(null, 0);
}
