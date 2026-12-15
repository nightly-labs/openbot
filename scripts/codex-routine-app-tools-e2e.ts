import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:https";
import { join, resolve } from "node:path";
import { CODEX_FEATURES_CONFIG } from "../src/backend/agent/thread-lifecycle";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeRecordResponse, getRecord, getString } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-routine-app-tools-e2e");
const HOME = join(OUT, "codex-home");
const NL = String.fromCharCode(10);
const DEADLINE_MS = 90_000;
const MODEL = "apps-model";
const TRIGGER = "LIST_APP_TOOLS";
const OUTLOOK_TOOL = "outlook_email_search";
const SLOW_START_MS = 8_000;
const SHORT_WAIT_MS = 3_000;
const HELD_START_MS = 60_000;

const MODEL_CATALOG = {
  models: [
    {
      slug: MODEL,
      display_name: "Apps model",
      description: "Local E2E model",
      default_reasoning_level: "low",
      supported_reasoning_levels: [{ effort: "low", description: "Local E2E model" }],
      shell_type: "unified_exec",
      visibility: "list",
      supported_in_api: true,
      priority: 0,
      support_verbosity: false,
      truncation_policy: { mode: "tokens", limit: 10000 },
      context_window: 272000,
      experimental_supported_tools: [],
      input_modalities: ["text"],
      supports_search_tool: true,
      use_responses_lite: true,
      tool_mode: "code_mode_only",
      model_messages: { instructions_template: "Use the available tools." },
    },
  ],
};

const EXEC_CALL = "text(JSON.stringify({ names: ALL_TOOLS.map((tool) => tool.name) }));";

interface InputItem {
  type?: string;
  role?: string;
  output?: Array<{ text?: string }>;
}

const state = { outlook: false, slowStartMs: 0, heldStarts: 0, toolLists: 0 };
const toolOutputs: string[] = [];

function appTools() {
  const drive = {
    name: "google_drive_get_profile",
    title: "get_profile",
    description: "Get the Google Drive profile",
    inputSchema: { type: "object", properties: {} },
    _meta: { connector_id: "connector_e2e_drive", connector_name: "Google Drive" },
  };
  const outlook = {
    name: OUTLOOK_TOOL,
    title: "search",
    description: "Search Outlook mail",
    inputSchema: { type: "object", properties: {} },
    _meta: { connector_id: "connector_e2e_outlook", connector_name: "Outlook" },
  };
  return state.outlook ? [drive, outlook] : [drive];
}

function mcpAnswer(body: string): { status: number; json?: unknown; session?: boolean; delayMs: number } {
  const message = JSON.parse(body);
  if (message.id === undefined) return { status: 202, delayMs: 0 };
  if (message.method === "tools/list") state.toolLists += 1;
  const result =
    message.method === "initialize"
      ? {
          protocolVersion: message.params?.protocolVersion ?? "2025-06-18",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "codex_apps", version: "e2e" },
        }
      : message.method === "tools/list"
        ? { tools: appTools() }
        : message.method === "tools/call"
          ? { content: [{ type: "text", text: "ok" }] }
          : {};
  return {
    status: 200,
    json: { jsonrpc: "2.0", id: message.id, result },
    session: message.method === "initialize",
    delayMs: message.method === "initialize" ? initializeDelay() : 0,
  };
}

function initializeDelay() {
  if (state.heldStarts === 0) return state.slowStartMs;
  state.heldStarts -= 1;
  return HELD_START_MS;
}

function modelEvents(body: string): string {
  const input: InputItem[] = JSON.parse(body || "{}").input ?? [];
  const last = input.at(-1);
  if (last?.type === "custom_tool_call_output") toolOutputs.push((last.output ?? []).map((part) => part.text).join(""));
  const callTool = last?.role === "user" && JSON.stringify(last).includes(TRIGGER);
  const item = callTool
    ? { type: "custom_tool_call", id: "x", call_id: `call-${toolOutputs.length}`, name: "exec", input: EXEC_CALL }
    : { type: "message", role: "assistant", id: "m", content: [{ type: "output_text", text: "done" }] };
  return [
    { type: "response.created", response: { id: "r", status: "in_progress" } },
    { type: "response.output_item.done", output_index: 0, item },
    {
      type: "response.completed",
      response: {
        id: "r",
        status: "completed",
        output: [item],
        usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
      },
    },
  ]
    .map((event) => `event: ${event.type}${NL}data: ${JSON.stringify(event)}${NL}${NL}`)
    .join("");
}

