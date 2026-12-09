import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-usage-limit-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-grok-usage-limit-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeGrok = join(root, "grok");
const logPath = join(root, "grok.jsonl");

process.env.HOME = home;
process.env.OPENBOT_GROK_PATH = fakeGrok;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface CaseReport {
  name: string;
  status: string | undefined;
  prompts: number;
  models: string[];
  model: string | undefined;
  heldAtLimit: boolean;
  errors: number;
  passed: boolean;
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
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

async function waitFor<T>(label: string, read: () => Promise<T | null | undefined | false>, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const report: { cases: CaseReport[]; passed: boolean; error?: string } = { cases: [], passed: false };

await installFakeAgent(fakeGrok, "grok-usage-limit", { FAKE_LOG: logPath });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "grok",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "grok"),
});
const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));

const BACKUP = "grok-4.6";
const prompts = async () =>
  (await readJsonl<{ event: string; model: string }>(logPath)).filter((line) => line.event === "prompt");
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const heldAtLimit = (agentId: string) =>
  agents.getRuntimeSnapshot().usageLimits?.some((entry) => entry.agentId === agentId) === true;

async function createAgent(name: string, automaticBackup: boolean) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks a Grok agent at its usage limit.",
      avatarSeed: name.replace(/[^a-z0-9-]/gu, "-"),
      avatarHue: null,
      initialMessage: "Hello.",
      provider: "grok",
      model: "grok-4.7",
    }),
  );
  await waitFor(`${name}: the first turn to end`, async () => idle(agent.id));
  if (automaticBackup)
    await runCauseEffect(
      agents.updateAgent({
        agentId: agent.id,
        backupModels: { automatic: true, order: [{ provider: "grok", model: BACKUP }] },
      }),
    );
  return agent;
}

async function send(
  name: string,
  text: string,
  settled: (agentId: string, status: string | undefined) => boolean,
  automaticBackup = false,
) {
  const agent = await createAgent(name, automaticBackup);
  const before = (await prompts()).length;
  const since = events.length;
  const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${name}: the message has a delivery`);
  const status = await waitFor(`${name}: the message to settle`, async () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return (await prompts()).length > before && settled(agent.id, value) ? (value ?? "none") : null;
  });
  const result: CaseReport = {
    name,
    status,
    prompts: (await prompts()).length - before,
    models: (await prompts()).slice(before).map((prompt) => prompt.model),
    model: store.list().find((candidate) => candidate.id === agent.id)?.model,
    heldAtLimit: heldAtLimit(agent.id),
    errors: events.slice(since).filter((event) => event.type === "error" && event.agentId === agent.id).length,
    passed: false,
  };
  report.cases.push(result);
  return { agent, deliveryId, result };
}

try {
  await runCauseEffect(agents.initialize());

  {
    const name = "usage limit holds the message";
    const { agent, deliveryId, result } = await send(
      name,
      "LIMIT-NOW",
      (agentId, status) => status === "queued" && heldAtLimit(agentId),
    );
    assert.equal(result.status, "queued", `${name}: the message waits in the queue`);
    assert.ok(result.heldAtLimit, `${name}: the sidebar and the chat read a usage-limit hold`);
    assert.equal(result.prompts, 1, `${name}: the message runs once`);
    assert.equal(result.errors, 0, `${name}: work that waits for the limit shows no error`);
    await runCauseEffect(agents.cancelQueuedMessage(agent.id, deliveryId));
    result.passed = true;
  }

  {
    const name = "usage limit moves to the automatic backup";
    const { result } = await send(
      name,
      "LIMIT-NOW",
      (agentId, status) => status === "completed" && !heldAtLimit(agentId),
      true,
    );
    assert.deepEqual(result.models, ["grok-4.7", BACKUP], `${name}: the message runs again on the backup`);
    assert.equal(result.model, BACKUP, `${name}: the agent is on the backup model`);
    assert.equal(result.errors, 0, `${name}: no error shows`);
    result.passed = true;
  }

  {
    const name = "spent balance is not a usage-limit hold";
    const { result } = await send(
      name,
      "BALANCE-NOW",
      (_agentId, status) => status === "failed" || status === "interrupted" || status === "completed",
    );
    assert.equal(result.status, "failed", `${name}: the message fails`);
    assert.equal(result.heldAtLimit, false, `${name}: no usage-limit hold`);
    assert.ok(result.errors > 0, `${name}: the error shows`);
    result.passed = true;
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
