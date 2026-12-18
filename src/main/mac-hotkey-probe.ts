import { createRequire } from "node:module";
import type { GlobalShortcutKey } from "@openbot/contracts/ipc";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import type * as Koffi from "koffi";

const logger = createOpenBotLogger("mac-hotkey-probe");
const requireModule = createRequire(import.meta.url);

const CARBON_PATH = "/System/Library/Frameworks/Carbon.framework/Carbon";
const EVENT_HOT_KEY_EXCLUSIVE = 1;
const EVENT_HOT_KEY_EXISTS = -9878;
const PROBE_SIGNATURE = 0x4f425354;

const CARBON_MODIFIERS = { meta: 1 << 8, shift: 1 << 9, alt: 1 << 11, ctrl: 1 << 12 } as const;

const LAYOUT_INDEPENDENT_KEY_CODES: ReadonlyMap<string, number> = new Map([
  ["Space", 49],
  ["Escape", 53],
  ["Tab", 48],
  ["ArrowUp", 126],
  ["ArrowDown", 125],
  ["ArrowLeft", 123],
  ["ArrowRight", 124],
  ["F1", 122],
  ["F2", 120],
  ["F3", 99],
  ["F4", 118],
  ["F5", 96],
  ["F6", 97],
  ["F7", 98],
  ["F8", 100],
  ["F9", 101],
  ["F10", 109],
  ["F11", 103],
  ["F12", 111],
  ["F13", 105],
  ["F14", 107],
  ["F15", 113],
  ["F16", 106],
  ["F17", 64],
  ["F18", 79],
  ["F19", 80],
  ["F20", 90],
]);

interface CarbonHotKeys {
  register: (
    keyCode: number,
    modifiers: number,
    id: { signature: number; id: number },
    target: unknown,
    options: number,
    reference: [unknown],
  ) => number;
  unregister: (reference: unknown) => number;
  applicationTarget: () => unknown;
}

let carbon: CarbonHotKeys | null = null;

function carbonHotKeys(): CarbonHotKeys {
  if (carbon) return carbon;
  const koffi: typeof Koffi = requireModule("koffi");
  const library = koffi.load(CARBON_PATH);
  koffi.struct("OpenBotEventHotKeyID", { signature: "uint32_t", id: "uint32_t" });
  carbon = {
    register: library.func(
      "int32_t RegisterEventHotKey(uint32_t keyCode, uint32_t modifiers, OpenBotEventHotKeyID id, void *target, uint32_t options, _Out_ void **reference)",
    ),
    unregister: library.func("int32_t UnregisterEventHotKey(void *reference)"),
    applicationTarget: library.func("void *GetApplicationEventTarget()"),
  };
  return carbon;
}

function carbonModifiers(shortcut: GlobalShortcutKey): number {
  let modifiers = 0;
  if (shortcut.ctrl) modifiers |= CARBON_MODIFIERS.ctrl;
  if (shortcut.alt) modifiers |= CARBON_MODIFIERS.alt;
  if (shortcut.shift) modifiers |= CARBON_MODIFIERS.shift;
  if (shortcut.meta) modifiers |= CARBON_MODIFIERS.meta;
  return modifiers;
}

export function macHotkeyHeldByAnotherApp(shortcut: GlobalShortcutKey): boolean {
  if (process.platform !== "darwin") return false;
  const keyCode = LAYOUT_INDEPENDENT_KEY_CODES.get(shortcut.code);
  if (keyCode === undefined) return false;
  try {
    const api = carbonHotKeys();
    const reference: [unknown] = [null];
    const status = api.register(
      keyCode,
      carbonModifiers(shortcut),
      { signature: PROBE_SIGNATURE, id: 1 },
      api.applicationTarget(),
      EVENT_HOT_KEY_EXCLUSIVE,
      reference,
    );
    if (reference[0]) api.unregister(reference[0]);
    return status === EVENT_HOT_KEY_EXISTS;
  } catch (error) {
    logger.warn("Unable to check whether another app uses the shortcut:", toLogValue(error));
    return false;
  }
}
