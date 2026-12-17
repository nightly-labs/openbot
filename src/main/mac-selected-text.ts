import { createRequire } from "node:module";
import { SELECTION_SPEECH_LIMIT } from "@openbot/contracts/ipc";
import type { Rectangle } from "electron";
import type * as Koffi from "koffi";
import type { SelectionAnchor } from "./selected-text";

const requireModule = createRequire(import.meta.url);
const UTF8 = 0x08000100;
const AX_RECT = 3;
const AX_RANGE = 4;
const SESSION = 0;
const LEFT_MOUSE_UP = 2;
const KEY_UP = 11;
const SCROLL_WHEEL = 22;

interface FocusedElement {
  id: string;
  attribute: (name: string, parameter?: unknown) => Promise<unknown>;
}

function macSelectionReader() {
  const koffi: typeof Koffi = requireModule("koffi");
  const ax = koffi.load("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices");
  const cf = koffi.load("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation");
  koffi.load("/System/Library/Frameworks/AppKit.framework/AppKit");
  const objc = koffi.load("/usr/lib/libobjc.A.dylib");
  const getClass = objc.func("void *objc_getClass(const char *)");
  const selector = objc.func("void *sel_registerName(const char *)");
  const send = objc.func("objc_msgSend", "void *", ["void *", "void *"]);
  const pidOf = objc.func("objc_msgSend", "int32_t", ["void *", "void *"]);
  const workspace = send(getClass("NSWorkspace"), selector("sharedWorkspace"));
  const frontmostPid = () => pidOf(send(workspace, selector("frontmostApplication")), selector("processIdentifier"));
  const application = ax.func("void *AXUIElementCreateApplication(int32_t)");
  const copy = ax.func("int32_t AXUIElementCopyAttributeValue(void *, void *, _Out_ void **)");
  const parameterized = ax.func(
    "int32_t AXUIElementCopyParameterizedAttributeValue(void *, void *, void *, _Out_ void **)",
  );
  const setMessagingTimeout = ax.func("int32_t AXUIElementSetMessagingTimeout(void *, float)");
  const elementType = ax.func("unsigned long AXUIElementGetTypeID()");
  const type = cf.func("unsigned long CFGetTypeID(void *)");
  const stringType = cf.func("unsigned long CFStringGetTypeID()");
  const makeString = cf.func("void *CFStringCreateWithCString(void *, const char *, uint32_t)");
  const stringLength = cf.func("long CFStringGetLength(void *)");
  const getString = cf.func("bool CFStringGetCString(void *, char *, long, uint32_t)");
  const release = cf.func("void CFRelease(void *)");
  const hash = cf.func("uint64_t CFHash(void *)");
  const valueType = ax.func("unsigned long AXValueGetTypeID()");
  const valueBytes = ax.func("bool AXValueGetValue(void *, uint32_t, void *)");
  const numberType = cf.func("unsigned long CFNumberGetTypeID()");
  const number = cf.func("bool CFNumberGetValue(void *, int, _Out_ int *)");
  const mouseDown = ax.func("bool CGEventSourceButtonState(int32_t, uint32_t)");
  const events = ax.func("uint32_t CGEventSourceCounterForEventType(int32_t, uint32_t)");

  function string(value: unknown): string {
    if (!value || type(value) !== stringType()) return "";
    const length = Number(stringLength(value));
    if (length > SELECTION_SPEECH_LIMIT) throw new RangeError();
    const buffer = Buffer.alloc(length * 3 + 1);
    return getString(value, buffer, buffer.length, UTF8) ? buffer.toString("utf8", 0, buffer.indexOf(0)) : "";
  }

  function bounds(value: unknown): Rectangle | null {
    if (!value || type(value) !== valueType()) return null;
    const rect = Buffer.alloc(32);
    if (!valueBytes(value, AX_RECT, rect)) return null;
    const x = rect.readDoubleLE(0);
    const y = rect.readDoubleLE(8);
    const width = rect.readDoubleLE(16);
    const height = rect.readDoubleLE(24);
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
    return { x, y, width, height };
  }

  async function anchor({ id, attribute }: FocusedElement): Promise<SelectionAnchor | null> {
    const range = await attribute("AXSelectedTextRange");
    if (range && type(range) === valueType()) {
      const pair = Buffer.alloc(16);
      if (valueBytes(range, AX_RANGE, pair)) {
        const start = pair.readBigInt64LE(0);
        const length = pair.readBigInt64LE(8);
        if (start < 0 || length <= 0) return null;
        const key = `${id}:${start}:${length}`;
        const rect = bounds(await attribute("AXBoundsForRange", range));
        if (rect) return { key, bounds: rect };
        const marker = await attribute("AXSelectedTextMarkerRange");
        return { key, bounds: marker ? bounds(await attribute("AXBoundsForTextMarkerRange", marker)) : null };
      }
    }
    const marker = await attribute("AXSelectedTextMarkerRange");
    if (!marker) return null;
    const size = await attribute("AXLengthForTextMarkerRange", marker);
    const length = [0];
    const measured = size && type(size) === numberType() && number(size, 9, length);
    if (measured && !length[0]) return null;
    const rect = bounds(await attribute("AXBoundsForTextMarkerRange", marker));
    if (!measured && (!rect || rect.width <= 1)) return null;
    return { key: `${id}:marker:${length[0]}:${rect?.x}:${rect?.y}`, bounds: rect };
  }

  async function withFocus<T>(signal: AbortSignal, read: (element: FocusedElement) => Promise<T>): Promise<T | null> {
    const owned: unknown[] = [];
    function own(pointer: unknown) {
      if (pointer) owned.push(pointer);
      return pointer;
    }
    function attribute(element: unknown, name: string, parameter?: unknown) {
      signal.throwIfAborted();
      const key = own(makeString(null, name, UTF8));
      const output: [unknown] = [null];
      return new Promise<unknown>((resolve, reject) => {
        const done = (error: unknown, status: number) => {
          if (error) reject(error);
          else resolve(status === 0 ? own(output[0]) : null);
        };
        if (parameter) parameterized.async(element, key, parameter, output, done);
        else copy.async(element, key, output, done);
      });
    }
    try {
      const pid = frontmostPid();
      if (pid <= 0) return null;
      const root = own(application(pid));
      if (!root) return null;
      setMessagingTimeout(root, 0.6);
      const focus = await attribute(root, "AXFocusedUIElement");
      if (!focus || type(focus) !== elementType()) return null;
      setMessagingTimeout(focus, 0.6);
      if (string(await attribute(focus, "AXSubrole")) === "AXSecureTextField") return null;
      const result = await read({
        id: `${pid}:${hash(focus)}`,
        attribute: (name, parameter) => attribute(focus, name, parameter),
      });
      return frontmostPid() === pid ? result : null;
    } finally {
      for (const pointer of owned.reverse()) release(pointer);
    }
  }

  return {
    activity: () => ({
      dragging: Boolean(mouseDown(SESSION, 0)),
      stamp: `${frontmostPid()}:${events(SESSION, LEFT_MOUSE_UP)}:${events(SESSION, KEY_UP)}:${events(SESSION, SCROLL_WHEEL)}`,
    }),
    anchor: (signal: AbortSignal) => withFocus(signal, anchor),
    text: async (signal: AbortSignal, expected?: string) =>
      (await withFocus(signal, async (element) => {
        if (expected !== undefined && (await anchor(element))?.key !== expected) return "";
        const text = string(await element.attribute("AXSelectedText"));
        if (text) return text;
        const range = await element.attribute("AXSelectedTextMarkerRange");
        return range ? string(await element.attribute("AXStringForTextMarkerRange", range)) : "";
      })) ?? "",
  };
}

