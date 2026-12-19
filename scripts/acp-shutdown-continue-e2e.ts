import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-shutdown-continue-e2e");
const MARKER = "HELD-ACP-SHUTDOWN";
const CASES = ["person", "teammate", "user-stop"] as const;
type Case = (typeof CASES)[number];
const [, , phase = "run", rootArg = "", caseArg = "person"] = process.argv;

const fakeAgy = (root: string) => `#!/usr/bin/env node
const { appendFileSync, existsSync } = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") { process.stdout.write("1.5.15" + NL); process.exit(0); }
const LOG = ${JSON.stringify(join(root, "agy.jsonl"))};
const HOLD = ${JSON.stringify(join(root, "hold"))};
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "gemini-flash", name: "gemini-flash" }], currentModelId: "gemini-flash" };
let sessions = 0;
const held = new Map();
const text = (prompt) => (prompt || []).map((part) => part.text || "").join(" ");
function handle(message) {
  const params = message.params ?? {};
  if (message.method === "session/cancel") {
    const id = held.get(params.sessionId);
    if (id !== undefined) { held.delete(params.sessionId); write({ id, result: { stopReason: "cancelled" } }); }
    return;
  }
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: { sessionId: "agy-" + process.pid + "-" + ++sessions, models } });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: { sessionId: params.sessionId, models } });
  if (message.method === "session/prompt") {
    const prompt = text(params.prompt);
    appendFileSync(LOG, JSON.stringify({ pid: process.pid, held: prompt.includes(${JSON.stringify(MARKER)}) }) + NL);
    if (prompt.includes(${JSON.stringify(MARKER)}) && existsSync(HOLD)) { held.set(params.sessionId, message.id); return; }
    write({ method: "session/update", params: { sessionId: params.sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } } } });
    return write({ id: message.id, result: { stopReason: "end_turn" } });
  }
  write({ id: message.id, result: {} });
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
setInterval(() => {}, 1000);
`;

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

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

async function openService(root: string) {
  const userData = join(root, "user-data");
  const home = join(root, "home");
  process.env.OPENBOT_ANTIGRAVITY_PATH = join(root, "antigravity", "1.5.15", "bin", "antigravity");
  const { AgentService } = await import("../src/backend/agent-service");
  const { AgentStore } = await import("../src/backend/agent-store");
  const { runCauseEffect } = await import("../src/backend/effect-boundary");
  const { MailboxStore } = await import("../src/backend/mailbox-store");
  const { OpenBotDatabase } = await import("../src/backend/openbot-database");
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const agents = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "antigravity",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
    busyMessageMode: () => "queue",
  });
  await runCauseEffect(agents.initialize());
  return { agents, mailbox, database, run: runCauseEffect };
}

type Service = Awaited<ReturnType<typeof openService>>;

const settled = (service: Service, agentId: string) =>
  service.agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function createAgent(service: Service, name: string) {
  const agent = await service.run(
    service.agents.createAgent({
      name,
      description: "Checks a normal quit during a turn.",
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-flash",
      initialMessage: "Start.",
    }),
  );
  await waitFor(`${name} first turn`, () => settled(service, agent.id));
  return agent;
}

function isHeldPrompt(value: unknown): value is { pid: number; held: true } {
  return (
    typeof value === "object" &&
    value !== null &&
    "pid" in value &&
    typeof value.pid === "number" &&
    "held" in value &&
    value.held === true
  );
}

