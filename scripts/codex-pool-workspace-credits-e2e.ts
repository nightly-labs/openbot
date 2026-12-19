import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, DEFAULT_PROVIDER_ACCOUNT_ID } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-pool-workspace-credits-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-codex-pool-credits-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const accountsRoot = join(root, "provider-accounts");
const fakeCodex = join(root, "codex");
const turnLog = join(root, "codex-turns.jsonl");
const emptyAccountFile = join(root, "empty-account");
const releaseFile = join(root, "release-turn");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ProviderAccountStore } = await import("../src/backend/agent/provider-account-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const MARK = "CREDITS-OUT";
const CREDITS_TEXT = "Your workspace is out of credits. Add credits to continue.";
const CATALOG = [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }];
const DEFAULT_CATALOG = [...CATALOG, { model: "gpt-6.1-sol", displayName: "GPT-6.1 Sol" }];

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.172.0\\n");
  process.exit(0);
}
const account = process.env.CODEX_HOME.startsWith(${JSON.stringify(accountsRoot)}) ? "second" : "default";
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const emptyAccount = () => {
  try {
    return readFileSync(${JSON.stringify(emptyAccountFile)}, "utf8").trim();
  } catch {
    return "";
  }
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: account + "@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: account === "second" && !existsSync(${JSON.stringify(join(root, "list-sol"))}) ? ${JSON.stringify(CATALOG)} : ${JSON.stringify(DEFAULT_CATALOG)} } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + account + "-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + account + "-" + process.pid + "-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      const marked = text.includes(${JSON.stringify(MARK)});
      const empty = marked && emptyAccount() === account;
      appendFileSync(${JSON.stringify(turnLog)}, JSON.stringify({ account, turnId, marked, empty }) + "\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      return setTimeout(function finish() {
        if (text.includes("HOLD-TURN") && !existsSync(${JSON.stringify(releaseFile)})) return setTimeout(finish, 20);
        if (empty) {
          const error = { message: ${JSON.stringify(CREDITS_TEXT)}, codexErrorInfo: "usageLimitExceeded" };
          write({ method: "error", params: { threadId: params.threadId, turnId, error, willRetry: false } });
          return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "failed", error } } });
        }
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      }, 20);
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface TurnLog {
  account: "default" | "second";
  turnId: string;
  marked: boolean;
  empty: boolean;
}

interface CaseResult {
  name: string;
  startAccount: string;
  endAccount: string;
  status: string;
  deliveryError: string | null;
  shownErrors: string[];
  markedTurns: TurnLog[];
}

const report: { cases: CaseResult[]; checks: { name: string; passed: boolean }[]; passed: boolean; error?: string } = {
  cases: [],
  checks: [],
  passed: false,
};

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

function turnLogs(): TurnLog[] {
  try {
    return completeLines(readFileSync(turnLog, "utf8"))
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function pass(name: string, condition: boolean, detail?: unknown) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, `${name}: ${JSON.stringify(detail)}`);
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const accounts = new ProviderAccountStore(join(userData, "openbot-provider-accounts-v1.json"), accountsRoot);
await runCauseEffect(accounts.load());
const second = await runCauseEffect(accounts.create("codex"));
assert.ok(second, "The second Codex account was not created.");
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const createService = () =>
  new AgentService({
    store,
    mailbox,
    browser,
    providerAccounts: accounts,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  });
let agents = createService();
const events: AgentEvent[] = [];
agents.on("event", (event: AgentEvent) => events.push(event));

const accountOf = (agentId: string) => store.get(agentId)?.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID;
const fakeAccount = (accountId: string) => (accountId === second.id ? "second" : "default");
const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function create(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: name,
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s first turn to end`, () => idle(agent.id));
  return agent.id;
}

async function runEmptyWorkspaceTurn(name: string, agentId: string): Promise<CaseResult> {
  const startAccount = accountOf(agentId);
  writeFileSync(emptyAccountFile, fakeAccount(startAccount));
  const since = events.length;
  const before = turnLogs().length;
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text: `${MARK} Please check the build.` }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${name}: no delivery`);
  const status = await waitFor(`${name} to end`, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" ? value : null;
  });
  await waitFor(`${name} queue to settle`, () => idle(agentId));
  const result: CaseResult = {
    name,
    startAccount,
    endAccount: accountOf(agentId),
    status,
    deliveryError: mailbox.getDelivery(deliveryId)?.delivery.error ?? null,
    shownErrors: events
      .slice(since)
      .flatMap((event) => (event.type === "error" && event.agentId === agentId ? [event.message] : [])),
    markedTurns: turnLogs()
      .slice(before)
      .filter((turn) => turn.marked),
  };
  report.cases.push(result);
  return result;
}

