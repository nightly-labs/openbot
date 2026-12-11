import { mkdir, readFile, rmdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect, Schedule } from "effect";
import { isMissingFileError } from "./file-errors";
import { providerCall, providerSync } from "./provider-client-effects";

const CHILD_EXTENSIONS = "defaultSubagentOnlyExtensions";
const LOCK_RETRIES = 9;
const LOCK_RETRY_MS = 20;
const STALE_LOCK_MS = 10_000;
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

async function readSettings(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (isMissingFileError(error)) return null;
    throw error;
  }
}

async function takeLock(lock: string): Promise<void> {
  const held = await stat(lock).catch(() => null);
  if (held && Date.now() - held.mtimeMs > STALE_LOCK_MS) await rmdir(lock).catch(() => undefined);
  await mkdir(lock);
}

function withoutKey(record: DynamicRecord, key: string): DynamicRecord {
  return Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));
}

function parseSettings(text: string | null): DynamicRecord {
  if (text === null) return {};
  const settings = JSON.parse(text.startsWith(BYTE_ORDER_MARK) ? text.slice(1) : text);
  if (!isDynamicRecord(settings)) throw new Error("Pi settings are not a JSON object.");
  return settings;
}

function settingsWithExtension(text: string | null, extension: string, listed: boolean): string | null {
  const settings = parseSettings(text);
  const subagents = settings.subagents ?? {};
  if (!isDynamicRecord(subagents)) throw new Error("Pi subagent settings are not a JSON object.");
  const current = subagents[CHILD_EXTENSIONS] ?? [];
  if (!Array.isArray(current) || !current.every(isString))
    throw new Error("Pi subagent child extensions are not a list of paths.");
  if (current.includes(extension) === listed) return null;
  const extensions = listed ? [...current, extension] : current.filter((item) => item !== extension);
  const nextSubagents =
    extensions.length > 0 ? { ...subagents, [CHILD_EXTENSIONS]: extensions } : withoutKey(subagents, CHILD_EXTENSIONS);
  const next =
    Object.keys(nextSubagents).length > 0
      ? { ...settings, subagents: nextSubagents }
      : withoutKey(settings, "subagents");
  return JSON.stringify(next, null, 2);
}

export const setPiSubagentChildExtension = Effect.fn("PiSubagentSettings.setChildExtension")(function* (
  agentDirectory: string,
  extension: string,
  listed: boolean,
) {
  const path = join(agentDirectory, "settings.json");
  const lock = `${path}.lock`;
  const unchanged = yield* providerCall(() => readSettings(path)).pipe(
    Effect.flatMap((text) => providerSync(() => settingsWithExtension(text, extension, listed) === null)),
  );
  if (unchanged) return;
  yield* providerCall(() => mkdir(agentDirectory, { recursive: true }));
  yield* Effect.acquireUseRelease(
    providerCall(() => takeLock(lock)).pipe(
      Effect.retry({ times: LOCK_RETRIES, schedule: Schedule.spaced(LOCK_RETRY_MS) }),
    ),
    () =>
      Effect.gen(function* () {
        const text = yield* providerCall(() => readSettings(path));
        const next = yield* providerSync(() => settingsWithExtension(text, extension, listed));
        if (next !== null) yield* providerCall(() => writeFile(path, next, "utf8"));
      }),
    () => providerCall(() => rmdir(lock)).pipe(Effect.ignore),
  );
});
