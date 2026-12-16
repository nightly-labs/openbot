import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

const CROP_QUALITY = 0.95;

export interface PreviewArea {
  width: number;
  height: number;
  visibleHeight: number;
}

export async function cropToPreview(uri: string, area: PreviewArea): Promise<string> {
  if (area.width <= 0 || area.height <= 0 || area.visibleHeight <= 0) return uri;
  const natives = new Set<{ release(): void }>();
  try {
    const decode = ImageManipulator.manipulate(uri);
    natives.add(decode);
    const source = await decode.renderAsync();
    natives.add(source);
    const scale = Math.max(area.width / source.width, area.height / source.height);
    const width = Math.min(source.width, Math.round(area.width / scale));
    const height = Math.min(source.height, Math.round(area.visibleHeight / scale));
    if (width >= source.width - 1 && height >= source.height - 1) return uri;
    const crop = ImageManipulator.manipulate(source).crop({
      originX: Math.floor((source.width - width) / 2),
      originY: Math.floor((source.height - height) / 2),
      width,
      height,
    });
    natives.add(crop);
    const image = await crop.renderAsync();
    natives.add(image);
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: CROP_QUALITY });
    return saved.uri;
  } catch {
    return uri;
  } finally {
    for (const native of natives) native.release();
  }
}
