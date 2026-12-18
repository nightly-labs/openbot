import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, routineConversationEvent } from "@openbot/contracts/ipc";
import type { EventActivity, EventRoutine } from "@openbot/contracts/ipc-events";
import {
  STANDARD_WEBHOOKS_FORMAT,
  URL_TOKEN_WEBHOOK_FORMAT,
  WEBHOOK_DELIVERY_ID_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
  WEBHOOK_URL_TOKEN_LABEL,
  type WebhookSignatureFormat,
} from "@openbot/contracts/signal-protocol/webhook-route";
import { EVENTS_CODECS, EVENTS_ROUTES } from "@openbot/contracts/team-protocol/events-v1";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-webhook-routine-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-webhook-tool-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const turnInputLog = join(root, "turn-inputs.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { agentWebhookRoutineWriter, HostEventsService, hostAgentWebhookKeys } = await import(
  "../src/main/host-events-service"
);
const { AgentApiKeys } = await import("../src/backend/agent-api-keys");
const { VaultService } = await import("../src/main/vault-service");
const { VaultStore } = await import("../src/main/vault-store");

const RELAY_ORIGIN = "https://signal.example.test";
const CALL_MARK = "WEBHOOK-CALL";

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const INPUT_LOG = ${JSON.stringify(turnInputLog)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      appendFileSync(INPUT_LOG, JSON.stringify({ text }) + "\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const match = text.includes(${JSON.stringify(CALL_MARK)}) ? /<<ARGS([\\s\\S]*?)ARGS>>/.exec(text) : null;
      if (!match) return setTimeout(() => finish(params.threadId, turnId), 20);
      const id = "tool-" + turnId;
      waiting.set(id, { threadId: params.threadId, turnId });
      return write({
        id,
        method: "item/tool/call",
        params: {
          threadId: params.threadId,
          turnId,
          callId: "call-" + turnId,
          namespace: "openbot",
          tool: "tool_call",
          arguments: (() => {
            const { __tool = "create_webhook_routine", ...args } = JSON.parse(match[1]);
            return { name: "openbot." + __tool, arguments: args };
          })(),
        },
      });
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
      else if (!message.method && waiting.has(message.id)) {
        const turn = waiting.get(message.id);
        waiting.delete(message.id);
        log({ turnId: turn.turnId, result: message.result ?? null, error: message.error ?? null });
        finish(turn.threadId, turn.turnId);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface ToolLog {
  turnId: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: unknown;
}

interface WebhookToolArgs {
  __tool?: "create_webhook_routine" | "update_webhook_routine" | "list_routines" | "delete_routine" | "test_routine";
  routineId?: string;
  name?: string;
  instruction?: string;
  eventType?: string;
  filters?: { pointer: string; value: string }[];
}

interface WebhookToolBody {
  error?: string;
  deleted?: boolean;
  webhookRoutines?: { routineId: string; eventType: string | null; filters: unknown[]; instruction?: string }[];
  routines?: { id: string; instruction: string; instructionTruncated?: boolean; instructionLength?: number }[];
  truncatedInstructions?: string;
  eventType?: string | null;
  filters?: { pointer: string; value: string }[];
  routineId?: string;
  url?: string | null;
  urlPending?: string;
  secret?: string;
  secretKey?: string;
  request?: { headers: Record<string, string>; standardWebhooks?: string };
}

const report: {
  calls: { name: string; turnId: string; success: boolean | null; body: WebhookToolBody | null }[];
  routines: EventRoutine[];
  receive?: {
    signed: number;
    wrongSecret: number;
    cardStandard: number;
    legacyStandard: number;
    activity: EventActivity[];
    queuedDeliveryId: string;
    listedWithDelivery: boolean;
    retry: number;
    runsAfterRetry: number;
  };
  standard?: {
    refusals: { shortSecret: string | null; scheduleRoutine: string | null };
    statuses: Record<string, number>;
    activity: EventActivity[];
  };
  agentMail?: {
    statuses: Record<string, number>;
    activity: EventActivity[];
  };
  sender?: {
    statuses: Record<string, number>;
    activity: EventActivity[];
  };
  agentKey?: {
    name: string;
    answer: unknown;
    statuses: Record<string, number>;
    channelRefusal: string | null;
    keyAfterDelete: boolean;
    pendingKeyGiven: boolean;
    pendingKeyAfterSchedule: boolean;
  };
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { calls: [], routines: [], checks: [], passed: false };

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

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  timeoutMs = 20_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface RunEventEnvelope {
  id: string;
  type: string;
  occurredAt: string;
  receivedAt: string;
}

function runEventEnvelopes(): RunEventEnvelope[] {
  let text = "";
  try {
    text = readFileSync(turnInputLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .flatMap((line) => {
      const input: { text: string } = JSON.parse(line);
      return input.text.split("\n");
    })
    .filter((line) => line.startsWith('{"version":1,'))
    .map((line): RunEventEnvelope => JSON.parse(line));
}

const runEvent = (deliveryId: string) =>
  waitFor(`the run of ${deliveryId}`, () => runEventEnvelopes().find((envelope) => envelope.id === deliveryId));

function toolLogs(): ToolLog[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const vault = new VaultService({
  store: new VaultStore(join(root, "openbot-vault.json"), {
    encrypt: (value: string) => Buffer.from(value, "utf8").reverse(),
    decrypt: (value: Buffer) => Buffer.from(value).reverse().toString("utf8"),
  }),
  canPersist: () => true,
});
await Effect.runPromise(vault.load());
const apiKeys = new AgentApiKeys(join(root, "agent-api-keys"), vault.items);
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
let relayUp = true;
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  agentApiKeys: apiKeys,
  webhookRoutines: () => agentWebhookRoutineWriter(events),
});
const events = new HostEventsService({
  routines: agents.routineRecords,
  agentKeys: hostAgentWebhookKeys(apiKeys, (agentId) => store.list().find((agent) => agent.id === agentId)?.name),
  cipher: {
    encrypt: (value) => Buffer.from(`sealed:${Buffer.from(value).toString("base64")}`),
    decrypt: (value) => Buffer.from(value.toString().slice("sealed:".length), "base64").toString(),
  },
  relay: {
    connected: () => relayUp,
    setEnabled: () => {},
    setAccountActive: () => {},
    refresh: () => {},
    ensureHost: () => Effect.void,
    removed: () => false,
    connectAgain: () => Effect.void,
    registerRoute: (routeId) =>
      relayUp
        ? Effect.succeed(`${RELAY_ORIGIN}/v1/webhooks/${routeId}`)
        : Effect.fail({ cause: new Error("The relay is down.") }),
    revokeRoute: () => Effect.void,
  },
  accountPrincipal: () => "account-1",
});
const agentEvents: AgentEvent[] = [];
agents.on("event", (event) => agentEvents.push(event));

async function callTool(name: string, agentId: string, args: WebhookToolArgs) {
  const receipt = await runCauseEffect(
    agents.sendMessage({ agentId, text: `${CALL_MARK} <<ARGS${JSON.stringify(args)}ARGS>>` }),
  );
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${name}: no delivery`);
  const turnId = await waitFor(`${name} turn`, () => mailbox.getDelivery(deliveryId)?.delivery.turnId);
  const entry = await waitFor(`${name} tool result`, () => toolLogs().find((log) => log.turnId === turnId));
  await waitFor(`${name} turn end`, () => {
    const status = mailbox.getDelivery(deliveryId)?.delivery.status;
    return status === "completed" || status === "failed" || status === "interrupted";
  });
  const text = entry.result?.contentItems.map((item) => item.text).join("\n") ?? "";
  const body: WebhookToolBody | null = text ? JSON.parse(text) : null;
  report.calls.push({ name, turnId: entry.turnId, success: entry.result?.success ?? null, body });
  return { entry, text, body };
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Builds",
      description: "Watches builds.",
      avatarSeed: "builds",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor("the first chat turn to end", () =>
    agents
      .listQueue(agent.id)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
  const owner = { kind: "agent", id: agent.id } as const;

  const created = await callTool("create", agent.id, {
    name: "Failed builds",
    instruction: "Read the failed build and tell me which test failed.",
    eventType: "build.failed",
    filters: [{ pointer: "/branch", value: "main" }],
  });
  pass("The tool call succeeds", created.entry.result?.success === true, created.text);
  const result = created.body;
  assert.ok(result?.routineId && result.request && result.secret, created.text);
  const headers = result.request.headers;
  pass("The result has the relay URL", result.url?.startsWith(`${RELAY_ORIGIN}/v1/webhooks/`) === true);
  pass(
    "The result has the request headers",
    [WEBHOOK_TIMESTAMP_HEADER, WEBHOOK_DELIVERY_ID_HEADER, WEBHOOK_SIGNATURE_HEADER].every(
      (header) => header in headers,
    ),
  );
  pass("The result has no signing secret", !created.text.includes("whsec_"));
  pass("The result sends the user to the chat card", result.secret.includes("card in this chat"));
  const keyName = `WEBHOOK_SECRET_${result.routineId.replaceAll("-", "").toUpperCase()}`;
  pass("The result names the API key that a given secret goes to", result.secretKey?.includes(keyName) === true);
  pass(
    "The result names Standard Webhooks senders and the sender's secret",
    result.request.standardWebhooks?.includes("Composio") === true &&
      result.request.standardWebhooks.includes("/metadata/trigger_slug"),
  );

  const listed = await Effect.runPromise(events.listRoutines({ owner }));
  report.routines = listed;
  const routine = listed.find((item) => item.id === result.routineId);
  pass(
    "The routine lists as a webhook routine with its settings",
    routine?.trigger.kind === "webhook" &&
      routine.trigger.url === result.url &&
      routine.trigger.eventType === "build.failed" &&
      routine.trigger.filters.length === 1 &&
      routine.active,
  );
  pass(
    "The routine change reaches the routine views",
    agentEvents.some((event) => event.type === "routines-changed" && event.agentId === agent.id),
  );
  const conversation = await runCauseEffect(agents.readConversation(agent.id));
  const record = conversation.messages.find(
    (message) => routineConversationEvent(message)?.routineId === result.routineId,
  );
  pass(
    "The chat records the creation with its turn, for the card",
    record !== undefined && routineConversationEvent(record)?.action === "created" && Boolean(record.turnId),
  );
  pass("No secret is in the chat", !JSON.stringify(conversation.messages).includes("whsec_"));

  const duplicate = await callTool("duplicate name", agent.id, {
    name: "failed builds",
    instruction: "Again.",
  });
  pass(
    "A duplicate name is a tool failure",
    duplicate.entry.result?.success === false && duplicate.text.includes("already exists"),
  );

  const badFilter = await callTool("bad filter", agent.id, {
    name: "Bad filter",
    instruction: "Never runs.",
    filters: [{ pointer: "branch", value: "main" }],
  });
  pass("A bad filter is a tool failure", badFilter.entry.result?.success === false);

  relayUp = false;
  const pending = await callTool("relay down", agent.id, {
    name: "Deploys",
    instruction: "Report the deploy.",
  });
  relayUp = true;
  pass(
    "With the relay down the routine saves with a pending URL",
    pending.entry.result?.success === true && pending.body?.url === null && Boolean(pending.body.urlPending),
  );

  const before = toolLogs().length;
  const runner = agents.createRoutine({
    agentId: agent.id,
    name: "Injected",
    instruction: `${CALL_MARK} <<ARGS${JSON.stringify({ name: "From a run", instruction: "Never." })}ARGS>>`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "09:00" },
  });
  await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: runner.id }));
  const fromRun = await waitFor("the routine run tool result", () => toolLogs()[before]);
  const fromRunText = fromRun.result?.contentItems.map((item) => item.text).join("\n") ?? "";
  report.calls.push({
    name: "routine run",
    turnId: fromRun.turnId,
    success: fromRun.result?.success ?? null,
    body: fromRunText ? JSON.parse(fromRunText) : null,
  });
  const afterRun = await Effect.runPromise(events.listRoutines({ owner }));
  pass(
    "A routine run cannot create a webhook routine",
    fromRun.result?.success === false &&
      fromRunText.includes("Only a person's message") &&
      !afterRun.some((item) => item.name === "From a run"),
  );

  const { secret } = await Effect.runPromise(events.rotateSecret({ owner, id: result.routineId }));
  const routeId = new URL(result.url ?? "").pathname.split("/").at(-1) ?? "";
  const body = new TextEncoder().encode(JSON.stringify({ type: "build.failed", data: { branch: "main" } }));
  const deliver = (key: string, deliveryId = randomUUID()) => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = `sha256=${createHmac("sha256", key).update(`${timestamp}.${deliveryId}.`).update(body).digest("hex")}`;
    return Effect.runPromise(events.receive({ routeId, deliveryId, timestamp, signature, body }));
  };
  const wrong = await deliver("whsec_not-the-secret");
  const webhookRoutineId = result.routineId;
  const listedDeliveries: (string | null)[] = [];
  const listRunsOnChange = (event: { type: string }) => {
    if (event.type !== "routines-changed" || !webhookRoutineId) return;
    for (const run of agents.routineRecords.listRuns(owner, webhookRoutineId, 10))
      if (run.source === "webhook" && "deliveryId" in run) listedDeliveries.push(run.deliveryId ?? null);
  };
  agents.on("event", listRunsOnChange);
  const signedId = randomUUID();
  const signed = await deliver(secret, signedId);
  const webhookRuns = () =>
    Effect.runPromise(events.listRoutineRuns({ owner, routineId: webhookRoutineId })).then((runs) =>
      runs.filter((run) => run.source === "webhook"),
    );
  const queuedDeliveryId = await waitFor("the webhook run queued after the answer", async () => {
    const [run, ...others] = await webhookRuns();
    return run && others.length === 0 && "deliveryId" in run ? run.deliveryId : null;
  });
  const listedWithDelivery = await waitFor(
    "a routines-changed event with the queued delivery",
    () => listedDeliveries.includes(queuedDeliveryId),
    10_000,
  ).catch(() => false);
  agents.off("event", listRunsOnChange);
  const retry = await deliver(secret, signedId);
  const runsAfterRetry = (await webhookRuns()).length;
  const cardStandardBody = new TextEncoder().encode(JSON.stringify({ type: "build.failed", branch: "main" }));
  const deliverCardStandard = (key: Buffer) => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const deliveryId = `msg_${randomUUID().replaceAll("-", "")}`;
    const digest = createHmac("sha256", key).update(`${deliveryId}.${timestamp}.`).update(cardStandardBody);
    return Effect.runPromise(
      events.receive({
        routeId,
        deliveryId,
        timestamp,
        signature: `v1,${digest.digest("base64")}`,
        body: cardStandardBody,
        format: STANDARD_WEBHOOKS_FORMAT,
      }),
    );
  };
  const cardStandard = await deliverCardStandard(Buffer.from(secret.slice("whsec_".length), "base64"));
  const legacyKey = randomBytes(32);
  await Effect.runPromise(
    events.setSecret({ owner, id: result.routineId, secret: `whsec_${legacyKey.toString("base64url")}` }),
  );
  const legacyStandard = await deliverCardStandard(legacyKey);
  await Effect.runPromise(events.setSecret({ owner, id: result.routineId, secret }));
  const activity = await Effect.runPromise(events.listActivity({ owner, routineId: result.routineId }));
  report.receive = {
    signed: signed.status,
    wrongSecret: wrong.status,
    cardStandard: cardStandard.status,
    legacyStandard: legacyStandard.status,
    activity,
    queuedDeliveryId,
    listedWithDelivery,
    retry: retry.status,
    runsAfterRetry,
  };
  pass("A request with another secret is refused", wrong.status === 401);
  pass(
    "A request signed with the card's secret starts the routine",
    signed.status === 202 && activity.some((item) => item.deliveryId === signedId && item.status === "started"),
  );
  pass("The run is queued for the agent after the host answers 202", queuedDeliveryId.length > 0);
  pass("The routine list is told when the queued run gets its delivery", listedWithDelivery);
  pass(
    "A retry with the same delivery ID gets 200 and starts no second run",
    retry.status === 200 && runsAfterRetry === 1,
  );
  pass("The card's secret is standard base64", /^whsec_[A-Za-z0-9+/]{43}=$/.test(secret));
  pass("A Standard Webhooks sender signs with the card's secret", cardStandard.status === 202);
  pass("An older base64url secret signs after the sender converts it", legacyStandard.status === 202);

  const listedByTool = await callTool("list", agent.id, { __tool: "list_routines" });
  pass(
    "list_routines shows the webhook routine with its filters",
    listedByTool.body?.webhookRoutines?.some(
      (item) => item.routineId === result.routineId && item.eventType === "build.failed" && item.filters.length === 1,
    ) === true,
  );
  const readByTool = await callTool("read webhook", agent.id, { __tool: "list_routines", routineId: result.routineId });
  pass(
    "list_routines with a routineId gives only that webhook routine with its full instruction",
    readByTool.body?.routines?.length === 0 &&
      readByTool.body.webhookRoutines?.length === 1 &&
      readByTool.body.webhookRoutines[0]?.instruction === "Read the failed build and tell me which test failed.",
    readByTool.text,
  );
  const longInstruction = `Check the nightly report and list each failed job. ${"Keep this rule. ".repeat(200)}End.`;
  const longRoutine = agents.createRoutine({
    agentId: agent.id,
    name: "Long nightly check",
    instruction: longInstruction,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "08:00" },
  });
  const listedAll = (await callTool("list long", agent.id, { __tool: "list_routines" })).body;
  const listedLong = listedAll?.routines?.find((item) => item.id === longRoutine.id);
  pass(
    "list_routines cuts a long instruction and marks it",
    Boolean(listedAll?.truncatedInstructions) &&
      listedLong?.instructionTruncated === true &&
      listedLong.instructionLength === longInstruction.length &&
      listedLong.instruction.length < longInstruction.length &&
      longInstruction.startsWith(listedLong.instruction),
  );
  const readLong = await callTool("read long", agent.id, { __tool: "list_routines", routineId: longRoutine.id });
  pass(
    "list_routines with a routineId gives the full long instruction",
    readLong.body?.routines?.length === 1 &&
      readLong.body.routines[0]?.instruction === longInstruction &&
      readLong.body.routines[0].instructionTruncated === undefined &&
      readLong.body.truncatedInstructions === undefined &&
      readLong.body.webhookRoutines?.length === 0,
    readLong.text,
  );
  const unknownRead = await callTool("read unknown", agent.id, { __tool: "list_routines", routineId: "missing" });
  pass("list_routines with an unknown routineId fails", unknownRead.entry.result?.success === false, unknownRead.text);
  await runCauseEffect(agents.deleteRoutine({ agentId: agent.id, routineId: longRoutine.id }));
  const updated = await callTool("update", agent.id, {
    __tool: "update_webhook_routine",
    routineId: result.routineId,
    eventType: " build.failed ",
    filters: [{ pointer: "/branch", value: "release" }],
  });
  const afterUpdate = (await Effect.runPromise(events.listRoutines({ owner }))).find(
    (item) => item.id === result.routineId,
  );
  pass(
    "The update changes the filters and keeps the event type and the URL",
    updated.entry.result?.success === true &&
      afterUpdate?.trigger.kind === "webhook" &&
      afterUpdate.trigger.eventType === "build.failed" &&
      afterUpdate.trigger.filters[0]?.value === "release" &&
      afterUpdate.trigger.url === result.url,
    updated.text,
  );
  const updatedConversation = await runCauseEffect(agents.readConversation(agent.id));
  pass(
    "The chat records the change with its turn, for the card",
    updatedConversation.messages.some((message) => {
      const event = routineConversationEvent(message);
      return event?.routineId === result.routineId && event?.action === "updated" && Boolean(message.turnId);
    }),
  );
  const receiptFor = (activity: EventActivity[], deliveryId: string) =>
    activity.find((item) => item.deliveryId === deliveryId);
  const outsideId = randomUUID();
  const outside = await deliver(secret, outsideId);
  const latest = await Effect.runPromise(events.listActivity({ owner, routineId: result.routineId }));
  const outsideReceipt = receiptFor(latest, outsideId);
  pass(
    "The same secret still signs, and a request outside the new filter is ignored",
    outside.status === 202 && outsideReceipt?.status === "ignored" && outsideReceipt.reason === "filter",
  );

  const refusal = (secretValue: string, id: string) =>
    Effect.runPromise(events.setSecret({ owner, id, secret: secretValue })).then(
      () => null,
      (error: unknown) => String(error),
    );
  const shortSecret = await refusal("too-short", result.routineId);
  const scheduleRoutine = await refusal(randomBytes(24).toString("hex"), runner.id);
  pass("A sender's secret that is too short is refused", shortSecret !== null);
  pass("A schedule routine refuses a sender's secret", scheduleRoutine !== null);
  const composio = await callTool("composio filter", agent.id, {
    __tool: "update_webhook_routine",
    routineId: result.routineId,
    eventType: "composio.trigger.message",
    filters: [{ pointer: "/metadata/trigger_slug", value: "GMAIL_NEW_GMAIL_MESSAGE" }],
  });
  pass("The agent sets a filter on the sender's metadata", composio.entry.result?.success === true, composio.text);
  const rawSecret = randomBytes(24).toString("hex");
  await Effect.runPromise(events.setSecret({ owner, id: result.routineId, secret: ` ${rawSecret}\n` }));
  const standardBody = (slug: string) =>
    new TextEncoder().encode(
      JSON.stringify({
        id: randomUUID(),
        type: "composio.trigger.message",
        timestamp: "2026-11-03T10:00:00.000Z",
        metadata: { trigger_slug: slug, trigger_id: "ti_e2e" },
        data: { subject: "Invoice" },
      }),
    );
  const deliverStandard = async (key: Buffer | string, payload: Uint8Array) => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const deliveryId = `msg_${randomUUID().replaceAll("-", "")}`;
    const digest = createHmac("sha256", key).update(`${deliveryId}.${timestamp}.`).update(payload).digest("base64");
    const signature = `v1,${randomBytes(32).toString("base64")} v1,${digest}`;
    const { status } = await Effect.runPromise(
      events.receive({ routeId, deliveryId, timestamp, signature, body: payload, format: STANDARD_WEBHOOKS_FORMAT }),
    );
    return { status, deliveryId };
  };
  const statuses: Record<string, number> = {};
  const raw = await deliverStandard(rawSecret, standardBody("GMAIL_NEW_GMAIL_MESSAGE"));
  const otherSlug = await deliverStandard(rawSecret, standardBody("SLACK_RECEIVE_MESSAGE"));
  statuses.rawKey = raw.status;
  statuses.otherSlug = otherSlug.status;
  statuses.wrongKey = (await deliverStandard("not-the-secret", standardBody("GMAIL_NEW_GMAIL_MESSAGE"))).status;
  statuses.oldSecret = (await deliver(secret)).status;
  const encoded = randomBytes(24);
  await Effect.runPromise(
    events.setSecret({ owner, id: result.routineId, secret: `whsec_${encoded.toString("base64")}` }),
  );
  const whsec = await deliverStandard(encoded, standardBody("GMAIL_NEW_GMAIL_MESSAGE"));
  statuses.whsecKey = whsec.status;
  const malformed = "whsec_!!!!!!!!!!!!!!!!AA==";
  await Effect.runPromise(events.setSecret({ owner, id: result.routineId, secret: malformed }));
  statuses.malformedKey = (
    await deliverStandard(Buffer.from(malformed.slice(6), "base64"), standardBody("GMAIL_NEW_GMAIL_MESSAGE"))
  ).status;
  const standardActivity = await Effect.runPromise(events.listActivity({ owner, routineId: result.routineId }));
  report.standard = { refusals: { shortSecret, scheduleRoutine }, statuses, activity: standardActivity };
  const whsecReceipt = receiptFor(standardActivity, whsec.deliveryId);
  const slugReceipt = receiptFor(standardActivity, otherSlug.deliveryId);
  const rawReceipt = receiptFor(standardActivity, raw.deliveryId);
  pass(
    "A Standard Webhooks request signed with the raw sender's secret starts the routine",
    statuses.rawKey === 202 && rawReceipt?.status === "started" && rawReceipt.eventType === "composio.trigger.message",
  );
  pass(
    "A Standard Webhooks request for another trigger slug is ignored by the metadata filter",
    statuses.otherSlug === 202 && slugReceipt?.status === "ignored" && slugReceipt.reason === "filter",
  );
  pass("A Standard Webhooks request with another key is refused", statuses.wrongKey === 401);
  pass("The secret that the host made stops working", statuses.oldSecret === 401);
  pass(
    "A whsec_ sender's secret signs with its base64 key",
    statuses.whsecKey === 202 && whsecReceipt?.status === "started",
  );
  pass("A whsec_ value that is not exact base64 is not a short key", statuses.malformedKey === 401);
  pass(
    "The sender's secret is not in the chat",
    !JSON.stringify((await runCauseEffect(agents.readConversation(agent.id))).messages).includes(rawSecret),
  );

  const agentMailSecret = randomBytes(24).toString("hex");
  await Effect.runPromise(events.setSecret({ owner, id: result.routineId, secret: agentMailSecret }));
  const agentMailBody = new TextEncoder().encode(
    JSON.stringify({
      type: "event",
      event_type: "message.received",
      event_id: "evt_e2e",
      message: { subject: "Invoice" },
      thread: { message_count: 1 },
    }),
  );
  const agentMailStatuses: Record<string, number> = {};
  const deliverAgentMail = async (eventType: string) => {
    await callTool(`agentmail ${eventType}`, agent.id, {
      __tool: "update_webhook_routine",
      routineId: webhookRoutineId,
      eventType,
      filters: [],
    });
    const { status, deliveryId } = await deliverStandard(agentMailSecret, agentMailBody);
    agentMailStatuses[eventType] = status;
    return deliveryId;
  };
  const eventTypeId = await deliverAgentMail("message.received");
  const typeId = await deliverAgentMail("event");
  const otherNameId = await deliverAgentMail("message.sent");
  const agentMailActivity = await Effect.runPromise(events.listActivity({ owner, routineId: result.routineId }));
  report.agentMail = { statuses: agentMailStatuses, activity: agentMailActivity };
  const eventTypeReceipt = receiptFor(agentMailActivity, eventTypeId);
  const typeReceipt = receiptFor(agentMailActivity, typeId);
  const otherNameReceipt = receiptFor(agentMailActivity, otherNameId);
  pass(
    "A routine for message.received starts on an AgentMail body with type event",
    agentMailStatuses["message.received"] === 202 &&
      eventTypeReceipt?.status === "started" &&
      eventTypeReceipt.eventType === "event",
  );
  pass(
    "A routine that matches the body's type still starts",
    agentMailStatuses.event === 202 && typeReceipt?.status === "started",
  );
  pass(
    "A routine for another event name ignores the AgentMail body",
    agentMailStatuses["message.sent"] === 202 &&
      otherNameReceipt?.status === "ignored" &&
      otherNameReceipt.reason === "event-type",
  );

  const senderSecret = randomBytes(24).toString("hex");
  await Effect.runPromise(events.setSecret({ owner, id: result.routineId, secret: senderSecret }));
  const urlToken = (key: string) => createHmac("sha256", key).update(WEBHOOK_URL_TOKEN_LABEL).digest("base64url");
  const deliverSender = async (format: WebhookSignatureFormat, signature: string, payload: string, form = false) => {
    const deliveryId = randomUUID();
    const { status } = await Effect.runPromise(
      events.receive({
        routeId,
        deliveryId,
        timestamp: String(Math.floor(Date.now() / 1000)),
        signature,
        body: new TextEncoder().encode(payload),
        format,
        ...(form ? { bodyType: "form" as const } : {}),
      }),
    );
    return { status, deliveryId };
  };
  const senderRoutineId = result.routineId;
  const setSenderTrigger = (label: string, eventType: string, filters: { pointer: string; value: string }[]) =>
    callTool(label, agent.id, { __tool: "update_webhook_routine", routineId: senderRoutineId, eventType, filters });
  const senderStatuses: Record<string, number> = {};
  await setSenderTrigger("tally trigger", "FORM_RESPONSE", [{ pointer: "/data/formName", value: "Signup" }]);
  const tallyEventId = `tally-${randomUUID()}`;
  const tallyBody = (eventId: string) =>
    JSON.stringify({
      eventId,
      eventType: "FORM_RESPONSE",
      createdAt: "2026-12-16T07:00:00.000Z",
      data: { formName: "Signup", fields: [{ label: "Email", value: "buyer@example.com" }] },
    });
  const tallyPayload = tallyBody(tallyEventId);
  senderStatuses.tally = (await deliverSender(URL_TOKEN_WEBHOOK_FORMAT, urlToken(senderSecret), tallyPayload)).status;
  senderStatuses.tallyRetry = (
    await deliverSender(URL_TOKEN_WEBHOOK_FORMAT, urlToken(senderSecret), tallyPayload)
  ).status;
  senderStatuses.tallyWrongToken = (
    await deliverSender(URL_TOKEN_WEBHOOK_FORMAT, urlToken("not-the-secret"), tallyBody(`tally-${randomUUID()}`))
  ).status;
  await setSenderTrigger("form trigger", "webhook", [{ pointer: "/price", value: "100" }]);
  const formPayload = (price: string) =>
    `sale_id=${randomUUID()}&price=${price}&email=buyer%40example.com&variants%5B%5D=a&variants%5B%5D=b`;
  const formDelivery = (token: string, price: string) =>
    deliverSender(URL_TOKEN_WEBHOOK_FORMAT, token, formPayload(price), true);
  const form = await formDelivery(urlToken(senderSecret), "100");
  const otherPrice = await formDelivery(urlToken(senderSecret), "999");
  senderStatuses.form = form.status;
  senderStatuses.formOtherPrice = otherPrice.status;
  senderStatuses.formWrongToken = (await formDelivery(randomBytes(32).toString("base64url"), "100")).status;
  senderStatuses.formAsJson = (
    await deliverSender(URL_TOKEN_WEBHOOK_FORMAT, urlToken(senderSecret), formPayload("100"))
  ).status;
  await setSenderTrigger("json token trigger", "order.paid", []);
  const orderEventId = `order-${randomUUID()}`;
  const orderPayload = JSON.stringify({
    event_id: orderEventId,
    event_type: "order.paid",
    created_at: "2026-12-16T08:00:00.000Z",
    order: { id: 7 },
  });
  senderStatuses.tokenJson = (
    await deliverSender(URL_TOKEN_WEBHOOK_FORMAT, urlToken(senderSecret), orderPayload)
  ).status;
  senderStatuses.tokenJsonRetry = (
    await deliverSender(URL_TOKEN_WEBHOOK_FORMAT, urlToken(senderSecret), orderPayload)
  ).status;
  await setSenderTrigger("any json trigger", "webhook", []);
  const anyJson = await deliverSender(
    URL_TOKEN_WEBHOOK_FORMAT,
    urlToken(senderSecret),
    JSON.stringify({ hello: "world" }),
  );
  senderStatuses.anyJson = anyJson.status;
  await setSenderTrigger("restore trigger", "message.sent", []);
  const senderActivity = await Effect.runPromise(events.listActivity({ owner, routineId: result.routineId }));
  report.sender = { statuses: senderStatuses, activity: senderActivity };
  const anyJsonReceipt = receiptFor(senderActivity, anyJson.deliveryId);
  const tokenJsonReceipt = receiptFor(senderActivity, orderEventId);
  const formIgnoredReceipt = receiptFor(senderActivity, otherPrice.deliveryId);
  const formReceipt = receiptFor(senderActivity, form.deliveryId);
  const tallyReceipts = senderActivity.filter((item) => item.deliveryId === tallyEventId);
  pass(
    "A Tally body with the URL token starts the routine for its eventType",
    senderStatuses.tally === 202 &&
      tallyReceipts.length === 1 &&
      tallyReceipts[0]?.status === "started" &&
      tallyReceipts[0].eventType === "FORM_RESPONSE",
  );
  pass("A Tally retry with the same eventId is a duplicate", senderStatuses.tallyRetry === 200);
  const tallyRun = await runEvent(tallyEventId);
  pass(
    "The run of a Tally request has the event time from createdAt",
    tallyRun.type === "FORM_RESPONSE" && tallyRun.occurredAt === "2026-12-16T07:00:00.000Z",
  );
  pass("A Tally body with another URL token is refused", senderStatuses.tallyWrongToken === 401);
  pass(
    "A log line masks the URL token of a secret that the host used",
    !redactText(`url ${urlToken(senderSecret)}`).includes(urlToken(senderSecret)),
  );
  pass(
    "A form body with the URL token starts the routine, and a filter reads its fields",
    senderStatuses.form === 202 && formReceipt?.status === "started" && formReceipt.eventType === "webhook",
  );
  pass(
    "A form body outside the filter is ignored",
    senderStatuses.formOtherPrice === 202 &&
      formIgnoredReceipt?.status === "ignored" &&
      formIgnoredReceipt.reason === "filter",
  );
  pass("A form body with another URL token is refused", senderStatuses.formWrongToken === 401);
  pass("A form body sent as JSON is a bad body", senderStatuses.formAsJson === 400);
  pass(
    "A URL token JSON body takes its type from event_type",
    senderStatuses.tokenJson === 202 &&
      tokenJsonReceipt?.status === "started" &&
      tokenJsonReceipt.eventType === "order.paid",
  );
  pass(
    "A URL token JSON body takes its delivery ID from event_id, and a retry is a duplicate",
    tokenJsonReceipt?.deliveryId === orderEventId && senderStatuses.tokenJsonRetry === 200,
  );
  const tokenJsonRun = tokenJsonReceipt ? await runEvent(tokenJsonReceipt.deliveryId) : null;
  pass(
    "The run of a URL token JSON body has the event time from created_at",
    tokenJsonRun?.occurredAt === "2026-12-16T08:00:00.000Z",
  );
  const anyJsonRun = anyJsonReceipt ? await runEvent(anyJsonReceipt.deliveryId) : null;
  pass(
    "The run of a body with no event time uses the receipt time",
    anyJsonRun !== null && anyJsonRun.occurredAt === anyJsonRun.receivedAt,
  );
  pass(
    "A URL token JSON body with no type starts a routine for webhook",
    senderStatuses.anyJson === 202 && anyJsonReceipt?.status === "started" && anyJsonReceipt.eventType === "webhook",
  );

  const ownKey = async () =>
    (await Effect.runPromise(apiKeys.list(agent.id))).find((key) => key.name === keyName && key.source === undefined);
  const keyValue = async () => {
    const key = await ownKey();
    return key ? readFileSync(key.path, "utf8") : null;
  };
  const pendingKey = `WEBHOOK_SECRET_${(pending.body?.routineId ?? "").replaceAll("-", "").toUpperCase()}`;
  await Effect.runPromise(events.rotateSecret({ owner, id: pending.body?.routineId ?? "" }));
  pass(
    "A regenerated secret does not make a key for an agent that was not given one",
    !(await Effect.runPromise(apiKeys.list(agent.id))).some((key) => key.name === pendingKey),
  );
  const answer = await Effect.runPromise(events.giveSecretToAgent({ owner, id: result.routineId }));
  const givenSecret = await keyValue();
  const keyStatuses: Record<string, number> = {};
  keyStatuses.givenKey = givenSecret ? (await deliver(givenSecret)).status : 0;
  keyStatuses.secretBefore = (await deliver(secret)).status;
  pass("The answer has only the key name", JSON.stringify(answer) === JSON.stringify({ name: keyName }));
  pass("The agent has the key for it only", givenSecret?.startsWith("whsec_") === true);
  pass("A request signed with the key file's value starts the routine", keyStatuses.givenKey === 202);
  pass("The secret from before stops working", keyStatuses.secretBefore === 401);
  const regenerated = await Effect.runPromise(events.rotateSecret({ owner, id: result.routineId }));
  pass("A regenerated secret updates the agent's key", (await keyValue()) === regenerated.secret);
  pass("A regenerated secret comes with its URL token", regenerated.urlToken === urlToken(regenerated.secret));
  pass(
    "A log line masks the URL token of a regenerated secret",
    regenerated.urlToken !== undefined && !redactText(`url ${regenerated.urlToken}`).includes(regenerated.urlToken),
  );
  const rotatedOnWire = EVENTS_CODECS.get(EVENTS_ROUTES.rotateSecret)?.response(200, regenerated);
  pass(
    "The Team API client keeps the URL token of a regenerated secret",
    JSON.stringify(rotatedOnWire) === JSON.stringify({ secret: regenerated.secret, urlToken: regenerated.urlToken }),
  );
  const pasted = randomBytes(24).toString("hex");
  await Effect.runPromise(events.setSecret({ owner, id: result.routineId, secret: pasted }));
  pass("A sender's secret updates the agent's key", (await keyValue()) === pasted);
  keyStatuses.pastedKey = (await deliverStandard(pasted, standardBody("GMAIL_NEW_GMAIL_MESSAGE"))).status;
  pass("The updated key signs as the sender's secret", keyStatuses.pastedKey === 202);
  const channelRefusal = await Effect.runPromise(
    events.giveSecretToAgent({ owner: { kind: "channel", id: "channel-1" }, id: result.routineId }),
  ).then(
    () => null,
    (error: unknown) => String(error),
  );
  pass("A channel routine has no single agent to give the secret to", channelRefusal !== null);
  const pendingId = pending.body?.routineId ?? "";
  const hasPendingKey = async () =>
    (await Effect.runPromise(apiKeys.list(agent.id))).some((key) => key.name === pendingKey);
  await Effect.runPromise(events.giveSecretToAgent({ owner, id: pendingId }));
  const pendingKeyGiven = await hasPendingKey();
  const pendingRoutine = (await Effect.runPromise(events.listRoutines({ owner }))).find(
    (item) => item.id === pendingId,
  );
  assert.ok(pendingRoutine, "the routine from the relay-down step is gone");
  await Effect.runPromise(
    events.saveRoutine({
      id: pendingId,
      owner,
      name: pendingRoutine.name,
      instruction: pendingRoutine.instruction,
      active: pendingRoutine.active,
      timezone: pendingRoutine.timezone,
      trigger: { kind: "schedule", schedule: { kind: "hourly", minute: 0 } },
    }),
  );
  const pendingKeyAfterSchedule = await hasPendingKey();
  pass(
    "A trigger change to a schedule removes the agent's key of the routine",
    pendingKeyGiven && !pendingKeyAfterSchedule,
  );
  const chatAfterKey = JSON.stringify((await runCauseEffect(agents.readConversation(agent.id))).messages);
  pass(
    "No given secret is in the chat",
    givenSecret !== null && !chatAfterKey.includes(givenSecret) && !chatAfterKey.includes(regenerated.secret),
  );

  const refused = await callTool("test_routine", agent.id, { __tool: "test_routine", routineId: result.routineId });
  pass(
    "test_routine refuses the webhook routine and names Routines settings",
    refused.entry.result?.success === false &&
      refused.body?.error?.includes("webhook routine") === true &&
      refused.body.error.includes("Routines settings"),
    refused.text,
  );
  const deleted = await callTool("delete_routine", agent.id, { __tool: "delete_routine", routineId: result.routineId });
  const afterDelete = await Effect.runPromise(events.listRoutines({ owner }));
  pass(
    "delete_routine deletes the webhook routine",
    deleted.entry.result?.success === true &&
      deleted.body?.deleted === true &&
      !afterDelete.some((item) => item.id === result.routineId),
    deleted.text,
  );
  const keyAfterDelete = (await ownKey()) !== undefined;
  pass("delete_routine removes the agent's key of the routine", !keyAfterDelete);
  report.agentKey = {
    name: keyName,
    answer,
    statuses: keyStatuses,
    channelRefusal,
    keyAfterDelete,
    pendingKeyGiven,
    pendingKeyAfterSchedule,
  };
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
