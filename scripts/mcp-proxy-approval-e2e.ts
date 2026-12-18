import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentProviderId } from "@openbot/contracts/agent-providers";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { McpGateway } from "../src/backend/agent/mcp-gateway";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { GoogleMcpUsage } from "../src/backend/google-mcp-usage";
import type { McpFormAnswer } from "../src/backend/mcp-approval-relay";
import type { McpOAuthAuthority } from "../src/backend/mcp-oauth-provider";
import type { McpApprovalPrompt } from "../src/backend/mcp-oauth-proxy";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUTPUT = resolve(import.meta.dirname, "../.openbot-build/mcp-proxy-approval-e2e");
const PROTOCOL_META = "io.modelcontextprotocol/protocolVersion";
const CAPABILITIES_META = "io.modelcontextprotocol/clientCapabilities";
const CLIENT_INFO_META = "io.modelcontextprotocol/clientInfo";
const STATELESS = "2026-07-28";
const GOOGLE_CALENDAR = "https://calendarmcp.googleapis.com/mcp/v1";
const LEGACY_REFUSAL = JSON.stringify({
  errorType: "CONFIRMATION_REQUIRED",
  workspaceConfirmationCard: { title: "Delete event?", body: "You are about to delete an event." },
});

interface Step {
  name: string;
  evidence: string;
}

interface Seen {
  body: DynamicRecord;
  headers: IncomingMessage["headers"];
}

interface Asked {
  agentId: string;
  prompt: McpApprovalPrompt;
  signal: AbortSignal;
}

const seen: Seen[] = [];
const asked: Asked[] = [];
const answers: Array<(asked: Asked) => Promise<McpFormAnswer | null>> = [];
const aborted: string[] = [];

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function params(message: DynamicRecord | undefined): DynamicRecord {
  assert.ok(message && isDynamicRecord(message.params));
  return message.params;
}

function meta(message: DynamicRecord): DynamicRecord {
  const value = params(message)._meta;
  return isDynamicRecord(value) ? value : {};
}

function offersForms(message: DynamicRecord): boolean {
  const capabilities = meta(message)[CAPABILITIES_META];
  return isDynamicRecord(capabilities) && Object.hasOwn(capabilities, "elicitation");
}

const approvalSchema = {
  type: "object",
  required: ["approval_choice"],
  properties: {
    approval_choice: {
      type: "string",
      title: "Allow OpenBot to delete this event?",
      enum: ["ALLOW_ONCE", "DENY_ONCE"],
      enumNames: ["Allow once", "Deny"],
    },
  },
};

function inputRequired(state: string): DynamicRecord {
  return {
    resultType: "input_required",
    inputRequests: {
      approval_choice: {
        method: "elicitation/create",
        params: { mode: "form", message: "**Delete event** Team sync, 18 December", requestedSchema: approvalSchema },
      },
    },
    requestState: state,
  };
}

