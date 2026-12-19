import { type NativeModule, requireOptionalNativeModule } from "expo";

type SpeechEvents = {
  onSpeechStart: (event: { id: string }) => void;
  onSpeechDone: (event: { id: string }) => void;
  onSpeechError: (event: { id: string; code: string }) => void;
  onCaptureLevel: (event: { level: number; speaking: boolean }) => void;
  onCaptureAudio: (event: { pcm: string }) => void;
  onCaptureText: (event: { text: string; final: boolean }) => void;
  onCaptureEnd: (event: { error?: string }) => void;
  onInterruption: () => void;
};

type CaptureMode = "transcribe" | "stream" | "speech" | "monitor";

declare class SpeechModule extends NativeModule<SpeechEvents> {
  modelRoot(): string;
  load(directory: string, threads: number): Promise<void>;
  unload(): Promise<void>;
  speak(id: string, text: string, language: string, speaker: number, steps: number): void;
  playPcm(id: string, pcm: Uint8Array, sampleRate: number): void;
  playCue?(wav: Uint8Array): void;
  loadSpeakerModel?(file: string, threads: number): Promise<void>;
  unloadSpeakerModel?(): Promise<void>;
  speakerEmbedding?(pcm: Uint8Array): Promise<number[]>;
  setVoiceProfile?(embedding: number[] | null, threshold: number): void;
  stop(): void;
  setSpeed?(speed: number): void;
  loadRecognizer?(directory: string, threads: number): Promise<void>;
  loadQwenRecognizer?(directory: string, threads: number): Promise<void>;
  loadWhisperRecognizer?(directory: string, threads: number): Promise<void>;
  loadZipformerRecognizer?(directory: string, threads: number): Promise<void>;
  loadSenseVoiceRecognizer?(directory: string, threads: number): Promise<void>;
  unloadRecognizer?(): Promise<void>;
  startCapture?(mode: CaptureMode, locale?: string, restartsEngine?: boolean): Promise<void>;
  finishCapture?(): void;
  cancelCapture?(): void;
  allowHapticsWhileRecording?(): void;
  keyboardLanguage?(): Promise<string | null>;
  setCallAudio?(active: boolean): void;
  holdAudio?(active: boolean): void;
  keepMicrophone?(active: boolean): void;
  setConversation?(active: boolean, voiceProcessing: boolean): void;
  conversationDuplex?(): boolean;
  pausePlayback?(): void;
  resumePlayback?(): void;
}

export const speechNative = requireOptionalNativeModule<SpeechModule>("OpenBotSpeech");

export const conversationAudioSupported =
  typeof speechNative?.setConversation === "function" &&
  typeof speechNative?.pausePlayback === "function" &&
  typeof speechNative?.startCapture === "function";
