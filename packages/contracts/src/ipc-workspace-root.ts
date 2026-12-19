export interface WorkspaceRootPreference {
  root: string;
  activeRoot: string;
  defaultRoot: string;
  available: boolean;
}

export interface WorkspaceRootPreferenceChange {
  root: string;
}
