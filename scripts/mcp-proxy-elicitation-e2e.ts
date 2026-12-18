import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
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
import { OPENCODE_SENDS_MCP_FORMS_SINCE } from "../src/backend/mcp-approval-filter";
import type { McpOAuthAuthority } from "../src/backend/mcp-oauth-provider";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUTPUT = resolve(import.meta.dirname, "../.openbot-build/mcp-proxy-elicitation-e2e");
const CAPABILITIES_META = "io.modelcontextprotocol/clientCapabilities";
const GOOGLE_REFUSAL =
  "Action could not be completed. This action requires user confirmation, which this client does not support. Use a client that supports form elicitation to perform this action.";
const EXPLANATION = sourceText("error.backend.mcpApprovalUnavailable");
const TESTED_RELEASE = "3.1.0";
const GOOGLE_CALENDAR = "https://calendarmcp.googleapis.com/mcp/v1";
const slow: { release: () => void } = { release: () => undefined };

interface Step {
  name: string;
  evidence: string;
}

interface Exchange {
  forwarded: DynamicRecord[];
  answers: DynamicRecord[];
}

const seen: string[] = [];

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function messagesOf(text: string): { batch: boolean; messages: DynamicRecord[] } {
  const parsed = JSON.parse(text);
  const batch = Array.isArray(parsed);
  const messages = (batch ? parsed : [parsed]).filter(isDynamicRecord);
  return { batch, messages };
}

function answerText(text: string, contentType: string | null): DynamicRecord[] {
  if (!contentType?.includes("text/event-stream")) return messagesOf(text).messages;
  return text
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .flatMap((line) => messagesOf(line.slice("data:".length).trim()).messages);
}

function params(message: DynamicRecord | undefined): DynamicRecord {
  assert.ok(message && isDynamicRecord(message.params));
  return message.params;
}

function offersForms(message: DynamicRecord): boolean {
  const meta = params(message)._meta;
  const capabilities = isDynamicRecord(meta) ? meta[CAPABILITIES_META] : undefined;
  return isDynamicRecord(capabilities) && Object.hasOwn(capabilities, "elicitation");
}

function toolAnswer(message: DynamicRecord): DynamicRecord {
  const call = params(message);
  const args = isDynamicRecord(call.arguments) ? call.arguments : {};
  if (call.name === "missing_event")
    return { result: { isError: true, content: [{ type: "text", text: "Event not found." }] } };
  if (call.name !== "delete_event") return { result: { content: [{ type: "text", text: "done" }] } };
  if (offersForms(message))
    return {
      result: {
        resultType: "input_required",
        inputRequests: {
          approval_choice: {
            method: "elicitation/create",
            params: {
              mode: "form",
              message: "Delete this event?",
              requestedSchema: { type: "object", properties: {} },
            },
          },
        },
        requestState: "state-1",
      },
    };
  if (args.refusal === "card")
    return {
      result: {
        isError: true,
        content: [
          {
            type: "text",
            text: JSON.stringify({
              errorType: "CONFIRMATION_REQUIRED",
              workspaceConfirmationCard: { title: "Delete event?", body: "You are about to delete an event." },
            }),
          },
        ],
      },
    };
  if (args.refusal === "error")
    return {
      error: {
        code: -32021,
        message: "This action requires user confirmation.",
        data: { requiredCapabilities: { elicitation: { form: {} } } },
      },
    };
  return { result: { isError: true, content: [{ type: "text", text: GOOGLE_REFUSAL }] } };
}

const splitEvents: string[] = [];

function answer(
  response: ServerResponse,
  batch: boolean,
  answers: DynamicRecord[],
  stream: boolean,
  split: boolean,
): void {
  if (stream && split) {
    const json = JSON.stringify(answers[0]);
    const cut = json.indexOf(',"');
    response.writeHead(200, { "content-type": "text/event-stream" });
    const event = `event: message\r\ndata: ${json.slice(0, cut + 1)}\r\ndata: ${json.slice(cut + 1)}\r\n\r\n`;
    splitEvents.push(event);
    response.end(event);
    return;
  }
  if (stream) {
    response.writeHead(200, { "content-type": "text/event-stream" });
    response.end(answers.map((item) => `event: message\ndata: ${JSON.stringify(item)}\n\n`).join(""));
    return;
  }
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify(batch ? answers : answers[0]));
}