const heldPrompts = (root: string) =>
  existsSync(join(root, "agy.jsonl"))
    ? readFileSync(join(root, "agy.jsonl"), "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line): unknown => JSON.parse(line))
        .filter(isHeldPrompt)
    : [];

async function quitDuringTurn(root: string, kind: Case) {
  let service = await openService(root);
  const agent = await createAgent(service, "Worker");
  let deliveryId: string;
  if (kind === "teammate") {
    const asker = await createAgent(service, "Asker");
    const receipt = await service.run(
      service.mailbox.enqueue({
        sender: { kind: "agent", agentId: asker.id },
        recipientAgentIds: [agent.id],
        text: `${MARKER} teammate request`,
        expectsReply: true,
      }),
    );
    deliveryId = receipt.deliveries[0]?.id ?? "";
    await service.run(service.agents.stop());
    service.database.close();
    service = await openService(root);
  } else {
    const receipt = await service.run(service.agents.sendMessage({ agentId: agent.id, text: `${MARKER} person` }));
    deliveryId = receipt.deliveries[0]?.id ?? "";
  }
  const running = await waitFor(
    "the held turn",
    () => service.mailbox.getDelivery(deliveryId)?.delivery.turnId && heldPrompts(root).length > 0,
  );
  assert.ok(running);
  if (kind === "user-stop") {
    const turnId = service.mailbox.getDelivery(deliveryId)?.delivery.turnId ?? "";
    await service.run(service.agents.interrupt(agent.id, turnId));
  }
  await service.run(service.agents.stop());
  const delivery = service.mailbox.getDelivery(deliveryId)?.delivery;
  service.database.close();
  writeFileSync(
    join(root, "quit.json"),
    JSON.stringify({ agentId: agent.id, deliveryId, status: delivery?.status, error: delivery?.error ?? null }),
  );
}

async function startAgain(root: string) {
  const quit = JSON.parse(readFileSync(join(root, "quit.json"), "utf8"));
  const service = await openService(root);
  await waitFor("recovery", () => {
    const status = service.mailbox.getDelivery(quit.deliveryId)?.delivery.status;
    return status !== undefined && !["queued", "starting", "running"].includes(status);
  });
  await waitFor("the queue to settle", () => settled(service, quit.agentId));
  const delivery = service.mailbox.getDelivery(quit.deliveryId)?.delivery;
  const conversation = await service.run(service.agents.readConversation(quit.agentId));
  writeFileSync(
    join(root, "start.json"),
    JSON.stringify({
      atQuit: { status: quit.status, error: quit.error },
      afterStart: { status: delivery?.status, error: delivery?.error ?? null },
      notices: conversation.messages.filter((message) => message.author === "system").map((message) => message.text),
    }),
  );
  await service.run(service.agents.stop()).catch(() => {});
  service.database.close();
}

if (phase === "quit") {
  await quitDuringTurn(rootArg, CASES.find((kind) => kind === caseArg) ?? "person");
  process.exit(0);
}
if (phase === "start") {
  await startAgain(rootArg);
  process.exit(0);
}

function child(childPhase: string, root: string, kind: Case = "person"): Promise<number | null> {
  const home = join(root, "home");
  const env = { ...process.env, HOME: home, GEMINI_HOME: join(home, ".gemini") };
  const run = spawn(process.execPath, [import.meta.filename, childPhase, root, kind], { stdio: "inherit", env });
  return new Promise((done) => run.on("exit", (code) => done(code)));
}

const continues = sourceText("status.agent.restartContinues");
const stopped = sourceText("status.agent.turnStopped");
interface DeliveryState {
  status?: string;
  error: string | null;
}

interface CaseResult {
  atQuit: DeliveryState;
  afterStart: DeliveryState;
  notices: string[];
}

const report: {
  cases: Partial<Record<Case, CaseResult & { heldPrompts: number; sentAgain: boolean }>>;
  passed: boolean;
  error?: string;
} = { cases: {}, passed: false };
try {
  for (const kind of CASES) {
    const root = await mkdtemp(join(tmpdir(), `openbot-acp-shutdown-${kind}-`));
    try {
      mkdirSync(join(root, "antigravity", "1.5.15", "bin"), { recursive: true });
      mkdirSync(join(root, "home"), { recursive: true });
      writeFileSync(join(root, "antigravity", "1.5.15", "bin", "antigravity"), fakeAgy(root), { mode: 0o755 });
      writeFileSync(join(root, "hold"), "");
      assert.equal(await child("quit", root, kind), 0, `${kind}: the quit run exits cleanly.`);
      rmSync(join(root, "hold"));
      assert.equal(await child("start", root), 0, `${kind}: the start run exits cleanly.`);
      const result: CaseResult = JSON.parse(readFileSync(join(root, "start.json"), "utf8"));
      const prompts = heldPrompts(root);
      const sentAgain = new Set(prompts.map((entry) => entry.pid)).size > 1;
      report.cases[kind] = { ...result, heldPrompts: prompts.length, sentAgain };
      if (kind === "person") {
        assert.equal(
          result.atQuit.status,
          "running",
          "A normal quit leaves the person's message for start-up recovery.",
        );
        assert.equal(sentAgain, true, "The person's message goes to the provider again after the start.");
        assert.equal(result.afterStart.status, "completed", "The person's message completes after the start.");
        assert.ok(result.notices.includes(continues), "The chat says that the agent continues.");
        assert.ok(!result.notices.includes(stopped), "The chat does not say that the agent stopped.");
      } else if (kind === "teammate") {
        assert.equal(sentAgain, false, "A teammate request is not sent again after a restart.");
        assert.equal(result.afterStart.status, "interrupted", "The teammate request ends as interrupted.");
        assert.ok(result.afterStart.error, "The teammate request gives the restart reason.");
      } else {
        assert.equal(result.atQuit.status, "interrupted", "A turn that the user stopped stays stopped.");
        assert.equal(sentAgain, false, "A turn that the user stopped is not sent again.");
        assert.ok(!result.notices.includes(continues), "The chat does not say that the agent continues.");
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
