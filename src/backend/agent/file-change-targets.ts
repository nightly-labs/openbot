import { dirname, isAbsolute, normalize, sep } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { isString } from "@openbot/contracts/runtime-values";
import { type AppServerNotification, getArray, getRecord, getString, isRecord } from "../protocol";

interface StartedFileChange {
  readonly turnId: string | null;
  readonly paths: readonly string[];
}

export class FileChangeTargets {
  readonly #changesByThread = new Map<string, Map<string, StartedFileChange>>();

  note(notification: AppServerNotification): void {
    const threadId = getString(notification.params, "threadId");
    if (!threadId) return;
    if (notification.method === "turn/completed") {
      this.#forgetTurn(threadId, getString(getRecord(notification.params, "turn"), "id"));
      return;
    }
    const item = getRecord(notification.params, "item");
    const itemId = getString(item, "id");
    if (!item || !itemId) return;
    if (notification.method === "item/completed") this.#forget(threadId, (changes) => changes.delete(itemId));
    else if (notification.method === "item/started" && item.type === "fileChange") {
      const changes = this.#changesByThread.get(threadId) ?? new Map<string, StartedFileChange>();
      changes.set(itemId, { turnId: getString(notification.params, "turnId"), paths: startedChangePaths(item) });
      this.#changesByThread.set(threadId, changes);
    }
  }

  target(threadId: string, itemId: string | null): string | null {
    const change = itemId ? this.#changesByThread.get(threadId)?.get(itemId) : undefined;
    return change ? fileChangeTarget(change.paths) : null;
  }

  #forgetTurn(threadId: string, turnId: string | null): void {
    this.#forget(threadId, (changes) => {
      for (const [itemId, change] of changes) if (turnId === null || change.turnId === turnId) changes.delete(itemId);
    });
  }

  #forget(threadId: string, remove: (changes: Map<string, StartedFileChange>) => void): void {
    const changes = this.#changesByThread.get(threadId);
    if (!changes) return;
    remove(changes);
    if (changes.size === 0) this.#changesByThread.delete(threadId);
  }
}

export function legacyFileChangeTarget(params: unknown): string | null {
  const changes = getRecord(params, "fileChanges");
  if (!changes) return null;
  return fileChangeTarget(
    Object.entries(changes).flatMap(([path, change]) => [path, getString(change, "move_path")].filter(isString)),
  );
}

function startedChangePaths(item: unknown): string[] {
  return getArray(item, "changes").flatMap((change) =>
    isRecord(change)
      ? [getString(change, "path"), getString(getRecord(change, "kind"), "move_path")].filter(isString)
      : [],
  );
}

export function fileChangeTarget(paths: readonly string[]): string | null {
  if (!paths.every((path) => isAbsolute(path))) return null;
  const unique = [...new Set(paths.map((path) => normalize(path)))];
  const [first] = unique;
  if (first === undefined || first.length > INPUT_LIMITS.path) return null;
  if (unique.length === 1) return first;
  let folder = dirname(first);
  while (!unique.every((path) => path.startsWith(`${folder}${sep}`))) {
    const parent = dirname(folder);
    if (parent === folder) return unique.every((path) => path.startsWith(folder)) ? folder : null;
    folder = parent;
  }
  return folder;
}
