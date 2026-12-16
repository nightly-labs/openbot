import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { type StoredThreadFileHistory, THREAD_FILE_HISTORY_THREAD_LIMIT } from "../database/thread-file-history";
import { getArray, getString, isRecord } from "../protocol";
import { COMMAND_SEPARATOR, shownFileCommands } from "./skill-loads";

const GLOB = /[*?[]/u;
const REMOTE_COMMAND = /(?:^|[\s;&|('"])(?:ssh|docker|podman|kubectl)\s/u;
const DOUBLE_QUOTE_ESCAPES = new Set(["$", "`", '"', "\\", "\n"]);
const FOLDER_COMMANDS = new Set([
  "cd",
  "pushd",
  "ls",
  "dir",
  "find",
  "fd",
  "tree",
  "grep",
  "rg",
  "Set-Location",
  "Get-ChildItem",
]);
const FILE_LIMIT = 200;
const FOLDER_LIMIT = 50;
const logger = createOpenBotLogger("thread-file-history");

export function shellReadPaths(item: unknown): string[] {
  if (!isRecord(item) || getString(item, "status") !== "completed") return [];
  if (item.type === "commandExecution") return actionPaths(item, ["read"]);
  if (item.type !== "toolCall" || getString(item, "name") !== "Bash") return [];
  const line = getString(item, "command") ?? "";
  if (REMOTE_COMMAND.test(line)) return [];
  return localPaths(shownFileCommands(line).flatMap(shellWords));
}

export function fileChangePaths(item: unknown): string[] {
  if (!isRecord(item) || item.type !== "fileChange" || getString(item, "status") !== "completed") return [];
  return getArray(item, "changes").flatMap((change) => {
    const path = isRecord(change) ? getString(change, "path") : null;
    return path ? [path] : [];
  });
}

export function shellWorkFolders(item: unknown): string[] {
  if (!isRecord(item) || getString(item, "status") !== "completed") return [];
  if (item.type === "commandExecution") {
    const cwd = getString(item, "cwd");
    return [...(cwd ? [cwd] : []), ...actionPaths(item, ["listFiles", "search"])].filter((path) => isAbsolute(path));
  }
  if (item.type !== "toolCall" || getString(item, "name") !== "Bash") return [];
  const line = getString(item, "command") ?? "";
  if (REMOTE_COMMAND.test(line)) return [];
  return localPaths(
    line.split(COMMAND_SEPARATOR).flatMap((command) => {
      const [name = "", ...operands] = shellWords(command.trim());
      return FOLDER_COMMANDS.has(name) ? operands.filter((operand) => !operand.startsWith("-")) : [];
    }),
  );
}

function actionPaths(item: unknown, types: readonly string[]): string[] {
  const cwd = getString(item, "cwd");
  return getArray(item, "commandActions").flatMap((action) => {
    const path =
      isRecord(action) && typeof action.type === "string" && types.includes(action.type)
        ? getString(action, "path")
        : null;
    if (!path) return [];
    const expanded = expandHome(path);
    return [isAbsolute(expanded) || !cwd ? expanded : join(cwd, expanded)];
  });
}

function localPaths(words: readonly string[]): string[] {
  return words.map(expandHome).filter((path) => isAbsolute(path) && !GLOB.test(path));
}

function expandHome(path: string): string {
  return path.replace(/^(?:~|\$HOME|\$\{HOME\})(?=\/)/u, homedir());
}

function shellWords(command: string): string[] {
  const words: string[] = [];
  let word = "";
  let quote: "'" | '"' | null = null;
  let started = false;
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index] ?? "";
    if (quote) {
      if (char === quote) quote = null;
      else if (char === "\\" && quote === '"' && DOUBLE_QUOTE_ESCAPES.has(command[index + 1] ?? ""))
        word += command[++index];
      else word += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      started = true;
    } else if (char === "\\" && index + 1 < command.length) {
      word += command[++index];
      started = true;
    } else if (/\s/u.test(char)) {
      if (started || word) words.push(word);
      word = "";
      started = false;
    } else {
      word += char;
    }
  }
  if (started || word) words.push(word);
  return words;
}

export interface ThreadFileHistoryStore {
  saveThreadFileHistory(history: StoredThreadFileHistory): void;
  agentThreadFileHistory(agentId: string): StoredThreadFileHistory[];
  deleteThreadFileHistory(threadId: string): void;
  deleteAgentFileHistory(agentId: string): void;
}

interface ThreadHistory {
  agentId: string;
  paths: string[];
  folders: string[];
}

export class ThreadFileHistory {
  readonly #threads = new Map<string, ThreadHistory>();
  readonly #loadedAgents = new Set<string>();
  readonly #store: () => ThreadFileHistoryStore;

  constructor(store: () => ThreadFileHistoryStore) {
    this.#store = store;
  }

  record(agentId: string, threadId: string, paths: unknown, folders: unknown = []): void {
    this.#load(agentId);
    const history = this.#threads.get(threadId) ?? { agentId, paths: [], folders: [] };
    const recordedPaths = append(history.paths, paths, FILE_LIMIT);
    const recordedFolders = append(history.folders, folders, FOLDER_LIMIT);
    if (!recordedPaths && !recordedFolders) return;
    this.#threads.delete(threadId);
    this.#threads.set(threadId, history);
    this.#dropOldestThreads(agentId);
    this.#persist("save", () => this.#store().saveThreadFileHistory({ threadId, ...history }));
  }

  paths(agentId: string, threadId: string | null): readonly string[] {
    return this.#entries(agentId, threadId, "paths");
  }

  folders(agentId: string, threadId: string | null): readonly string[] {
    return this.#entries(agentId, threadId, "folders");
  }

  #entries(agentId: string, threadId: string | null, kind: "paths" | "folders"): readonly string[] {
    this.#load(agentId);
    const preferred = threadId ? this.#threads.get(threadId) : undefined;
    const others = [...this.#threads]
      .filter(([id, history]) => id !== threadId && history.agentId === agentId)
      .flatMap(([, history]) => history[kind]);
    return preferred?.agentId === agentId ? [...others, ...preferred[kind]] : others;
  }

  #dropOldestThreads(agentId: string): void {
    const agentThreads = [...this.#threads].filter(([, history]) => history.agentId === agentId);
    for (const [threadId] of agentThreads.slice(0, -THREAD_FILE_HISTORY_THREAD_LIMIT)) this.#threads.delete(threadId);
  }

  #load(agentId: string): void {
    if (this.#loadedAgents.has(agentId)) return;
    this.#loadedAgents.add(agentId);
    for (const history of this.#persist("load", () => this.#store().agentThreadFileHistory(agentId)) ?? []) {
      this.#threads.set(history.threadId, {
        agentId: history.agentId,
        paths: history.paths.slice(-FILE_LIMIT),
        folders: history.folders.slice(-FOLDER_LIMIT),
      });
    }
  }

  #persist<T>(operation: "save" | "load" | "delete", write: () => T): T | null {
    try {
      return write();
    } catch (error) {
      logger.warn("OpenBot could not keep the file history of a chat.", { operation, error });
      return null;
    }
  }

  forgetThread(threadId: string): void {
    this.#threads.delete(threadId);
    this.#persist("delete", () => this.#store().deleteThreadFileHistory(threadId));
  }

  forgetAgent(agentId: string): void {
    for (const [threadId, history] of this.#threads) {
      if (history.agentId === agentId) this.#threads.delete(threadId);
    }
    this.#loadedAgents.delete(agentId);
    this.#persist("delete", () => this.#store().deleteAgentFileHistory(agentId));
  }

  clear(): void {
    this.#threads.clear();
    this.#loadedAgents.clear();
  }
}

function append(list: string[], paths: unknown, limit: number): boolean {
  if (!Array.isArray(paths)) return false;
  const before = list.join("\0");
  for (const path of paths) {
    if (typeof path !== "string" || !isAbsolute(path)) continue;
    const previous = list.indexOf(path);
    if (previous !== -1) list.splice(previous, 1);
    list.push(path);
    if (list.length > limit) list.shift();
  }
  return list.join("\0") !== before;
}
