import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { type AppServerNotification, getArray, getRecord, getString, isRecord } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-clear-session-resume-e2e");
const MODEL = defaultProviderModel("claude");
const TURN_DEADLINE_MS = 120_000;
const root = await mkdtemp(join(tmpdir(), "openbot-claude-clear-session-"));
const home = join(root, "home");
const workspace = join(root, "workspace");
const providerState = join(root, "provider-state");
mkdirSync(workspace, { recursive: true });

const requests: string[][] = [];
const userTexts = (body: unknown): string[] =>
  getArray(body, "messages")
    .filter((message) => getString(message, "role") === "user")
    .flatMap((message) => {
      const content = isRecord(message) ? message.content : undefined;
      if (typeof content === "string") return [content];
      return getArray(message, "content").flatMap((part) =>
        getString(part, "type") === "text" ? [getString(part, "text") ?? ""] : [],
      );
    });
const markers = (texts: string[]) => texts.flatMap((text) => text.match(/E2E-[A-Z-]+/g) ?? []);
const event = <Data extends object>(type: string, data: Data) =>
  `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
const stream = (text: string) =>
  [
    event("message_start", {
      message: {
        id: `msg_${requests.length}`,
        type: "message",
        role: "assistant",
        model: MODEL,
        content: [],
        stop_reason: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    }),
    event("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
    event("content_block_delta", { index: 0, delta: { type: "text_delta", text } }),
    event("content_block_stop", { index: 0 }),
    event("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } }),
    event("message_stop", {}),
  ].join("");
const api = createServer((request, response) => {
  let raw = "";
  request.on("data", (chunk) => {
    raw += chunk;
  });
  request.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    if (body.stream !== true) {
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          id: "msg_check",
          type: "message",
          role: "assistant",
          model: MODEL,
          content: [{ type: "text", text: "ok" }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      );
      return;
    }
    const seen = markers(userTexts(body));
    if (seen.length > 0) requests.push(seen);
    response.setHeader("content-type", "text/event-stream");
    response.end(stream("Done."));
  });
});
await new Promise<void>((done) => api.listen(0, "127.0.0.1", done));

process.env.HOME = home;
process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
process.env.OPENBOT_CLAUDE_PATH = process.env.OPENBOT_E2E_CLAUDE_CLI ?? join(homedir(), ".local", "bin", "claude");
const address = api.address();
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
process.env.ANTHROPIC_API_KEY = "sk-ant-e2e";
process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";
mkdirSync(process.env.CLAUDE_CONFIG_DIR, { recursive: true });

const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { resolveClaudeCli } = await import("../src/backend/cli");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const cli = await runCauseEffect(resolveClaudeCli());
const threadConfig = { cwd: workspace, model: MODEL, developerInstructions: "You are Ada.", persistSession: true };

function makeClient() {
  const client = new ClaudeAgentClient(
    cli,
    undefined,
    undefined,
    60_000,
    undefined,
    undefined,
    undefined,
    undefined,
    providerState,
  );
  const waiting = new Map<string, () => void>();
  client.on("notification", (notification: AppServerNotification) => {
    if (notification.method !== "turn/completed") return;
    const threadId = getString(notification.params, "threadId") ?? "";
    waiting.get(threadId)?.();
    waiting.delete(threadId);
  });
  client.on("request", (request) => client.respond(request.id, { decision: "accept" }));
  client.start();
  const turn = async (threadId: string, text: string) => {
    const ended = new Promise<boolean>((done) => {
      waiting.set(threadId, () => done(true));
      setTimeout(() => done(false), TURN_DEADLINE_MS).unref();
    });
    await runCauseEffect(
      client.request("turn/start", { threadId, model: MODEL, input: [{ type: "text", text }] }, (value) => value),
    );
    if (!(await ended)) throw new Error(`The turn "${text}" did not end in ${TURN_DEADLINE_MS} ms.`);
  };
  return { client, turn };
}

const lastRequest = (marker: string) => [...requests].reverse().find((seen) => seen.includes(marker)) ?? [];
const historyMarkers = async (client: InstanceType<typeof ClaudeAgentClient>, threadId: string) => {
  const found: string[] = [];
  await runCauseEffect(
    client.readHistory({ threadId, cwd: workspace, items: "full" }, (fragment) =>
      Effect.sync(() => {
        found.push(...markers([JSON.stringify(fragment.items)]));
        return true;
      }),
    ),
  );
  return [...new Set(found)].sort();
};

let error: string | null = null;
let threadId = "";
let afterIdleRelease: string[] = [];
let afterRestart: string[] = [];
let history: string[] = [];
let savedSessions: unknown = null;
let transcripts: string[] = [];
try {
  const first = makeClient();
  threadId = await runCauseEffect(
    first.client.request("thread/start", threadConfig, (value) => getString(getRecord(value, "thread"), "id") ?? ""),
  );
  await first.turn(threadId, "E2E-BEFORE-CLEAR start the report");
  await first.turn(threadId, "/clear");
  await first.turn(threadId, "E2E-AFTER-CLEAR ask Ben for the numbers");
  await runCauseEffect(first.client.releaseIdleThreads());
  await first.turn(threadId, "E2E-IDLE-PROGRESS what is in progress?");
  afterIdleRelease = lastRequest("E2E-IDLE-PROGRESS");
  await runCauseEffect(first.client.stop());

  const second = makeClient();
  await runCauseEffect(second.client.request("thread/resume", { threadId, ...threadConfig }, (value) => value));
  await second.turn(threadId, "E2E-RESTART-PROGRESS what is in progress now?");
  afterRestart = lastRequest("E2E-RESTART-PROGRESS");
  history = await historyMarkers(second.client, threadId);
  await runCauseEffect(second.client.stop());
  savedSessions = JSON.parse(await readFile(join(providerState, "claude-sessions", `${threadId}.json`), "utf8"));
  const projects = join(home, ".claude", "projects");
  for (const directory of await readdir(projects))
    transcripts.push(...(await readdir(join(projects, directory))).filter((name) => name.endsWith(".jsonl")));
  transcripts = transcripts.sort();
} catch (caught) {
  error = caught instanceof Error ? (caught.stack ?? caught.message) : String(caught);
}

const passed =
  error === null &&
  afterIdleRelease.includes("E2E-AFTER-CLEAR") &&
  !afterIdleRelease.includes("E2E-BEFORE-CLEAR") &&
  afterRestart.includes("E2E-AFTER-CLEAR") &&
  afterRestart.includes("E2E-IDLE-PROGRESS") &&
  !afterRestart.includes("E2E-BEFORE-CLEAR") &&
  ["E2E-AFTER-CLEAR", "E2E-BEFORE-CLEAR", "E2E-RESTART-PROGRESS"].every((marker) => history.includes(marker));
const result = {
  cli: cli.version,
  passed,
  threadId,
  afterIdleRelease,
  afterRestart,
  history,
  savedSessions,
  transcripts,
  requests,
  error,
};
api.close();
await rm(root, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(result, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(result, null, 2)}\nReport: ${join(OUT, "report.json")}\n`);
process.exit(passed ? 0 : 1);