let reader: ReturnType<typeof macSelectionReader> | undefined;

export function macSelection() {
  reader ??= macSelectionReader();
  return reader;
}

export function watchMacSelection(
  hasAccessibility: (prompt: boolean) => boolean,
  changed: (anchor: SelectionAnchor | null) => void,
): () => void {
  const selection = macSelection();
  let granted = hasAccessibility(true);
  let nextPermissionCheck = Date.now() + 1000;
  let stamp = "";
  let settled = 0;
  let checking = false;
  let visible = false;
  const controller = new AbortController();
  const { signal } = controller;

  const check = () => {
    if (checking) return;
    if (!granted) {
      if (Date.now() < nextPermissionCheck) return;
      nextPermissionCheck = Date.now() + 1000;
      granted = hasAccessibility(false);
      if (!granted) return;
    }
    const activity = selection.activity();
    if (activity.dragging || activity.stamp !== stamp) {
      stamp = activity.stamp;
      settled = 0;
      return;
    }
    settled++;
    if (settled !== 1 && settled !== 4 && (!visible || settled % 10 !== 0)) return;
    checking = true;
    void selection
      .anchor(signal)
      .catch(() => null)
      .then((anchor) => {
        checking = false;
        if (signal.aborted) return;
        const latest = selection.activity();
        if (latest.dragging || latest.stamp !== stamp) return;
        visible = anchor !== null;
        changed(anchor);
      });
  };
  const timer = setInterval(check, 120);
  return () => {
    clearInterval(timer);
    controller.abort();
  };
}
