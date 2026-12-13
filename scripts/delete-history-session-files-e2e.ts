import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/delete-history-session-files-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-delete-history-files-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeAgy = join(root, "antigravity", "1.5.15", "bin", "antigravity");

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_AGY = `#!/usr/bin/env node
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") { process.stdout.write("1.5.15" + NL); process.exit(0); }
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "gemini-flash", name: "gemini-flash" }], currentModelId: "gemini-flash" };
let sessions = 0;
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: { sessionId: "agy-" + process.pid + "-" + ++sessions, models } });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: { sessionId: params.sessionId, models } });
  if (message.method === "session/prompt") {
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const hashed = (id: string) => createHash("sha256").update(id).digest("hex");
const sessionFiles = (externalSessionId: string, sessionId: string) => ({
  handoff: join(userData, "provider-handoffs", hashed(externalSessionId)),
  workSteps: join(userData, "provider-work-steps", "v2", hashed(sessionId)),
  legacyWorkSteps: join(userData, "provider-work-steps", hashed(externalSessionId)),
});

const report: {
  before?: { sessions: number; files: Record<string, boolean> };
  after?: { sessionRows: { state: string }[]; files: Record<string, boolean>; messages: number };
  nextTurn?: { newSession: boolean; reply: boolean };
  passed: boolean;
  error?: string;
} = { passed: false };

await mkdir(join(root, "antigravity", "1.5.15", "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });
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
const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));
try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Delete history",
      description: "Checks that Delete history removes the provider files of the chat.",
      avatarSeed: "delete-history",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-flash",
      initialMessage: "Start.",
    }),
  );
  await waitFor("the first turn to end", () => idle(agent.id));
  const threadId = store.list().find((candidate) => candidate.id === agent.id)?.threadId;
  assert.ok(threadId, "The agent has a main thread.");
  const sessions = database.listProviderSessions(threadId);
  assert.ok(sessions.length > 0, "The first turn bound a provider session.");
  const planted = sessions.map((session) => sessionFiles(session.externalSessionId, session.id));
  for (const files of planted)
    for (const path of Object.values(files)) {
      await mkdir(resolve(path, ".."), { recursive: true });
      await writeFile(path, "Private chat text of the deleted history.", { mode: 0o600 });
    }
  const fileState = () =>
    Object.fromEntries(
      planted.flatMap((files, index) =>
        Object.entries(files).map(([name, path]) => [`${index}:${name}`, existsSync(path)]),
      ),
    );
  report.before = { sessions: sessions.length, files: fileState() };

  await runCauseEffect(agents.deleteAgentHistory(agent.id));
  const cleared = await runCauseEffect(agents.readConversation(agent.id));
  report.after = {
    sessionRows: database.listProviderSessions(threadId).map((session) => ({ state: session.state })),
    files: fileState(),
    messages: cleared.messages.length,
  };
  assert.equal(report.after.messages, 0, "Delete history removes the messages.");
  assert.ok(
    Object.values(report.after.files).every((exists) => !exists),
    "Delete history removes the handoff and work-step files of the chat's sessions.",
  );
  assert.equal(report.after.sessionRows.length, sessions.length, "The provider session rows stay.");
  assert.ok(
    report.after.sessionRows.every((session) => session.state !== "active"),
    "The old provider sessions are no longer active.",
  );

  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "A new message after Delete history." }));
  await waitFor("the next turn to end", () => idle(agent.id));
  const next = await runCauseEffect(agents.readConversation(agent.id));
  const active = database.listProviderSessions(threadId).filter((session) => session.state === "active");
  report.nextTurn = {
    newSession:
      active.length === 1 && sessions.every((session) => session.externalSessionId !== active[0]?.externalSessionId),
    reply: next.messages.some((message) => message.author === "assistant" && message.text.includes("Done.")),
  };
  assert.ok(report.nextTurn.newSession, "The next message starts a new provider session.");
  assert.ok(report.nextTurn.reply, "The agent answers after Delete history.");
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
