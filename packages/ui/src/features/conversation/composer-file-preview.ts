import { attachmentMimeTypeForName, rasterImageMimeType } from "@openbot/contracts/attachment-files";
import { ATTACHMENT_LIMITS } from "@openbot/contracts/input-limits";

export function composerFilePreview(file: File, name = file.name): Promise<string | null> | undefined {
  if (!file.size || file.size > ATTACHMENT_LIMITS.fileBytes) return;
  if (rasterImageMimeType(name)) return imagePreview(file).catch(() => null);
  if (attachmentMimeTypeForName(name).startsWith("video/")) return videoPreview(file).catch(() => null);
}

function thumbnail(source: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement("canvas");
  const side = Math.min(width, height);
  canvas.width = canvas.height = Math.min(side, 128);
  const context = canvas.getContext("2d");
  if (!context || !side) return null;
  context.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.85);
}

async function imagePreview(file: File) {
  const image = await createImageBitmap(file);
  try {
    return thumbnail(image, image.width, image.height);
  } finally {
    image.close();
  }
}

async function videoPreview(file: File) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  const url = URL.createObjectURL(file);
  try {
    const ready = await new Promise<boolean>((resolve) => {
      const timeout = setTimeout(() => resolve(false), 5000);
      video.onloadeddata = () => {
        clearTimeout(timeout);
        resolve(true);
      };
      video.onerror = () => {
        clearTimeout(timeout);
        resolve(false);
      };
      video.src = url;
    });
    return ready ? thumbnail(video, video.videoWidth, video.videoHeight) : null;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
