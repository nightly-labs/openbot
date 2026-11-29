import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import { visibleDynamicTools } from "../src/backend/agent/tool-catalog";
import type { AgentClient } from "../src/backend/agent-client";
import { resolveOpencodeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse, getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { runTurn, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-opencode-instructions-e2e");
const AGENT_ID = "my-opencode";
const EXECUTE_RULE = 'run each other tool as tools.openbot.tool_call({ name: "openbot.create_agent"';
const OWN_TOOLS_RULE = "Call OpenCode's own tools, such as websearch and shell, directly, never inside execute.";
const CALL = 'return await tools.openbot.tool_call({ name: "openbot.list_mcp_servers", arguments: {} })';

interface Report {
  passed: boolean;
  openCodeVersion?: string;
  command?: string;
  model?: string;
  openCodeExecute?: boolean;
  promptHasExecuteRule?: boolean;
  promptHasOwnToolsRule?: boolean;
  toolCalls: string[];
  toolResults: string[];
  turn?: { reply: string; error: string | null; status: string | null };
  error?: string;
}

const report: Report = { passed: false, toolCalls: [], toolResults: [] };
const captured: { firstPrompt: string | null } = { firstPrompt: null };

function messageText(message: unknown): string {
  const content = isRecord(message) ? message.content : undefined;
  return typeof content === "string" ? content : JSON.stringify(content ?? "");
}

interface ChatRequest {
  texts: string[];
  lastRole: string | null;
  tools: string[];
}

async function readChatRequest(request: IncomingMessage): Promise<ChatRequest> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString("utf8");
  const body = text ? JSON.parse(text) : null;
  const messages = getArray(body, "messages");
  return {
    texts: messages.map(messageText),
    lastRole: getString(messages.at(-1), "role"),
    tools: getArray(body, "tools").flatMap((tool) => getString(getRecord(tool, "function"), "name") ?? []),
  };
}

function sse(response: ServerResponse, delta: unknown, finish: string): void {
  const chunk = (value: unknown, reason: string | null) =>
    `data: ${JSON.stringify({ id: "e2e", object: "chat.completion.chunk", created: 0, model: "agent-model", choices: [{ index: 0, delta: value, finish_reason: reason }] })}\n\n`;
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  response.write(chunk(delta, null));
  response.write(chunk({}, finish));
  response.end("data: [DONE]\n\n");
}

const model = createServer((request, response) => {
  void (async () => {
    if (request.url?.endsWith("/models")) {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ object: "list", data: [{ id: "agent-model", object: "model" }] }));
      return;
    }
    const { texts, lastRole, tools } = await readChatRequest(request);
    if (!tools.includes("execute")) {
      sse(response, { role: "assistant", content: "Title" }, "stop");
      return;
    }
    if (lastRole === "tool") {
      report.toolResults.push(texts.at(-1) ?? "");
      sse(response, { role: "assistant", content: "done" }, "stop");
      return;
    }
    captured.firstPrompt ??= texts.join("\n");
    sse(
      response,
      {
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id: "call_1",
            type: "function",
            function: { name: "execute", arguments: JSON.stringify({ code: CALL }) },
          },
        ],
      },
      "tool_calls",
    );
  })();
});

