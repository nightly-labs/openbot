import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-refused-model-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-refused-model-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeAgy = join(root, "agy", "1.5.27", "bin", "antigravity");
const logPath = join(root, "agy.jsonl");
const controlPath = join(root, "control.json");
const MODEL = "gemini-4-neon";
const FALLBACK = "gemini-4-hydrogen";
const MODELS = [MODEL, FALLBACK];
const NOT_OFFERED = "Gemini does not offer Gemini 4 Neon now.";
const LONG_TIMER_MS = 60_000;

const realNow = Date.now.bind(Date);
const realSetTimeout = globalThis.setTimeout;
let clockOffset = 0;
const longWakes: Array<{ at: number; run: () => void }> = [];
Date.now = () => realNow() + clockOffset;
Object.defineProperty(globalThis, "setTimeout", {
  configurable: true,
  writable: true,
  value: (handler: (...args: unknown[]) => void, timeout?: number, ...args: unknown[]) => {
    if ((timeout ?? 0) < LONG_TIMER_MS) return realSetTimeout(handler, timeout, ...args);
    longWakes.push({ at: Date.now() + (timeout ?? 0), run: () => handler(...args) });
    return realSetTimeout(() => {}, 0).unref();
  },
});

function advanceClock(ms: number): void {
  clockOffset += ms;
  const due = longWakes.filter((wake) => wake.at <= Date.now());
  for (const wake of due) longWakes.splice(longWakes.indexOf(wake), 1);
  for (const wake of due) wake.run();
}

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface LogLine {
  event: string;
  modelId?: string;
  model?: string | null;
}

interface Sent {
  status: string;
  error: string | null;
  modelAfter: string | undefined;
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
  const deadline = realNow() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (realNow() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => realSetTimeout(done, 25));
  }
}

const report: {
  passed: boolean;
  firstTurn?: string | undefined;
  firstRefusal?: Sent;
  secondRefusal?: Sent;
  movedTo?: string;
  movedNote?: string[];
  listedAfterMove?: string[];
  newAgentModel?: string | undefined;
  afterMove?: Sent;
  refusalAfterReturn?: Sent;
  returnedTo?: string;
  duringSecondHold?: Sent;
  afterReturn?: Sent;
  promptModels?: (string | null)[];
  error?: string;
} = { passed: false };

writeFileSync(controlPath, JSON.stringify({ models: MODELS, refuse: [] }));
await installFakeAgent(fakeAgy, "antigravity-refused-model", { FAKE_LOG: logPath, FAKE_CONTROL: controlPath });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
});

const modelOf = (agentId: string) => store.list().find((agent) => agent.id === agentId)?.model;
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const refuse = (models: string[]) => writeFileSync(controlPath, JSON.stringify({ models: MODELS, refuse: models }));
const removedNotes = async (agentId: string) =>
  (await runCauseEffect(agents.readConversation(agentId))).messages
    .filter((message) => message.author === "system" && message.text.includes("no longer available"))
    .map((message) => message.text);

async function restartGemini(): Promise<void> {
  await runCauseEffect(agents.restartProvider("antigravity"));
  await waitFor("Gemini to start again", async () => {
    const row = agents.getStatus().providers?.find((provider) => provider.id === "antigravity");
    return row?.state === "available" && !row.restartPending;
  });
}

