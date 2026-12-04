export const QUIT_GUARDS = ["working", "always", "never"] as const;
export type QuitGuard = (typeof QUIT_GUARDS)[number];
export const DEFAULT_QUIT_GUARD: QuitGuard = "working";

export interface AppBehaviorPreference {
  launchAtLogin: boolean | null;
  keepRunningInBackground: boolean | null;
  keepAwake: boolean | null;
  keepAwakeOnBattery: boolean | null;
  quitGuard: QuitGuard | null;
}

export interface AppBehaviorPreferenceChange {
  launchAtLogin?: boolean;
  keepRunningInBackground?: boolean;
  keepAwake?: boolean;
  keepAwakeOnBattery?: boolean;
  quitGuard?: QuitGuard;
}

export const BACKEND_CONNECTION_MODES = ["auto", "manual"] as const;
export type BackendConnectionMode = (typeof BACKEND_CONNECTION_MODES)[number];

export interface DiscoveredBackendEntry {
  apiUrl: string;
  signalUrl: string;
  status: "online" | "offline";
  label: string;
  latencyMs: number | null;
}

export interface BackendConnectionState {
  mode: BackendConnectionMode;
  selectedUrl: string | null;
  activeApiUrl: string;
  activeSignalUrl: string | null;
  candidates: DiscoveredBackendEntry[];
  customUrls: string[];
}

export interface SetBackendConnectionInput {
  mode: BackendConnectionMode;
  selectedUrl?: string | null;
  addCustomUrl?: string | null;
  removeCustomUrl?: string | null;
  relaunch?: boolean;
}
