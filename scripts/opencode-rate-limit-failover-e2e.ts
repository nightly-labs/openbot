import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-rate-limit-failover-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-rate-limit-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const executable = join(root, "opencode", "bin", "opencode");
const logPath = join(root, "opencode.jsonl");
const LIMITED = "opencode/rate-limited-free";
const BACKUP = "opencode/big-pickle";

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface Prompt {
  event: string;
  model?: string;
  limited?: boolean;
  held?: boolean;
}

interface CaseReport {
  name: string;
  status: string;
  model: string | undefined;
  prompts: { model: string | undefined; limited: boolean | undefined }[];
  cancels: number;
  progress: string[];
  errors: number;
  passed: boolean;
}

const report: { cases: CaseReport[]; passed: boolean; error?: string } = { cases: [], passed: false };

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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function logEntries(): Prompt[] {
  let text = "";
  try {
    text = readFileSync(logPath, "utf8");
  } catch {
    return [];
  }
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

await installFakeAgent(executable, "opencode-rate-limit", {
  FAKE_LOG: logPath,
  FAKE_MODELS: [LIMITED, BACKUP].join(","),
  FAKE_LIMITED_MODEL: LIMITED,
});
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
});
const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function createAgent(name: string, order: readonly string[]) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks an OpenCode rate limit.",
      avatarSeed: name.replace(/[^a-z0-9-]/gu, "-"),
      avatarHue: null,
      provider: "opencode",
      model: LIMITED,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}: the first turn`, () => idle(agent.id));
  if (order.length > 0)
    await runCauseEffect(
      agents.updateAgent({
        agentId: agent.id,
        backupModels: { automatic: true, order: order.map((backup) => ({ provider: "opencode", model: backup })) },
      }),
    );
  return agent;
}

async function runCase(name: string, order: readonly string[], text: string) {
  const agent = await createAgent(name, order);
  const since = events.length;
  const before = logEntries().length;
  const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${name}: the message has a delivery`);
  const status = await waitFor(`${name}: the message to end`, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  const entries = logEntries().slice(before);
  const result: CaseReport = {
    name,
    status,
    model: store.list().find((candidate) => candidate.id === agent.id)?.model,
    prompts: entries
      .filter((entry) => entry.event === "prompt")
      .map((entry) => ({ model: entry.model, limited: entry.limited })),
    cancels: entries.filter((entry) => entry.event === "cancel" && entry.held).length,
    progress: events
      .slice(since)
      .flatMap((event) => (event.type === "turn-progress" && event.agentId === agent.id ? [event.detail] : [])),
    errors: events.slice(since).filter((event) => event.type === "error" && event.agentId === agent.id).length,
    passed: false,
  };
  report.cases.push(result);
  assert.equal(status, "completed", `${name}: ${mailbox.getDelivery(deliveryId)?.delivery.error ?? status}`);
  return result;
}

try {
  await runCauseEffect(agents.initialize());

  {
    const result = await runCase("rate limit with a ready backup", [BACKUP], "RATE-LIMIT-HOLD: answer the question.");
    assert.deepEqual(
      result.prompts.map((prompt) => [prompt.model, prompt.limited]),
      [
        [LIMITED, true],
        [BACKUP, false],
      ],
      "The message runs again on the backup model at the first rate-limit retry.",
    );
    assert.equal(result.cancels, 1, "OpenBot stops the rate-limited OpenCode turn.");
    assert.equal(result.model, BACKUP, "The agent is on the backup model.");
    assert.ok(
      result.progress.includes(
        sourceText("status.provider.modelRetryRateLimitedWait", { provider: "OpenCode", attempt: 1, minutes: 2 }),
      ),
      `The status names the rate limit and the wait: ${JSON.stringify(result.progress)}`,
    );
    assert.equal(result.errors, 0, "No error shows.");
    result.passed = true;
  }

  {
    const result = await runCase("rate limit with no backup", [], "RATE-LIMIT-ONCE: answer the question.");
    assert.deepEqual(
      result.prompts.map((prompt) => [prompt.model, prompt.limited]),
      [[LIMITED, true]],
      "The message runs once, on the agent's own model.",
    );
    assert.equal(result.cancels, 0, "OpenBot lets OpenCode retry when no backup can take over.");
    assert.equal(result.model, LIMITED, "The agent stays on its model.");
    assert.ok(
      result.progress.includes(
        sourceText("status.provider.modelRetryRateLimited", { provider: "OpenCode", attempt: 1 }),
      ),
      `The status names the rate limit: ${JSON.stringify(result.progress)}`,
    );
    assert.ok(
      result.progress.includes(sourceText("status.provider.modelRetryRecovered")),
      "The status says that the model answers again.",
    );
    assert.equal(result.errors, 0, "No error shows.");
    result.passed = true;
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
