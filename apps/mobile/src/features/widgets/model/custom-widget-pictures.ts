import {
  type CustomWidgetDesign,
  WIDGET_FAMILY_SIZES,
  type WidgetPictureInfo,
} from "@openbot/contracts/custom-widget-design";
import type { CustomWidget, CustomWidgetPicture } from "@openbot/contracts/custom-widgets";
import { FilterMode, ImageFormat, MipmapMode, Skia } from "@shopify/react-native-skia";
import { Directory, File } from "expo-file-system";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";

const PICTURE_FOLDER = "custom-widget-pictures";
const PICTURE_SCALE = 3;
const PICTURE_WIDTH = WIDGET_FAMILY_SIZES.extraLarge.width * PICTURE_SCALE;
const PICTURE_HEIGHT = WIDGET_FAMILY_SIZES.extraLarge.height * PICTURE_SCALE;
const PICTURE_SIDE = 2048;
const JPEG_QUALITY = 90;
const RETRY_MS = 5 * 60_000;

const loading = new Map<string, Promise<boolean>>();
const failed = new Map<string, number>();
let generation = 0;

function pictureFolder(dir: string): Directory | null {
  return dir ? new Directory(dir, PICTURE_FOLDER) : null;
}

export function customWidgetPictureName(info: Pick<WidgetPictureInfo, "hash" | "type">): string {
  return `${PICTURE_FOLDER}/${info.hash}.${info.type === "image/jpeg" ? "jpg" : "png"}`;
}

export function customWidgetPictureInfo(design: CustomWidgetDesign, key: string): WidgetPictureInfo | null {
  return design.pictures?.find((picture) => picture.key === key) ?? null;
}

export function savedCustomWidgetPicture(files: ReadonlySet<string>, design: CustomWidgetDesign, key: string): string {
  const info = customWidgetPictureInfo(design, key);
  if (!info) return "";
  const name = customWidgetPictureName(info);
  return files.has(name) ? name : "";
}

export function customWidgetPictureFiles(dir: string): string[] {
  const folder = pictureFolder(dir);
  try {
    return folder?.exists ? folder.list().map((entry) => `${PICTURE_FOLDER}/${entry.name}`) : [];
  } catch {
    return [];
  }
}

export function customWidgetPictureNames(widgets: readonly CustomWidget[]): string[] {
  return widgets.flatMap((widget) =>
    widget.body.layout === "design" ? (widget.body.design.pictures ?? []).map(customWidgetPictureName) : [],
  );
}

function prepared(picture: CustomWidgetPicture): string | null {
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(picture.data));
  if (!image) return null;
  const width = image.width();
  const height = image.height();
  const factor = Math.min(
    1,
    Math.max(PICTURE_WIDTH / width, PICTURE_HEIGHT / height),
    PICTURE_SIDE / Math.max(width, height),
  );
  if (factor >= 1 && picture.type !== "image/webp") return picture.data;
  const targetWidth = Math.max(1, Math.round(width * factor));
  const targetHeight = Math.max(1, Math.round(height * factor));
  const surface = Skia.Surface.Make(targetWidth, targetHeight);
  if (!surface) return null;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  surface
    .getCanvas()
    .drawImageRectOptions(
      image,
      Skia.XYWHRect(0, 0, width, height),
      Skia.XYWHRect(0, 0, targetWidth, targetHeight),
      FilterMode.Linear,
      MipmapMode.Linear,
      paint,
    );
  surface.flush();
  const jpeg = picture.type === "image/jpeg";
  return surface.makeImageSnapshot().encodeToBase64(jpeg ? ImageFormat.JPEG : ImageFormat.PNG, JPEG_QUALITY);
}

async function download(
  dir: string,
  info: WidgetPictureInfo,
  load: () => Promise<CustomWidgetPicture>,
): Promise<boolean> {
  const folder = pictureFolder(dir);
  if (!folder) return false;
  const started = generation;
  const picture = await load();
  if (started !== generation || picture.hash !== info.hash || picture.type !== info.type) return false;
  const data = prepared(picture);
  if (!data) return false;
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(dir, customWidgetPictureName(info));
  if (!file.exists) file.writeSync(data, { encoding: "base64" });
  return true;
}

export function ensureCustomWidgetPicture(
  dir: string,
  info: WidgetPictureInfo,
  load: () => Promise<CustomWidgetPicture>,
): Promise<boolean> {
  const name = customWidgetPictureName(info);
  if (!dir || new File(dir, name).exists) return Promise.resolve(false);
  const key = `${dir}\u0000${name}`;
  const running = loading.get(key);
  if (running) return running;
  if (Date.now() - (failed.get(key) ?? 0) < RETRY_MS) return Promise.resolve(false);
  const task = download(dir, info, load)
    .then((saved) => {
      if (!saved) failed.set(key, Date.now());
      return saved;
    })
    .catch((error: unknown) => {
      failed.set(key, Date.now());
      supportLog.add("warn", "app", `Widget picture not saved: ${supportLogValue(error)}`);
      return false;
    })
    .finally(() => loading.delete(key));
  loading.set(key, task);
  return task;
}

export function keepCustomWidgetPictures(dir: string, used: ReadonlySet<string>): void {
  const folder = pictureFolder(dir);
  try {
    if (!folder?.exists) return;
    for (const entry of folder.list()) {
      const name = `${PICTURE_FOLDER}/${entry.name}`;
      if (!used.has(name) && !loading.has(`${dir}\u0000${name}`)) entry.delete();
    }
  } catch (error) {
    supportLog.add("warn", "app", `Widget pictures not removed: ${supportLogValue(error)}`);
  }
}

export function removeCustomWidgetPictures(dir: string): void {
  generation += 1;
  failed.clear();
  const folder = pictureFolder(dir);
  try {
    if (folder?.exists) folder.delete();
  } catch (error) {
    supportLog.add("warn", "app", `Widget pictures not removed: ${supportLogValue(error)}`);
  }
}
