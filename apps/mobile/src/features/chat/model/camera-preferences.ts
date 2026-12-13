import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const heightKey = "openbot.mobile.camera-preview-height.v1";
const autoScanKey = "openbot.mobile.camera-auto-scan.v1";
const retiredKeys = ["openbot.mobile.full-screen-camera.v1", "openbot.mobile.full-screen-camera-tip-seen.v1"];

export const useCameraPreferences = create<{ height: number | null; autoScan: boolean; ready: boolean }>(() => ({
  height: null,
  autoScan: true,
  ready: false,
}));

export async function loadCameraPreferences(): Promise<void> {
  if (useCameraPreferences.getState().ready) return;
  try {
    const [height, autoScan] = await Promise.all([
      SecureStore.getItemAsync(heightKey),
      SecureStore.getItemAsync(autoScanKey),
    ]);
    if (useCameraPreferences.getState().ready) return;
    const stored = Number(height);
    if (Number.isFinite(stored) && stored > 0) useCameraPreferences.setState({ height: stored });
    if (autoScan === "false") useCameraPreferences.setState({ autoScan: false });
  } finally {
    useCameraPreferences.setState({ ready: true });
  }
  await Promise.allSettled(retiredKeys.map((retired) => SecureStore.deleteItemAsync(retired)));
}

export async function saveCameraPreviewSize(height: number): Promise<void> {
  const rounded = Math.round(height);
  useCameraPreferences.setState({ height: rounded });
  await SecureStore.setItemAsync(heightKey, String(rounded));
}

export async function saveAutoScan(autoScan: boolean): Promise<void> {
  useCameraPreferences.setState({ autoScan });
  await SecureStore.setItemAsync(autoScanKey, String(autoScan));
}
