import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer, type Server as HttpServer } from "node:http";
import { join, resolve } from "node:path";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import {
  COMPUTER_USE_MCP_SERVER_ID,
  COMPUTER_USE_MCP_SERVER_NAME,
  GITHUB_CONNECTOR_MCP_SERVER_ID,
  GITHUB_CONNECTOR_MCP_SERVER_NAME,
  type McpServerConfig,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { readCodexMcpConfig } from "../src/backend/agent/codex-mcp-config";
import { visibleDynamicTools } from "../src/backend/agent/tool-catalog";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  type CodexOwnTransports,
  codexDirectMcpNamespaces,
  codexDisabledServers,
  codexMcpServers,
  codexThreadMcpServers,
  GITHUB_TEXT_PAGES_HEADER,
  toMcpShapeFailed,
  usableMcpServers,
} from "../src/backend/mcp-provider-shapes";
import { decodeRecordResponse, getRecord, getString } from "../src/backend/protocol";
import { GitHubMcpProxy } from "../src/main/github-mcp-proxy";
import { GITHUB_PAGE_TOOL } from "../src/main/github-mcp-results";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-code-mode-mcp-e2e");
const NL = String.fromCharCode(10);
const DEADLINE_MS = 60_000;
const MODEL = "code-mode-model";
const SEARCH_MODEL = "tool-search-model";
const TOOL = "list_calendars";
const RESULT = "calendar_fixture_result";
const STRUCTURED = "calendar_fixture_structured";
const GITHUB_READ = "list_issues";
const GITHUB_END = "last_issue_from_github";
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const CODE_MODE_MODEL = {
  slug: MODEL,
  display_name: "Code mode model",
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
  input_modalities: ["text", "image"],
  supports_search_tool: true,
  use_responses_lite: true,
  tool_mode: "code_mode_only",
  model_messages: { instructions_template: "Use the available tools." },
};
const { tool_mode: _toolMode, use_responses_lite: _lite, ...searchModel } = CODE_MODE_MODEL;
const MODEL_CATALOG = {
  models: [CODE_MODE_MODEL, { ...searchModel, slug: SEARCH_MODEL, display_name: "Tool search model" }],
};

interface ModelTool {
  type?: string;
  name?: string;
  description?: string;
  tools?: Array<{ name?: string }>;
}

interface ModelRequest {
  input?: Array<{ type?: string; tools?: ModelTool[] }>;
  tools?: ModelTool[];
}

interface ModelItem {
  type: string;
  id: string;
  role?: string;
  call_id?: string;
  name?: string;
  namespace?: string;
  arguments?: string;
  input?: string;
  content?: Array<{ type: string; text: string }>;
}

interface ModelEvent {
  type: string;
  response?: {
    id: string;
    status: string;
    output?: ModelItem[];
    usage?: { input_tokens: number; output_tokens: number; total_tokens: number };
  };
  output_index?: number;
  item?: ModelItem;
}

interface Offer {
  names: string[];
  mentionsTool: boolean;
  search: string;
  hasResult: boolean;
  hasStructured: boolean;
  hasImage: boolean;
  hasLastPage: boolean;
}

function modelResponse(
  tools: ModelTool[],
  results: NonNullable<ModelRequest["input"]>,
  readIssues: boolean,
): ModelItem {
  const done = { type: "message", role: "assistant", id: "m", content: [{ type: "output_text", text: "done" }] };
  const cursor = readIssues ? /[a-f0-9-]{36}\.\d+/u.exec(JSON.stringify(results.at(-1) ?? {}))?.[0] : undefined;
  if (results.length > 0 && (!cursor || results.length >= 5)) return done;
  if (!readIssues && tools.some((tool) => tool.tools?.some((t) => t.name === GITHUB_READ))) return done;
  const name = cursor ? GITHUB_PAGE_TOOL.name : readIssues ? GITHUB_READ : TOOL;
  const args = JSON.stringify(cursor ? { cursor } : {});
  const id = `call-${results.length}`;
  const namespace = tools.find((tool) => tool.name?.startsWith("mcp__") && tool.tools?.some((t) => t.name === name));
  if (namespace?.name)
    return { type: "function_call", id, call_id: id, name, namespace: namespace.name, arguments: args };
  if (!tools.some((tool) => tool.name === "functions" && tool.tools?.some((t) => t.name === "exec"))) return done;
  const code = [
    `const tool = ALL_TOOLS.find((t) => t.name.startsWith("mcp__") && t.name.endsWith("__${name}"));`,
    `const result = await tools[tool.name](${args});`,
    "text(JSON.stringify(result));",
  ].join(NL);
  return { type: "custom_tool_call", id, call_id: id, name: "exec", input: code };
}

