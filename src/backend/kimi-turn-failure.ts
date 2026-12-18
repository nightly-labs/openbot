import { constants } from "node:fs";
import { lstat, open, opendir } from "node:fs/promises";
import { join } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { httpStatusCause } from "@openbot/telemetry";
import { Effect, Option, Schema } from "effect";
import { kimiCodeHomeDirectory, kimiHomeDirectory } from "./process-confinement";

const LOG_TAIL_BYTES = 128 * 1024;
const MAX_WORKSPACES = 128;
const CLI_SESSION = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const CODE_SESSION = /^(?:ses|session)_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const PROMPT = /^INFO +\| kimi_cli\.acp\.server:prompt:\d+ \| +- Received prompt request for session: ([a-f0-9-]+)$/u;
const API_ERROR =
  /^ERROR +\| kimi_cli\.soul\.kimisoul:_agent_loop:\d+ \| ([a-f0-9-]+) - Agent step \d+ failed: APIStatusError: Error code: ([45]\d\d)\b/u;

class KimiLogReadFailed extends Schema.TaggedError<KimiLogReadFailed>()("KimiLogReadFailed", {}) {}

async function readTail(path: string) {
  if (!(await lstat(path)).isFile()) return null;
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = await file.stat();
    if (!info.isFile() || !info.size) return null;
    const length = Math.min(LOG_TAIL_BYTES, info.size);
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await file.read(buffer, 0, length, info.size - length);
    if (bytesRead !== length) return null;
    const lines = buffer.toString("utf8").split(/\r?\n/u);
    if (length < info.size) lines.shift();
    return lines;
  } finally {
    await file.close();
  }
}

async function cliStatus(home: string, session: string, sentAt: number) {
  const folder = join(home, "logs");
  if (!(await lstat(folder)).isDirectory()) return null;
  const lines = await readTail(join(folder, "kimi.log"));
  if (!lines) return null;
  let failure: { time: number; status: number } | null = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line?.slice(23, 26) !== " | " || !line.includes(session)) continue;
    const event = line.slice(26);
    const time = Date.parse(line.slice(0, 23).replace(" ", "T"));
    if (PROMPT.exec(event)?.[1] === session)
      return failure && time >= sentAt && time <= failure.time ? failure.status : null;
    const match = API_ERROR.exec(event);
    if (!failure && match?.[1] === session && time >= sentAt && time <= Date.now())
      failure = { time, status: Number(match[2]) };
  }
  return null;
}

const failedEvent = {
  agentId: Schema.Literal("main"),
  reason: Schema.Literal("failed"),
  time: Schema.Int,
};
const decodeCompleted = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      ...failedEvent,
      type: Schema.Literal("prompt.completed"),
    }),
  ),
);
const apiFailure = Schema.Struct({
  name: Schema.Literals(["APIStatusError", "APIProviderRateLimitError"]),
  details: Schema.Struct({ statusCode: Schema.Int }),
});
const decodeEnded = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      ...failedEvent,
      type: Schema.Literal("turn.ended"),
      error: Schema.Union([
        apiFailure,
        Schema.Struct({ code: Schema.Literal("compaction.failed"), cause: apiFailure }),
      ]),
    }),
  ),
);

async function codeStatus(home: string, session: string, sentAt: number, signal: AbortSignal) {
  const root = join(home, "sessions");
  if (!(await lstat(root)).isDirectory()) return null;
  let checked = 0;
  for await (const entry of await opendir(root)) {
    if (signal.aborted || ++checked > MAX_WORKSPACES) return null;
    if (!entry.isDirectory() || !/^wd_[a-z0-9._-]{1,40}_[a-f0-9]{12}$/u.test(entry.name)) continue;
    const directory = join(root, entry.name, session);
    const info = await lstat(directory).catch(() => null);
    if (!info?.isDirectory()) continue;
    const agents = join(directory, "agents");
    const main = join(agents, "main");
    if (!(await lstat(agents)).isDirectory() || !(await lstat(main)).isDirectory()) return null;
    const lines = await readTail(join(main, "wire.jsonl"));
    if (!lines) return null;
    if (lines.at(-1) === "") lines.pop();
    const completed = Option.getOrNull(decodeCompleted(lines.at(-1)));
    if (!completed || completed.time < sentAt || completed.time > Date.now()) return null;
    const ended = Option.getOrNull(decodeEnded(lines.at(-2)));
    if (!ended || ended.time < sentAt || ended.time > completed.time) return null;
    const api = "cause" in ended.error ? ended.error.cause : ended.error;
    return api.details.statusCode;
  }
  return null;
}

export const kimiTurnFailure = Effect.fn("Kimi.turnFailure")(function* (
  env: NodeJS.ProcessEnv,
  legacy: boolean,
  session: string,
  sentAt: number,
  requestCode?: number,
) {
  if (legacy) {
    if (requestCode !== undefined || !CLI_SESSION.test(session)) return null;
  } else if (
    !CODE_SESSION.test(session) ||
    (requestCode !== undefined && requestCode !== -32000 && requestCode !== -32603)
  )
    return null;
  const status = yield* Effect.tryPromise({
    try: (signal) =>
      legacy
        ? cliStatus(kimiHomeDirectory(env), session, sentAt)
        : codeStatus(kimiCodeHomeDirectory(env), session, sentAt, signal),
    catch: () => new KimiLogReadFailed(),
  }).pipe(
    Effect.timeoutOption(1_000),
    Effect.map(Option.getOrNull),
    Effect.orElseSucceed(() => null),
  );
  if (status === null || status < 400 || status > 599) return null;
  const causeCode = httpStatusCause(status);
  if (!causeCode) return null;
  const detail = `HTTP ${status}`;
  switch (causeCode) {
    case "authentication":
      return { causeCode, message: sourceText("error.provider.kimiSignIn") };
    case "permission":
      return { causeCode, message: sourceText("error.provider.kimiAccessDenied") };
    case "rate_limit":
      return { causeCode, message: sourceText("error.provider.opencodeRateLimited", { detail }) };
    case "billing":
      return { causeCode, message: sourceText("error.provider.opencodeBilling", { detail }) };
    case "provider_unavailable":
      return { causeCode, message: sourceText("error.provider.opencodeProviderFailed", { detail }) };
    case "timeout":
      return { causeCode, message: sourceText("error.provider.acpSettingsTimedOut", { provider: "Kimi" }) };
    case "context_too_long":
      return { causeCode, message: sourceText("error.workflow.inputTooLong") };
    case "invalid_request":
      return { causeCode, message: sourceText("error.provider.kimiRejectedRequest", { status }) };
    default:
      return { causeCode, message: sourceText("error.provider.modelServiceRefusedReason", { reason: detail }) };
  }
});
