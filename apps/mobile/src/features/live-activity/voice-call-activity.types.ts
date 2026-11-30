import type { AvatarColor, AvatarHue } from "@openbot/contracts/ipc";

export interface VoiceCallActivityProps {
  callId: string;
  name: string;
  status: string;
  endedLabel: string;
  startedAt: number;
  muted: boolean;
  avatar: string;
  photo: boolean;
  tint: string;
}

export interface VoiceCallActivityCommand {
  action: "mute" | "unmute" | "end";
  callId: string;
}

export interface VoiceCallActivityAvatar {
  key: string;
  seed: string;
  hue: AvatarHue | null;
  color: AvatarColor | null;
  photo: string | null;
}

export interface VoiceCallActivityInstance {
  update(props: VoiceCallActivityProps, staleDate: Date): Promise<void>;
  end(): Promise<void>;
}

export interface VoiceCallActivityNative {
  start(props: VoiceCallActivityProps, staleDate: Date): VoiceCallActivityInstance;
  endAll(): void;
  saveAvatar(avatar: VoiceCallActivityAvatar): Promise<{ file: string; photo: boolean } | null>;
  removeAvatars(keep: string | null): void;
  onCommand(receive: (command: VoiceCallActivityCommand) => void): () => void;
}

export type VoiceCallActivityLoader = () => VoiceCallActivityNative | null;
