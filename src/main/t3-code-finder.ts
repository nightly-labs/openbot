import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { decodeT3CodeRuntime, type T3CodeRuntime } from "@openbot/contracts/team-protocol/t3-code-v1";
import { Effect, Option, Schema } from "effect";

const RUNTIME_FILE_LENGTH = 16_384;
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(["127.0.0.1", "localhost", "[::1]"]);

const ServerRuntime = Schema.Struct({
  pid: Schema.Int,
  origin: Schema.String,
  serverVersion: Schema.optional(Schema.NullOr(Schema.String)),
});
const decodeServerRuntime = Schema.decodeUnknownOption(Schema.fromJsonString(ServerRuntime));

export function t3CodeHome(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  return env.T3CODE_HOME?.trim() || join(home, ".t3");
}

function isRunning(pid: number): boolean {
  if (pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "EPERM";
  }
}

function loopbackOrigin(origin: string): URL | null {
  if (!URL.canParse(origin)) return null;
  const url = new URL(origin);
  return (url.protocol === "http:" || url.protocol === "https:") && LOOPBACK_HOSTS.has(url.hostname) ? url : null;
}

function runtimeOrNull(value: { mcpUrl: string; version: string | null }): T3CodeRuntime | null {
  try {
    return decodeT3CodeRuntime(value);
  } catch {
    return null;
  }
}

export const findT3Code = Effect.fn("T3Code.find")(function* (home: string = t3CodeHome()) {
  const text = yield* Effect.tryPromise(() => readFile(join(home, "userdata", "server-runtime.json"), "utf8")).pipe(
    Effect.orElseSucceed(() => null),
  );
  if (text === null || text.length > RUNTIME_FILE_LENGTH) return null;
  const runtime = Option.getOrNull(decodeServerRuntime(text));
  if (!runtime || !isRunning(runtime.pid)) return null;
  const origin = loopbackOrigin(runtime.origin);
  if (!origin) return null;
  return runtimeOrNull({ mcpUrl: new URL("/mcp", origin).href, version: runtime.serverVersion ?? null });
});
