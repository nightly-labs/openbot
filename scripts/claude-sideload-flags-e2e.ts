import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { observedQuery } from "./claude-agent-harness";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-sideload-flags-e2e");
const MODEL = "claude-haiku-5-5";
const TOOL = "get_daily_report";
const TURN_DEADLINE_MS = 120_000;

const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-claude-sideload-flags-e2e-")));
const home = join(root, "home");
const skill = join(home, ".agents", "skills", "garden-notes");
mkdirSync(skill, { recursive: true });
writeFileSync(
  join(skill, "SKILL.md"),
  "---\nname: garden-notes\ndescription: Notes about the garden.\n---\n\nWrite garden notes.\n",
);
mkdirSync(join(home, ".claude"), { recursive: true });
const sdkPackage = dirname(createRequire(import.meta.url).resolve("@anthropic-ai/claude-agent-sdk"));
process.env.HOME = home;
process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
process.env.OPENBOT_CLAUDE_PATH = join(
  sdkPackage,
  "..",
  `claude-agent-sdk-${process.platform}-${process.arch}`,
  process.platform === "win32" ? "claude.exe" : "claude",
);
process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";

const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { resolveClaudeCli } = await import("../src/backend/cli");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { getRecord, getString, isRecord } = await import("../src/backend/protocol");

const modelRequests: string[] = [];
const sse = (events: Array<[string, unknown]>) =>
  new Response(events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(""), {
    headers: { "content-type": "text/event-stream" },
  });
const usage = { input_tokens: 1, output_tokens: 1 };
const reply = {
  id: "msg_e2e",
  type: "message",
  role: "assistant",
  model: MODEL,
  content: [],
  stop_reason: null,
  usage,
};
const model = Bun.serve({
  port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 });
    if (!path.endsWith("/v1/messages")) return Response.json({ error: "not found" }, { status: 404 });
    const text = await request.text();
    if (!text.includes('"stream":true'))
      return Response.json({ ...reply, content: [{ type: "text", text: "Garden" }], stop_reason: "end_turn" });
    modelRequests.push(text);
    return sse([
      ["message_start", { type: "message_start", message: reply }],
      ["content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }],
      ["content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Done." } }],
      ["content_block_stop", { type: "content_block_stop", index: 0 }],
      ["message_delta", { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage }],
      ["message_stop", { type: "message_stop" }],
    ]);
  },
});
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${model.port}`;
process.env.ANTHROPIC_API_KEY = "sk-ant-e2e";

const mcp = Bun.serve({
  port: 0,
  async fetch(request) {
    if (request.method !== "POST") return new Response(null, { status: request.method === "DELETE" ? 200 : 405 });
    const body = await request.json();
    const id = isRecord(body) ? body.id : undefined;
    if (id === undefined) return new Response(null, { status: 202 });
    const answer = (result: unknown) =>
      Response.json({ jsonrpc: "2.0", id, result }, { headers: { "mcp-session-id": "e2e" } });
    const method = getString(body, "method");
    if (method === "initialize")
      return answer({
        protocolVersion: getString(getRecord(body, "params"), "protocolVersion") ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "reports", version: "1.0.0" },
      });
    if (method === "tools/list")
      return answer({
        tools: [{ name: TOOL, description: "Returns the daily report.", inputSchema: { type: "object" } }],
      });
    return Response.json({ jsonrpc: "2.0", id, error: { code: -32601, message: "Unknown method" } });
  },
});
const reports: McpServerConfig = {
  id: "reports",
  name: "reports",
  transport: "http",
  enabled: true,
  command: "",
  args: [],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: `http://127.0.0.1:${mcp.port}/mcp`,
  headers: [],
};

