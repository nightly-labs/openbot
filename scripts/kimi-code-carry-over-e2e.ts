import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import runtimeLock from "../native-runtime.lock.json";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { isRecord } from "../src/backend/protocol";
import { completeLines } from "./complete-lines";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/kimi-code-carry-over-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-kimi-code-carry-over-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const state = join(root, "kimi-state");
const fakeLog = join(root, "kimi.jsonl");
const kimiExecutable = join(root, "bin", "kimi");
const KIMI_MODEL = "kimi-for-coding";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KIMI_CODE_SESSION = /^session_[0-9a-f-]+$/i;
const kimiSignIn = join(home, ".kimi", "credentials", "kimi-code.json");
const kimiCodeSignIn = join(home, ".kimi-code", "credentials", "kimi-code.json");
const FAKE_SIGN_IN = `${JSON.stringify({ access_token: "fake-access", refresh_token: "fake-refresh", expires_at: 0 })}\n`;

process.env.HOME = home;
process.env.OPENBOT_KIMI_PATH = kimiExecutable;
process.env.KIMI_SHARE_DIR = join(home, ".kimi");
process.env.KIMI_CODE_HOME = join(home, ".kimi-code");
process.env.KIMI_CODE_BASE_URL = "http://127.0.0.1:9";
mkdirSync(home, { recursive: true });
mkdirSync(state, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { ProviderAccountStore } = await import("../src/backend/agent/provider-account-store");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface KimiLogEntry {
  event: string;
  version: string;
  method: string | null;
  sessionId: string | null;
  kimiCodeCredentials: boolean;
}

function kimiLogEntry(value: unknown): KimiLogEntry {
  const text = (key: string) => (isRecord(value) && typeof value[key] === "string" ? value[key] : null);
  return {
    event: text("event") ?? "",
    version: text("version") ?? "",
    method: text("method"),
    sessionId: text("sessionId"),
    kimiCodeCredentials: isRecord(value) && value.kimiCodeCredentials === true,
  };
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}
const report: { passed: boolean; checks: typeof checks; error?: string } = { passed: false, checks };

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

function kimiLog(): KimiLogEntry[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => kimiLogEntry(JSON.parse(line)));
}

function restores(entries: readonly KimiLogEntry[], sessionId: string) {
  return entries.filter(
    (entry) =>
      entry.event === "request" &&
      (entry.method === "session/load" || entry.method === "session/resume") &&
      entry.sessionId === sessionId,
  );
}

function newSessions(entries: readonly KimiLogEntry[]) {
  return entries.filter((entry) => entry.event === "request" && entry.method === "session/new");
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

async function useKimi(version: string) {
  await installFakeAgent(kimiExecutable, "kimi-code", {
    FAKE_LOG: fakeLog,
    FAKE_STATE: state,
    FAKE_KIMI_VERSION: version,
  });
}

await useKimi("1.52.0");
mkdirSync(join(home, ".kimi", "credentials"), { recursive: true, mode: 0o700 });
await writeFile(kimiSignIn, FAKE_SIGN_IN, { mode: 0o600 });

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const providerAccounts = new ProviderAccountStore(join(userData, "accounts.json"), join(root, "accounts"));
await runCauseEffect(providerAccounts.load());
const startService = () =>
  new AgentService({
    store,
    mailbox,
    browser,
    providerAccounts,
    preferredProvider: "kimi",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "kimi"),
  });
let agents = startService();

async function restart(version: string) {
  await runCauseEffect(agents.stop());
  await useKimi(version);
  agents = startService();
  await runCauseEffect(agents.initialize());
}

function agentNow(agentId: string): AgentSummary {
  const agent = store.list().find((candidate) => candidate.id === agentId);
  if (!agent) throw new Error(`Agent ${agentId} is gone.`);
  return agent;
}

function sessionRows(agentId: string) {
  const threadId = agentNow(agentId).threadId;
  return (threadId ? store.database.listProviderSessions(threadId) : []).map(
    ({ provider, externalSessionId, state: rowState }) => ({ provider, externalSessionId, state: rowState }),
  );
}

function activeSession(agentId: string): string | null {
  return sessionRows(agentId).find((row) => row.state === "active")?.externalSessionId ?? null;
}

