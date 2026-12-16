import { createRequire } from "node:module";
import type { Rectangle } from "electron";
import type * as Koffi from "koffi";

const requireModule = createRequire(import.meta.url);
const SETTINGS_PATH = "/System/Applications/System Settings.app/Contents/MacOS/System Settings";
const ON_SCREEN_WITHOUT_DESKTOP = 17;
const CF_NUMBER_INT = 9;

export interface SettingsWindow extends Rectangle {
  windowId: number;
  titleHash: number | bigint | null;
}

function createSettingsReader() {
  const koffi: typeof Koffi = requireModule("koffi");
  const graphics = koffi.load("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics");
  const core = koffi.load("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation");
  const system = koffi.load("/usr/lib/libSystem.B.dylib");
  const windows = graphics.func("void *CGWindowListCopyWindowInfo(uint32_t, uint32_t)");
  const count = core.func("long CFArrayGetCount(void *)");
  const at = core.func("void *CFArrayGetValueAtIndex(void *, long)");
  const value = core.func("void *CFDictionaryGetValue(void *, void *)");
  const number = core.func("bool CFNumberGetValue(void *, int, _Out_ int *)");
  const hash = core.func("uint64_t CFHash(void *)");
  const release = core.func("void CFRelease(void *)");
  const path = system.func("int proc_pidpath(int, void *, uint32_t)");
  const rect = graphics.func("bool CGRectMakeWithDictionaryRepresentation(void *, void *)");
  const ownerKey = koffi.decode(graphics.symbol("kCGWindowOwnerPID"), "void *");
  const layerKey = koffi.decode(graphics.symbol("kCGWindowLayer"), "void *");
  const boundsKey = koffi.decode(graphics.symbol("kCGWindowBounds"), "void *");
  const windowKey = koffi.decode(graphics.symbol("kCGWindowNumber"), "void *");
  const titleKey = koffi.decode(graphics.symbol("kCGWindowName"), "void *");

  return (): SettingsWindow | null => {
    const list = windows(ON_SCREEN_WITHOUT_DESKTOP, 0);
    if (!list) return null;
    try {
      const length = Number(count(list));
      const field = [0];
      const bounds = Buffer.alloc(32);
      for (let index = 0; index < length; index++) {
        const entry = at(list, index);
        const layer = value(entry, layerKey);
        if (!layer || !number(layer, CF_NUMBER_INT, field) || field[0] !== 0) continue;
        const frame = value(entry, boundsKey);
        if (!frame || !rect(frame, bounds)) continue;
        const x = bounds.readDoubleLE(0);
        const y = bounds.readDoubleLE(8);
        const width = bounds.readDoubleLE(16);
        const height = bounds.readDoubleLE(24);
        if (width < 320 || height < 200) continue;
        const owner = value(entry, ownerKey);
        if (!owner || !number(owner, CF_NUMBER_INT, field)) return null;
        const executable = Buffer.alloc(4096);
        const size = path(field[0], executable, executable.length);
        if (size <= 0 || executable.toString("utf8", 0, size) !== SETTINGS_PATH) return null;
        if (width < 560 || height < 440) return null;
        const window = value(entry, windowKey);
        if (!window || !number(window, CF_NUMBER_INT, field)) return null;
        const title = value(entry, titleKey);
        return { x, y, width, height, windowId: field[0], titleHash: title ? hash(title) : null };
      }
      return null;
    } finally {
      release(list);
    }
  };
}

let readSettings: ReturnType<typeof createSettingsReader> | undefined;

export function frontSystemSettingsWindow(): SettingsWindow | null {
  if (process.platform !== "darwin") return null;
  try {
    readSettings ??= createSettingsReader();
    return readSettings();
  } catch {
    return null;
  }
}
