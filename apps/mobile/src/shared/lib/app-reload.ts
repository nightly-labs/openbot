import * as Updates from "expo-updates";

let pendingReload: Promise<void> | null = null;

export function reloadAppOnce(backgroundColor: string): Promise<void> {
  pendingReload ??= Updates.reloadAsync({
    reloadScreenOptions: { backgroundColor, fade: true, spinner: { enabled: false } },
  }).catch((error: unknown) => {
    pendingReload = null;
    throw error;
  });
  return pendingReload;
}
