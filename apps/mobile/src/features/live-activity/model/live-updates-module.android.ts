import { type EventSubscription, requireOptionalNativeModule } from "expo";
import { Directory, File, Paths } from "expo-file-system";
import { currentText } from "@/shared/lib/text";

export interface VoiceCallCommandEvent {
  command: string;
  callId: string;
}

interface LiveUpdatesModule {
  setChannelName(name: string): void;
  showAgent(props: string, staleAt: number | null): number;
  updateAgent(props: string, staleAt: number | null): boolean;
  agentStartedAt(): number | null;
  agentShown(): boolean;
  agentEndedByHost(): boolean;
  endAgent(): void;
  showVoiceCall(props: string, staleAt: number | null, mute: string, unmute: string, end: string): void;
  endVoiceCall(): void;
  addListener(event: "onVoiceCallCommand", listener: (event: VoiceCallCommandEvent) => void): EventSubscription;
}

const AVATAR_FOLDER = "live-update-avatars";

let loaded: LiveUpdatesModule | null | undefined;

export function liveUpdatesModule(): LiveUpdatesModule | null {
  if (loaded !== undefined) return loaded;
  loaded = requireOptionalNativeModule<LiveUpdatesModule>("OpenBotLiveUpdates");
  try {
    loaded?.setChannelName(currentText().t("mobile.liveActivity.androidChannel"));
  } catch {}
  return loaded;
}

export function liveUpdateAvatarFolder(): Directory {
  const folder = new Directory(Paths.document, AVATAR_FOLDER);
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  return folder;
}

export function liveUpdateAvatarFiles(): File[] {
  try {
    return liveUpdateAvatarFolder()
      .list()
      .filter((entry): entry is File => entry instanceof File);
  } catch {
    return [];
  }
}
