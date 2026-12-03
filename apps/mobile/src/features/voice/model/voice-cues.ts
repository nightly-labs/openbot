import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import voiceEnd from "@/assets/sounds/voice-end.wav";
import voiceStart from "@/assets/sounds/voice-start.wav";
import { speechNative } from "./speech-native";
import { useVoiceSettings } from "./voice-settings";

const CUE_ASSETS = { start: voiceStart, end: voiceEnd } as const;
type VoiceCue = keyof typeof CUE_ASSETS;

interface CueAudio {
  wav: Uint8Array;
  mono: Uint8Array;
  sampleRate: number;
}

function chunkId(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

function monoOf(view: DataView, start: number, size: number, channels: number): Uint8Array {
  const frames = Math.floor(size / 2 / channels);
  const mono = new DataView(new ArrayBuffer(frames * 2));
  for (let frame = 0; frame < frames; frame += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      sum += view.getInt16(start + (frame * channels + channel) * 2, true);
    }
    mono.setInt16(frame * 2, Math.round(sum / channels), true);
  }
  return new Uint8Array(mono.buffer);
}

function wavAudio(wav: Uint8Array): CueAudio | null {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  let sampleRate = 0;
  let channels = 0;
  let offset = 12;
  while (offset + 8 <= wav.byteLength) {
    const id = chunkId(wav, offset);
    const size = view.getUint32(offset + 4, true);
    if (id === "fmt ") {
      channels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
    }
    if (id === "data") {
      if (sampleRate <= 0 || channels <= 0) return null;
      return { wav, mono: monoOf(view, offset + 8, Math.min(size, wav.byteLength - offset - 8), channels), sampleRate };
    }
    offset += 8 + size + (size % 2);
  }
  return null;
}

async function loadCue(cue: VoiceCue): Promise<CueAudio | null> {
  const asset = await Asset.fromModule(CUE_ASSETS[cue]).downloadAsync();
  if (!asset.localUri) return null;
  return wavAudio(await new File(asset.localUri).bytes());
}

const loaded = new Map<VoiceCue, Promise<CueAudio | null>>();

function cueAudio(cue: VoiceCue): Promise<CueAudio | null> {
  let audio = loaded.get(cue);
  if (!audio) {
    audio = loadCue(cue).catch(() => null);
    loaded.set(cue, audio);
  }
  return audio;
}

let played = 0;

type CuePlayer = "echo-cancelled" | "separate";

function play(audio: CueAudio, player: CuePlayer): boolean {
  const native = speechNative;
  if (player === "separate" && native?.playCue) {
    native.playCue(audio.wav);
    return true;
  }
  if (!native?.playPcm) return false;
  played += 1;
  native.playPcm(`voice-cue-${played}`, audio.mono, audio.sampleRate);
  return true;
}

export async function playVoiceCue(cue: VoiceCue, player: CuePlayer): Promise<boolean> {
  const audio = await cueAudio(cue);
  return audio ? play(audio, player) : false;
}

export function voiceCuesOn(): boolean {
  return useVoiceSettings.getState().cues;
}