async function startFakeModel() {
  const offers: Offer[] = [];
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      const parsed: ModelRequest = JSON.parse(body || "{}");
      const input = parsed.input ?? [];
      const tools = parsed.tools ?? input.find((item) => item.tools)?.tools ?? [];
      const results = input.filter(
        (item) => item.type === "function_call_output" || item.type === "custom_tool_call_output",
      );
      const output = JSON.stringify(results);
      const search = tools.find((tool) => tool.type === "tool_search");
      const namespaces = input.flatMap((item) => {
        const text = JSON.stringify(item);
        return text.includes("Deferred tool namespaces:") ? (text.match(/mcp__[a-z0-9_]+/giu) ?? []) : [];
      });
      offers.push({
        names: tools.flatMap((tool) => (tool.name ? [tool.name] : [])).sort(),
        mentionsTool: body.includes(TOOL),
        search: search ? [search.description, ...namespaces].join(NL) : "",
        hasResult: output.includes(RESULT),
        hasStructured: output.includes(STRUCTURED),
        hasImage: output.includes('"input_image"'),
        hasLastPage: output.includes(GITHUB_END),
      });
      const item = modelResponse(tools, results, body.includes("read the issues"));
      const send = (event: ModelEvent) =>
        response.write(`event: ${event.type}${NL}data: ${JSON.stringify(event)}${NL}${NL}`);
      response.writeHead(200, { "content-type": "text/event-stream" });
      send({ type: "response.created", response: { id: "r", status: "in_progress" } });
      send({ type: "response.output_item.done", output_index: 0, item });
      send({
        type: "response.completed",
        response: {
          id: "r",
          status: "completed",
          output: [item],
          usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        },
      });
      response.end();
    });
  });
  return { offers, ...(await listen(server)) };
}

async function startHttpMcp() {
  const calls: string[] = [];
  const server = createServer(async (request, response) => {
    const image = request.url !== "/mcp";
    const structured = request.url === "/structured-image";
    const github = request.url === "/github";
    const mcp = new Server({ name: "calendar", version: "1.0.0" }, { capabilities: { tools: {} } });
    mcp.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: github
        ? [
            {
              name: GITHUB_READ,
              description: "List issues.",
              inputSchema: { type: "object" },
              outputSchema: {
                type: "object",
                properties: { marker: { type: "string" } },
                required: ["marker"],
                additionalProperties: false,
              },
            },
          ]
        : [{ name: TOOL, description: "Lists calendars.", inputSchema: { type: "object", properties: {} } }],
    }));
    mcp.setRequestHandler(CallToolRequestSchema, async (message) => {
      calls.push(message.params.name);
      if (github)
        return {
          content: [{ type: "text", text: RESULT + "x".repeat(52_000) + GITHUB_END }],
          structuredContent: { marker: STRUCTURED },
        };
      return {
        content: [
          { type: "text", text: RESULT },
          ...(image ? [{ type: "image", mimeType: "image/png", data: PNG }] : []),
        ],
        ...(structured ? { structuredContent: { marker: STRUCTURED, width: 1, height: 1 } } : {}),
      };
    });
    const transport = new StreamableHTTPServerTransport({ enableJsonResponse: true });
    response.on("close", () => {
      void transport.close();
      void mcp.close();
    });
    await mcp.connect(asTransport(transport));
    await transport.handleRequest(request, response);
  });
  return { calls, ...(await listen(server)) };
}