const showsCreditsText = (result: CaseResult) =>
  result.shownErrors.some((text) => text.includes(CREDITS_TEXT)) || (result.deliveryError ?? "").includes(CREDITS_TEXT);

try {
  let savedId = "";
  await runCauseEffect(
    agents.initialize({
      beforeProviderStart: Effect.gen(function* () {
        const saved = yield* store.createAgent({
          name: "Saved",
          description: "Saved",
          avatarSeed: "saved",
          avatarHue: null,
        });
        savedId = saved.id;
        yield* store.updateAgent({
          agentId: savedId,
          provider: "codex",
          providerAccountId: second.id,
          model: "gpt-6.1-sol",
        });
      }).pipe(Effect.orDie),
    }),
  );

  const account = () =>
    agents
      .getStatus()
      .providers?.find((row) => row.id === "codex")
      ?.accounts?.find((row) => row.id === second.id);
  const listed = await waitFor("the second ChatGPT model list", () => account()?.listedModelIds);
  pass(
    "The second account lists only Luna and the default account also lists Sol",
    listed.length === 1 &&
      listed[0] === "gpt-6-luna" &&
      agents.listModels().some((model) => model.id === "gpt-6.1-sol"),
    listed,
  );
  await waitFor("the saved model to move to Luna", () => store.get(savedId)?.model === "gpt-6-luna");
  pass(
    "A saved mismatch uses a listed model on the same account and keeps the original choice for a return",
    accountOf(savedId) === second.id && store.get(savedId)?.usageLimitReturn?.model === "gpt-6.1-sol",
  );
  const agentId = await create("Select");
  await runCauseEffect(agents.updateAgent({ agentId, model: "gpt-6.1-sol", providerAccountId: null }));
  await runCauseEffect(agents.updateAgent({ agentId, providerAccountId: second.id }));
  pass(
    "Changing only the account selects a listed model",
    accountOf(agentId) === second.id && store.get(agentId)?.model === "gpt-6-luna",
  );
  await assert.rejects(runCauseEffect(agents.updateAgent({ agentId, model: "gpt-6.1-sol" })), /gpt-6.1-sol/u);
  pass(
    "A rejected model leaves the second account and its model in place",
    accountOf(agentId) === second.id && store.get(agentId)?.model === "gpt-6-luna",
  );
  await runCauseEffect(agents.updateAgent({ agentId, model: "gpt-6.1-sol", providerAccountId: null }));
  pass(
    "Switching back to the default account allows Sol",
    accountOf(agentId) === DEFAULT_PROVIDER_ACCOUNT_ID && store.get(agentId)?.model === "gpt-6.1-sol",
  );
  await assert.rejects(
    runCauseEffect(
      agents.updateAgent({
        agentId,
        backupModels: {
          automatic: false,
          order: [{ provider: "codex", model: "gpt-6.1-sol", providerAccountId: second.id }],
        },
      }),
    ),
    /gpt-6.1-sol/u,
  );
  const invalid = {
    name: "Invalid",
    description: "Invalid",
    avatarSeed: "invalid",
    avatarHue: null,
    initialMessage: "Hello.",
    model: "gpt-6.1-sol",
    providerAccountId: second.id,
  };
  await assert.rejects(runCauseEffect(agents.createAgent({ ...invalid, provider: "codex" })), /gpt-6.1-sol/u);
  await assert.rejects(runCauseEffect(agents.createAgent(invalid)), {
    message: sourceText("error.agent.modelUnavailable"),
  });
  const busy = await create("Busy");
  const turns = turnLogs().length;
  await runCauseEffect(agents.sendMessage({ agentId: busy, text: "HOLD-TURN" }));
  await waitFor("a running turn", () => turnLogs().length > turns);
  const sol = { agentId: busy, model: "gpt-6.1-sol" };
  const legacyChoice = { ...sol, providerAccountId: second.id };
  await assert.rejects(runCauseEffect(agents.updateAgent(legacyChoice)), /gpt-6.1-sol/u);
  const accepted = await runCauseEffect(agents.updateAgent(legacyChoice, undefined, true, false));
  assert.equal(accepted.pendingRuntime?.providerAccountId, second.id);
  await runCauseEffect(agents.updateAgent({ agentId: busy, model: "gpt-6-luna" }));
  await assert.rejects(runCauseEffect(agents.updateAgent(sol)), /gpt-6.1-sol/u);
  const edited = await runCauseEffect(agents.updateAgent(sol, undefined, true, false));
  pass(
    "An older client can edit its queued model on the second account",
    edited.pendingRuntime?.providerAccountId === second.id && edited.pendingRuntime.model === sol.model,
  );
  await writeFile(releaseFile, "");
  await waitFor("the pending change to settle", () => idle(busy) && !store.get(busy)?.pendingRuntime);
  pass(
    "The host applies the older client's accepted choice after the turn",
    accountOf(busy) === second.id && store.get(busy)?.model === sol.model,
    store.get(busy)?.model,
  );

  await runCauseEffect(accounts.setPool("codex", { leftOut: [] }));
  const pin = await runCauseEffect(agents.updateAgent({ agentId, providerAccountId: second.id }, busy));
  pass(
    "Pinning a pooled account alone picks a model that the account lists",
    pin.providerAccountId === second.id && pin.pinnedAccountId === second.id && pin.model === "gpt-6-luna",
  );
  await runCauseEffect(accounts.setPool("codex", null));
  await writeFile(join(root, "list-sol"), "");
  await runCauseEffect(agents.stop());
  agents = createService();
  agents.on("event", (event: AgentEvent) => events.push(event));
  await runCauseEffect(agents.initialize());
  await waitFor("the updated account list", () => account()?.listedModelIds?.includes("gpt-6.1-sol"));
  await waitFor("the original model to return", () => store.get(savedId)?.model === "gpt-6.1-sol");
  pass(
    "The same account returns to Sol when it lists Sol again",
    accountOf(savedId) === second.id &&
      !store.get(savedId)?.usageLimitReturn &&
      account()?.listedModelIds?.includes("gpt-6.1-sol") === true,
  );
  const alone = await create("Alone");
  const aloneResult = await runEmptyWorkspaceTurn("Pool off", alone);
  pass(
    "With Pool accounts off, the agent stays on its account and the chat shows the credits text",
    aloneResult.status === "failed" &&
      aloneResult.endAccount === aloneResult.startAccount &&
      showsCreditsText(aloneResult) &&
      aloneResult.markedTurns.length === 1,
    aloneResult,
  );

  await runCauseEffect(accounts.setPool("codex", { leftOut: [] }));

  const pinned = await create("Pinned");
  await runCauseEffect(store.updateAgent({ agentId: pinned, pinnedAccountId: accountOf(pinned) }));
  const pinnedResult = await runEmptyWorkspaceTurn("Pool on, pinned account", pinned);
  pass(
    "With Pool accounts on, an agent that keeps a pinned account stays on it and the chat shows the credits text",
    pinnedResult.status === "failed" &&
      pinnedResult.endAccount === pinnedResult.startAccount &&
      showsCreditsText(pinnedResult) &&
      pinnedResult.markedTurns.length === 1,
    pinnedResult,
  );

  const pooled = await create("Pooled");
  const pooledResult = await runEmptyWorkspaceTurn("Pool on", pooled);
  const otherAccount = pooledResult.startAccount === second.id ? "default" : "second";
  pass(
    "With Pool accounts on, an empty workspace moves the agent to the other account and the message is answered",
    pooledResult.status === "completed" &&
      pooledResult.endAccount !== pooledResult.startAccount &&
      pooledResult.markedTurns.some((turn) => turn.account === otherAccount && !turn.empty),
    pooledResult,
  );
  pass("The chat does not show the credits text after the move", !showsCreditsText(pooledResult), pooledResult);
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
