import { bytesToBase64 } from "@openbot/team-client/base64";
import { type File, FileMode } from "expo-file-system";
import { isAndroid } from "@/shared/lib/platform";

export async function readFileBase64(file: File): Promise<string> {
  try {
    return await file.base64();
  } catch (error) {
    if (!isAndroid) throw error;
    const response = await fetch(file.uri);
    if (!response.ok) throw error;
    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? error);
      reader.readAsDataURL(blob);
    });
    return dataUrl.slice(dataUrl.indexOf(",") + 1);
  }
}

export async function readFileBytes(file: File, offset: number, length: number): Promise<Uint8Array> {
  const handle = file.open(FileMode.ReadOnly);
  try {
    handle.offset = offset;
    return await handle.readBytes(length);
  } finally {
    handle.close();
  }
}

export async function readFileBase64Part(file: File, offset: number, length: number): Promise<string> {
  return bytesToBase64(await readFileBytes(file, offset, length));
}
