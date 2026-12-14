import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentProviderId } from "@openbot/contracts/agent-providers";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { McpGateway } from "../src/backend/agent/mcp-gateway";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { GoogleMcpUsage } from "../src/backend/google-mcp-usage";
import type { McpOAuthAuthority } from "../src/backend/mcp-oauth-provider";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUTPUT = resolve(import.meta.dirname, "../.openbot-build/mcp-proxy-elicitation-e2e");
const CAPABILITIES_META = "io.modelcontextprotocol/clientCapabilities";

interface Step {
  name: string;
  evidence: string;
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

function startServer(): Promise<Server> {
  const server = createServer(async (request, response) => {
    const text = await readBody(request);
    seen.push(text);
    const { batch, messages } = messagesOf(text);
    const answers = messages
      .filter((message) => "id" in message)
      .map((message) => ({
        jsonrpc: "2.0",
        id: message.id,
        result:
          message.method === "initialize"
            ? { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "fake", version: "1" } }
            : { content: [{ type: "text", text: "done" }] },
      }));
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(batch ? answers : answers[0]));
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
  signedIn: () => true,
  needsSignIn: () => false,
  hasSignIn: () => true,
  signInOffer: () => Effect.succeed("none"),
  signOut: () => Effect.void,
  forget: () => Effect.void,
  redirectUrl: "http://127.0.0.1:28417/mcp-auth",
  signInAppRedirectUrl: () => "http://127.0.0.1:28417/mcp-auth",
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

const deleteCall = (id: number) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: {
    name: "delete_event",
    arguments: { eventId: "e-1", note: "elicitation" },
    _meta: { progressToken: id, [CAPABILITIES_META]: { elicitation: { form: {} }, sampling: {} } },
  },
});

const textCall = {
  jsonrpc: "2.0",
  id: 9,
  method: "tools/call",
  params: { name: "create_event", arguments: { summary: "elicitation" } },
};

function params(message: DynamicRecord | undefined): DynamicRecord {
  assert.ok(message && isDynamicRecord(message.params));
  return message.params;
}

function callCapabilities(message: DynamicRecord | undefined): DynamicRecord {
  const meta = params(message)._meta;
  assert.ok(isDynamicRecord(meta));
  assert.equal(typeof meta.progressToken, "number", "the other _meta keys stay");
  const capabilities = meta[CAPABILITIES_META];
  assert.ok(isDynamicRecord(capabilities));
  return capabilities;
}

const upstream = await startServer();
const address = upstream.address();
assert.ok(address && typeof address === "object");
const folder = await mkdtemp(join(tmpdir(), "openbot-mcp-proxy-elicitation-"));
const database = new OpenBotDatabase(folder);
const steps: Step[] = [];
const failures: string[] = [];
const agents: Array<{ id: string; name: string; provider: AgentProviderId }> = [
  { id: "agent-opencode", name: "OpenCode agent", provider: "opencode" },
  { id: "agent-codex", name: "Codex agent", provider: "codex" },
];
let gateway: McpGateway | undefined;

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
  const opened = new McpGateway({
    servers: store,
    credentials: { ...NO_PROVIDER_CREDENTIALS, mcpOAuth: oauth, appVersion: "9.9.9-e2e" },
    computerUseMcpServer: () => null,
    logger: createOpenBotLogger("mcp-gateway", () => undefined),
    agents: () => agents,
    hooks: { emitError: () => undefined, refreshAllAgentRuntimes: () => Effect.void },
  });
  gateway = opened;
  const row = store.save({
    id: "",
    name: "Calendar",
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: `http://127.0.0.1:${address.port}/mcp`,
    headers: [],
  });
  const send = async (agentId: string, body: string): Promise<string> => {
    const endpoint = await runCauseEffect(opened.endpoint(row, agentId));
    assert.ok("proxied" in endpoint && endpoint.proxied, "the server goes through the sign-in proxy");
    const before = seen.length;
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
    await response.text();
    const forwarded = seen.at(-1);
    assert.equal(seen.length, before + 1, "the server got the request");
    assert.ok(forwarded !== undefined);
    return forwarded;
  };
  const sent = async (agentId: string, body: object) => messagesOf(await send(agentId, JSON.stringify(body))).messages;

  await step("an OpenCode agent does not offer approval forms when it starts a session", async () => {
    const forwarded = params((await sent("agent-opencode", initialize))[0]);
    assert.deepEqual(forwarded.capabilities, { roots: {} });
    assert.ok(isDynamicRecord(forwarded.clientInfo));
    assert.equal(forwarded.clientInfo.title, "OpenCode agent (OpenBot)");
    return JSON.stringify(forwarded.capabilities);
  });

  await step("an OpenCode agent's tool calls, one or in a batch, do not offer approval forms", async () => {
    const [single] = await sent("agent-opencode", deleteCall(2));
    const batch = await sent("agent-opencode", [deleteCall(3), deleteCall(4)]);
    assert.equal(batch.length, 2);
    for (const message of [single, ...batch]) {
      assert.deepEqual(callCapabilities(message), { sampling: {} });
      assert.deepEqual(params(message).arguments, { eventId: "e-1", note: "elicitation" });
    }
    return JSON.stringify(callCapabilities(single));
  });

  await step("a request that only mentions the word reaches the server unchanged", async () => {
    const body = JSON.stringify(textCall);
    assert.equal(await send("agent-opencode", body), body);
    return body;
  });

  await step("a Codex agent still offers approval forms", async () => {
    assert.deepEqual(params((await sent("agent-codex", initialize))[0]).capabilities, initialize.params.capabilities);
    const [call] = await sent("agent-codex", deleteCall(5));
    assert.deepEqual(callCapabilities(call), { elicitation: { form: {} }, sampling: {} });
    return JSON.stringify(callCapabilities(call));
  });

  await step("a switch to OpenCode applies to the next request", async () => {
    const codex = agents.find((agent) => agent.id === "agent-codex");
    assert.ok(codex);
    codex.provider = "opencode";
    const [call] = await sent("agent-codex", deleteCall(6));
    assert.deepEqual(callCapabilities(call), { sampling: {} });
    codex.provider = "codex";
    return JSON.stringify(callCapabilities(call));
  });
} catch (error) {
  failures.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  if (gateway) await runCauseEffect(gateway.close());
  database.close();
  upstream.close();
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
