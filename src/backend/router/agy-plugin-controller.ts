import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const GEMINI_CONFIG_DIR = join(homedir(), ".gemini", "config");
const GEMINI_CONFIG_JSON = join(GEMINI_CONFIG_DIR, "config.json");
const ZCODE_EXEC_CONFIG_JSON = join(homedir(), ".zcode-executor", "config.json");

export interface AgyPluginStates {
  agyFastInstalled: boolean;
  agyFastEnabled: boolean;
  contextModeInstalled: boolean;
  contextModeEnabled: boolean;
  zcodeExecutorInstalled: boolean;
  zcodeExecutorEnabled: boolean;
}

function readJsonSafe(filePath: string): Record<string, unknown> {
  try {
    return JSON.parse(readFileSync(filePath, "utf8")) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function readAgyPluginStates(): AgyPluginStates {
  const cfg = readJsonSafe(GEMINI_CONFIG_JSON);
  const plugins = (cfg.plugins && typeof cfg.plugins === "object" ? cfg.plugins : {}) as Record<
    string,
    { enabled?: boolean }
  >;
  const agyFastInstalled = existsSync(join(GEMINI_CONFIG_DIR, "plugins", "agy-fast"));
  const contextModeInstalled = existsSync(join(GEMINI_CONFIG_DIR, "plugins", "context-mode"));
  const zcodeExecutorInstalled =
    existsSync(join(GEMINI_CONFIG_DIR, "plugins", "zcode-executor")) ||
    existsSync(join(homedir(), "mcp-servers", "zcode-executor"));

  return {
    agyFastInstalled,
    agyFastEnabled: Boolean(agyFastInstalled && (plugins["agy-fast"]?.enabled ?? true)),
    contextModeInstalled,
    contextModeEnabled: Boolean(contextModeInstalled && (plugins["context-mode"]?.enabled ?? true)),
    zcodeExecutorInstalled,
    zcodeExecutorEnabled: Boolean(zcodeExecutorInstalled && (plugins["zcode-executor"]?.enabled ?? true)),
  };
}

export function syncAgyPluginToggles(next: {
  agyFastEnabled?: boolean;
  agyContextModeEnabled?: boolean;
  zcodeExecutorEnabled?: boolean;
}): void {
  try {
    mkdirSync(GEMINI_CONFIG_DIR, { recursive: true });
    const cfg = readJsonSafe(GEMINI_CONFIG_JSON);
    const plugins = (cfg.plugins && typeof cfg.plugins === "object" ? cfg.plugins : {}) as Record<
      string,
      Record<string, unknown>
    >;
    if (typeof next.agyFastEnabled === "boolean") {
      plugins["agy-fast"] = { ...(plugins["agy-fast"] ?? {}), enabled: next.agyFastEnabled };
    }
    if (typeof next.agyContextModeEnabled === "boolean") {
      plugins["context-mode"] = { ...(plugins["context-mode"] ?? {}), enabled: next.agyContextModeEnabled };
    }
    if (typeof next.zcodeExecutorEnabled === "boolean") {
      plugins["zcode-executor"] = { ...(plugins["zcode-executor"] ?? {}), enabled: next.zcodeExecutorEnabled };
    }
    cfg.plugins = plugins;
    writeFileSync(GEMINI_CONFIG_JSON, JSON.stringify(cfg, null, 2) + "\n", "utf8");
  } catch {
    // Non-fatal in containerized environments without ~/.gemini/config
  }
}

export function syncZcodeJevKey(jevApiKey: string | null): void {
  try {
    if (!existsSync(ZCODE_EXEC_CONFIG_JSON)) return;
    const cfg = readJsonSafe(ZCODE_EXEC_CONFIG_JSON);
    const review = (cfg.review && typeof cfg.review === "object" ? cfg.review : {}) as Record<string, unknown>;
    if (jevApiKey) {
      review.jev = {
        ...((review.jev && typeof review.jev === "object" ? review.jev : {}) as Record<string, unknown>),
        apiKey: jevApiKey,
        model: "jev-latest",
      };
    } else {
      delete review.jev;
    }
    cfg.review = review;
    writeFileSync(ZCODE_EXEC_CONFIG_JSON, JSON.stringify(cfg, null, 2) + "\n", "utf8");
  } catch {
    // Ignore when running inside Docker container
  }
}