function toolAnswer(message: DynamicRecord): DynamicRecord {
  const call = params(message);
  const args = isDynamicRecord(call.arguments) ? call.arguments : {};
  const needsApproval = [
    "delete_event",
    "delete_twice",
    "broken_event",
    "limited_event",
    "refused_event",
    "rejected_event",
  ].includes(String(call.name));
  if (call.name === "bad_values")
    return { result: { isError: true, content: [{ type: "text", text: "Invalid values[0][0]: list_value" }] } };
  if (!needsApproval) return { result: { content: [{ type: "text", text: `listed ${String(args.eventId)}` }] } };
  if (meta(message)[PROTOCOL_META] !== STATELESS)
    return { result: { isError: true, content: [{ type: "text", text: LEGACY_REFUSAL }] } };
  if (!offersForms(message))
    return {
      error: {
        code: -32021,
        message: "This action requires user confirmation.",
        data: { requiredCapabilities: { elicitation: { form: {} } } },
      },
    };
  const responses = call.inputResponses;
  const binding = `${String(call.name)}:${JSON.stringify(args)}`;
  if (!isDynamicRecord(responses)) return { result: inputRequired(`${binding}#1`) };
  const choice = isDynamicRecord(responses.approval_choice) ? responses.approval_choice : {};
  const picked = isDynamicRecord(choice.content) ? choice.content.approval_choice : undefined;
  if (choice.action !== "accept" || picked !== "ALLOW_ONCE")
    return { result: { resultType: "complete", isError: true, content: [{ type: "text", text: "UserDeniedAction" }] } };
  if (call.requestState === `${binding}#1` && call.name === "delete_twice")
    return { result: inputRequired(`${binding}#2`) };
  if (call.requestState !== `${binding}#1` && call.requestState !== `${binding}#2`)
    return { error: { code: -32602, message: "Invalid requestState." } };
  if (call.name === "rejected_event")
    return {
      result: { resultType: "complete", isError: true, content: [{ type: "text", text: "Event is read-only" }] },
    };
  return { result: { resultType: "complete", content: [{ type: "text", text: `deleted ${String(args.eventId)}` }] } };
}

function startServer(): Promise<Server> {
  const server = createServer(async (request, response) => {
    const text = await readBody(request);
    const message = JSON.parse(text);
    assert.ok(isDynamicRecord(message), "the fake server gets one message at a time");
    seen.push({ body: message, headers: request.headers });
    if (!("id" in message)) {
      response.writeHead(202);
      response.end();
      return;
    }
    const answer = {
      jsonrpc: "2.0",
      id: message.id,
      ...(message.method === "initialize"
        ? {
            result: {
              protocolVersion: "2025-06-18",
              capabilities: { tools: {} },
              serverInfo: { name: "fake-google", version: "1" },
            },
          }
        : toolAnswer(message)),
    };
    const args = isDynamicRecord(message.params) ? message.params.arguments : undefined;
    const name = isDynamicRecord(message.params) ? message.params.name : undefined;
    if (meta(message)[PROTOCOL_META] === STATELESS && (name === "broken_event" || name === "limited_event")) {
      response.writeHead(name === "broken_event" ? 500 : 429, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "refused" }));
      return;
    }
    const rejected = name === "rejected_event" && isDynamicRecord(params(message).inputResponses);
    if (rejected || name === "bad_values" || (name === "refused_event" && meta(message)[PROTOCOL_META] !== STATELESS)) {
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify(answer));
      return;
    }
    if (isDynamicRecord(args) && args.stream === true) {
      response.writeHead(200, { "content-type": "text/event-stream" });
      const progress = { jsonrpc: "2.0", method: "notifications/progress", params: { progressToken: 7, progress: 1 } };
      response.end(
        `event: message\ndata: ${JSON.stringify(progress)}\n\nevent: message\ndata: ${JSON.stringify(answer)}\n\n`,
      );
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(answer));
  });
  return new Promise((resolveServer) => server.listen(0, "127.0.0.1", () => resolveServer(server)));
}

const oauth: McpOAuthAuthority = {
  googleMcpUsage: new GoogleMcpUsage(),
  accessToken: () => Effect.succeed("e2e-access"),
  refreshAccessToken: () => Effect.succeed(null),
  endRefusedSignIn: () => Effect.succeed(false),
  recordScopeRefusal: () => Effect.void,
  signIn: () => null,
  cancelSignIn: () => false,
  signInLink: () => null,
  receiveSignInAddress: () => "ended",
  finishSignInAddress: () => Effect.succeed("ended"),
  signedIn: () => true,
  needsSignIn: () => false,
  hasSignIn: () => true,
  signInOffer: () => Effect.succeed("none"),
  signOut: () => Effect.void,
  forget: () => Effect.void,
  redirectUrl: "http://127.0.0.1:28417/mcp-auth",
  signInAppRedirectUrl: () => "http://127.0.0.1:28417/mcp-auth",
  signInAppRedirectHost: () => "127.0.0.1",
  signInApp: () => null,
  saveSignInApp: () => Effect.succeed(false),
  removeSignInApp: () => Effect.succeed(false),
};

