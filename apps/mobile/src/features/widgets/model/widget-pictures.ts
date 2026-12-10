import { AlphaType, ColorType, FilterMode, ImageFormat, MipmapMode, Skia } from "@shopify/react-native-skia";
import { Directory, File } from "expo-file-system";
import { Platform } from "react-native";
import { renderPlushPicture } from "@/features/agents/model/plush/plush-picture";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { savedAgentAvatar } from "@/features/workspace/model/agent-avatar-cache";
import { type AvatarFileAgent, agentAvatarFile, syncAvatarFolder } from "@/features/workspace/model/agent-avatar-file";
import type { WidgetPicture } from "./widget-props";

const WIDGET_PICTURE_FOLDER = "agent-pictures";
const WIDGET_PICTURE_PIXELS = 240;
const WIDGET_CORNER_FOLDER = "agent-corners";
const WIDGET_CORNER_CUT = 0.16;
const WIDGET_CORNER_FILL = 0.86;
const WIDGET_CORNER_ALPHA = 24;

const cornerWrites = new Set<string>();

function pictureFolder(dir: string): Directory | null {
  return dir ? new Directory(dir, WIDGET_PICTURE_FOLDER) : null;
}

function cornerFolder(dir: string): Directory | null {
  return dir && Platform.OS === "android" ? new Directory(dir, WIDGET_CORNER_FOLDER) : null;
}

function cornerName(agent: AvatarFileAgent): string {
  return `corner-${agentAvatarFile(agent, WIDGET_PICTURE_PIXELS).name}`;
}

function hasPhoto(agent: AvatarFileAgent): boolean {
  return agent.avatarUrl ? savedAgentAvatar(agent.serverId, agent.id, agent.avatarUrl) !== null : false;
}

function shapeBox(pixels: Float32Array | Uint8Array, side: number) {
  let left = side;
  let top = side;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      if ((pixels[(y * side + x) * 4 + 3] ?? 0) < WIDGET_CORNER_ALPHA) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return right < left
    ? { left: 0, top: 0, right: side, bottom: side }
    : { left, top, right: right + 1, bottom: bottom + 1 };
}

function cornerPart(data: string): string | null {
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(data));
  const surface = Skia.Surface.Make(WIDGET_PICTURE_PIXELS, WIDGET_PICTURE_PIXELS);
  if (!image || !surface) return null;
  const side = Math.min(image.width(), image.height());
  const pixels = image.readPixels(0, 0, {
    width: side,
    height: side,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  if (!pixels) return null;
  const box = shapeBox(pixels, side);
  const right = box.right - (box.right - box.left) * WIDGET_CORNER_CUT;
  const bottom = box.bottom - (box.bottom - box.top) * WIDGET_CORNER_CUT;
  const crop = Math.max(right - box.left, bottom - box.top) / WIDGET_CORNER_FILL;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  surface
    .getCanvas()
    .drawImageRectOptions(
      image,
      Skia.XYWHRect(right - crop, bottom - crop, crop, crop),
      Skia.XYWHRect(0, 0, WIDGET_PICTURE_PIXELS, WIDGET_PICTURE_PIXELS),
      FilterMode.Linear,
      MipmapMode.Linear,
      paint,
    );
  surface.flush();
  return surface.makeImageSnapshot().encodeToBase64(ImageFormat.PNG);
}

async function writeCorner(folder: Directory, file: File, agent: AvatarFileAgent): Promise<void> {
  const data = await renderPlushPicture({
    seed: agent.avatarSeed,
    hue: agent.avatarHue,
    color: agent.avatarColor,
    mood: "idle",
    pixels: WIDGET_PICTURE_PIXELS,
    saturation: 1,
  });
  const part = cornerPart(data);
  if (part && folder.exists && !file.exists) file.writeSync(part, { encoding: "base64" });
}

function syncWidgetCorners(dir: string, agents: readonly AvatarFileAgent[]): void {
  const folder = cornerFolder(dir);
  if (!folder) return;
  const plush = agents.filter((agent) => !hasPhoto(agent));
  const named = new Set(plush.map(cornerName));
  folder.create({ intermediates: true, idempotent: true });
  for (const agent of plush) {
    const file = new File(folder, cornerName(agent));
    if (file.exists || cornerWrites.has(file.uri)) continue;
    cornerWrites.add(file.uri);
    void writeCorner(folder, file, agent)
      .catch((error: unknown) =>
        supportLog.add("warn", "app", `Widget corner picture not saved: ${supportLogValue(error)}`),
      )
      .finally(() => cornerWrites.delete(file.uri));
  }
  for (const entry of folder.list()) if (!named.has(entry.name)) entry.delete();
}

const shownPictures = new Map<string, WidgetPicture>();
let syncedPictures: { key: string; at: number } | null = null;
const RESYNC_MS = 60_000;

export function syncWidgetPictures(dir: string, agents: readonly AvatarFileAgent[]): void {
  if (!dir) return;
  const names = agents.map((agent) => agentAvatarFile(agent, WIDGET_PICTURE_PIXELS).name);
  const key = `${dir}\u0000${names.join("|")}`;
  const now = Date.now();
  if (syncedPictures?.key === key && now - syncedPictures.at < RESYNC_MS) return;
  syncedPictures = { key, at: now };
  shownPictures.clear();
  const folder = pictureFolder(dir);
  if (!folder) return;
  const named = new Set(names);
  try {
    syncAvatarFolder(folder, named, agents, WIDGET_PICTURE_PIXELS, "Widget avatar");
    syncWidgetCorners(dir, agents);
  } catch (error) {
    supportLog.add("warn", "app", `Widget pictures not synced: ${supportLogValue(error)}`);
  }
}

export function widgetPicture(dir: string, agent: AvatarFileAgent): WidgetPicture | null {
  if (!dir) return null;
  const name = agentAvatarFile(agent, WIDGET_PICTURE_PIXELS).name;
  const key = `${dir}\u0000${name}`;
  const known = shownPictures.get(key);
  if (known) return known;
  const folder = pictureFolder(dir);
  if (!folder || !new File(folder, name).exists) return null;
  const photo = hasPhoto(agent);
  const corners = cornerFolder(dir);
  const corner =
    !photo && corners && new File(corners, cornerName(agent)).exists
      ? `${WIDGET_CORNER_FOLDER}/${cornerName(agent)}`
      : "";
  const picture = { file: `${WIDGET_PICTURE_FOLDER}/${name}`, photo, corner };
  if (photo || corner || !corners) shownPictures.set(key, picture);
  return picture;
}

export function removeWidgetPictures(dir: string): void {
  shownPictures.clear();
  syncedPictures = null;
  try {
    for (const folder of [pictureFolder(dir), cornerFolder(dir)]) if (folder?.exists) folder.delete();
  } catch (error) {
    supportLog.add("warn", "app", `Widget pictures not removed: ${supportLogValue(error)}`);
  }
}
