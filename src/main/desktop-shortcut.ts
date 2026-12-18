import { createHash } from "node:crypto";
import { closeSync, constants, openSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type GlobalShortcutKey, type GlobalShortcutStatus, globalShortcutKeyName } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import type { GlobalShortcut } from "electron";

const logger = createOpenBotLogger("desktop-shortcut");
const DARWIN_O_EXLOCK = 0x20;

export interface DesktopShortcutOptions {
  shortcuts: Pick<GlobalShortcut, "register" | "unregister" | "isRegistered">;
  heldByAnotherApp: (shortcut: GlobalShortcutKey) => boolean;
}

function acceleratorFor(shortcut: GlobalShortcutKey): string {
  const keys = [];
  if (shortcut.ctrl) keys.push("Control");
  if (shortcut.alt) keys.push("Alt");
  if (shortcut.shift) keys.push("Shift");
  if (shortcut.meta) keys.push(process.platform === "darwin" ? "Command" : "Super");
  keys.push(globalShortcutKeyName(shortcut.code));
  return keys.join("+");
}

interface RegisteredShortcut {
  accelerator: string;
  lock: number | null;
}

function reserveMacShortcut(accelerator: string): number {
  const identifier = createHash("sha256").update(accelerator).digest("hex");
  return openSync(
    join(tmpdir(), `openbot-screen-${identifier}.lock`),
    constants.O_RDONLY | constants.O_CREAT | constants.O_NOFOLLOW | constants.O_NONBLOCK | DARWIN_O_EXLOCK,
    0o600,
  );
}

export class DesktopShortcut {
  readonly #options: DesktopShortcutOptions;
  readonly #activate: () => void;
  readonly #shortcutListeners = new Set<() => void>();
  #registered: RegisteredShortcut | null = null;

  constructor(options: DesktopShortcutOptions, activate: () => void) {
    this.#options = options;
    this.#activate = activate;
  }

  get accelerator(): string | null {
    return this.#registered?.accelerator ?? null;
  }

  onChange(listener: () => void): () => void {
    this.#shortcutListeners.add(listener);
    return () => this.#shortcutListeners.delete(listener);
  }

  configure(shortcut: GlobalShortcutKey | null): GlobalShortcutStatus {
    if (!shortcut) {
      this.#replaceShortcut(null);
      return "off";
    }
    const accelerator = acceleratorFor(shortcut);
    if (accelerator === this.accelerator) return "on";
    let lock: number | null = null;
    let registered = false;
    try {
      if (this.#options.shortcuts.isRegistered(accelerator)) return "taken";
      if (process.platform === "darwin") lock = reserveMacShortcut(accelerator);
      if (this.#options.heldByAnotherApp(shortcut)) return "taken";
      registered = this.#options.shortcuts.register(accelerator, this.#activate);
      if (!registered) return "taken";
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EAGAIN")) {
        logger.warn("Could not register a desktop shortcut.");
      }
      return "taken";
    } finally {
      if (!registered && lock !== null) closeSync(lock);
    }
    this.#replaceShortcut({ accelerator, lock });
    return "on";
  }

  #replaceShortcut(next: RegisteredShortcut | null): void {
    const previous = this.#registered;
    if (next === previous) return;
    if (previous) {
      this.#options.shortcuts.unregister(previous.accelerator);
      if (previous.lock !== null) closeSync(previous.lock);
    }
    this.#registered = next;
    for (const listener of this.#shortcutListeners) listener();
  }

  destroy(): void {
    this.#replaceShortcut(null);
    this.#shortcutListeners.clear();
  }
}
