import { isIdentifier } from "./ipc-bounded-values";
import { isDynamicRecord, isString } from "./runtime-values";

export const SIDEBAR_PIN_KINDS = ["agent", "channel"] as const;
export type SidebarPinKind = (typeof SIDEBAR_PIN_KINDS)[number];

export interface SidebarPin {
  kind: SidebarPinKind;
  id: string;
}

export const SIDEBAR_PIN_LIMIT = 1000;

export interface SidebarPinsSnapshot {
  items: SidebarPin[];
  folderItems?: SidebarPin[];
  updatedAt: string | null;
}

export interface SetSidebarPinsInput {
  items: SidebarPin[];
  folderItems?: SidebarPin[];
}

export function isSidebarPinKind(value: unknown): value is SidebarPinKind {
  return SIDEBAR_PIN_KINDS.some((kind) => kind === value);
}

export function isSidebarPin(value: unknown): value is SidebarPin {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).every((key) => key === "kind" || key === "id") &&
    isSidebarPinKind(value.kind) &&
    isIdentifier(value.id)
  );
}

export function sidebarPinKey(pin: SidebarPin): string {
  return `${pin.kind}:${pin.id}`;
}

function isSidebarPinList(value: unknown): value is SidebarPin[] {
  return (
    Array.isArray(value) &&
    value.length <= SIDEBAR_PIN_LIMIT &&
    value.every(isSidebarPin) &&
    new Set(value.map(sidebarPinKey)).size === value.length
  );
}

function isUpdatedAt(value: unknown): value is string | null {
  return (
    value === null || (isString(value) && value.length > 0 && value.length <= 64 && !Number.isNaN(Date.parse(value)))
  );
}

export function isSidebarPinsSnapshot(value: unknown): value is SidebarPinsSnapshot {
  return (
    isDynamicRecord(value) &&
    isSidebarPinList(value.items) &&
    (value.folderItems === undefined || isSidebarPinList(value.folderItems)) &&
    isUpdatedAt(value.updatedAt)
  );
}

export function parseSetSidebarPinsInput(value: unknown): SetSidebarPinsInput {
  if (
    !isDynamicRecord(value) ||
    Object.keys(value).some((key) => key !== "items" && key !== "folderItems") ||
    !isSidebarPinList(value.items) ||
    (value.folderItems !== undefined && !isSidebarPinList(value.folderItems))
  )
    throw new Error("Invalid pinned chats request.");
  const folderItems = value.folderItems;
  return {
    items: copiedPins(value.items),
    ...(folderItems === undefined ? {} : { folderItems: copiedPins(folderItems) }),
  };
}

function copiedPins(pins: readonly SidebarPin[]): SidebarPin[] {
  return pins.map((pin) => ({ kind: pin.kind, id: pin.id }));
}
