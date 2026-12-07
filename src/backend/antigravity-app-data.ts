import { constants, existsSync } from "node:fs";
import { cp, lstat, mkdir, readdir, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join, relative, sep } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";

const logger = createOpenBotLogger("antigravity-app-data");

const SHARED_APP_DATA = "antigravity-acp";

const OWN_APP_DATA = "openbot-acp";

const STAGING_PREFIX = `${OWN_APP_DATA}.copying-`;

const UNCOPIED_FOLDERS = new Set(["log", "crashes"]);

const chosenAppData = new Map<string, string>();

const pendingChoices = new Map<string, Promise<void>>();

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

export const prepareOwnAntigravityAppData = Effect.fn("AntigravityAppData.prepare")(function* (env: Environment) {
  if (env.GEMINI_HOME?.trim()) return;
  const home = antigravityGeminiHome(env);
  if (chosenAppData.has(home)) return;
  const pending = pendingChoices.get(home) ?? chooseAppData(home);
  pendingChoices.set(home, pending);
  yield* Effect.promise(() => pending);
});

async function chooseAppData(home: string): Promise<void> {
  chosenAppData.set(home, (await useOwnAppData(home)) ? OWN_APP_DATA : SHARED_APP_DATA);
}

async function useOwnAppData(home: string): Promise<boolean> {
  const own = join(home, OWN_APP_DATA);
  if (existsSync(own)) return true;
  const shared = join(home, SHARED_APP_DATA);
  const staging = join(home, `${STAGING_PREFIX}${process.pid}`);
  try {
    if (!existsSync(shared)) {
      await mkdir(own, { recursive: true, mode: 0o700 });
      return true;
    }
    await removeAbandonedCopies(home);
    await cp(shared, staging, {
      recursive: true,
      mode: constants.COPYFILE_FICLONE,
      verbatimSymlinks: true,
      filter: (source) => copies(shared, source),
    });
    await rename(staging, own);
    return true;
  } catch (error) {
    await removeQuietly(staging);
    if (existsSync(own)) return true;
    logger.warn("OpenBot could not copy the Gemini sign-in to its own folder, so it keeps the shared folder.", {
      code: error instanceof Error && "code" in error ? String(error.code) : null,
    });
    return false;
  }
}

async function copies(shared: string, source: string): Promise<boolean> {
  if (UNCOPIED_FOLDERS.has(relative(shared, source).split(sep)[0] ?? "")) return false;
  const entry = await lstat(source);
  return entry.isFile() || entry.isDirectory() || entry.isSymbolicLink();
}

async function removeAbandonedCopies(home: string): Promise<void> {
  for (const name of await readdir(home)) {
    if (!name.startsWith(STAGING_PREFIX)) continue;
    const pid = Number(name.slice(STAGING_PREFIX.length));
    if (pid === process.pid || !Number.isInteger(pid) || processRuns(pid)) continue;
    await removeQuietly(join(home, name));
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

async function removeQuietly(folder: string): Promise<void> {
  await rm(folder, { recursive: true, force: true }).catch(() => undefined);
}
