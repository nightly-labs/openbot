import { constants, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, sep } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("antigravity-app-data");

const SHARED_APP_DATA = "antigravity-acp";

const OWN_APP_DATA = "openbot-acp";

const STAGING_PREFIX = `${OWN_APP_DATA}.copying-`;

const UNCOPIED_FOLDERS = new Set(["log", "crashes"]);

const chosenAppData = new Map<string, string>();

type Environment = Readonly<Record<string, string | undefined>>;

export function antigravityGeminiHome(env: Environment): string {
  return env.GEMINI_HOME?.trim() || join(homedir(), ".gemini");
}

export function antigravityAppDataName(env: Environment): string {
  if (env.GEMINI_HOME?.trim()) return SHARED_APP_DATA;
  const home = antigravityGeminiHome(env);
  return chosenAppData.get(home) ?? (existsSync(join(home, OWN_APP_DATA)) ? OWN_APP_DATA : SHARED_APP_DATA);
}

export function antigravityAppDataDir(env: Environment): string {
  return join(antigravityGeminiHome(env), antigravityAppDataName(env));
}

export function prepareOwnAntigravityAppData(env: Environment): void {
  if (env.GEMINI_HOME?.trim()) return;
  const home = antigravityGeminiHome(env);
  if (chosenAppData.has(home)) return;
  chosenAppData.set(home, useOwnAppData(home) ? OWN_APP_DATA : SHARED_APP_DATA);
}

function useOwnAppData(home: string): boolean {
  const own = join(home, OWN_APP_DATA);
  if (existsSync(own)) return true;
  const shared = join(home, SHARED_APP_DATA);
  const staging = join(home, `${STAGING_PREFIX}${process.pid}`);
  try {
    if (!existsSync(shared)) {
      mkdirSync(own, { recursive: true, mode: 0o700 });
      return true;
    }
    removeAbandonedCopies(home);
    cpSync(shared, staging, {
      recursive: true,
      mode: constants.COPYFILE_FICLONE,
      verbatimSymlinks: true,
      filter: (source) => copies(shared, source),
    });
    renameSync(staging, own);
    return true;
  } catch (error) {
    removeQuietly(staging);
    if (existsSync(own)) return true;
    logger.warn("OpenBot could not copy the Gemini sign-in to its own folder, so it keeps the shared folder.", {
      code: error instanceof Error && "code" in error ? String(error.code) : null,
    });
    return false;
  }
}

function copies(shared: string, source: string): boolean {
  if (UNCOPIED_FOLDERS.has(relative(shared, source).split(sep)[0] ?? "")) return false;
  const entry = lstatSync(source);
  return entry.isFile() || entry.isDirectory() || entry.isSymbolicLink();
}

function removeAbandonedCopies(home: string): void {
  for (const name of readdirSync(home)) {
    if (!name.startsWith(STAGING_PREFIX)) continue;
    const pid = Number(name.slice(STAGING_PREFIX.length));
    if (pid === process.pid || !Number.isInteger(pid) || processRuns(pid)) continue;
    removeQuietly(join(home, name));
  }
}

function processRuns(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "EPERM";
  }
}

function removeQuietly(folder: string): void {
  try {
    rmSync(folder, { recursive: true, force: true });
  } catch {}
}
