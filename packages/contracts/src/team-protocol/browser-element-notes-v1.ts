import {
  BROWSER_ELEMENT_NOTE_LIMITS,
  type BrowserElementNote,
  type BrowserElementNotesChange,
  type BrowserElementPickerLabels,
} from "../ipc-browser";
import { isBoolean, isDynamicRecord, isString } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  empty,
  fields,
  identifier,
  list,
  type OptionalRouteCodec,
  oneOf,
  string,
  variant,
} from "./admin-wire";

export const BROWSER_ELEMENT_NOTES_CAPABILITY = "browser-element-notes";
export const BROWSER_ELEMENT_NOTES_ROUTES = {
  state: "/v1/browser/element-notes",
  change: "/v1/browser/element-notes/change",
  take: "/v1/browser/element-notes/take",
} as const;

const limits = BROWSER_ELEMENT_NOTE_LIMITS;
const note = fields({
  id: identifier,
  text: string(limits.text),
  url: string(limits.url),
  label: string(limits.label),
  selector: string(limits.selector),
  html: string(limits.html),
  elementText: string(limits.elementText),
  source: string(limits.source),
});
const notes = list(note, limits.notes);
const tabNotes = fields({ tabId: identifier, picking: boolean, notes });
const tabs = list(tabNotes, 1000);
const snapshot = fields({ tabs });
const labelText = string(limits.labelText);
const labels = fields({
  placeholder: labelText,
  add: labelText,
  save: labelText,
  remove: labelText,
  close: labelText,
  parent: labelText,
  openNote: labelText,
});
const changeRequest: AdminDecoder = variant({
  start: fields({ tabId: identifier, kind: oneOf("start"), labels }),
  stop: fields({ tabId: identifier, kind: oneOf("stop") }),
  remove: fields({ tabId: identifier, kind: oneOf("remove"), noteId: identifier }),
  open: fields({ tabId: identifier, kind: oneOf("open"), noteId: identifier }),
});
const takeRequest = fields({ tabId: identifier });
const takeResponse = fields({ notes });

export const BROWSER_ELEMENT_NOTES_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [BROWSER_ELEMENT_NOTES_ROUTES.state, adminRoute(empty, snapshot)],
  [BROWSER_ELEMENT_NOTES_ROUTES.change, adminRoute(changeRequest, snapshot)],
  [BROWSER_ELEMENT_NOTES_ROUTES.take, adminRoute(takeRequest, takeResponse)],
]);

export type BrowserElementNotesTab = { tabId: string; picking: boolean; notes: BrowserElementNote[] };
export type BrowserElementNotesSnapshot = { tabs: BrowserElementNotesTab[] };

function invalid(): never {
  throw new Error("Invalid browser element notes.");
}

function decodeNote(input: unknown): BrowserElementNote {
  const value = note(input);
  if (
    !isDynamicRecord(value) ||
    !isString(value.id) ||
    !isString(value.text) ||
    !isString(value.url) ||
    !isString(value.label) ||
    !isString(value.selector) ||
    !isString(value.html) ||
    !isString(value.elementText) ||
    !isString(value.source)
  )
    invalid();
  return {
    id: value.id,
    text: value.text,
    url: value.url,
    label: value.label,
    selector: value.selector,
    html: value.html,
    elementText: value.elementText,
    source: value.source,
  };
}

function decodeNotes(input: unknown): BrowserElementNote[] {
  if (!Array.isArray(input) || input.length > limits.notes) invalid();
  return input.map(decodeNote);
}

function decodeTabs(input: unknown): BrowserElementNotesTab[] {
  if (!Array.isArray(input) || input.length > 1000) invalid();
  return input.map((entry) => {
    if (!isDynamicRecord(entry) || !isString(entry.tabId) || !entry.tabId || !isBoolean(entry.picking)) invalid();
    return { tabId: entry.tabId, picking: entry.picking, notes: decodeNotes(entry.notes) };
  });
}

export function decodeBrowserElementNotesSnapshot(input: unknown): BrowserElementNotesSnapshot {
  return { tabs: decodeTabs(isDynamicRecord(input) ? input.tabs : undefined) };
}

export function decodeBrowserElementNotesTake(input: unknown): BrowserElementNote[] {
  return decodeNotes(isDynamicRecord(input) ? input.notes : undefined);
}

function decodeLabels(input: unknown): BrowserElementPickerLabels {
  const value = labels(input);
  if (!isDynamicRecord(value)) invalid();
  const text = (key: keyof BrowserElementPickerLabels): string => {
    const entry = value[key];
    return isString(entry) ? entry : invalid();
  };
  return {
    placeholder: text("placeholder"),
    add: text("add"),
    save: text("save"),
    remove: text("remove"),
    close: text("close"),
    parent: text("parent"),
    openNote: text("openNote"),
  };
}

export function decodeBrowserElementNotesChange(input: unknown): BrowserElementNotesChange {
  let value: unknown;
  try {
    value = changeRequest(input);
  } catch {
    invalid();
  }
  if (!isDynamicRecord(value) || !isString(value.tabId)) invalid();
  const tabId = value.tabId;
  if (value.kind === "start") return { tabId, kind: "start", labels: decodeLabels(value.labels) };
  if (value.kind === "stop") return { tabId, kind: "stop" };
  if ((value.kind === "remove" || value.kind === "open") && isString(value.noteId))
    return { tabId, kind: value.kind, noteId: value.noteId };
  return invalid();
}

export function decodeBrowserElementNotesTakeRequest(input: unknown): { tabId: string } {
  const value = takeRequest(input);
  if (!isDynamicRecord(value) || !isString(value.tabId)) invalid();
  return { tabId: value.tabId };
}

export type BrowserElementNotesEvent = {
  type: "browser-element-notes-changed";
  tabs: BrowserElementNotesTab[];
};
export function browserElementNotesEvent(input: unknown): BrowserElementNotesEvent | null {
  if (!isDynamicRecord(input) || input.type !== "browser-element-notes-changed") return null;
  return { type: "browser-element-notes-changed", tabs: decodeTabs(input.tabs) };
}
