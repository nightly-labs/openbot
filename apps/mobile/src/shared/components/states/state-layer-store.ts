import { Keyboard } from "react-native";
import { create } from "zustand";

export type StatePermission = "camera" | "microphone" | "photos" | "notifications" | "location";
export type StateSheetKind = "failure" | "warning" | "confirm" | "permission";
type StateSheetTone = "primary" | "destructive" | "plain";

export interface StateSheetAction {
  id: number;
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
  dismissible?: boolean;
}

interface StateLayerState {
  sheets: StateSheet[];
}

export const useStateLayer = create<StateLayerState>(() => ({ sheets: [] }));

let nextId = 1;

export type StateSheetActionInput = Omit<StateSheetAction, "id">;

export function pushStateSheet(
  sheet: Omit<StateSheet, "id" | "actions"> & { actions: StateSheetActionInput[] },
): number {
  const id = nextId++;
  Keyboard.dismiss();
  const actions = sheet.actions.map((action) => ({ ...action, id: nextId++ }));
  useStateLayer.setState((state) => ({ sheets: [...state.sheets, { ...sheet, actions, id }] }));
  return id;
}

export function closeStateSheet(id: number): void {
  useStateLayer.setState((state) => ({ sheets: state.sheets.filter((sheet) => sheet.id !== id) }));
}

export function clearStateLayer(): void {
  useStateLayer.setState({ sheets: [] });
}