const root = await mkdtemp(join(tmpdir(), "openbot-custom-opencode-instructions-e2e-"));
const clients: AgentClient[] = [];
try {
  await new Promise<void>((listening) => model.listen(0, "127.0.0.1", listening));
  const address = model.address();
  if (!address || typeof address === "string") throw new Error("The fake endpoint has no port.");
  for (const [name, folder] of [
    ["HOME", "home"],
    ["XDG_CONFIG_HOME", "config"],
    ["XDG_DATA_HOME", "data"],
    ["XDG_STATE_HOME", "state"],
    ["XDG_CACHE_HOME", "cache"],
  ] as const) {
    process.env[name] = join(root, folder);
    await mkdir(join(root, folder), { recursive: true });
  }
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const config = join(root, "opencode.json");
  await writeFile(
    config,
    JSON.stringify({
      model: "fake/agent-model",
      provider: {
        fake: {
          npm: "@ai-sdk/openai-compatible",
          name: "Fake",
          options: { baseURL: `http://127.0.0.1:${address.port}/v1`, apiKey: "e2e" },
          models: { "agent-model": { name: "Agent model" } },
        },
      },
    }),
  );

  const cli = await runCauseEffect(resolveOpencodeCli({ bundledExecutable: process.env.OPENCODE_CLI }));
  report.openCodeVersion = cli.version;
  report.command = cli.executable;
  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({
      id: AGENT_ID,
      name: "My OpenCode",
      command: cli.executable,
      args: ["acp"],
      env: [{ name: "OPENCODE_CONFIG", value: config }],
      usagePrompt: null,
    }),
  );
  const driver = requireProviderDriver("acp");
  const client = driver.createClient(
    await runCauseEffect(driver.resolveCli()),
    120_000,
    { apiKey: () => null, customProviders: () => [], mcpServers: () => [], customAgents: () => store.configs() },
    undefined,
  );
  clients.push(client);
  client.on("request", (request) => {
    if (request.method !== "item/tool/call") return;
    const name = `${getString(request.params, "namespace")}.${getString(request.params, "tool")}`;
    report.toolCalls.push(name);
    client.respond(request.id, { success: true, contentItems: [{ type: "inputText", text: `OpenBot ran ${name}` }] });
  });
  client.start();

  const listed = await runCauseEffect(client.request("model/list", {}, decodeModelListResponse, 60_000));
  const agentModel = `${AGENT_ID}/fake/agent-model`;
  assert.ok(
    listed.data.some((item) => item.model === agentModel),
    `The custom agent must list ${agentModel}.`,
  );
  report.model = agentModel;
  report.openCodeExecute = client.openCodeExecute?.(agentModel) === true;
  assert.ok(report.openCodeExecute, "A custom agent whose command is opencode must get the execute rule.");

  const agent: AgentSummary = {
    id: "agent-1",
    name: "Tester",
    title: "",
    description: "",
    notifications: false,
    provider: "acp",
    model: agentModel,
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: workspace,
    preview: "",
    updatedAt: null,
    avatarSeed: "agent-1",
    avatarHue: null,
    avatarUrl: null,
  };
  const instructions = developerInstructions(agent, "/shared", [], "/automation", DEFAULT_AGENT_DEFAULTS, {
    computerUseInOwnChat: false,
    agentCursorDrawn: true,
    sideThread: false,
    passwordVault: false,
    storedMemoryCount: 0,
    memoriesInTurns: true,
    teammatesInTurns: true,
    sectionTeammates: null,
    homeSkills: [],
    openCodeExecute: report.openCodeExecute,
  });
  const started = await runCauseEffect(
    client.request(
      "thread/start",
      {
        cwd: workspace,
        model: agentModel,
        developerInstructions: instructions,
        dynamicTools: visibleDynamicTools("acp"),
      },
      (value) => value,
    ),
  );
  const thread = getString(getRecord(started, "thread"), "id");
  if (!thread) throw new Error("thread/start answers no thread id.");
  report.turn = await runTurn(client, thread, { text: "List my MCP servers.", timeoutMs: 180_000 });

  report.promptHasExecuteRule = captured.firstPrompt?.includes(EXECUTE_RULE) === true;
  report.promptHasOwnToolsRule = captured.firstPrompt?.includes(OWN_TOOLS_RULE) === true;
  assert.ok(report.promptHasExecuteRule, "The model must get the execute rule for OpenBot tools.");
  assert.ok(report.promptHasOwnToolsRule, "The model must get the rule for OpenCode's own tools.");
  assert.equal(report.turn.error, null, `The turn failed: ${report.turn.error}`);
  assert.deepEqual(report.toolCalls, ["openbot.tool_call"], "The execute call must reach OpenBot's tool_call.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  model.closeAllConnections();
  await new Promise<void>((closed) => model.close(() => closed()));
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
}
