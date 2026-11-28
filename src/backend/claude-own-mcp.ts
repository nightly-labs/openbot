import { readFile, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Schema } from "effect";
import { isMissingFileError } from "./file-errors";

const PROJECT_MCP_FILE = ".mcp.json";
const USER_CONFIG_FILES = [".config.json", ".claude.json"];

class ClaudeOwnMcpUnknown extends Schema.TaggedError<ClaudeOwnMcpUnknown>()("ClaudeOwnMcpUnknown", {
  path: Schema.String,
  cause: Schema.Defect(),
}) {}

export const claudeOwnMcpServerNames = Effect.fn("ClaudeOwnMcp.serverNames")(function* (
  configDirectory: string,
  cwd: string,
): Effect.fn.Return<string[], ClaudeOwnMcpUnknown> {
  const userFiles = [...USER_CONFIG_FILES.map((file) => join(configDirectory, file)), join(homedir(), ".claude.json")];
  const folder = yield* Effect.tryPromise({
    try: () => realpath(cwd),
    catch: (cause) => new ClaudeOwnMcpUnknown({ path: cwd, cause }),
  });
  const projectFiles = foldersUpFrom(folder).map((parent) => join(parent, PROJECT_MCP_FILE));
  const names = new Set<string>();
  for (const path of new Set([...userFiles, ...projectFiles])) {
    for (const name of declaredServerNames(yield* readConfigFile(path))) {
      if (name === "" || name !== name.trim())
        return yield* new ClaudeOwnMcpUnknown({ path, cause: new Error("Claude cannot block this server name.") });
      names.add(name);
    }
  }
  return [...names];
});

function foldersUpFrom(folder: string): string[] {
  const parent = dirname(folder);
  return parent === folder ? [folder] : [folder, ...foldersUpFrom(parent)];
}

function declaredServerNames(config: DynamicRecord): string[] {
  const projects = isDynamicRecord(config.projects) ? Object.values(config.projects) : [];
  return [config, ...projects].flatMap((entry) =>
    isDynamicRecord(entry) && isDynamicRecord(entry.mcpServers) ? Object.keys(entry.mcpServers) : [],
  );
}

const readConfigFile = Effect.fn("ClaudeOwnMcp.readConfigFile")(function* (
  path: string,
): Effect.fn.Return<DynamicRecord, ClaudeOwnMcpUnknown> {
  return yield* Effect.tryPromise({
    try: async () => {
      const text = await readFile(path, "utf8").catch((error: unknown) => {
        if (isMissingFileError(error)) return null;
        throw error;
      });
      if (text === null) return {};
      const parsed = JSON.parse(text.replace(/^\uFEFF/u, ""));
      if (!isDynamicRecord(parsed)) throw new Error("The file is not a JSON object.");
      return parsed;
    },
    catch: (cause) => new ClaudeOwnMcpUnknown({ path, cause }),
  });
});
