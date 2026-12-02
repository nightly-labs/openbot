import type { AvatarMood } from "@openbot/brand/bloub-avatar-motion";
import { Directory, File, Paths } from "expo-file-system";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import {
  type AvatarFileAgent,
  agentAvatarFile,
  avatarFolderWritten,
  syncAvatarFolder,
} from "@/features/workspace/model/agent-avatar-file";

const CAR_PICTURE_FOLDER = "car-pictures";
const CAR_PICTURE_PIXELS = 240;

export const CAR_LIST_MOODS = ["idle", "waiting", "working"] as const satisfies readonly AvatarMood[];
export const CAR_VOICE_MOODS = [
  "idle",
  "waiting",
  "responded",
  "connecting",
  "failed",
  "asleep",
] as const satisfies readonly AvatarMood[];

function carFolder(): Directory {
  return new Directory(Paths.cache, CAR_PICTURE_FOLDER);
}

function pictureName(agent: AvatarFileAgent, mood: AvatarMood): string {
  return agentAvatarFile(agent, CAR_PICTURE_PIXELS, mood).name;
}

export function carPicture(agent: AvatarFileAgent | undefined, mood: AvatarMood): string | null {
  if (!agent) return null;
  const file = new File(carFolder(), pictureName(agent, mood));
  return file.exists ? file.uri : null;
}

export function syncCarPictures(listed: readonly AvatarFileAgent[], voiced: readonly AvatarFileAgent[]): Promise<void> {
  const named = new Set([
    ...listed.flatMap((agent) => CAR_LIST_MOODS.map((mood) => pictureName(agent, mood))),
    ...voiced.flatMap((agent) => CAR_VOICE_MOODS.map((mood) => pictureName(agent, mood))),
  ]);
  try {
    const folder = carFolder();
    syncAvatarFolder(folder, named, listed, CAR_PICTURE_PIXELS, "CarPlay avatar", CAR_LIST_MOODS);
    if (voiced.length > 0)
      syncAvatarFolder(folder, named, voiced, CAR_PICTURE_PIXELS, "CarPlay avatar", CAR_VOICE_MOODS);
    return avatarFolderWritten(folder);
  } catch (error) {
    supportLog.add("warn", "app", `CarPlay avatars not saved: ${supportLogValue(error)}`);
    return Promise.resolve();
  }
}

export function resetCarPictures(): void {
  try {
    const folder = carFolder();
    if (folder.exists) folder.delete();
  } catch (error) {
    supportLog.add("warn", "app", `CarPlay avatars not removed: ${supportLogValue(error)}`);
  }
}