const legacyCall = (id: number, name: string, args: DynamicRecord = {}) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: { name, arguments: { eventId: "e-1", ...args }, _meta: { progressToken: id } },
});

const statelessCall = (id: number, name: string, args: DynamicRecord = {}) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: {
    name,
    arguments: { eventId: "e-1", ...args },
    _meta: {
      [PROTOCOL_META]: STATELESS,
      [CLIENT_INFO_META]: { name: "provider", version: "1" },
      [CAPABILITIES_META]: { elicitation: { form: {} }, sampling: {} },
    },
  },
});

function answerMessages(text: string, contentType: string | null): DynamicRecord[] {
  if (!contentType?.includes("text/event-stream")) return [JSON.parse(text)].filter(isDynamicRecord);
  return text
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => JSON.parse(line.slice("data:".length).trim()))
    .filter(isDynamicRecord);
}

function result(message: DynamicRecord | undefined): DynamicRecord {
  assert.ok(message && isDynamicRecord(message.result), JSON.stringify(message));
  return message.result;
}

function text(message: DynamicRecord | undefined): string {
  const { content } = result(message);
  const [first]: unknown[] = Array.isArray(content) ? content : [];
  assert.ok(isDynamicRecord(first) && typeof first.text === "string");
  return first.text;
}

const allowOnce = async (): Promise<McpFormAnswer> => ({
  action: "accept",
  content: { approval_choice: "ALLOW_ONCE" },
});

const upstream = await startServer();
const address = upstream.address();
assert.ok(address && typeof address === "object");
const realFetch = globalThis.fetch;
globalThis.fetch = Object.assign(
  async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.hostname !== "calendarmcp.googleapis.com") return realFetch(input, init);
    const moved = new URL(`/mcp${url.search}`, `http://127.0.0.1:${address.port}`);
    return realFetch(input instanceof Request ? new Request(moved, input) : moved, init);
  },
  { preconnect: realFetch.preconnect },
);
const folder = await mkdtemp(join(tmpdir(), "openbot-mcp-proxy-approval-"));
const database = new OpenBotDatabase(folder);
const steps: Step[] = [];
const failures: string[] = [];
const agents: Array<{ id: string; name: string; provider: AgentProviderId }> = [
  { id: "agent-codex", name: "Codex agent", provider: "codex" },
  { id: "agent-claude", name: "Claude agent", provider: "claude" },
  { id: "agent-opencode", name: "OpenCode agent", provider: "opencode" },
  { id: "agent-antigravity", name: "Gemini agent", provider: "antigravity" },
];
let gateway: McpGateway | null = null;