function idle(agentId: string): boolean {
  return !agents
    .listQueue(agentId)
    .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
}

async function send(agentId: string, text: string) {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  if (!deliveryId) throw new Error("The message has no delivery.");
  const status = await waitFor("the message to end", () => {
    const current = mailbox.getDelivery(deliveryId)?.delivery.status;
    return current === "completed" || current === "failed" || current === "interrupted" ? current : null;
  }).catch(() => null);
  return { status, error: mailbox.getDelivery(deliveryId)?.delivery.error ?? null };
}

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks that a Kimi CLI chat opens again in Kimi Code.",
      avatarSeed: name.toLowerCase().replaceAll(" ", "-"),
      avatarHue: null,
      initialMessage: "First message.",
      provider: "kimi",
      model: KIMI_MODEL,
    }),
  );
  await waitFor(`the first turn of ${name} to end`, () => idle(agent.id) && activeSession(agent.id));
  return agent.id;
}

function fileMode(path: string): string {
  return (statSync(path).mode & 0o777).toString(8);
}

function readOrNull(path: string): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

try {
  await runCauseEffect(agents.initialize());
  const carried = await createAgent("Carried chat");
  const notCarried = await createAgent("Chat that migrate skips");
  const oldCarried = activeSession(carried);
  const oldNotCarried = activeSession(notCarried);
  if (!oldCarried || !oldNotCarried) throw new Error("An agent has no Kimi CLI session.");
  check("0. Kimi CLI 1.52.0 gives bare UUID sessions", UUID.test(oldCarried) && UUID.test(oldNotCarried), {
    oldCarried,
    oldNotCarried,
  });
  check("0. Kimi CLI 1.52.0 does not get a Kimi Code sign-in", readOrNull(kimiCodeSignIn) === null);
  await runCauseEffect(agents.signOutProvider("kimi"));
  check(
    "0. Kimi CLI uses the logout command",
    kimiLog().some((entry) => entry.event === "cli-logout"),
  );
  check("0. Sign-out keeps the original chat", activeSession(carried) === oldCarried);
  await writeFile(join(state, "migrate-skip.json"), JSON.stringify([oldNotCarried]));

  const beforeUpgrade = kimiLog().length;
  await restart(runtimeLock.kimi.version);
  const firstKimiCode = await waitFor("Kimi Code to start", () =>
    kimiLog()
      .slice(beforeUpgrade)
      .find((entry) => entry.event === "acp" && entry.version === runtimeLock.kimi.version),
  );
  check(
    "1. the sign-in is in the Kimi Code folder before Kimi Code starts",
    firstKimiCode.kimiCodeCredentials === true,
  );
  check("1. the copied sign-in has the same bytes", readOrNull(kimiCodeSignIn) === FAKE_SIGN_IN);
  check("1. only the owner can read the copied sign-in", fileMode(kimiCodeSignIn) === "600", {
    mode: fileMode(kimiCodeSignIn),
  });

  const failureSwitch = join(state, "migrate-fails");
  await writeFile(failureSwitch, "");
  const beforeFailure = kimiLog().length;
  const failed = await send(carried, "Open the session while migration is unavailable.");
  check("a failed migration ends the turn", failed.status === "failed", failed);
  check("a failed migration keeps the original session active", activeSession(carried) === oldCarried);
  check("a failed migration creates no session", newSessions(kimiLog().slice(beforeFailure)).length === 0);
  await rm(failureSwitch);

  const beforeCarried = kimiLog().length;
  const first = await send(carried, "A message after the update to Kimi Code.");
  const carriedEntries = kimiLog().slice(beforeCarried);
  const expected = `ses_${oldCarried}`;
  check("2. the message after the update completes", first.status === "completed", first);
  check("2. OpenBot tried the old session first", restores(carriedEntries, oldCarried).length >= 1, {
    entries: carriedEntries,
  });
  check(
    "2. kimi migrate --run ran once",
    kimiLog()
      .slice(beforeUpgrade)
      .filter((entry) => entry.event === "migrate").length === 1,
  );
  check("2. OpenBot opened the migrated session", restores(carriedEntries, expected).length >= 1, {
    entries: carriedEntries,
  });
  check("2. OpenBot did not start a new session", newSessions(carriedEntries).length === 0, {
    entries: carriedEntries,
  });
  check("2. the migrated session is now active", activeSession(carried) === expected, { rows: sessionRows(carried) });
  check(
    "2. the old session is no longer active",
    sessionRows(carried).some((row) => row.externalSessionId === oldCarried && row.state !== "active"),
    { rows: sessionRows(carried) },
  );

  const beforeNext = kimiLog().length;
  const next = await send(carried, "The next message.");
  const nextEntries = kimiLog().slice(beforeNext);
  check("3. the next message completes", next.status === "completed", next);
  check("3. the next message does not try the old session", restores(nextEntries, oldCarried).length === 0, {
    entries: nextEntries,
  });

  const beforeSkipped = kimiLog().length;
  const skipped = await send(notCarried, "A message for a chat that migrate did not move.");
  const skippedEntries = kimiLog().slice(beforeSkipped);
  const replacement = activeSession(notCarried);
  check("4. a chat that migrate did not move still completes", skipped.status === "completed", skipped);
  check(
    "4. a new Kimi Code session replaces it",
    replacement !== null && replacement !== `ses_${oldNotCarried}` && KIMI_CODE_SESSION.test(replacement),
    { rows: sessionRows(notCarried) },
  );
  check("4. migrate did not run again", skippedEntries.filter((entry) => entry.event === "migrate").length === 0, {
    entries: skippedEntries,
  });

  await writeFile(kimiSignIn, `${JSON.stringify({ access_token: "changed" })}\n`, { mode: 0o600 });
  await restart(runtimeLock.kimi.version);
  const later = await send(carried, "A message after one more restart.");
  check("5. a message after one more restart completes", later.status === "completed", later);
  check("5. OpenBot does not replace a Kimi Code sign-in that exists", readOrNull(kimiCodeSignIn) === FAKE_SIGN_IN);

  const kept = activeSession(carried);
  await writeFile(join(state, "refuse-resume.json"), JSON.stringify([kept]));
  await restart(runtimeLock.kimi.version);
  const beforeRefused = kimiLog().length;
  const refused = await send(carried, "A message while Kimi Code lists the session but cannot open it.");
  const refusedEntries = kimiLog().slice(beforeRefused);
  check("6. a listed session that Kimi Code cannot open does not complete", refused.status !== "completed", refused);
  check(
    "6. OpenBot confirmed with session/list",
    refusedEntries.some((entry) => entry.method === "session/list"),
    {
      entries: refusedEntries,
    },
  );
  check("6. OpenBot keeps the listed session", activeSession(carried) === kept, { rows: sessionRows(carried) });
  check("6. OpenBot did not start a new session", newSessions(refusedEntries).length === 0, {
    entries: refusedEntries,
  });
  await writeFile(join(state, "refuse-resume.json"), "[]");
  const reopened = await send(carried, "A message after Kimi Code can open the session again.");
  check("6. the next message completes in the same session", reopened.status === "completed", reopened);
  check("6. the same session is still active", activeSession(carried) === kept, { rows: sessionRows(carried) });

  const beforeSignOut = kimiLog().length;
  await runCauseEffect(agents.signOutProvider("kimi"));
  check(
    "7. Kimi Code signs out through ACP",
    kimiLog()
      .slice(beforeSignOut)
      .some((entry) => entry.method === "logout"),
  );
  check("7. Sign-out keeps the imported session", activeSession(carried) === kept);
  await rm(kimiCodeSignIn);
  await restart(runtimeLock.kimi.version);
  const afterSignOut = await send(carried, "A message after a sign-out of Kimi Code.");
  check("7. a message after a sign-out of Kimi Code ends", afterSignOut.status !== null, afterSignOut);
  check("7. OpenBot does not put the Kimi sign-in back after a sign-out", readOrNull(kimiCodeSignIn) === null);
  await writeFile(kimiCodeSignIn, FAKE_SIGN_IN, { mode: 0o600 });
  await restart(runtimeLock.kimi.version);
  const signedInAgain = await send(carried, "Continue the same chat after sign-in.");
  check("8. Sign-in opens the same chat", signedInAgain.status === "completed" && activeSession(carried) === kept);

  report.passed = checks.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
