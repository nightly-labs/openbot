import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { z } from "zod";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { writeFakeCodex } from "./dev-automation/bench-fake-codex";

const root = await mkdtemp(join(tmpdir(), "openbot-mcp-workspace-"));
const home = join(root, "home");
const userData = join(root, "data");
await mkdir(home);
const fake = await writeFakeCodex(join(root, "codex"), { deltas: 1, deltaMs: 1 });
const executable = join(root, "bin", "opencode");
Object.assign(process.env, fake.environment, { HOME: home, OPENBOT_OPENCODE_PATH: executable });
const { installFakeAgent } = await import("./provider-fakes/host");
await installFakeAgent(executable, "opencode-compaction", { FAKE_LOG: join(root, "opencode.jsonl") });
const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { callMcpServerTool } = await import("../src/backend/mcp-probe");
const { NO_MCP_TOOL_RUNTIMES } = await import("../src/backend/mcp-provider-shapes");
const { OpenBotMcpServer } = await import("../src/main/openbot-mcp-server");
const { actionFixture, mcpTables } = await import("./openbot-mcp-actions-e2e");
const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, database);
const tables = mcpTables(store.sharedRoot);
const hiddenModels = new Set<string>();
let hideOnSetup = false;
const agents = new AgentService({
  store,
  mailbox,
  browser,
  tables,
  preferredProvider: "opencode",
  hiddenModels: (provider) => (provider === "codex" ? hiddenModels : undefined),
  prepareAgentWorkspace: () =>
    Effect.sync(() => {
      if (hideOnSetup) hiddenModels.add("gpt-5.5");
    }),
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
  timezone: () => "UTC",
});
const server = new OpenBotMcpServer(store.mcpRoot, {
  agents,
  mailbox,
  actions: () => actionFixture(agents, tables),
  turnAnswer: () => null,
});
async function grant(name: string, agentIds: string[], actions: string[]) {
  const { connection } = await Effect.runPromise(
    server.manage({
      action: "create",
      name,
      agentIds,
      actions,
      resourceIds: [],
      runsPerHour: 10,
    }),
  );
  assert.ok(connection);
  return async (tool: string, args: Record<string, string>) => {
    const response = await runCauseEffect(
      callMcpServerTool(
        {
          id: name,
          name,
          transport: "http",
          enabled: true,
          url: connection.url,
          headers: [{ key: "Authorization", value: `Bearer ${connection.apiKey}` }],
          command: "",
          args: [],
          env: [],
          envPassthrough: [],
          workingDirectory: "",
        },
        tool,
        args,
        NO_MCP_TOOL_RUNTIMES,
      ),
    );
    if ("error" in response) throw new Error(response.error);
    return response.result;
  };
}

try {
  await runCauseEffect(agents.initialize());
  await runCauseEffect(agents.ensureProvider("opencode"));
  assert.equal(agents.newAgentProvider(), "opencode");
  const create = await grant("creator", [], ["agents"]);
  const input = { name: "Scout", requestId: "create-scout" };
  const count = agents.listAgents().length;
  if (process.platform !== "darwin") {
    const refused = await create("create_agent", input);
    assert.equal(refused.isError, true);
    assert.deepEqual(refused.content, [{ type: "text", text: "workspace_model_unavailable" }]);
    assert.equal(agents.listAgents().length, count);
    await runCauseEffect(agents.setProviderOn("codex", true));
    hideOnSetup = true;
    const changed = await create("create_agent", input);
    assert.equal(changed.isError, true);
    assert.deepEqual(changed.content, refused.content);
    assert.equal(agents.listAgents().length, count);
    hideOnSetup = false;
    hiddenModels.clear();
  }
  const created = await create("create_agent", input);
  const { agent } = z
    .object({ agent: z.object({ id: z.string(), provider: z.string(), model: z.string() }) })
    .parse(created.structuredContent);
  assert.equal(agent.provider, process.platform === "darwin" ? "opencode" : "codex");
  const saved = agents.listAgents().find((entry) => entry.id === agent.id);
  assert.equal(saved?.provider, agent.provider);
  assert.equal(saved?.model, agent.model);
  assert.equal(saved?.access, "workspace");
  assert.equal(saved?.computerUse, false);
  assert.equal(agents.newAgentProvider(), "opencode");
  assert.equal((await create("read_agent", { agentId: agent.id })).isError, true);
  assert.deepEqual((await create("create_agent", input)).structuredContent, { alreadyApplied: true });
  assert.equal(agents.listAgents().length, count + 1);
  const task = await grant("runner", [agent.id], ["tasks"]);
  const started = await task("start_task", { agentId: agent.id, text: "Hello", requestId: "hello" });
  const { receipt } = z.object({ receipt: z.string() }).parse(started.structuredContent);
  const answer = await task("wait_for_task", { receipt });
  const { state } = z.object({ state: z.string() }).parse(answer.structuredContent);
  assert.equal(state, "completed");
  const out = resolve(import.meta.dirname, "../.openbot-build/openbot-mcp-workspace-e2e");
  await mkdir(out, { recursive: true });
  await writeFile(
    join(out, "report.json"),
    JSON.stringify({ platform: process.platform, provider: agent.provider, model: agent.model, state }, null, 2),
  );
} finally {
  await Effect.runPromise(server.stop());
  await runCauseEffect(agents.stop());
  database.close();
  await rm(root, { recursive: true, force: true });
}