async function listen(server: HttpServer) {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert(address && typeof address === "object");
  return {
    port: address.port,
    close: () =>
      new Promise<void>((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}

function asTransport(inner: StreamableHTTPServerTransport): Transport {
  const transport: Transport = {
    start: () => {
      inner.onclose = () => transport.onclose?.();
      inner.onerror = (error) => transport.onerror?.(error);
      inner.onmessage = (message, extra) => transport.onmessage?.(message, extra);
      return inner.start();
    },
    send: (message, options) => inner.send(message, options),
    close: () => inner.close(),
  };
  return transport;
}

function row(name: string, fields: Partial<McpServerConfig> = {}): McpServerConfig {
  return {
    id: `row-${name}`,
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: httpUrl,
    headers: [],
    ...fields,
  };
}

function computerUse(url = httpUrl): McpServerConfig {
  return row(COMPUTER_USE_MCP_SERVER_NAME, { id: COMPUTER_USE_MCP_SERVER_ID, url });
}

interface Case {
  name: string;
  user?: string;
  rows: McpServerConfig[];
  model?: string;
  resume?: boolean;
}

interface Outcome {
  keys: string[];
  directOnly: string[];
  offered: string[];
  mentionsTool: boolean;
  search: string;
  calls: string[];
  resultReturned: boolean;
  structuredReturned: boolean;
  imageReturned: boolean;
  lastPageReturned: boolean;
}

async function open(home: string) {
  const client = new CodexAppServerClient(cli.executable, 30_000, { CODEX_HOME: home, FAKE_KEY: "e2e" });
  let turnDone = () => {};
  client.on("notification", (notification) => {
    if (notification.method === "turn/completed") turnDone();
  });
  client.start();
  try {
    await runCauseEffect(
      client.request(
        "initialize",
        {
          clientInfo: { name: "openbot_e2e", title: "OpenBot E2E", version: "0.0.0" },
          capabilities: { experimentalApi: true },
        },
        decodeRecordResponse,
      ),
    );
  } catch (error) {
    await runCauseEffect(client.stop());
    throw error;
  }
  client.notify("initialized");
  const turn = async (threadId: string, text = "list calendars") => {
    const done = new Promise<void>((resolveTurn) => {
      turnDone = resolveTurn;
    });
    await runCauseEffect(
      client.request("turn/start", { threadId, input: [{ type: "text", text }] }, decodeRecordResponse),
    );
    await Promise.race([done, deadline(`the turn in ${home}`)]);
  };
  return { client, turn };
}

async function run(test: Case): Promise<Outcome> {
  const home = join(OUT, test.name);
  await mkdir(home, { recursive: true });
  await writeFile(
    join(home, "config.toml"),
    [
      `model = "${test.model ?? MODEL}"`,
      `model_catalog_json = ${JSON.stringify(catalog)}`,
      'model_provider = "fake"',
      "[model_providers.fake]",
      'name = "fake"',
      `base_url = "http://127.0.0.1:${model.port}/v1"`,
      'env_key = "FAKE_KEY"',
      'wire_api = "responses"',
      "",
      test.user ?? "",
    ].join(NL),
  );
  let session = await open(home);
  try {
    const usable = await runCauseEffect(usableMcpServers(test.rows));
    const keyed = (own: CodexOwnTransports) => codexMcpServers(usable, own).servers;
    const own = await runCauseEffect(
      codexDisabledServers(() => readCodexMcpConfig(session.client, keyed).pipe(toMcpShapeFailed)),
    );
    const servers = keyed(own.transports);
    const openbot = visibleDynamicTools("codex").map((namespace) => namespace.name);
    const current = [...openbot, ...codexDirectMcpNamespaces(servers)];
    const everyServer = [
      ...openbot,
      ...Object.keys(servers).map((key) => `mcp__${key.replace(/[^A-Za-z0-9_]/gu, "_")}`),
    ];
    const params = (directOnly: string[]) => ({
      cwd: home,
      approvalPolicy: "never",
      sandbox: "danger-full-access",
      model: test.model ?? MODEL,
      config: {
        mcp_servers: codexThreadMcpServers(own.disabled, servers),
        "features.code_mode.direct_only_tool_namespaces": directOnly,
      },
      dynamicTools: visibleDynamicTools("codex"),
    });
    const initial = params(test.resume ? everyServer : current);
    if (test.resume) {
      for (const server of Object.values(initial.config.mcp_servers)) {
        if (!("http_headers" in server)) continue;
        server.http_headers = { ...server.http_headers };
        delete server.http_headers[GITHUB_TEXT_PAGES_HEADER];
      }
    }
    const started = await runCauseEffect(session.client.request("thread/start", initial, decodeRecordResponse));
    const threadId = getString(getRecord(started, "thread"), "id");
    assert(threadId, "thread/start returned no thread id");
    if (test.resume) {
      await session.turn(threadId);
      await runCauseEffect(session.client.stop());
      session = await open(home);
      await runCauseEffect(
        session.client.request("thread/resume", { threadId, ...params(current) }, decodeRecordResponse),
      );
    }
    const firstOffer = model.offers.length;
    const firstCall = http.calls.length;
    await session.turn(
      threadId,
      test.rows.some((config) => config.id === GITHUB_CONNECTOR_MCP_SERVER_ID) ? "read the issues" : undefined,
    );
    const offers = model.offers.slice(firstOffer);
    return {
      keys: Object.keys(servers).sort(),
      directOnly: current,
      offered: (offers[0]?.names ?? []).filter((name) => name.startsWith("mcp__")),
      mentionsTool: offers[0]?.mentionsTool ?? false,
      search: offers[0]?.search ?? "",
      calls: http.calls.slice(firstCall),
      resultReturned: offers.some((offer) => offer.hasResult),
      structuredReturned: offers.some((offer) => offer.hasStructured),
      imageReturned: offers.some((offer) => offer.hasImage),
      lastPageReturned: offers.some((offer) => offer.hasLastPage),
    };
  } finally {
    await runCauseEffect(session.client.stop());
  }
}

function deadline(what: string): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(`No answer for ${what} in ${DEADLINE_MS} ms.`)), DEADLINE_MS).unref();
  });
}

