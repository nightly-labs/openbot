import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-partial-model-list-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-partial-list-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeAgy = join(root, "agy", "1.5.11", "bin", "antigravity");
const logPath = join(root, "agy.jsonl");
const controlPath = join(root, "control.json");
const MODEL = "gemini-4-neon";
const FALLBACK = "gemini-4-hydrogen";
const FULL = [MODEL, FALLBACK];
const PARTIAL = [FALLBACK];

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
mkdirSync(home, { recursive: true });

const { PARTIAL_LIST_RECHECK_MS } = await import("../src/backend/acp-flavor");
const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface ListLine {
  event: "setup" | "failed";
  pid: number;
  at: number;
  models?: string[];
}

interface Step {
  lists: (string[] | "failed")[];
  model: string | undefined;
  notes: string[];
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

const report: {
  passed: boolean;
  oneStartWithoutModel?: Step;
  failedRelist?: Step;
  fullListBetweenMisses?: Step;
  twoStartsWithoutModel?: Step;
  error?: string;
} = { passed: false };

writeFileSync(controlPath, JSON.stringify({ models: FULL }));
await installFakeAgent(fakeAgy, "antigravity-partial-list", { FAKE_LOG: logPath, FAKE_CONTROL: controlPath });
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
const lists = async () => await readJsonl<ListLine>(logPath);
const removedNotes = async (agentId: string) =>
  (await runCauseEffect(agents.readConversation(agentId))).messages
    .filter((message) => message.author === "system" && message.text.includes("no longer available"))
    .map((message) => message.text);

const isMark = (model: string) => model.startsWith("gemini-list-");
const withoutMarks = (models: string[]) => models.filter((model) => !isMark(model));

async function startAntigravity(models: string[], failRelist = false): Promise<(string[] | "failed")[]> {
  const before = new Set((await lists()).map((line) => line.pid));
  writeFileSync(controlPath, JSON.stringify({ models, failRelist }));
  await runCauseEffect(agents.restartProvider("antigravity"));
  await waitFor("the restart to end", async () => {
    const row = agents.getStatus().providers?.find((provider) => provider.id === "antigravity");
    return row !== undefined && !row.restartPending;
  });
  const fresh = await waitFor("OpenBot to read the list again after the start", async () => {
    const lines = (await lists()).filter((line) => !before.has(line.pid));
    if (store.list().some((agent) => agent.model !== MODEL)) return lines;
    for (const pid of new Set(lines.map((line) => line.pid))) {
      const started = lines.filter((line) => line.pid === pid);
      const firstAt = started[0]?.at ?? Number.POSITIVE_INFINITY;
      const relist = started.find((line) => line.at - firstAt >= PARTIAL_LIST_RECHECK_MS);
      if (relist?.event === "failed") return started;
      const mark = relist?.models?.find(isMark);
      if (mark && agents.listModels().some((model) => model.id === mark)) return started;
    }
    return null;
  });
  return fresh.map((line) => (line.event === "failed" ? "failed" : withoutMarks(line.models ?? [])));
}

async function step(agentId: string, starts: (string[] | "failed")[][]): Promise<Step> {
  return { lists: starts.flat(), model: modelOf(agentId), notes: await removedNotes(agentId) };
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Gemini partial list",
      description: "Checks the model of a Gemini agent when Gemini lists part of its models.",
      avatarSeed: "gemini-partial-list",
      avatarHue: null,
      initialMessage: "Hello.",
      provider: "antigravity",
      model: MODEL,
    }),
  );
  await waitFor("the first turn to end", async () => idle(agent.id));
  assert.equal(modelOf(agent.id), MODEL, "The agent starts on the model it was created with.");

  const once = await startAntigravity(PARTIAL);
  const afterOnce = await startAntigravity(FULL);
  report.oneStartWithoutModel = await step(agent.id, [once, afterOnce]);
  assert.equal(report.oneStartWithoutModel.model, MODEL, "One start whose lists lack the model keeps it.");
  assert.deepEqual(report.oneStartWithoutModel.notes, [], "One start whose lists lack the model shows no note.");

  const failed = await startAntigravity(PARTIAL, true);
  assert.ok(failed.includes("failed"), "The second list of the start fails.");
  const afterFailed = await startAntigravity(FULL);
  report.failedRelist = await step(agent.id, [failed, afterFailed]);
  assert.equal(report.failedRelist.model, MODEL, "A start whose second list fails counts as one start only.");

  const missA = await startAntigravity(PARTIAL);
  const between = await startAntigravity(FULL);
  const missB = await startAntigravity(PARTIAL);
  const afterB = await startAntigravity(FULL);
  report.fullListBetweenMisses = await step(agent.id, [missA, between, missB, afterB]);
  assert.equal(report.fullListBetweenMisses.model, MODEL, "A full list between two misses keeps the model.");
  assert.deepEqual(report.fullListBetweenMisses.notes, [], "A full list between two misses shows no note.");

  const first = await startAntigravity(PARTIAL);
  const second = await startAntigravity(PARTIAL);
  await waitFor("the agent to move", async () => modelOf(agent.id) !== MODEL);
  report.twoStartsWithoutModel = await step(agent.id, [first, second]);
  assert.equal(report.twoStartsWithoutModel.model, FALLBACK, "A model that two starts in a row lack still moves.");
  assert.equal(report.twoStartsWithoutModel.notes.length, 1, "The move shows one note.");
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
