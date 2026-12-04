import { EMAIL_PICTURE_TYPES, EMAIL_TEMPLATE_LIMITS, type EmailPictureType } from "@openbot/contracts/ipc";

export const EMAIL_PICTURE_ACCEPT = "image/png,image/jpeg,image/gif,image/webp";

export interface PreparedPicture {
  type: EmailPictureType;
  data: string;
}

const JPEG_QUALITY = 0.86;
const SHRINK_STEP = 0.8;
const ENCODE_TRIES = 6;

function pictureType(type: string): EmailPictureType | undefined {
  return EMAIL_PICTURE_TYPES.find((entry) => entry === type);
}

function base64Of(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk)
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  return btoa(binary);
}

function encodeCanvas(canvas: HTMLCanvasElement, type: EmailPictureType): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, type === "image/jpeg" ? JPEG_QUALITY : undefined));
}

async function drawn(bitmap: ImageBitmap, side: number, type: EmailPictureType): Promise<Blob | null> {
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;
  if (type === "image/jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return encodeCanvas(canvas, type);
}

export async function prepareEmailPicture(
  file: File,
  maxSide: number,
  keepAlpha: boolean,
): Promise<PreparedPicture | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  try {
    const original = pictureType(file.type);
    const fits = Math.max(bitmap.width, bitmap.height) <= maxSide;
    if (original && file.size <= EMAIL_TEMPLATE_LIMITS.pictureBytes && (fits || original === "image/gif"))
      return { type: original, data: base64Of(new Uint8Array(await file.arrayBuffer())) };
    const types: EmailPictureType[] = keepAlpha ? ["image/png", "image/jpeg"] : ["image/jpeg"];
    let side = Math.min(maxSide, Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < ENCODE_TRIES; attempt += 1) {
      for (const type of types) {
        const blob = await drawn(bitmap, side, type);
        if (blob && blob.size <= EMAIL_TEMPLATE_LIMITS.pictureBytes)
          return { type, data: base64Of(new Uint8Array(await blob.arrayBuffer())) };
      }
      side = Math.round(side * SHRINK_STEP);
    }
    return null;
  } finally {
    bitmap.close();
  }
}
