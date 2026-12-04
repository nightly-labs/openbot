import { constants, cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, sep } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("antigravity-app-data");

const SHARED_APP_DATA = "antigravity-acp";

const OWN_APP_DATA = "openbot-acp";

const UNCOPIED_FOLDERS = new Set(["log", "crashes"]);

const preparedHomes = new Set<string>();

type Environment = Readonly<Record<string, string | undefined>>;

export function antigravityGeminiHome(env: Environment): string {
  return env.GEMINI_HOME?.trim() || join(homedir(), ".gemini");
}

export function antigravityAppDataName(env: Environment) {
  if (env.GEMINI_HOME?.trim()) return SHARED_APP_DATA;
  return existsSync(join(antigravityGeminiHome(env), OWN_APP_DATA)) ? OWN_APP_DATA : SHARED_APP_DATA;
}

export function antigravityAppDataDir(env: Environment): string {
  return join(antigravityGeminiHome(env), antigravityAppDataName(env));
}

export function prepareOwnAntigravityAppData(env: Environment): void {
  if (env.GEMINI_HOME?.trim()) return;
  const home = antigravityGeminiHome(env);
  if (preparedHomes.has(home)) return;
  preparedHomes.add(home);
  const own = join(home, OWN_APP_DATA);
  if (existsSync(own)) return;
  const shared = join(home, SHARED_APP_DATA);
  const staging = `${own}.copying`;
  try {
    if (!existsSync(shared)) {
      mkdirSync(own, { recursive: true, mode: 0o700 });
      return;
    }
    rmSync(staging, { recursive: true, force: true });
    cpSync(shared, staging, {
      recursive: true,
      mode: constants.COPYFILE_FICLONE,
      verbatimSymlinks: true,
      filter: (source) => !UNCOPIED_FOLDERS.has(relative(shared, source).split(sep)[0] ?? ""),
    });
    renameSync(staging, own);
  } catch (error) {
    removeQuietly(staging);
    logger.warn("OpenBot could not copy the Gemini sign-in to its own folder, so it keeps the shared folder.", {
      code: error instanceof Error && "code" in error ? String(error.code) : null,
    });
  }
}

function removeQuietly(folder: string): void {
  try {
    rmSync(folder, { recursive: true, force: true });
  } catch {}
}
