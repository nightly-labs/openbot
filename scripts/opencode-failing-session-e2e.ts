import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-failing-session-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-failing-session-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "fake.jsonl");
const executable = join(root, "opencode", "bin", "opencode");

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface FakeLine {
  event: string;
  sessionId?: string;
  fail?: boolean;
  text?: string;
}

interface Step {
  text: string;
  status: string;
  error: string | null;
  sessions: string[];
}

const report: { steps: Step[]; passed: boolean; error?: string } = { steps: [], passed: false };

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

const prompts = async () => (await readJsonl<FakeLine>(logPath)).filter((line) => line.event === "prompt");

await installFakeAgent(executable, "opencode-failing-session", { FAKE_LOG: logPath });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
  cacheExpiryCompaction: () => false,
});

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function send(agentId: string, text: string): Promise<Step> {
  const before = (await prompts()).length;
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text, attachmentDraftIds: [] }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${text}: the message has a delivery`);
  const status = await waitFor(`${text}: the message to end`, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  await waitFor(`${text}: the queue to be idle`, () => idle(agentId));
  const step: Step = {
    text,
    status,
    error: mailbox.getDelivery(deliveryId)?.delivery.error ?? null,
    sessions: (await prompts()).slice(before).map((prompt) => prompt.sessionId ?? ""),
  };
  report.steps.push(step);
  return step;
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Failing session",
      description: "Checks an OpenCode session that fails each turn.",
      avatarSeed: "opencode-failing-session",
      avatarHue: null,
      initialMessage: "Remember the word PELICAN.",
    }),
  );
  await waitFor("the first turn", () => idle(agent.id));
  const first = (await prompts())[0]?.sessionId;
  assert.ok(first, "The first turn ran on a session.");

  const once = await send(agent.id, "FAIL once");
  assert.equal(once.status, "failed", "A prompt with FAIL fails its turn.");
  const answered = await send(agent.id, "Hello.");
  assert.equal(answered.status, "completed", "The next prompt answers.");
  assert.deepEqual(
    [...new Set([...once.sessions, ...answered.sessions])],
    [first],
    "One failed turn keeps the session.",
  );

  const failedA = await send(agent.id, "FAIL two");
  const failedB = await send(agent.id, "FAIL three");
  assert.deepEqual([failedA.status, failedB.status], ["failed", "failed"], "Both turns fail.");
  assert.deepEqual(
    [...new Set([...failedA.sessions, ...failedB.sessions])],
    [first],
    "A completed turn resets the count: both failed turns ran on the first session.",
  );

  const recovered = await send(agent.id, "Are you there?");
  assert.equal(recovered.status, "completed", `The next message answers: ${recovered.error ?? ""}`);
  const next = recovered.sessions.at(-1);
  assert.ok(next && next !== first, "The next message runs on a new session.");
  const handoff = (await prompts()).find((prompt) => prompt.sessionId === next)?.text ?? "";
  assert.ok(handoff.includes("PELICAN"), "The new session gets the conversation so far.");
  const later = await send(agent.id, "And now?");
  assert.deepEqual([...new Set(later.sessions)], [next], "The next message stays on the new session.");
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