async function startFakeChatGpt(certificates: { key: string; cert: string }) {
  let port = 0;
  const server: Server = createServer(certificates, (request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      const path = new URL(request.url ?? "/", "https://127.0.0.1").pathname;
      if (path.endsWith("/ps/mcp")) {
        if (request.method !== "POST") {
          response.writeHead(request.method === "DELETE" ? 200 : 405).end();
          return;
        }
        const answer = mcpAnswer(body);
        setTimeout(() => {
          response.writeHead(answer.status, {
            "content-type": "application/json",
            ...(answer.session ? { "mcp-session-id": "e2e-session" } : {}),
          });
          response.end(answer.json === undefined ? undefined : JSON.stringify(answer.json));
        }, answer.delayMs);
        return;
      }
      if (path.endsWith("/v1/responses")) {
        response.writeHead(200, { "content-type": "text/event-stream" });
        response.end(modelEvents(body));
        return;
      }
      if (path.endsWith("/wham/accounts/check")) {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(
          JSON.stringify({
            accounts: [
              {
                id: "acc-e2e",
                can_access_with_session: true,
                plan_type: "plus",
                structure: "personal",
                workspace_backend_origin: `https://127.0.0.1:${port}`,
                account_routing_override: "NO_CONSTRAINT",
              },
            ],
            account_ordering: ["acc-e2e"],
            default_account_id: "acc-e2e",
          }),
        );
        return;
      }
      if (path.endsWith("/connectors/directory/list") || path.endsWith("/connectors/directory/list_workspace")) {
        const apps = path.endsWith("/list")
          ? [
              { id: "connector_e2e_drive", name: "Google Drive", description: "Find files." },
              { id: "connector_e2e_outlook", name: "Outlook", description: "Read mail." },
            ]
          : [];
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ apps, nextToken: null }));
        return;
      }
      response.writeHead(404, { "content-type": "application/json" }).end("{}");
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert(address && typeof address === "object");
  port = address.port;
  return {
    port,
    close: () =>
      new Promise<void>((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}

function makeCertificates(directory: string) {
  const file = (name: string) => join(directory, name);
  const openssl = (args: string[]) => execFileSync("openssl", args, { stdio: "ignore" });
  openssl([
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "1",
    "-subj",
    "/CN=openbot-e2e-ca",
    "-addext",
    "basicConstraints=critical,CA:TRUE",
    "-addext",
    "keyUsage=critical,keyCertSign,cRLSign",
    "-keyout",
    file("ca.key"),
    "-out",
    file("ca.pem"),
  ]);
  openssl([
    "req",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-subj",
    "/CN=127.0.0.1",
    "-keyout",
    file("leaf.key"),
    "-out",
    file("leaf.csr"),
  ]);
  return writeFile(
    file("leaf.ext"),
    [
      "basicConstraints=CA:FALSE",
      "subjectAltName=IP:127.0.0.1",
      "keyUsage=digitalSignature,keyEncipherment",
      "extendedKeyUsage=serverAuth",
    ].join(NL),
  ).then(async () => {
    openssl([
      "x509",
      "-req",
      "-in",
      file("leaf.csr"),
      "-CA",
      file("ca.pem"),
      "-CAkey",
      file("ca.key"),
      "-CAcreateserial",
      "-days",
      "1",
      "-extfile",
      file("leaf.ext"),
      "-out",
      file("leaf.pem"),
    ]);
    return {
      ca: file("ca.pem"),
      key: await readFile(file("leaf.key"), "utf8"),
      cert: await readFile(file("leaf.pem"), "utf8"),
    };
  });
}

function chatGptAuth(): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = [
    part({ alg: "none", typ: "JWT" }),
    part({
      email: "e2e@example.com",
      exp: Math.floor(Date.now() / 1000) + 86_400,
      "https://api.openai.com/auth": {
        chatgpt_plan_type: "plus",
        chatgpt_account_id: "acc-e2e",
        chatgpt_user_id: "user-e2e",
      },
    }),
    "sig",
  ].join(".");
  return JSON.stringify({
    OPENAI_API_KEY: null,
    tokens: { id_token: token, access_token: token, refresh_token: "e2e", account_id: "acc-e2e" },
    last_refresh: new Date().toISOString(),
  });
}

function deadline(what: string): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(`No answer for ${what} in ${DEADLINE_MS} ms.`)), DEADLINE_MS).unref();
  });
}

await rm(OUT, { recursive: true, force: true });
await mkdir(HOME, { recursive: true });
const certificates = await makeCertificates(OUT);
const fake = await startFakeChatGpt({ key: certificates.key, cert: certificates.cert });
const catalog = join(OUT, "model-catalog.json");
await writeFile(catalog, JSON.stringify(MODEL_CATALOG));
await writeFile(join(HOME, "auth.json"), chatGptAuth());
await writeFile(
  join(HOME, "config.toml"),
  [
    `model = "${MODEL}"`,
    `model_catalog_json = ${JSON.stringify(catalog)}`,
    'model_provider = "fake"',
    `chatgpt_base_url = "https://127.0.0.1:${fake.port}/backend-api/"`,
    "[model_providers.fake]",
    'name = "fake"',
    `base_url = "https://127.0.0.1:${fake.port}/v1"`,
    'wire_api = "responses"',
    "requires_openai_auth = true",
  ].join(NL),
);

const cli = await runCauseEffect(resolveCodexCli());
const client = new CodexAppServerClient(cli.executable, 30_000, {
  CODEX_HOME: HOME,
  CODEX_CA_CERTIFICATE: certificates.ca,
});
const turnWaiters = new Map<string, () => void>();
client.on("notification", (notification) => {
  if (notification.method !== "turn/completed") return;
  const threadId = getString(notification.params, "threadId");
  if (threadId) turnWaiters.get(threadId)?.();
});
client.on("request", (request) => {
  if (request.method === "mcpServer/elicitation/request")
    client.respond(request.id, { action: "accept", content: {}, _meta: null });
  else client.respondError(request.id, { code: -32601, message: "Not used in this E2E test." });
});