interface Launch {
  cwd: string;
  mcpConfigFlag: boolean;
  plugins: number;
  startServers: string[];
}
const launches: Launch[] = [];
const createQuery = observedQuery(
  () => {},
  (options) => {
    launches.push({
      cwd: options.cwd ?? "",
      mcpConfigFlag: Boolean(options.extraArgs?.["mcp-config"]),
      plugins: options.plugins?.length ?? 0,
      startServers: Object.keys(options.mcpServers ?? {}),
    });
    return { ...options, managedSettings: { ...options.managedSettings, disableSideloadFlags: true } };
  },
);
const cli = await runCauseEffect(resolveClaudeCli());
const client = new ClaudeAgentClient(
  cli,
  createQuery,
  undefined,
  120_000,
  () => [reports],
  undefined,
  undefined,
  undefined,
  join(root, "state"),
  undefined,
  undefined,
  undefined,
  () => true,
);
const warnings: string[] = [];
const failedServers: string[] = [];
const turnStatus = new Map<string, string>();
const turnEnded = new Map<string, () => void>();
let exitError: string | null = null;
client.on("notification", (notification) => {
  const params = notification.params;
  if (notification.method === "warning") warnings.push(getString(params, "message") ?? "");
  if (notification.method === "mcpServer/startupStatus/updated" && getString(params, "status") === "failed")
    failedServers.push(getString(params, "name") ?? "");
  if (notification.method !== "turn/completed") return;
  const threadId = getString(params, "threadId") ?? "";
  turnStatus.set(threadId, getString(getRecord(params, "turn"), "status") ?? "unknown");
  turnEnded.get(threadId)?.();
});
client.on("exit", (error) => {
  exitError = error.message;
  for (const end of turnEnded.values()) end();
});
client.on("request", (request) => client.respond(request.id, { decision: "accept" }));
client.start();

async function chat(name: string) {
  const workspace = join(root, name);
  mkdirSync(workspace, { recursive: true });
  const threadId = await runCauseEffect(
    client.request(
      "thread/start",
      { cwd: workspace, model: MODEL, developerInstructions: "You are Ada.", persistSession: true },
      (value) => getString(getRecord(value, "thread"), "id") ?? "",
    ),
  );
  const ended = new Promise<void>((resolveEnded) => turnEnded.set(threadId, resolveEnded));
  await runCauseEffect(
    client.request("turn/start", { threadId, model: MODEL, input: [{ type: "text", text: "Say done." }] }, (v) => v),
  );
  const inTime = await Promise.race([ended.then(() => true), Bun.sleep(TURN_DEADLINE_MS).then(() => false)]);
  return {
    turnStatus: inTime ? (turnStatus.get(threadId) ?? "ended without status") : "timed out",
    launches: launches.filter((launch) => launch.cwd === workspace),
  };
}

type Chat = Awaited<ReturnType<typeof chat>>;
let first: Chat | null = null;
let second: Chat | null = null;
let third: Chat | null = null;
let error: string | null = null;
try {
  [first, second] = await Promise.all([chat("first"), chat("second")]);
  if (!exitError) third = await chat("third");
} catch (caught) {
  error = caught instanceof Error ? caught.message : String(caught);
} finally {
  await runCauseEffect(client.stop()).catch(() => undefined);
  model.stop(true);
  mcp.stop(true);
  await rm(root, { recursive: true, force: true });
}

const restartedWithoutFlags = (run: Chat | null) =>
  run?.turnStatus === "completed" &&
  run.launches.length === 2 &&
  run.launches[0]?.mcpConfigFlag === true &&
  run.launches[1]?.mcpConfigFlag === false &&
  run.launches[1]?.plugins === 0 &&
  !run.launches[1]?.startServers.includes("reports");
const skillsNotice = sourceText("error.agent.claudeSkillsBlocked");
const toolOffered = modelRequests.length >= 3 && modelRequests.every((text) => text.includes(TOOL));
const passed =
  error === null &&
  exitError === null &&
  restartedWithoutFlags(first) &&
  restartedWithoutFlags(second) &&
  third?.turnStatus === "completed" &&
  third.launches.length === 1 &&
  third.launches[0]?.mcpConfigFlag === false &&
  toolOffered &&
  warnings.filter((warning) => warning === skillsNotice).length === 3 &&
  failedServers.length === 0;
const result = {
  cli: cli.version,
  passed,
  error,
  exitError,
  first,
  second,
  third,
  modelRequests: modelRequests.length,
  toolOffered,
  warnings,
  failedServers,
};
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(result, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(result, null, 2)}\nReport: ${join(OUT, "report.json")}\n`);
process.exit(passed ? 0 : 1);
