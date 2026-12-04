import { create } from "zustand";

export type StatePermission = "camera" | "microphone" | "photos" | "notifications" | "location";
export type StateSheetKind = "failure" | "warning" | "confirm" | "permission";
export type StateSheetTone = "primary" | "destructive" | "plain";

export interface StateSheetAction {
  label: string;
  tone: StateSheetTone;
  onPress?: () => void;
}

export interface StateSheet {
  id: number;
  kind: StateSheetKind;
  title: string;
  message?: string;
  reference?: string;
  permission?: StatePermission;
  actions: StateSheetAction[];
  onDismiss?: () => void;
}

interface StateLayerState {
  sheets: StateSheet[];
}

export const useStateLayer = create<StateLayerState>(() => ({ sheets: [] }));

let nextId = 1;

export function pushStateSheet(sheet: Omit<StateSheet, "id">): number {
  const id = nextId++;
  useStateLayer.setState((state) => ({ sheets: [...state.sheets, { ...sheet, id }] }));
  return id;
}

export function closeStateSheet(id: number): void {
  useStateLayer.setState((state) => ({ sheets: state.sheets.filter((sheet) => sheet.id !== id) }));
}

export function clearStateLayer(): void {
  useStateLayer.setState({ sheets: [] });
}
