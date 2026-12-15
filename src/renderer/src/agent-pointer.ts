import { isAvatarColor } from "@openbot/contracts/ipc";
import arrow from "./assets/cursors/arrow.svg?raw";

export function agentPointerImage(color: string) {
  const tint = color.toLowerCase();
  if (!isAvatarColor(tint)) return;
  const image = encodeURIComponent(arrow.replaceAll("currentColor", tint));
  return `url("data:image/svg+xml,${image}")`;
}
