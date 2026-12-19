import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type ConversationMessageSender } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-refused-request-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-grok-refused-request-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeGrok = join(root, "grok");
const logPath = join(root, "grok.jsonl");
const REFUSED_TEXT = "API error (status 400 Bad Request): invalid-argument: Invalid arguments passed to the model.";

process.env.HOME = home;
process.env.OPENBOT_GROK_PATH = fakeGrok;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { refusedSessionFailure } = await import("../src/backend/agent/thread-items");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface Prompt {
  event: string;
  sessionId: string;
  refused: boolean;
  tool: boolean;
  handoff: boolean;
}

interface Step {
  text: string;
  sender: string;
  status: string;
  error: string | null;
  prompts: Omit<Prompt, "event">[];
}

const report: { steps: Step[]; classifier: Record<string, string | null>; passed: boolean; error?: string } = {
  steps: [],
  classifier: {},
  passed: false,
};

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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const otherAgentSessions = new Set<string>();
const prompts = async () =>
  (await readJsonl<Prompt>(logPath)).filter(
    (entry) => entry.event === "prompt" && !otherAgentSessions.has(entry.sessionId),
  );

await installFakeAgent(fakeGrok, "grok-refused-request", { FAKE_LOG: logPath });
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

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function send(agentId: string, text: string, sender?: ConversationMessageSender): Promise<Step> {
  const before = (await prompts()).length;
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }, sender));
  const deliveryId = receipt.deliveries.find((delivery) => delivery.recipientAgentId === agentId)?.id;
  assert.ok(deliveryId, `${text}: the message has a delivery`);
  await waitFor(`${text}: the queue to be idle`, () => {
    const status = mailbox.getDelivery(deliveryId)?.delivery.status;
    return (status === "completed" || status === "failed" || status === "interrupted") && idle(agentId);
  });
  const step: Step = {
    text,
    sender: mailbox.getDelivery(deliveryId)?.delivery.sender.kind ?? "missing",
    status: mailbox.getDelivery(deliveryId)?.delivery.status ?? "missing",
    error: mailbox.getDelivery(deliveryId)?.delivery.error ?? null,
    prompts: (await prompts()).slice(before).map(({ sessionId, refused, tool, handoff }) => ({
      sessionId,
      refused,
      tool,
      handoff,
    })),
  };
  report.steps.push(step);
  return step;
}

async function createAgent(name: string, avatarSeed: string, initialMessage: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks a Grok session whose model refuses the request.",
      avatarSeed,
      avatarHue: null,
      provider: "grok",
      model: "grok-fake",
      initialMessage,
    }),
  );
  await waitFor(`${name}: the first turn`, () => idle(agent.id));
  return agent;
}

try {
  const refusedText = sourceText("error.provider.grokSessionRejected");
  report.classifier = {
    grok: refusedSessionFailure("grok", REFUSED_TEXT),
    claude: refusedSessionFailure("claude", REFUSED_TEXT),
    grokOther400: refusedSessionFailure("grok", "API error (status 400 Bad Request): invalid-argument: Unknown tool."),
  };
  assert.equal(report.classifier.grok, refusedText, "The Grok refusal is a refused session.");
  assert.equal(report.classifier.claude, null, "The rule applies to Grok only.");
  assert.equal(report.classifier.grokOther400, null, "Another invalid-argument text does not match.");

  await runCauseEffect(agents.initialize());
  const agent = await createAgent("Grok refused request", "grok-refused-request", "Remember the word PELICAN.");
  const agentSessions = new Set((await prompts()).map((entry) => entry.sessionId));
  const teammate = await createAgent("Grok teammate", "grok-teammate", "Hello.");
  for (const entry of await prompts()) if (!agentSessions.has(entry.sessionId)) otherAgentSessions.add(entry.sessionId);
  const first = (await prompts())[0]?.sessionId;
  assert.ok(first, "The first turn ran on a session.");

  const toolTurn = await send(agent.id, "Read the BROKEN_IMAGE screenshot with a TOOL_STEP.");
  assert.equal(toolTurn.status, "failed", "A refusal after a tool step fails the message.");
  assert.deepEqual(
    toolTurn.prompts.map(({ sessionId, refused, tool }) => ({ sessionId, refused, tool })),
    [{ sessionId: first, refused: true, tool: true }],
    "The message did not run again, so its tool step ran one time.",
  );
  assert.equal(toolTurn.error, refusedText, "The message shows the plain refused-request text.");

  const recovered = await send(agent.id, "Are you there?");
  assert.equal(recovered.status, "completed", `The next message answers: ${recovered.error ?? ""}`);
  const second = recovered.prompts[0]?.sessionId;
  assert.ok(second && second !== first, "The next message runs on a new session.");
  assert.equal(recovered.prompts[0]?.handoff, true, "The new session gets the conversation so far.");

  const teammateSender = { id: teammate.id, name: teammate.name, agentId: teammate.id, requesterIds: [] };
  const fromTeammate = await send(agent.id, "A BROKEN_IMAGE request from a teammate.", teammateSender);
  assert.equal(fromTeammate.sender, "agent", "The message comes from the teammate agent.");
  assert.equal(
    fromTeammate.status,
    "completed",
    `A teammate message refused before any work runs again and answers: ${fromTeammate.error ?? ""}`,
  );
  assert.deepEqual(
    fromTeammate.prompts.map(({ refused }) => refused),
    [true, false],
    "The teammate message ran two times: refused on the old session, then answered.",
  );
  assert.equal(fromTeammate.prompts[0]?.sessionId, second, "The refusal came on the old session.");
  const third = fromTeammate.prompts[1]?.sessionId;
  assert.ok(third && third !== second, "The teammate message ran again on a new session.");

  const stubborn = await send(agent.id, "A STUBBORN_IMAGE request.");
  assert.equal(stubborn.status, "failed", "A refusal that comes again on the new session fails the message.");
  assert.equal(stubborn.prompts.length, 2, "The message ran again one time only.");
  assert.notEqual(stubborn.prompts[0]?.sessionId, stubborn.prompts[1]?.sessionId, "It ran again on a new session.");
  assert.equal(stubborn.error, refusedText, "The message shows the plain refused-request text.");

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
