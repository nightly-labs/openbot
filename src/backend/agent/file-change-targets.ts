import { homedir } from "node:os";
import { dirname, isAbsolute, normalize, relative, sep } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { isString } from "@openbot/contracts/runtime-values";
import { type AppServerNotification, getArray, getRecord, getString, isRecord } from "../protocol";

export class FileChangeTargets {
  readonly #pathsByThread = new Map<string, Map<string, readonly string[]>>();

  note(notification: AppServerNotification): void {
    const threadId = getString(notification.params, "threadId");
    if (!threadId) return;
    if (notification.method === "turn/completed") {
      this.#pathsByThread.delete(threadId);
      return;
    }
    const item = getRecord(notification.params, "item");
    const itemId = getString(item, "id");
    if (!item || !itemId) return;
    if (notification.method === "item/completed") this.#forget(threadId, itemId);
    else if (notification.method === "item/started" && item.type === "fileChange") {
      const items = this.#pathsByThread.get(threadId) ?? new Map<string, readonly string[]>();
      items.set(itemId, startedChangePaths(item));
      this.#pathsByThread.set(threadId, items);
    }
  }

  target(threadId: string, itemId: string | null): string | null {
    const paths = itemId ? this.#pathsByThread.get(threadId)?.get(itemId) : undefined;
    return paths ? fileChangeTarget(paths) : null;
  }

  #forget(threadId: string, itemId: string): void {
    const items = this.#pathsByThread.get(threadId);
    if (!items?.delete(itemId) || items.size > 0) return;
    this.#pathsByThread.delete(threadId);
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
    if (parent === folder) return null;
    folder = parent;
  }
  return isWideFolder(folder) ? null : folder;
}

function isWideFolder(folder: string): boolean {
  const fromFolderToHome = relative(folder, homedir());
  return (
    dirname(folder) === folder ||
    fromFolderToHome === "" ||
    (!fromFolderToHome.startsWith("..") && !isAbsolute(fromFolderToHome))
  );
}
