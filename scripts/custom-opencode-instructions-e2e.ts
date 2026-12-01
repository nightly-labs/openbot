import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type AgentProviderId, type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-opencode-instructions-e2e");
const EXECUTE_RULE = 'run each other tool as tools.openbot.tool_call({ name: "openbot.create_agent"';
const OWN_TOOLS_RULE = "Call OpenCode's own tools, such as websearch and shell, directly, never inside execute.";

interface LogEntry {
  instructions?: boolean;
  instructionsText?: string | null;
}

interface AgentResult {
  command: string;
  openCodeExecute: boolean;
  sentExecuteRule: boolean;
  sentOwnToolsRule: boolean;
  turnStatus: string | null;
}

interface Report {
  passed: boolean;
  agents: Record<string, AgentResult>;
  builtInExecuteRule?: boolean;
  builtInOwnToolsRule?: boolean;
  error?: string;
}

const AGENTS = [
  { id: "my-opencode", command: join("opencode", "bin", "opencode") },
  { id: "my-coder", command: join("other", "bin", "my-coder") },
] as const;

const report: Report = { passed: false, agents: {} };
const clients: AgentClient[] = [];
const root = await mkdtemp(join(tmpdir(), "openbot-custom-opencode-instructions-e2e-"));

function instructionsFor(provider: AgentProviderId, model: string, workspace: string, openCodeExecute: boolean) {
  const agent: AgentSummary = {
    id: "agent-1",
    name: "Tester",
    title: "",
    description: "",
    notifications: false,
    provider,
    model,
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: workspace,
    preview: "",
    updatedAt: null,
    avatarSeed: "agent-1",
    avatarHue: null,
    avatarUrl: null,
  };
  return developerInstructions(agent, "/shared", [], "/automation", DEFAULT_AGENT_DEFAULTS, {
    computerUseInOwnChat: false,
    agentCursorDrawn: true,
    sideThread: false,
    passwordVault: false,
    storedMemoryCount: 0,
    memoriesInTurns: true,
    teammatesInTurns: true,
    sectionTeammates: null,
    homeSkills: [],
    openCodeExecute,
  });
}

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  for (const { id, command } of AGENTS) {
    const executable = join(root, command);
    await installFakeAgent(executable, "instructions");
    await runCauseEffect(
      store.save({
        id,
        name: id,
        command: executable,
        args: [],
        env: [
          { name: "FAKE_MODE", value: id },
          { name: "FAKE_LOG", value: join(root, `${id}.jsonl`) },
        ],
        usagePrompt: null,
      }),
    );
  }

  const driver = requireProviderDriver("acp");
  const client = driver.createClient(
    await runCauseEffect(driver.resolveCli()),
    20_000,
    { apiKey: () => null, customProviders: () => [], mcpServers: () => [], customAgents: () => store.configs() },
    undefined,
  );
  clients.push(client);
  client.start();

  for (const { id, command } of AGENTS) {
    const model = `${id}/default`;
    const openCodeExecute = client.openCodeExecute?.(model) === true;
    const thread = await startThread(client, {
      model,
      cwd: workspace,
      runtimeWorkspaceRoots: [workspace],
      developerInstructions: instructionsFor("acp", model, workspace, openCodeExecute),
    });
    const turn = await runTurn(client, thread, { model, text: "List my MCP servers." });
    const sent = (await readJsonl<LogEntry>(join(root, `${id}.jsonl`))).find((entry) => entry.instructions === true);
    report.agents[id] = {
      command,
      openCodeExecute,
      sentExecuteRule: sent?.instructionsText?.includes(EXECUTE_RULE) === true,
      sentOwnToolsRule: sent?.instructionsText?.includes(OWN_TOOLS_RULE) === true,
      turnStatus: turn.status,
    };
    assert.equal(turn.error, null, `The turn of ${id} failed: ${turn.error}`);
    assert.ok(sent, `${id} must get the OpenBot instructions with its first prompt.`);
  }

  const builtIn = instructionsFor("opencode", "spark/agent-model", workspace, false);
  report.builtInExecuteRule = builtIn.includes(EXECUTE_RULE);
  report.builtInOwnToolsRule = builtIn.includes(OWN_TOOLS_RULE);

  const opencode = report.agents["my-opencode"];
  const other = report.agents["my-coder"];
  assert.ok(opencode?.openCodeExecute, "A custom agent whose command is opencode must get the OpenCode flavor.");
  assert.ok(opencode.sentExecuteRule, "The opencode custom agent must get the execute rule.");
  assert.ok(opencode.sentOwnToolsRule, "The opencode custom agent must get the rule for OpenCode's own tools.");
  assert.equal(other?.openCodeExecute, false, "A custom agent with another command must not get the OpenCode flavor.");
  assert.equal(other.sentExecuteRule, false, "A custom agent with another command must not get the execute rule.");
  assert.ok(report.builtInExecuteRule, "The built-in OpenCode agent must keep the execute rule.");
  assert.equal(report.builtInOwnToolsRule, false, "The built-in OpenCode text must not change.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
}