async function send(agentId: string, text: string): Promise<Sent> {
  await runCauseEffect(agents.sendMessage({ agentId, text }));
  const delivery = await waitFor(`the message "${text}" to settle`, async () => {
    const found = agents.listQueue(agentId).deliveries.find((item) => item.text === text);
    return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agentId)
      ? found
      : null;
  });
  return { status: delivery.status, error: delivery.error ?? null, modelAfter: modelOf(agentId) };
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Gemini refused model",
      description: "Checks a Gemini agent whose model Gemini lists but refuses.",
      avatarSeed: "gemini-refused-model",
      avatarHue: null,
      initialMessage: "Hello.",
      provider: "antigravity",
      model: MODEL,
    }),
  );
  await waitFor("the first turn to end", async () => idle(agent.id));
  report.firstTurn = agents.listQueue(agent.id).deliveries[0]?.status;
  assert.equal(report.firstTurn, "completed", "The first turn runs on Gemini 4 Neon.");

  refuse([MODEL]);
  await restartGemini();
  report.firstRefusal = await send(agent.id, "First message while Neon is refused.");
  assert.equal(report.firstRefusal.status, "failed", "The first refused turn fails.");
  assert.ok(report.firstRefusal.error?.startsWith(NOT_OFFERED), "The failure says that Gemini does not offer Neon.");
  assert.equal(report.firstRefusal.modelAfter, MODEL, "One refusal keeps the agent on its model.");

  advanceClock(2 * 60 * 60_000);
  report.secondRefusal = await send(agent.id, "Second message while Neon is refused.");
  assert.equal(report.secondRefusal.status, "failed", "The second refused turn fails.");
  report.movedTo = await waitFor("the agent to move off Neon", async () => {
    const model = modelOf(agent.id);
    return model !== MODEL ? model : null;
  });
  assert.equal(report.movedTo, FALLBACK, "Two refusals in a row move the agent to another Gemini model.");
  report.movedNote = await removedNotes(agent.id);
  assert.equal(report.movedNote.length, 1, "The chat shows one note about the move.");
  report.listedAfterMove = agents
    .listModels()
    .filter((model) => model.provider === "antigravity")
    .map((model) => model.id);
  assert.ok(report.listedAfterMove.includes(MODEL), "Gemini still lists Neon, so the list keeps it.");

  const fresh = await runCauseEffect(
    agents.createAgent({
      name: "Gemini new agent",
      description: "Checks the start model of a new Gemini agent.",
      avatarSeed: "gemini-refused-new",
      avatarHue: null,
      initialMessage: "Hello.",
      provider: "antigravity",
    }),
  );
  report.newAgentModel = modelOf(fresh.id);
  assert.equal(report.newAgentModel, FALLBACK, "A new agent does not start on a model that Gemini refuses.");
  await waitFor("the new agent's first turn to end", async () => idle(fresh.id));

  report.afterMove = await send(agent.id, "Message after the move.");
  assert.equal(report.afterMove.status, "completed", "The moved agent answers on Gemini 4 Hydrogen.");

  advanceClock(20 * 60_000 + 31_000);
  report.returnedTo = await waitFor("the agent to try Neon again", async () =>
    modelOf(agent.id) === MODEL ? MODEL : null,
  );
  report.refusalAfterReturn = await send(agent.id, "Message while Neon is still refused.");
  assert.equal(report.refusalAfterReturn.status, "failed", "Neon is still refused after the hold.");
  await waitFor("the agent to move off Neon again after one refusal", async () => modelOf(agent.id) === FALLBACK);

  refuse([]);
  advanceClock(20 * 60_000 + 31_000);
  report.duringSecondHold = await send(agent.id, "Message during the second hold.");
  assert.equal(report.duringSecondHold.status, "completed", "A message during the second hold gets an answer.");
  assert.equal(report.duringSecondHold.modelAfter, FALLBACK, "The second hold is longer than the first.");
  const lastPrompt = (await readJsonl<LogLine>(logPath)).filter((line) => line.event === "prompt").at(-1);
  assert.equal(lastPrompt?.model, FALLBACK, "Gemini ran the message during the second hold on Hydrogen.");
  advanceClock(20 * 60_000);
  await waitFor("the agent to return to Neon", async () => modelOf(agent.id) === MODEL);
  report.afterReturn = await send(agent.id, "Message after Gemini offers Neon again.");
  assert.equal(report.afterReturn.status, "completed", "The returned agent answers on Gemini 4 Neon.");
  assert.equal(report.afterReturn.modelAfter, MODEL, "The agent stays on Neon after a turn on it.");

  report.promptModels = (await readJsonl<LogLine>(logPath))
    .filter((line) => line.event === "prompt")
    .map((line) => line.model ?? null);
  assert.equal(report.promptModels.at(-1), MODEL, "Gemini ran the last turn on Neon.");
  assert.ok(report.promptModels.includes(FALLBACK), "Gemini ran a turn on Hydrogen while Neon was refused.");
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
  process.exit(report.passed ? 0 : 1);
}