function startServer(): Promise<Server> {
  const server = createServer(async (request, response) => {
    const text = await readBody(request);
    seen.push(text);
    const { batch, messages } = messagesOf(text);
    const requests = messages.filter((message) => "id" in message);
    const answers = requests.map((message) => ({
      jsonrpc: "2.0",
      id: message.id,
      ...(message.method === "initialize"
        ? {
            result: {
              protocolVersion: "2025-06-18",
              capabilities: { tools: {} },
              serverInfo: { name: "fake", version: "1" },
            },
          }
        : toolAnswer(message)),
    }));
    const slowCall = requests.find((message) => isDynamicRecord(message.params) && message.params.name === "slow_list");
    if (slowCall) {
      response.writeHead(200, { "content-type": "text/event-stream" });
      const progress = { jsonrpc: "2.0", method: "notifications/progress", params: { progressToken: 1, progress: 1 } };
      response.write(`event: message\ndata: ${JSON.stringify(progress)}\n\n`);
      await new Promise<void>((released) => {
        slow.release = released;
      });
      const done = { jsonrpc: "2.0", id: slowCall.id, result: { content: [{ type: "text", text: "done" }] } };
      response.end(`event: message\ndata: ${JSON.stringify(done)}\n\n`);
      return;
    }
    const stream = requests.some((message) => {
      const call = isDynamicRecord(message.params) ? message.params.arguments : undefined;
      return isDynamicRecord(call) && call.stream === true;
    });
    const split = requests.some((message) => {
      const call = isDynamicRecord(message.params) ? message.params.arguments : undefined;
      return isDynamicRecord(call) && call.note === "split-data";
    });
    answer(response, batch, answers, stream, split);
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

const initialize = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: { elicitation: { form: {}, url: {} }, roots: {} },
    clientInfo: { name: "provider", version: "1" },
  },
};

const toolCall = (id: number, name: string, args: DynamicRecord = {}) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: {
    name,
    arguments: { eventId: "e-1", note: "elicitation", ...args },
    _meta: { progressToken: id, [CAPABILITIES_META]: { elicitation: { form: {} }, sampling: {} } },
  },
});

function callCapabilities(message: DynamicRecord | undefined): DynamicRecord {
  const meta = params(message)._meta;
  assert.ok(isDynamicRecord(meta));
  assert.equal(typeof meta.progressToken, "number", "the other _meta keys stay");
  const capabilities = meta[CAPABILITIES_META];
  assert.ok(isDynamicRecord(capabilities));
  return capabilities;
}

