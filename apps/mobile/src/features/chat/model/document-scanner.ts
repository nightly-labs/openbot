import { CameraView } from "expo-camera";

export interface ScannedPage {
  uri: string;
  source: string;
  outline: number[][] | null;
}

export const documentScannerAvailable = CameraView.isDocumentScannerAvailable === true;

export const liveDocumentScanAvailable = CameraView.isLiveDocumentDetectionAvailable === true;

export async function scanDocument(): Promise<string[]> {
  if (!documentScannerAvailable) return [];
  const result = await CameraView.scanDocumentAsync({ quality: 0.9 });
  return result?.pages ?? [];
}

export async function straightenPage(uri: string, outline?: number[][]): Promise<ScannedPage> {
  const result = await CameraView.correctDocumentAsync(uri, outline);
  return { uri: result?.uri ?? uri, source: uri, outline: result?.outline ?? null };
}

export async function cropPage(source: string, outline: number[][]): Promise<string | null> {
  return (await CameraView.correctDocumentAsync(source, outline, true))?.uri ?? null;
}