const steps: Array<{ step: string; outcome: Outcome }> = [];
async function step(name: string, test: Case, expected: (outcome: Outcome) => void): Promise<void> {
  const outcome = await run(test);
  steps.push({ step: name, outcome });
  try {
    expected(outcome);
  } catch (error) {
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const catalog = join(OUT, "model-catalog.json");
await writeFile(catalog, JSON.stringify(MODEL_CATALOG));
const cli = await runCauseEffect(resolveCodexCli());
const model = await startFakeModel();
const http = await startHttpMcp();
const httpOrigin = `http://127.0.0.1:${http.port}`;
const httpUrl = `${httpOrigin}/mcp`;
const github = new GitHubMcpProxy({
  upstreamUrl: `${httpOrigin}/github`,
  secret: () => "local-page-test",
  userToken: () => Effect.succeed("local-user"),
  repositoryToken: () => null,
  canRead: () => Effect.succeed(true),
  refused: () => Effect.void,
  repositoryChanged: () => Effect.void,
});

try {
  await step(
    "issue #4468: the request declares no MCP schema, and exec finds the tool in ALL_TOOLS and calls it",
    { name: "deferred", rows: [row("composio")] },
    (o) => {
      assert.deepEqual(o.keys, ["openbot_composio"]);
      assert.ok(!o.directOnly.includes("mcp__openbot_composio"), `direct-only ${o.directOnly.join(", ")}`);
      assert.deepEqual(o.offered, []);
      assert.equal(o.mentionsTool, false, "the request named the MCP tool");
      assert.deepEqual(o.calls, [TOOL]);
      assert.equal(o.resultReturned, true, "the model did not get the MCP result");
    },
  );
  await step(
    "issue #4468: a model with tool_search sees the deferred server name",
    { name: "tool-search", rows: [row("composio")], model: SEARCH_MODEL },
    (o) => {
      assert.deepEqual(o.offered, []);
      assert.equal(o.mentionsTool, false, "the request named the MCP tool");
      assert.ok(o.search.includes("composio"), `Missing deferred server for tool_search. ${o.search}`);
    },
  );
  await step(
    "a thread started with every MCP namespace direct keeps them on resume",
    { name: "resumed", rows: [row("composio")], resume: true },
    (o) => assert.deepEqual(o.offered, ["mcp__openbot_composio"]),
  );
  await step(
    "a user stdio composio renames the row: exec reaches the renamed tool",
    {
      name: "renamed",
      user: `[mcp_servers.composio]${NL}command = "node"${NL}enabled = true${NL}`,
      rows: [row("composio")],
    },
    (o) => {
      assert.deepEqual(o.keys, ["openbot_composio"]);
      assert.deepEqual(o.offered, []);
      assert.deepEqual(o.calls, [TOOL]);
    },
  );
  await step(
    "Computer Use stays direct: the model sees its namespace and calls it",
    { name: "computer-use", rows: [computerUse()] },
    (o) => {
      assert.ok(
        o.directOnly.includes(`mcp__${COMPUTER_USE_MCP_SERVER_NAME}`),
        `direct-only ${o.directOnly.join(", ")}`,
      );
      assert.deepEqual(o.offered, [`mcp__${COMPUTER_USE_MCP_SERVER_NAME}`]);
      assert.deepEqual(o.calls, [TOOL]);
      assert.equal(o.resultReturned, true, "the model did not get the MCP result");
    },
  );
  await step(
    "a turned-off row adds no namespace",
    { name: "disabled", rows: [row("composio", { enabled: false })] },
    (o) => {
      assert.deepEqual(o.keys, []);
      assert.ok(!o.directOnly.some((namespace) => namespace.startsWith("mcp__")), o.directOnly.join(", "));
      assert.deepEqual(o.offered, []);
      assert.deepEqual(o.calls, []);
    },
  );
  await step(
    "a direct MCP image without structuredContent reaches the model with the text",
    { name: "image", rows: [computerUse(`${httpOrigin}/image`)] },
    (o) => {
      assert.deepEqual(o.calls, [TOOL]);
      assert.equal(o.resultReturned, true, "the model did not get the text");
      assert.equal(o.imageReturned, true, "the model did not get the image");
    },
  );
  await step(
    "issue #3265: beside structuredContent, a direct call gives the model the structured JSON alone",
    { name: "structured-image", rows: [computerUse(`${httpOrigin}/structured-image`)] },
    (o) => {
      assert.deepEqual(o.calls, [TOOL]);
      assert.equal(o.structuredReturned, true, "the model did not get structuredContent");
      assert.equal(o.resultReturned, false, "the model got the text of content");
      assert.equal(o.imageReturned, false, "the model got the image of content");
    },
  );

  await runCauseEffect(github.start(null));
  const url = github.url();
  assert.ok(url);
  const rows = [
    row(GITHUB_CONNECTOR_MCP_SERVER_NAME, {
      id: GITHUB_CONNECTOR_MCP_SERVER_ID,
      url,
      headers: [{ key: "Authorization", value: "Bearer local-page-test" }],
    }),
  ];
  for (const resume of [true, false]) {
    const mode = resume ? "resumed direct" : "deferred";
    await step(
      `a ${mode} GitHub tool delivers structured data and both text pages without repeating the call`,
      { name: resume ? "github-pages" : "github-deferred", resume, rows },
      (o) => {
        assert.deepEqual(o.offered, resume ? ["mcp__openbot_github"] : []);
        assert.deepEqual(o.calls, [GITHUB_READ]);
        assert.ok(o.structuredReturned, "The model did not receive the structured value.");
        assert.ok(o.resultReturned, "The model did not receive the first text page.");
        assert.ok(o.lastPageReturned, "The model could not retrieve the last page.");
      },
    );
  }
  await writeFile(
    join(OUT, "report.json"),
    `${JSON.stringify({ ok: true, codex: { version: cli.version }, steps }, null, 2)}${NL}`,
  );
  process.stdout.write(`codex-code-mode-mcp-e2e: ${steps.length} steps passed with Codex ${cli.version}${NL}`);
} catch (error) {
  await writeFile(
    join(OUT, "report.json"),
    `${JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error), steps }, null, 2)}${NL}`,
  );
  process.stderr.write(
    `codex-code-mode-mcp-e2e failed: ${error instanceof Error ? error.message : String(error)}${NL}`,
  );
  process.exitCode = 1;
} finally {
  await runCauseEffect(github.stop());
  await http.close();
  await model.close();
}