function toolText(message: DynamicRecord | undefined): string {
  assert.ok(message && isDynamicRecord(message.result));
  const [first] = Array.isArray(message.result.content) ? message.result.content : [];
  assert.ok(isDynamicRecord(first) && typeof first.text === "string");
  return first.text;
}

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
const folder = await mkdtemp(join(tmpdir(), "openbot-mcp-proxy-elicitation-"));
const database = new OpenBotDatabase(folder);
const steps: Step[] = [];
const failures: string[] = [];
const agents: Array<{ id: string; name: string; provider: AgentProviderId }> = [
  { id: "agent-opencode", name: "OpenCode agent", provider: "opencode" },
  { id: "agent-codex", name: "Codex agent", provider: "codex" },
  { id: "agent-claude", name: "Claude agent", provider: "claude" },
  ...[1, 2, 3].map((index) => ({ id: `parallel-opencode-${index}`, name: "OpenCode", provider: "opencode" as const })),
  ...[1, 2, 3].map((index) => ({ id: `parallel-codex-${index}`, name: "Codex", provider: "codex" as const })),
];
const versions: { openCode: string | null } = { openCode: "2.5.1" };
const gateways: McpGateway[] = [];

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
  const startGateway = (sendsFormsSince?: string | null) => {
    const gateway = new McpGateway({
      servers: store,
      credentials: { ...NO_PROVIDER_CREDENTIALS, mcpOAuth: oauth, appVersion: "9.9.9-e2e" },
      computerUseMcpServer: () => null,
      logger: createOpenBotLogger("mcp-gateway", () => undefined),
      agents: () => agents,
      providerVersion: (provider) => (provider === "opencode" ? versions.openCode : "1.0.0"),
      ...(sendsFormsSince === undefined ? {} : { openCodeSendsMcpFormsSince: sendsFormsSince }),
      hooks: { emitError: () => undefined, refreshAllAgentRuntimes: () => Effect.void },
    });
    gateways.push(gateway);
    return gateway;
  };
  const current = startGateway();
  const afterRelease = startGateway(TESTED_RELEASE);
  const saveRow = (name: string, url: string): McpServerConfig =>
    store.save({
      id: "",
      name,
      transport: "http",
      enabled: true,
      command: "",
      args: [],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url,
      headers: [],
    });
  const row = saveRow("Calendar", GOOGLE_CALENDAR);
  const localRow = saveRow("Local", `http://127.0.0.1:${address.port}/mcp`);
  const exchange = async (gateway: McpGateway, agentId: string, body: string, server = row) => {
    const endpoint = await runCauseEffect(gateway.endpoint(server, agentId));
    assert.ok("proxied" in endpoint && endpoint.proxied, "the server goes through the sign-in proxy");
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${endpoint.authorization}`,
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
      },
      body,
    });
    assert.equal(response.status, 200);
    const text = await response.text();
    return { text, contentType: response.headers.get("content-type") };
  };
  const send = async (agentId: string, body: object, gateway = current, server = row): Promise<Exchange> => {
    const before = seen.length;
    const { text, contentType } = await exchange(gateway, agentId, JSON.stringify(body), server);
    assert.equal(seen.length, before + 1, "the server got the request");
    const forwarded = seen.at(-1);
    assert.ok(forwarded !== undefined);
    return { forwarded: messagesOf(forwarded).messages, answers: answerText(text, contentType) };
  };

  await step("an OpenCode agent does not offer approval forms when it starts a session", async () => {
    const { forwarded } = await send("agent-opencode", initialize);
    const sent = params(forwarded[0]);
    assert.deepEqual(sent.capabilities, { roots: {} });
    assert.ok(isDynamicRecord(sent.clientInfo));
    assert.equal(sent.clientInfo.title, "OpenCode agent (OpenBot)");
    return JSON.stringify(sent.capabilities);
  });

  await step("an OpenCode agent's tool calls, one or in a batch, do not offer approval forms", async () => {
    const single = await send("agent-opencode", toolCall(2, "list_events"));
    const batch = await send("agent-opencode", [toolCall(3, "list_events"), toolCall(4, "get_event")]);
    assert.equal(batch.forwarded.length, 2);
    for (const message of [...single.forwarded, ...batch.forwarded]) {
      assert.deepEqual(callCapabilities(message), { sampling: {} });
      assert.deepEqual(params(message).arguments, { eventId: "e-1", note: "elicitation" });
    }
    assert.equal(toolText(single.answers[0]), "done");
    return JSON.stringify(callCapabilities(single.forwarded[0]));
  });

  await step("a request that only mentions the word reaches the server unchanged", async () => {
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: { name: "create_event", arguments: { summary: "elicitation" } },
    });
    const before = seen.length;
    await exchange(current, "agent-opencode", body);
    assert.equal(seen.at(before), body);
    return body;
  });

  await step("an approval refusal becomes a plain message for an OpenCode agent", async () => {
    const result = await send("agent-opencode", toolCall(10, "delete_event"));
    const streamed = await send("agent-opencode", toolCall(11, "delete_event", { refusal: "error", stream: true }));
    const card = await send("agent-opencode", toolCall(14, "delete_event", { refusal: "card" }));
    assert.equal(toolText(card.answers[0]), EXPLANATION);
    const split = await send("agent-opencode", toolCall(15, "delete_event", { note: "split-data", stream: true }));
    assert.equal(toolText(split.answers[0]), EXPLANATION, "a JSON answer on two data lines");
    assert.equal(splitEvents.at(-1)?.split("data:").length, 3, "the server sent two data lines");
    const answer = result.answers[0];
    assert.ok(answer && isDynamicRecord(answer.result));
    assert.equal(answer.result.isError, true);
    assert.equal(toolText(answer), EXPLANATION);
    const error = streamed.answers[0]?.error;
    assert.ok(isDynamicRecord(error));
    assert.equal(error.message, EXPLANATION);
    assert.equal(error.code, -32021);
    return `result, CONFIRMATION_REQUIRED card, split event and -32021 error: ${toolText(answer)}`;
  });

  await step("other answers to an OpenCode agent stay unchanged", async () => {
    const missing = await send("agent-opencode", toolCall(12, "missing_event"));
    const done = await send("agent-opencode", toolCall(13, "list_events", { stream: true }));
    assert.equal(toolText(missing.answers[0]), "Event not found.");
    assert.equal(toolText(done.answers[0]), "done");
    return "Event not found. | done";
  });

  await step("Codex and Claude agents still offer approval forms and get the server's request", async () => {
    const evidence: string[] = [];
    for (const agentId of ["agent-codex", "agent-claude"]) {
      const started = await send(agentId, initialize);
      assert.deepEqual(params(started.forwarded[0]).capabilities, initialize.params.capabilities);
      const call = await send(agentId, toolCall(20, "delete_event"));
      assert.deepEqual(callCapabilities(call.forwarded[0]), { elicitation: { form: {} }, sampling: {} });
      const answer = call.answers[0];
      assert.ok(answer && isDynamicRecord(answer.result));
      assert.equal(answer.result.resultType, "input_required");
      evidence.push(`${agentId}: ${String(answer.result.resultType)}`);
    }
    return evidence.join(" | ");
  });

  await step("with no tested OpenCode release, the filter stays on for each version, also an unknown one", async () => {
    assert.equal(OPENCODE_SENDS_MCP_FORMS_SINCE, null);
    const evidence: string[] = [];
    for (const version of ["2.5.1", "99.0.0", null]) {
      versions.openCode = version;
      const call = await send("agent-opencode", toolCall(30, "list_events"));
      assert.deepEqual(callCapabilities(call.forwarded[0]), { sampling: {} }, `version ${version}`);
      evidence.push(`${version}: off`);
    }
    versions.openCode = "2.5.1";
    return evidence.join(" | ");
  });

  await step("after a tested release, only that version or a later one gets the approval forms", async () => {
    const evidence: string[] = [];
    const cases: Array<[string | null, boolean]> = [
      [TESTED_RELEASE, true],
      ["3.2.0", true],
      ["3.0.9", false],
      [null, false],
      ["not a version", false],
    ];
    for (const [version, offered] of cases) {
      versions.openCode = version;
      const call = await send("agent-opencode", toolCall(31, "delete_event"), afterRelease);
      const capabilities = callCapabilities(call.forwarded[0]);
      assert.equal(Object.hasOwn(capabilities, "elicitation"), offered, `version ${version}`);
      const answer = call.answers[0];
      assert.ok(answer && isDynamicRecord(answer.result));
      if (offered) assert.equal(answer.result.resultType, "input_required");
      else assert.equal(toolText(answer), EXPLANATION);
      evidence.push(`${version}: ${offered ? "forms" : "filtered"}`);
    }
    versions.openCode = "2.5.1";
    return evidence.join(" | ");
  });

  await step("a switch to OpenCode applies to the next request", async () => {
    const codex = agents.find((agent) => agent.id === "agent-codex");
    assert.ok(codex);
    codex.provider = "opencode";
    const call = await send("agent-codex", toolCall(40, "delete_event"));
    codex.provider = "codex";
    const back = await send("agent-codex", toolCall(41, "delete_event"));
    assert.deepEqual(callCapabilities(call.forwarded[0]), { sampling: {} });
    assert.equal(toolText(call.answers[0]), EXPLANATION);
    assert.deepEqual(callCapabilities(back.forwarded[0]), { elicitation: { form: {} }, sampling: {} });
    return "opencode: filtered | codex again: forms";
  });

  await step("only the protocol refusal is explained for a server that is not from Google", async () => {
    const text = await send("agent-opencode", toolCall(50, "delete_event"), current, localRow);
    const error = await send("agent-opencode", toolCall(51, "delete_event", { refusal: "error" }), current, localRow);
    assert.equal(toolText(text.answers[0]), GOOGLE_REFUSAL);
    const refusal = error.answers[0]?.error;
    assert.ok(isDynamicRecord(refusal));
    assert.equal(refusal.message, EXPLANATION);
    return `text kept | -32021 explained`;
  });

  await step("an OpenCode agent gets each event of a streamed answer at once", async () => {
    const endpoint = await runCauseEffect(current.endpoint(row, "agent-opencode"));
    assert.ok("proxied" in endpoint && endpoint.proxied);
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${endpoint.authorization}`,
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
      },
      body: JSON.stringify(toolCall(60, "slow_list")),
    });
    const reader = response.body?.getReader();
    assert.ok(reader);
    const decoder = new TextDecoder();
    let received = "";
    const readUntil = async (text: string) => {
      while (!received.includes(text)) {
        const { done, value } = await reader.read();
        if (done) throw new Error(`The stream ended before ${text}.`);
        received += decoder.decode(value, { stream: true });
      }
    };
    const deadline = new Promise<never>((_, fail) =>
      setTimeout(() => fail(new Error("The progress event did not arrive before the result.")), 10_000).unref(),
    );
    await Promise.race([readUntil("notifications/progress"), deadline]);
    slow.release();
    await readUntil('"text":"done"');
    return "progress arrived before the server sent the result";
  });

  await step("parallel sessions of OpenCode and Codex agents each get their own answer", async () => {
    const ids = agents.filter((agent) => agent.id.startsWith("parallel-"));
    const results = await Promise.all(
      ids.flatMap((agent, index) =>
        [0, 1].map(async (round) => {
          const id = 100 + index * 10 + round;
          const { text, contentType } = await exchange(
            current,
            agent.id,
            JSON.stringify(toolCall(id, "delete_event", { stream: round === 1 })),
          );
          return { agent, answer: answerText(text, contentType)[0] };
        }),
      ),
    );
    for (const { agent, answer } of results) {
      assert.ok(answer && isDynamicRecord(answer.result), agent.id);
      if (agent.provider === "opencode") assert.equal(toolText(answer), EXPLANATION, agent.id);
      else assert.equal(answer.result.resultType, "input_required", agent.id);
    }
    return `${results.length} parallel calls`;
  });
} catch (error) {
  failures.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  for (const gateway of gateways) await runCauseEffect(gateway.close());
  database.close();
  slow.release();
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