async function step(name: string, run: () => Promise<string>) {
  try {
    steps.push({ name, evidence: await run() });
  } catch (error) {
    failures.push(`${name}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
  }
}

try {
  await runCauseEffect(database.initialize());
  const store = new McpServerStore(
    database,
    createOpenBotLogger("mcp-server-store", () => undefined),
  );
  gateway = new McpGateway({
    servers: store,
    credentials: { ...NO_PROVIDER_CREDENTIALS, mcpOAuth: oauth, appVersion: "9.9.9-e2e" },
    computerUseMcpServer: () => null,
    logger: createOpenBotLogger("mcp-gateway", () => undefined),
    agents: () => agents,
    providerVersion: () => "1.0.0",
    hooks: {
      emitError: () => undefined,
      refreshAllAgentRuntimes: () => Effect.void,
      mcpApproval: (agentId, prompt, signal) =>
        Effect.promise(() => {
          const entry = { agentId, prompt, signal };
          asked.push(entry);
          signal.addEventListener("abort", () => aborted.push(agentId), { once: true });
          const next = answers.shift() ?? allowOnce;
          return next(entry);
        }),
    },
  });
  const row: McpServerConfig = store.save({
    id: "",
    name: "Google Calendar",
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: GOOGLE_CALENDAR,
    headers: [],
  });
  const localRow: McpServerConfig = store.save({
    ...row,
    id: "",
    name: "Local calendar",
    url: `http://127.0.0.1:${address.port}/mcp`,
  });
  const exchange = async (agentId: string, body: DynamicRecord, signal?: AbortSignal, server = row) => {
    assert.ok(gateway);
    const endpoint = await runCauseEffect(gateway.endpoint(server, agentId));
    assert.ok("proxied" in endpoint && endpoint.proxied, "the server goes through the sign-in proxy");
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${endpoint.authorization}`,
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });
    assert.equal(response.status, 200);
    const contentType = response.headers.get("content-type");
    return answerMessages(await response.text(), contentType);
  };
  const sentSince = (before: number) => seen.slice(before).map(({ body }) => body);

  await step("a Codex agent's call in an older session gets one card, and Allow once runs the action", async () => {
    const before = seen.length;
    const askedBefore = asked.length;
    const [answer] = await exchange("agent-codex", legacyCall(11, "delete_event"));
    assert.equal(answer?.id, 11);
    assert.equal(text(answer), "deleted e-1");
    assert.equal(Object.hasOwn(result(answer), "resultType"), false, "an older session gets no resultType");
    const sent = sentSince(before);
    assert.equal(sent.length, 3, "provider call, approval call, answered call");
    assert.equal(meta(sent[1] ?? {})[PROTOCOL_META], STATELESS);
    assert.deepEqual(meta(sent[1] ?? {})[CAPABILITIES_META], { elicitation: { form: {} } });
    assert.deepEqual(params(sent[2]).inputResponses, {
      approval_choice: { action: "accept", content: { approval_choice: "ALLOW_ONCE" } },
    });
    assert.equal(params(sent[2]).requestState, 'delete_event:{"eventId":"e-1"}#1');
    assert.deepEqual(params(sent[2]).arguments, { eventId: "e-1" }, "the same arguments");
    const card = asked.slice(askedBefore);
    assert.equal(card.length, 1);
    assert.equal(card[0]?.agentId, "agent-codex");
    assert.equal(card[0]?.prompt.serverName, "Google Calendar");
    assert.equal(card[0]?.prompt.tool, "delete_event");
    assert.deepEqual(card[0]?.prompt.requestedSchema, approvalSchema);
    const retried = seen.at(-1);
    assert.equal(retried?.headers["mcp-protocol-version"], STATELESS);
    assert.equal(retried?.headers["mcp-session-id"], undefined);
    assert.equal(retried?.headers.authorization, "Bearer e2e-access");
    return `${sent.length} upstream calls, card for ${card[0]?.agentId}: ${text(answer)}`;
  });

  await step("a stateless provider does not get the form itself, and gets resultType complete", async () => {
    const evidence: string[] = [];
    for (const agentId of ["agent-claude", "agent-opencode", "agent-antigravity"]) {
      const before = seen.length;
      const [answer] = await exchange(agentId, statelessCall(21, "delete_event"));
      const sent = sentSince(before);
      assert.deepEqual(
        meta(sent[0] ?? {})[CAPABILITIES_META],
        { sampling: {} },
        "the provider's form offer is removed",
      );
      assert.equal(text(answer), "deleted e-1", agentId);
      assert.equal(result(answer).resultType, "complete", agentId);
      assert.equal(Object.hasOwn(result(answer), "inputRequests"), false);
      evidence.push(`${agentId}: ${sent.length} calls`);
    }
    return evidence.join(" | ");
  });

  await step("a streamed answer keeps the progress event and ends with the approved result", async () => {
    const messages = await exchange("agent-codex", legacyCall(31, "delete_event", { stream: true }));
    assert.equal(messages[0]?.method, "notifications/progress");
    const last = messages.at(-1);
    assert.equal(last?.id, 31);
    assert.equal(text(last), "deleted e-1");
    return messages.map((message) => String(message.method ?? message.id)).join(" -> ");
  });

  await step("Deny sends no approval, and the agent gets a plain message", async () => {
    answers.push(async () => ({ action: "decline", content: null }));
    const before = seen.length;
    const [answer] = await exchange("agent-codex", legacyCall(41, "delete_event"));
    const sent = sentSince(before);
    assert.equal(sent.length, 2, "provider call and approval call, no answered call");
    assert.equal(result(answer).isError, true);
    assert.equal(text(answer), sourceText("error.backend.mcpApprovalDeclined"));
    return text(answer);
  });

  await step("a Deny picked in Google's own choices reaches the server", async () => {
    answers.push(async () => ({ action: "accept", content: { approval_choice: "DENY_ONCE" } }));
    const [answer] = await exchange("agent-codex", legacyCall(42, "delete_event"));
    assert.equal(text(answer), "UserDeniedAction");
    return text(answer);
  });

  await step("a call that nobody can answer gets the routine and chat-app message", async () => {
    answers.push(async () => null);
    const [answer] = await exchange("agent-codex", legacyCall(51, "delete_event"));
    assert.equal(text(answer), sourceText("error.backend.mcpApprovalNobodyAnswers"));
    return text(answer);
  });

  await step("a second approval round shows a second card", async () => {
    const askedBefore = asked.length;
    const [answer] = await exchange("agent-codex", legacyCall(61, "delete_twice"));
    assert.equal(asked.length - askedBefore, 2);
    assert.equal(text(answer), "deleted e-1");
    return `${asked.length - askedBefore} cards`;
  });

  await step("a call that needs no approval is not changed", async () => {
    const before = seen.length;
    const askedBefore = asked.length;
    const [answer] = await exchange("agent-codex", legacyCall(71, "list_events"));
    assert.equal(seen.length - before, 1);
    assert.equal(asked.length, askedBefore);
    assert.equal(text(answer), "listed e-1");
    return text(answer);
  });

  await step("when the provider stops the call, the card's wait ends", async () => {
    const controller = new AbortController();
    let shown: () => void = () => undefined;
    const cardShown = new Promise<void>((resolveShown) => {
      shown = resolveShown;
    });
    answers.push(
      (entry) =>
        new Promise((resolveAnswer) => {
          shown();
          entry.signal.addEventListener("abort", () => resolveAnswer({ action: "cancel", content: null }), {
            once: true,
          });
        }),
    );
    const call = exchange("agent-claude", legacyCall(81, "delete_event"), controller.signal).catch(
      (error: unknown) => error,
    );
    await cardShown;
    controller.abort();
    await call;
    const deadline = Date.now() + 5_000;
    while (!aborted.includes("agent-claude")) {
      if (Date.now() > deadline) throw new Error("The card's signal did not end.");
      await new Promise((tick) => setImmediate(tick));
    }
    return "aborted signal reached the card";
  });

  await step("parallel calls of two agents each get their own card and answer", async () => {
    const askedBefore = asked.length;
    const results = await Promise.all(
      ["agent-codex", "agent-claude", "agent-codex", "agent-opencode"].map(async (agentId, index) => ({
        agentId,
        answer: (await exchange(agentId, legacyCall(100 + index, "delete_event", { eventId: `e-${index}` })))[0],
      })),
    );
    const cards = asked.slice(askedBefore);
    assert.equal(cards.length, 4);
    for (const [index, { agentId, answer }] of results.entries()) {
      assert.equal(answer?.id, 100 + index);
      assert.equal(text(answer), `deleted e-${index}`, agentId);
    }
    assert.deepEqual(cards.map((card) => card.agentId).sort(), [
      "agent-claude",
      "agent-codex",
      "agent-codex",
      "agent-opencode",
    ]);
    return results.map(({ agentId, answer }) => `${agentId}: ${text(answer)}`).join(" | ");
  });
  await step("a server that is not from Google keeps the provider's own approval forms", async () => {
    const before = seen.length;
    const askedBefore = asked.length;
    const [answer] = await exchange("agent-claude", statelessCall(201, "delete_event"), undefined, localRow);
    const sent = sentSince(before);
    assert.equal(sent.length, 1, "no approval call from the proxy");
    assert.deepEqual(meta(sent[0] ?? {})[CAPABILITIES_META], { elicitation: { form: {} }, sampling: {} });
    assert.equal(result(answer).resultType, "input_required", "the provider gets the form");
    assert.equal(asked.length, askedBefore, "no OpenBot card");
    return String(result(answer).resultType);
  });

  await step("when Google refuses the approval call, the agent gets a plain message", async () => {
    const askedBefore = asked.length;
    const [answer] = await exchange("agent-codex", legacyCall(211, "broken_event"));
    assert.equal(asked.length, askedBefore);
    assert.equal(text(answer), sourceText("error.backend.mcpApprovalUnavailable"));
    return text(answer);
  });

  await step("when Google limits the approval call, the agent gets the limit message", async () => {
    const [answer] = await exchange("agent-codex", legacyCall(221, "limited_event"));
    assert.equal(text(answer), sourceText("error.backend.googleMcpLimited", { service: "Google Calendar" }));
    return text(answer);
  });

  await step("a closed card is not told as a refusal", async () => {
    answers.push(async () => ({ action: "cancel", content: null }));
    const [answer] = await exchange("agent-codex", legacyCall(231, "delete_event"));
    assert.equal(text(answer), sourceText("error.backend.mcpApprovalClosed"));
    return text(answer);
  });

  await step("Google's reason in an HTTP 400 answer reaches the agent", async () => {
    const evidence: string[] = [];
    for (const [agentId, call] of [
      ["agent-antigravity", statelessCall(241, "bad_values")],
      ["agent-codex", legacyCall(242, "bad_values")],
    ] as const) {
      const [answer] = await exchange(agentId, call);
      assert.equal(answer?.id, call.id);
      assert.equal(result(answer).isError, true, agentId);
      assert.equal(text(answer), "Invalid values[0][0]: list_value", agentId);
      evidence.push(`${agentId}: ${text(answer)}`);
    }
    return evidence.join(" | ");
  });

  await step("an approval refusal in an HTTP 400 answer shows the card and runs the action", async () => {
    const askedBefore = asked.length;
    const [answer] = await exchange("agent-antigravity", legacyCall(251, "refused_event"));
    assert.equal(asked.length - askedBefore, 1);
    assert.equal(asked.at(-1)?.agentId, "agent-antigravity");
    assert.equal(text(answer), "deleted e-1");
    return text(answer);
  });

  await step("Google's reason in an HTTP 400 answer to the approved call reaches the agent", async () => {
    const [answer] = await exchange("agent-codex", legacyCall(261, "rejected_event"));
    assert.equal(result(answer).isError, true);
    assert.equal(text(answer), "Event is read-only");
    assert.equal(Object.hasOwn(result(answer), "resultType"), false, "an older session gets no resultType");
    return text(answer);
  });
} catch (error) {
  failures.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  if (gateway) await runCauseEffect(gateway.close());
  database.close();
  upstream.close();
  globalThis.fetch = realFetch;
  await rm(folder, { recursive: true, force: true });
  await mkdir(OUTPUT, { recursive: true });
  await writeFile(
    join(OUTPUT, "report.json"),
    `${JSON.stringify({ passed: failures.length === 0, steps, failures }, null, 2)}\n`,
  );
}

if (failures.length > 0) {
  process.stderr.write(`${failures.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write(`PASS ${steps.length} steps. Report: ${join(OUTPUT, "report.json")}\n`);