interface ToolCheck {
  outlook: boolean;
  toolLists: number;
}

interface Report {
  codex: string | null;
  signIn?: string | null;
  staleListPublished?: ToolCheck;
  routineWithoutRefresh?: ToolCheck;
  shortWaitRefresh?: { timedOut: boolean };
  routineWithRefresh?: ToolCheck & { refreshMs: number };
  nextRoutineWithRefresh?: ToolCheck;
  passed?: boolean;
  error?: string;
}

const report: Report = { codex: cli.version ?? null };

async function signIn() {
  await runCauseEffect(
    client.request(
      "initialize",
      {
        clientInfo: { name: "openbot_e2e", title: "OpenBot E2E", version: "0.0.0" },
        capabilities: { experimentalApi: true, mcpServerOpenaiFormElicitation: true },
      },
      decodeRecordResponse,
    ),
  );
  client.notify("initialized");
  const account = await runCauseEffect(client.request("account/read", { refreshToken: false }, decodeRecordResponse));
  return getString(getRecord(account, "account"), "type");
}

async function startThread(routine: boolean): Promise<string> {
  const config = routine ? { ...CODEX_FEATURES_CONFIG, mcp_optional_startup_grace_ms: 0 } : CODEX_FEATURES_CONFIG;
  const started = await runCauseEffect(
    client.request(
      "thread/start",
      { cwd: HOME, model: MODEL, config, ...(routine ? { ephemeral: false, persistSession: false } : {}) },
      decodeRecordResponse,
    ),
  );
  const threadId = getString(getRecord(started, "thread"), "id");
  assert(threadId, "thread/start returned no thread id");
  return threadId;
}

async function listTools(threadId: string, label: string): Promise<ToolCheck> {
  const done = new Promise<void>((resolveTurn) => {
    turnWaiters.set(threadId, resolveTurn);
  });
  const outputs = toolOutputs.length;
  await runCauseEffect(
    client.request("turn/start", { threadId, input: [{ type: "text", text: TRIGGER }] }, decodeRecordResponse),
  );
  await Promise.race([done, deadline(`the ${label} turn`)]);
  turnWaiters.delete(threadId);
  assert.equal(toolOutputs.length, outputs + 1, `the ${label} turn made no tool call`);
  const output = toolOutputs.at(-1) ?? "";
  const names: string[] = JSON.parse(output.slice(output.indexOf("{"))).names ?? [];
  return { outlook: names.some((name) => name.endsWith(OUTLOOK_TOOL)), toolLists: state.toolLists };
}

try {
  client.start();
  report.signIn = await signIn();
  assert.equal(report.signIn, "chatgpt", "the fake ChatGPT sign-in did not load");

  report.staleListPublished = await listTools(await startThread(false), "first chat");

  state.outlook = true;
  state.slowStartMs = SLOW_START_MS;
  state.heldStarts = 1;
  report.routineWithoutRefresh = await listTools(await startThread(true), "routine without refresh");

  const routine = await startThread(true);
  const refreshStartedAt = Date.now();
  await runCauseEffect(client.refreshAppTools(routine));
  const refreshMs = Date.now() - refreshStartedAt;
  report.routineWithRefresh = { ...(await listTools(routine, "routine with refresh")), refreshMs };

  state.slowStartMs = 0;
  const next = await startThread(true);
  await runCauseEffect(client.refreshAppTools(next));
  report.nextRoutineWithRefresh = await listTools(next, "next routine with refresh");

  state.slowStartMs = SLOW_START_MS;
  const shortWait = await runCauseEffect(
    client.request(
      "app/installed",
      { threadId: await startThread(true), forceRefresh: true },
      decodeRecordResponse,
      SHORT_WAIT_MS,
    ),
  ).then(
    () => false,
    () => true,
  );
  report.shortWaitRefresh = { timedOut: shortWait };

  assert.equal(report.staleListPublished.outlook, false, "the first chat already saw Outlook");
  assert.equal(
    report.routineWithoutRefresh.outlook,
    false,
    "a new routine thread got the new tools without a refresh, so this E2E test no longer shows the problem",
  );
  assert.equal(report.shortWaitRefresh.timedOut, true, "a 3 s refresh finished while ChatGPT apps started slowly");
  assert.equal(report.routineWithRefresh.outlook, true, "the refreshed routine thread did not get the Outlook tools");
  assert.ok(
    report.routineWithRefresh.refreshMs >= SLOW_START_MS - 1_000,
    "the refresh did not wait for the slow start",
  );
  assert.equal(report.nextRoutineWithRefresh.outlook, true, "the next routine thread lost the Outlook tools");
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}${NL}`);
  await runCauseEffect(client.stop());
  await fake.close();
}
process.stdout.write(`Codex routine app tools E2E passed. Report: ${join(OUT, "report.json")}${NL}`);
