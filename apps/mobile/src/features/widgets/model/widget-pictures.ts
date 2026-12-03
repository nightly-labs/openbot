import { Directory, File } from "expo-file-system";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { savedAgentAvatar } from "@/features/workspace/model/agent-avatar-cache";
import { type AvatarFileAgent, agentAvatarFile, syncAvatarFolder } from "@/features/workspace/model/agent-avatar-file";
import type { WidgetPicture } from "./widget-props";

const WIDGET_PICTURE_FOLDER = "agent-pictures";
const WIDGET_PICTURE_PIXELS = 240;

function pictureFolder(dir: string): Directory | null {
  return dir ? new Directory(dir, WIDGET_PICTURE_FOLDER) : null;
}

export function syncWidgetPictures(dir: string, agents: readonly AvatarFileAgent[]): void {
  const folder = pictureFolder(dir);
  if (!folder) return;
  const named = new Set(agents.map((agent) => agentAvatarFile(agent, WIDGET_PICTURE_PIXELS).name));
  try {
    syncAvatarFolder(folder, named, agents, WIDGET_PICTURE_PIXELS, "Widget avatar");
  } catch (error) {
    supportLog.add("warn", "app", `Widget pictures not synced: ${supportLogValue(error)}`);
  }
}

export function widgetPicture(dir: string, agent: AvatarFileAgent): WidgetPicture | null {
  const folder = pictureFolder(dir);
  if (!folder) return null;
  const name = agentAvatarFile(agent, WIDGET_PICTURE_PIXELS).name;
  if (!new File(folder, name).exists) return null;
  const photo = agent.avatarUrl ? savedAgentAvatar(agent.serverId, agent.id, agent.avatarUrl) !== null : false;
  return { file: `${WIDGET_PICTURE_FOLDER}/${name}`, photo };
}

export function removeWidgetPictures(dir: string): void {
  try {
    const folder = pictureFolder(dir);
    if (folder?.exists) folder.delete();
  } catch (error) {
    supportLog.add("warn", "app", `Widget pictures not removed: ${supportLogValue(error)}`);
  }
}
