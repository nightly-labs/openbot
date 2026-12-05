import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceTextValues } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpServerDrop } from "../src/backend/mcp-provider-shapes";
import { getRecord, getString } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, runTurn, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-refused-mcp-servers-e2e");

const DYNAMIC_TOOLS = [
  {
    type: "namespace",
    name: "openbot",
    description: "OpenBot tools",
    tools: [{ type: "function", name: "send_message", description: "Send a message", inputSchema: { type: "object" } }],
  },
];

const USER_SERVER: McpServerConfig = {
  id: "user-server",
  name: "user_server",
  transport: "stdio",
  enabled: true,
  command: "/bin/sh",
  args: ["-c", "sleep 120"],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: "",
  headers: [],
};

interface LogLine {
  event: "open" | "prompt";
  method?: string;
  servers?: number;
  sessionId?: string | null;
  refused?: boolean;
  toolsNote?: boolean;
}

interface Phase {
  opens: LogLine[];
  prompts: LogLine[];
  reply?: string;
  error?: string | null;
  startError?: string;
}

interface Report {
  passed: boolean;
  phases: Record<string, Phase>;
  drops?: McpServerDrop[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-refused-mcp-e2e-"));
const report: Report = { passed: false, phases: {} };
const clients: AgentClient[] = [];
const drops: McpServerDrop[] = [];
const workspace = join(root, "workspace");

async function agentClient(
  name: string,
  http: "false" | "omit",
  error: "refusal" | "other" = "refusal",
): Promise<{ client: AgentClient; log: string }> {
  const executable = join(root, name, "fake-acp-agent");
  const log = join(root, name, "requests.jsonl");
  await installFakeAgent(executable, "refused-mcp", { FAKE_HTTP: http, FAKE_ERROR: error, FAKE_LOG: log });
  const store = new CustomAgentStore({ path: join(root, name, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(store.save({ id: name, name, command: executable, args: [], env: [], usagePrompt: null }));
  const driver = requireProviderDriver("acp");
  const context = {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => [USER_SERVER],
    reportMcpDrops: (_provider: string, dropped: readonly McpServerDrop[]) => drops.push(...dropped),
    customAgents: () => store.configs(),
  };
  const cli = await runCauseEffect(driver.resolveCli());
  const client = driver.createClient(cli, 20_000, context, undefined);
  clients.push(client);
  client.start();
  return { client, log };
}

async function openThread(
  client: AgentClient,
  method: "thread/start" | "thread/resume",
  params: { model: string; threadId?: string },
): Promise<string> {
  const response = await runCauseEffect(
    client.request(
      method,
      { cwd: workspace, dynamicTools: DYNAMIC_TOOLS, developerInstructions: "Answer briefly.", ...params },
      (value) => value,
    ),
  );
  const id = getString(getRecord(response, "thread"), "id");
  assert.ok(id, `${method} answers a thread id.`);
  return id;
}

function fromFirstRefusal(opens: readonly LogLine[]): LogLine[] {
  const first = opens.findIndex((line) => line.refused);
  return first < 0 ? [...opens] : opens.slice(first);
}

async function phase(log: string, seen: number, run: () => Promise<Partial<Phase>>): Promise<[Phase, number]> {
  const result = await run();
  const lines = await readJsonl<LogLine>(log);
  const fresh = lines.slice(seen);
  return [
    {
      ...result,
      opens: fresh.filter((line) => line.event === "open"),
      prompts: fresh.filter((line) => line.event === "prompt"),
    },
    lines.length,
  ];
}

try {
  await mkdir(workspace, { recursive: true });
  const first = await agentClient("refused", "false");
  const model = "refused/default";
  let threadId = "";
  const [started, afterStart] = await phase(first.log, 0, async () => {
    threadId = await openThread(first.client, "thread/start", { model });
    const turn = await runTurn(first.client, threadId, { model, text: "Reply with OK only." });
    return { reply: turn.reply, error: turn.error };
  });
  report.phases.started = started;
  assert.deepEqual(
    fromFirstRefusal(started.opens).map((line) => [line.method, line.servers !== 0, line.refused]),
    [
      ["session/new", true, true],
      ["session/new", false, false],
    ],
    "The agent refuses the servers once, and the session opens again without them.",
  );
  assert.equal(started.error, null, "The turn has no error.");
  assert.equal(started.reply, "OK", "The agent answers.");
  assert.deepEqual(
    started.prompts.map((line) => line.toolsNote),
    [true],
    "The instructions tell the model that it has no OpenBot tools.",
  );

  const [second, afterSecond] = await phase(first.log, afterStart, async () => {
    const other = await openThread(first.client, "thread/start", { model });
    const turn = await runTurn(first.client, other, { model, text: "Reply with OK only." });
    return { reply: turn.reply, error: turn.error };
  });
  report.phases.second = second;
  assert.ok(
    second.opens.some((line) => line.method === "session/new"),
    "The second chat opens a session.",
  );
  assert.ok(
    second.opens.every((line) => line.servers === 0 && !line.refused),
    "The same agent process gets no servers again, with no refused request first.",
  );
  assert.equal(second.reply, "OK", "The second chat answers.");

  const restarted = await agentClient("refused", "false");
  const [resumed] = await phase(restarted.log, afterSecond, async () => {
    const id = await openThread(restarted.client, "thread/resume", { threadId, model });
    assert.equal(id, threadId, "The resumed thread keeps its id.");
    const turn = await runTurn(restarted.client, id, { model, text: "Reply with OK only." });
    return { reply: turn.reply, error: turn.error };
  });
  report.phases.resumed = resumed;
  assert.deepEqual(
    fromFirstRefusal(resumed.opens).map((line) => [line.method, line.servers !== 0, line.sessionId]),
    [
      ["session/resume", true, started.prompts[0]?.sessionId],
      ["session/resume", false, started.prompts[0]?.sessionId],
    ],
    "A resume after a restart opens the same session again without the servers.",
  );
  assert.equal(resumed.error, null, "The resumed turn has no error.");
  assert.equal(resumed.reply, "OK", "The resumed chat answers.");

  const unchanged = await agentClient("unchanged", "omit");
  const [control] = await phase(unchanged.log, 0, async () => {
    const failed = await openThread(unchanged.client, "thread/start", { model: "unchanged/default" }).then(
      () => null,
      (error: unknown) => String(error),
    );
    assert.ok(failed, "An agent that does not say that it refuses HTTP servers keeps the error.");
    return { startError: failed };
  });
  report.phases.control = control;
  assert.deepEqual(
    fromFirstRefusal(control.opens).map((line) => [line.method, line.servers !== 0]),
    [["session/new", true]],
    "OpenBot does not open the session again for an agent that does not report http: false.",
  );

  const otherError = await agentClient("other", "false", "other");
  const [other] = await phase(otherError.log, 0, async () => {
    const failed = await openThread(otherError.client, "thread/start", { model: "other/default" }).then(
      () => null,
      (error: unknown) => String(error),
    );
    assert.ok(failed, "An error that does not name MCP servers stays an error.");
    return { startError: failed };
  });
  report.phases.other = other;
  assert.deepEqual(
    fromFirstRefusal(other.opens).map((line) => [line.method, line.servers !== 0]),
    [["session/new", true]],
    "OpenBot does not open the session again for an error that is not a refusal of MCP servers.",
  );

  report.drops = drops;
  const refusedDrops = drops.filter((drop) => drop.name === "OpenBot");
  assert.ok(refusedDrops.length > 0, "The user is told that the agent works without OpenBot's tools.");
  for (const drop of refusedDrops) {
    assert.equal(drop.reason, "failed_in_provider");
    assert.ok(
      sourceTextValues(drop.detail, "error.provider.acpRefusesOpenBotTools"),
      "The note uses the catalog text.",
    );
  }

  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
