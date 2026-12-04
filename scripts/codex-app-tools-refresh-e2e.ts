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

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-app-tools-refresh-e2e");
const HOME = join(OUT, "codex-home");
const NL = String.fromCharCode(10);
const DEADLINE_MS = 60_000;
const MODEL = "apps-model";
const TRIGGER = "CALL_DRIVE_PROFILE";
const FIRST_LINK = "link-first-account";
const SECOND_LINK = "link-second-account";
const REFRESH_LIMIT_MS = 61_000;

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

const EXEC_CALL = [
  'const found = ALL_TOOLS.filter((t) => t.name.includes("get_profile"));',
  "const result = await tools[found[0].name]({});",
  "text(JSON.stringify({ found, result }));",
].join(NL);

interface InputItem {
  type?: string;
  role?: string;
  output?: Array<{ text?: string }>;
}

const state = { accounts: 1, toolLists: 0 };
const toolOutputs: string[] = [];

function driveTools() {
  const twoAccounts = state.accounts >= 2;
  const connector = { connector_id: "connector_e2e_drive", connector_name: "Google Drive" };
  return [
    {
      name: "google_drive_get_profile",
      title: "get_profile",
      description: "Get the Google Drive profile",
      inputSchema: twoAccounts
        ? {
            type: "object",
            properties: { link_id: { type: "string", enum: [FIRST_LINK, SECOND_LINK] } },
            required: ["link_id"],
          }
        : { type: "object", properties: {} },
      _meta: twoAccounts
        ? { ...connector, _codex_apps: { requires_explicit_link_id: true } }
        : { ...connector, link_id: FIRST_LINK },
    },
  ];
}

function mcpAnswer(body: string): { status: number; json?: unknown; session?: boolean } {
  const message = JSON.parse(body);
  if (message.id === undefined) return { status: 202 };
  if (message.method === "tools/list") state.toolLists += 1;
  const result =
    message.method === "initialize"
      ? {
          protocolVersion: message.params?.protocolVersion ?? "2025-06-18",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "codex_apps", version: "e2e" },
        }
      : message.method === "tools/list"
        ? { tools: driveTools() }
        : message.method === "tools/call"
          ? { content: [{ type: "text", text: "profile" }] }
          : {};
  return { status: 200, json: { jsonrpc: "2.0", id: message.id, result }, session: message.method === "initialize" };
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
        response.writeHead(answer.status, {
          "content-type": "application/json",
          ...(answer.session ? { "mcp-session-id": "e2e-session" } : {}),
        });
        response.end(answer.json === undefined ? undefined : JSON.stringify(answer.json));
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
          ? [{ id: "connector_e2e_drive", name: "Google Drive", description: "Find files." }]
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

function offeredSelector(output: string | undefined): boolean {
  assert(output, "the agent's tool call returned no output");
  const found = JSON.parse(output.slice(output.indexOf("{"))).found?.[0]?.description ?? "";
  return /get_profile\(args: \{ link_id:/u.test(found);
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
let turnDone = () => {};
client.on("notification", (notification) => {
  if (notification.method === "turn/completed") turnDone();
});
client.on("request", (request) => {
  if (request.method === "mcpServer/elicitation/request")
    client.respond(request.id, { action: "accept", content: {}, _meta: null });
  else client.respondError(request.id, { code: -32601, message: "Not used in this E2E test." });
});

interface Report {
  codex: string | null;
  signIn?: string | null;
  oneAccount?: { selector: boolean };
  secondAccountWithoutRefresh?: { selector: boolean };
  secondAccountAfterRefresh?: { selector: boolean; listedTools: boolean };
  refreshWithinLimit?: { toolLists: number };
  newThreadRefresh?: { toolLists: number };
  secondAccountAfterResume?: { selector: boolean };
  firstAccountOnlyAfterResumeRefresh?: { selector: boolean };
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
try {
  client.start();
  report.signIn = await signIn();
  assert.equal(report.signIn, "chatgpt", "the fake ChatGPT sign-in did not load");
  const started = await runCauseEffect(
    client.request("thread/start", { cwd: HOME, model: MODEL, config: CODEX_FEATURES_CONFIG }, decodeRecordResponse),
  );
  const threadId = getString(getRecord(started, "thread"), "id");
  assert(threadId, "thread/start returned no thread id");
  const threadStartedAt = Date.now();
  const listsBeforeNewThreadRefresh = state.toolLists;
  await runCauseEffect(client.refreshAppTools(threadId));
  report.newThreadRefresh = { toolLists: state.toolLists - listsBeforeNewThreadRefresh };

  const callDrive = async (label: string) => {
    const done = new Promise<void>((resolveTurn) => {
      turnDone = resolveTurn;
    });
    const outputs = toolOutputs.length;
    await runCauseEffect(
      client.request("turn/start", { threadId, input: [{ type: "text", text: TRIGGER }] }, decodeRecordResponse),
    );
    await Promise.race([done, deadline(`the ${label} turn`)]);
    assert.equal(toolOutputs.length, outputs + 1, `the ${label} turn made no tool call`);
    return offeredSelector(toolOutputs.at(-1));
  };

  report.oneAccount = { selector: await callDrive("one account") };
  state.accounts = 2;
  report.secondAccountWithoutRefresh = { selector: await callDrive("stale") };
  await new Promise((resolveWait) => setTimeout(resolveWait, threadStartedAt + REFRESH_LIMIT_MS - Date.now()));
  const listsBefore = state.toolLists;
  await runCauseEffect(client.refreshAppTools(threadId));
  const listsAfterRefresh = state.toolLists;
  report.secondAccountAfterRefresh = {
    selector: await callDrive("refreshed"),
    listedTools: listsAfterRefresh > listsBefore,
  };
  await runCauseEffect(client.refreshAppTools(threadId));
  report.refreshWithinLimit = { toolLists: state.toolLists - listsAfterRefresh };
  await runCauseEffect(client.stop());
  client.start();
  assert.equal(await signIn(), "chatgpt", "the fake ChatGPT sign-in did not load after the restart");
  await runCauseEffect(
    client.request(
      "thread/resume",
      { threadId, cwd: HOME, model: MODEL, config: CODEX_FEATURES_CONFIG },
      decodeRecordResponse,
    ),
  );
  report.secondAccountAfterResume = { selector: await callDrive("resumed") };
  state.accounts = 1;
  await runCauseEffect(client.refreshAppTools(threadId));
  report.firstAccountOnlyAfterResumeRefresh = { selector: await callDrive("resumed and refreshed") };

  assert.deepEqual(report.newThreadRefresh, { toolLists: 0 }, "a refresh right after thread/start listed the tools");
  assert.deepEqual(report.oneAccount, { selector: false }, "one account must give no account choice");
  assert.deepEqual(
    report.secondAccountWithoutRefresh,
    { selector: false },
    "the loaded thread did not keep the old tools, so this E2E test no longer shows the problem",
  );
  assert.deepEqual(
    report.secondAccountAfterRefresh,
    { selector: true, listedTools: true },
    "the refresh did not give the loaded thread the account choice",
  );
  assert.deepEqual(report.refreshWithinLimit, { toolLists: 0 }, "a second refresh within the limit listed the tools");
  assert.deepEqual(report.secondAccountAfterResume, { selector: true }, "the resumed thread lost the account choice");
  assert.deepEqual(
    report.firstAccountOnlyAfterResumeRefresh,
    { selector: false },
    "the refresh after thread/resume did not remove the account choice",
  );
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
process.stdout.write(`Codex app tools refresh E2E passed. Report: ${join(OUT, "report.json")}${NL}`);
