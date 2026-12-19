import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server as HttpServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import {
  CallToolRequestSchema,
  type CallToolResult,
  CallToolResultSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { GITHUB_CONNECTOR_MCP_SERVER_ID, GITHUB_CONNECTOR_MCP_SERVER_NAME } from "@openbot/contracts/ipc";
import { redactText, registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import { codexMcpServers, GITHUB_TEXT_PAGES_HEADER, usableMcpServers } from "../src/backend/mcp-provider-shapes";
import { GitHubMcpProxy } from "../src/main/github-mcp-proxy";
import { GITHUB_PAGE_TOOL, GITHUB_RESULT_BYTES } from "../src/main/github-mcp-results";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const buildRoot = await mkdtemp(join(tmpdir(), "openbot-tool-result-size-"));
const reportPath = join(projectRoot, ".openbot-build/tool-result-size/report.json");
const runId = randomUUID();
const measurementSchema = z.union([z.number(), z.boolean(), z.string()]);
type Measurement = z.infer<typeof measurementSchema>;
const UPSTREAM_TEXT = Array.from(
  { length: 1_000 },
  (_, index) => `#${index} Issue title number ${index}: lorem ipsum dolor sit amet, consectetur adipiscing elit.`,
).join("\n");

try {
  await mkdir(dirname(reportPath), { recursive: true });
  const entry = join(dirname(reportPath), "tool-result-size.mjs");
  await run(process.execPath, [
    "build",
    join(projectRoot, "scripts/tool-result-size-electron.ts"),
    "--target=node",
    "--format=esm",
    "--external=electron",
    "--external=quickjs-emscripten-core",
    "--external=@jitl/quickjs-wasmfile-release-sync",
    `--outfile=${entry}`,
  ]);
  const sourceSha = (await output("git", ["rev-parse", "HEAD"])).trim();
  await run(
    join(projectRoot, "node_modules/.bin/electron"),
    [
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
      entry,
      `--fixture-root=${buildRoot}`,
      `--report-path=${reportPath}`,
      `--source-sha=${sourceSha}`,
      `--run-id=${runId}`,
    ],
    true,
  );
  const report = z
    .object({
      status: z.literal("browser-complete"),
      runId: z.literal(runId),
      measurements: z.record(z.string(), measurementSchema),
    })
    .loose()
    .parse(JSON.parse(await readFile(reportPath, "utf8")));
  const mcp = await measureGitHubProxy().catch(async (error: unknown) => {
    const failed = { ...report, status: "failed", failed: ["githubMcp"], reason: redactText(String(error)) };
    await writeFile(reportPath, `${JSON.stringify(failed, null, 2)}\n`);
    throw error;
  });
  const measurements = { ...report.measurements, ...mcp };
  const failed = expectations(measurements);
  const full = { ...report, status: failed.length ? "failed" : "passed", failed, measurements };
  await writeFile(reportPath, `${JSON.stringify(full, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ status: full.status, report: reportPath, failed, ...measurements })}\n`);
  if (failed.length) process.exitCode = 1;
} finally {
  await rm(buildRoot, { recursive: true, force: true });
}

function expectations(measurements: Record<string, Measurement>): string[] {
  const under = (name: string, limit: number) => typeof measurements[name] === "number" && measurements[name] <= limit;
  const hits = (name: string) => typeof measurements[name] === "string" && measurements[name].endsWith(", hit");
  const checks: Record<string, boolean> = {
    screenshotMatchesCssViewport: measurements.screenshotMatchesCssViewport === true,
    pointFromImageHitsBox: measurements.pointFromImageHitsBox === true,
    emulatedLargerThanView: hits("emulatedLargerThanView"),
    emulatedScale3: hits("emulatedScale3"),
    emulatedMobilePreset: hits("emulatedMobilePreset"),
    emulatedMobileResizeKeepsShape: measurements.emulatedMobileResizeKeepsShape === true,
    evaluateResultChars: under("evaluateResultChars", 16_500),
    evaluateOver64KbSaysHow: measurements.evaluateOver64KbSaysHow === true,
    runScriptResultChars: under("runScriptResultChars", 16_500),
    runScriptQuotedResultChars: under("runScriptQuotedResultChars", 16_500),
    runScriptStringNoteCountsString: measurements.runScriptStringNoteCountsString === true,
    partCuts: typeof measurements.partCuts === "number" && measurements.partCuts > 0,
    partNotesCountTheSlice: measurements.partNotesCountTheSlice === true,
    partsJoinToValue: measurements.partsJoinToValue === true,
    githubMcpProxiedTextChars: under("githubMcpProxiedTextChars", 40_500),
  };
  return Object.entries(checks)
    .filter(([, passed]) => !passed)
    .map(([name]) => name);
}

async function waitForUpstream(signal: Promise<void>, request: Promise<unknown>) {
  await Promise.race([signal, request.then(() => assert.fail("The tool call ended before it reached GitHub."))]);
}

async function codexHeaders(url: string) {
  const servers = await Effect.runPromise(
    usableMcpServers([
      {
        id: GITHUB_CONNECTOR_MCP_SERVER_ID,
        name: GITHUB_CONNECTOR_MCP_SERVER_NAME,
        transport: "http",
        enabled: true,
        command: "",
        args: [],
        env: [],
        envPassthrough: [],
        workingDirectory: "",
        url,
        headers: [],
      },
    ]),
  );
  const [github] = Object.values(codexMcpServers(servers).servers);
  assert.ok(github && "http_headers" in github);
  return github.http_headers;
}

async function measureGitHubProxy(): Promise<Record<string, number>> {
  let token = "bench-user-token";
  const repositoryTokens = new Map<string, string>();
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const expiring = Promise.withResolvers<void>();
  const expire = Promise.withResolvers<void>();
  const connecting = Promise.withResolvers<void>();
  const connectNow = Promise.withResolvers<void>();
  const writes = ["installation", "user", "revoked"].map((scenario) => ({
    scenario,
    started: Promise.withResolvers<void>(),
    release: Promise.withResolvers<void>(),
  }));
  let writeCount = 0;
  let refusals = 0;
  let rejectCall = false;
  let canRead: boolean | null = null;
  let expiredSession: "immediate" | "pending" | null = null;
  let forwardedPageHeader = false;
  let calls = 0;
  let reply: CallToolResult = { content: [{ type: "text", text: UPSTREAM_TEXT }] };
  const upstream = createServer(async (request, response) => {
    if (request.method !== "POST") {
      response.writeHead(405).end();
      return;
    }
    let body = "";
    for await (const chunk of request) body += chunk;
    if (request.headers[GITHUB_TEXT_PAGES_HEADER]) forwardedPageHeader = true;
    const message: { method?: string } = JSON.parse(body);
    if (message.method === "initialize" && request.headers.authorization === "Bearer connecting-installation") {
      connecting.resolve();
      await connectNow.promise;
    }
    if (expiredSession && message.method === "tools/call") {
      const pending = expiredSession === "pending";
      expiredSession = null;
      if (pending) {
        expiring.resolve();
        await expire.promise;
      }
      response.writeHead(404).end("Expired session");
      return;
    }
    if (rejectCall && message.method === "tools/call") {
      rejectCall = false;
      response.writeHead(401).end("Authorization expired");
      return;
    }
    const mcp = new Server({ name: "fake-github", version: "1.0.0" }, { capabilities: { tools: {} } });
    mcp.setRequestHandler(ListToolsRequestSchema, () => ({
      tools: [
        { name: "list_issues", description: "Lists issues.", inputSchema: { type: "object" } },
        { name: "issue_write", description: "Creates an issue.", inputSchema: { type: "object" } },
        { name: "search_issues", description: "Searches issues.", inputSchema: { type: "object" } },
        { name: "create_repository", description: "Creates a repository.", inputSchema: { type: "object" } },
        {
          name: "read_structured",
          inputSchema: { type: "object" },
          outputSchema: { type: "object", properties: { body: { type: "string" } }, required: ["body"] },
        },
      ],
    }));
    mcp.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
      calls += 1;
      const current = reply;
      if (params.name === "issue_write") {
        const write = writes[writeCount++];
        assert.ok(write);
        write.started.resolve();
        await write.release.promise;
      }
      if (params.arguments?.state === "pending") {
        started.resolve();
        await release.promise;
      }
      return current;
    });
    const transport = new StreamableHTTPServerTransport({});
    response.once("close", () => {
      void transport.close();
      void mcp.close();
    });
    await mcp.connect(asTransport(transport));
    await transport.handleRequest(request, response, message);
  });
  const proxy = new GitHubMcpProxy({
    upstreamUrl: `http://127.0.0.1:${await listen(upstream)}/mcp`,
    secret: () => "bench-secret",
    userToken: () => Effect.succeed(token),
    repositoryToken: (owner, name) => repositoryTokens.get(`${owner}/${name}`.toLowerCase()) ?? null,
    canRead: () => Effect.succeed(canRead),
    refused: () =>
      Effect.sync(() => {
        refusals += 1;
      }),
  });
  const client = new Client({ name: "tool-result-size-bench", version: "1.0.0" });
  const textClient = new Client({ name: "text-page-reader", version: "1.0.0" });
  try {
    await Effect.runPromise(proxy.start(null));
    const url = proxy.url();
    if (!url) throw new Error("The GitHub MCP proxy has no URL.");
    const connect = (reader: Client, headers: Record<string, string>) =>
      reader.connect(
        asTransport(
          new StreamableHTTPClientTransport(new URL(url), {
            requestInit: { headers: { Authorization: "Bearer bench-secret", ...headers } },
          }),
        ),
      );
    await connect(client, {});
    const listed = await client.listTools();
    assert.ok(listed.tools.some((tool) => tool.name === GITHUB_PAGE_TOOL.name && tool.annotations?.readOnlyHint));
    let largestPage = 0;
    const read = async (name: string, args: Record<string, string> = {}, reader = client) => {
      const result = CallToolResultSchema.parse(await reader.callTool({ name, arguments: args }));
      const bytes = Buffer.byteLength(JSON.stringify(result));
      largestPage = Math.max(bytes, largestPage);
      assert.ok(bytes <= GITHUB_RESULT_BYTES);
      const last = result.content.at(-1);
      const cursor =
        last?.type === "text" ? /openbot_read_result_page with cursor "([^"]+)"/u.exec(last.text)?.[1] : undefined;
      const items = cursor ? result.content.slice(0, -1) : result.content;
      const texts = items.flatMap((item) => (item.type === "text" ? [item.text] : []));
      return { result, texts, cursor };
    };
    const next = (cursor: string, reader = client) => read(GITHUB_PAGE_TOOL.name, { cursor }, reader);
    const collect = async (start: Awaited<ReturnType<typeof read>>, reader = client) => {
      const texts = [...start.texts];
      let page = start;
      let count = 1;
      while (page.cursor) {
        assert.ok(count < 30);
        page = await next(page.cursor, reader);
        texts.push(...page.texts);
        count += 1;
      }
      assert.ok(texts.every((text) => Buffer.from(text).toString("utf8") === text));
      return { text: texts.join(""), count };
    };
    const first = await read("list_issues", { owner: "elsewhere", repo: "unrelated" });
    assert.ok(first.cursor && first.texts[0]);
    assert.equal((await collect(first)).text, UPSTREAM_TEXT);
    const multipart = ["a".repeat(30_000), "文".repeat(30_000), '🔥"\\\n'.repeat(6_000)];
    reply = {
      content: multipart.map((text) => ({ type: "text", text })),
      structuredContent: { endCursor: "upstream-cursor", hasNextPage: true },
    };
    const split = await read("list_issues");
    assert.deepEqual(split.result.structuredContent, reply.structuredContent);
    const recovered = await collect(split);
    assert.equal(recovered.text, multipart.join(""));
    assert.equal(calls, 2);

    reply = { content: [], structuredContent: { body: UPSTREAM_TEXT } };
    const structured = await read("read_structured");
    assert.ok(structured.cursor);
    assert.equal(structured.result.isError, true);
    assert.match(structured.texts[0] ?? "", /completed the operation/);
    const json = await collect({ ...structured, texts: structured.texts.slice(1) });
    assert.deepEqual(JSON.parse(json.text), reply.structuredContent);
    const body = JSON.stringify(reply.structuredContent);
    reply.content = [
      { type: "text", text: body },
      { type: "text", text: "more detail" },
    ];
    const optional = await read("list_issues");
    assert.ok(optional.cursor && !optional.result.isError);
    const combined = await collect({ ...optional, texts: optional.texts.slice(1) });
    assert.equal(combined.text, `${body}more detail`);
    reply = { content: [{ type: "image", data: "a".repeat(50_000), mimeType: "image/png" }] };
    const image = await read("list_issues");
    assert.ok(image.result.isError && !image.cursor);
    assert.match(image.texts[0] ?? "", /smaller pages/u);
    reply = { content: [{ type: "text", text: "short" }], structuredContent: { body: "short" } };
    assert.deepEqual((await read("read_structured")).result, reply);
    reply = {
      isError: true,
      content: [{ type: "text", text: `Resource not accessible by integration\n${UPSTREAM_TEXT}` }],
    };
    repositoryTokens.set("example/one", "bench-repository-token");
    const denied = await read("create_repository", { owner: "example", repo: "one" });
    assert.ok(denied.cursor && denied.result.isError);
    assert.ok(denied.texts.some((text) => text.includes("Administration: write")));
    await collect(denied);
    assert.equal(calls, 7);
    repositoryTokens.clear();
    assert.equal((await next(denied.cursor)).result.isError, true);
    token = "second-account";
    assert.equal((await next(first.cursor)).result.isError, true);
    token = "bench-user-token";
    assert.equal(calls, 7);
    const beforeAccess = calls;
    const privateRepo = { owner: "Example", repo: "Private" };
    const otherRepo = { owner: "example", repo: "other" };
    reply = { content: [{ type: "text", text: UPSTREAM_TEXT }] };
    const saved = await read("list_issues", privateRepo);
    const other = await read("list_issues", otherRepo);
    const search = await read("search_issues", { query: "repo:example/private is:open" });
    assert.ok(search.cursor);
    assert.ok(saved.cursor && other.cursor);
    const pending = read("list_issues", { ...privateRepo, state: "pending" });
    await waitForUpstream(started.promise, pending);
    reply = { isError: true, content: [{ type: "text", text: "404 Not Found" }] };
    canRead = true;
    await read("list_issues", privateRepo);
    assert.ok((await next(saved.cursor)).cursor);
    canRead = false;
    reply = { isError: true, content: [{ type: "text", text: `404 Not Found\n${UPSTREAM_TEXT}` }] };
    const hidden = await read("list_issues", { owner: "example", repo: "private" });
    assert.ok(hidden.result.isError && hidden.texts.some((text) => text.includes("cannot see example/private")));
    assert.ok(!hidden.cursor && !hidden.texts.join("").includes("Issue title"));
    release.resolve();
    const late = await pending;
    assert.ok(late.result.isError && !late.cursor && !late.texts.join("").includes("Issue title"));
    canRead = true;
    assert.equal((await next(saved.cursor)).result.isError, true);
    assert.equal(
      (await next(search.cursor)).result.isError,
      true,
      "A search can contain data from the private repository.",
    );
    assert.ok((await next(other.cursor)).cursor);
    reply = { content: [{ type: "text", text: UPSTREAM_TEXT }] };
    const restored = await read("list_issues", privateRepo);
    assert.ok(restored.cursor);
    repositoryTokens.set("example/other", "other-installation");
    const beforeRefresh = await read("list_issues", otherRepo);
    assert.ok(beforeRefresh.cursor);
    expiredSession = "immediate";
    const refreshed = await read("list_issues", otherRepo);
    assert.ok(refreshed.cursor && !expiredSession);
    assert.ok((await collect(beforeRefresh)).text === UPSTREAM_TEXT, "A session refresh lost a pending page.");
    assert.ok((await next(restored.cursor)).cursor);
    repositoryTokens.set("example/second", "other-installation");
    const shared = await read("list_issues", { owner: "example", repo: "second" });
    assert.ok(shared.cursor);
    repositoryTokens.delete("example/second");
    await Effect.runPromise(proxy.retain(new Set([token, "other-installation"])));
    repositoryTokens.set("example/second", "other-installation");
    assert.equal((await next(shared.cursor)).result.isError, true, "Restored access must not revive an old page.");
    assert.ok((await next(refreshed.cursor)).cursor);
    repositoryTokens.delete("example/second");
    repositoryTokens.set("example/other", "new-installation");
    await Effect.runPromise(proxy.retain(new Set([token, "new-installation"])));
    assert.equal((await next(beforeRefresh.cursor)).result.isError, true);
    assert.equal((await next(refreshed.cursor)).result.isError, true);
    assert.equal((await collect(restored)).text, UPSTREAM_TEXT);
    expiredSession = "pending";
    const retry = read("list_issues", otherRepo);
    await waitForUpstream(expiring.promise, retry);
    repositoryTokens.set("example/connecting", "connecting-installation");
    const creating = read("list_issues", { owner: "example", repo: "connecting" });
    await waitForUpstream(connecting.promise, creating);
    reply = { isError: true, content: [{ type: "text", text: "SAML enforcement" }] };
    await read("list_issues", privateRepo);
    assert.equal((await next(restored.cursor)).result.isError, true);
    assert.ok((await next(first.cursor)).cursor);
    reply = { content: [{ type: "text", text: UPSTREAM_TEXT }] };
    expire.resolve();
    connectNow.resolve();
    const stale = await retry;
    assert.ok(stale.result.isError && !stale.cursor, "A session retry must respect a sign-on refusal.");
    const lateStart = await creating;
    assert.ok(lateStart.result.isError && !lateStart.cursor, "A sign-on refusal must stop a pending connection.");
    const accessCalls = calls - beforeAccess;
    for (const renew of [false, true]) {
      const old = await read("list_issues", otherRepo);
      assert.ok(old.cursor);
      if (renew) expiredSession = "immediate";
      rejectCall = true;
      await assert.rejects(read("list_issues", otherRepo));
      assert.equal((await next(old.cursor)).result.isError, true, "HTTP 401 must invalidate the old pages.");
      assert.ok((await next(first.cursor)).cursor);
    }
    assert.equal(refusals, 2);
    const beforeDisconnect = calls;
    await Effect.runPromise(proxy.retain(new Set()));
    assert.equal((await next(first.cursor)).result.isError, true);
    assert.equal((await next("invalid")).result.isError, true);
    assert.equal(calls, beforeDisconnect);
    reply = { content: [{ type: "text", text: "x".repeat(2_900_000) }] };
    const oldest = await read("list_issues");
    const middle = await read("list_issues");
    const newest = await read("list_issues");
    assert.ok(oldest.cursor && middle.cursor && newest.cursor);
    assert.equal((await next(oldest.cursor)).result.isError, true);
    assert.ok((await next(middle.cursor)).cursor);
    assert.ok((await next(newest.cursor)).cursor);
    assert.equal(calls, beforeDisconnect + 3);
    await connect(textClient, await codexHeaders(url));
    const textTools = await textClient.listTools();
    assert.ok(listed.tools.find((tool) => tool.name === "read_structured")?.outputSchema);
    assert.ok(textTools.tools.some((tool) => tool.name === "read_structured" && !tool.outputSchema));
    reply = { structuredContent: { body: "summary" }, content: [{ type: "text", text: UPSTREAM_TEXT }] };
    const page = await read("read_structured", {}, textClient);
    assert.ok(page.cursor && !page.result.isError && !page.result.structuredContent);
    assert.match(page.texts[0] ?? "", /completed the operation/);
    assert.deepEqual(JSON.parse(page.texts[1] ?? ""), reply.structuredContent);
    const details = await collect({ ...page, texts: page.texts.slice(2) }, textClient);
    assert.equal(details.text, UPSTREAM_TEXT);
    assert.equal(calls, beforeDisconnect + 4);
    assert.equal(forwardedPageHeader, false);
    const secret = "local-mask-fixture-7821";
    registerSecretValue(secret);
    const leading = "x".repeat(39_198);
    reply = {
      _meta: { label: secret },
      content: [
        { type: "resource", resource: { uri: "file:///test", text: secret, _meta: { label: secret } } },
        { type: "resource_link", uri: "file:///other", name: secret, _meta: { label: secret } },
        { type: "text", text: `${leading} ${secret} ${UPSTREAM_TEXT} ${secret}` },
      ],
      structuredContent: { body: `test ${secret}` },
    };
    const masked = await read("read_structured");
    const joined = await collect(masked);
    assert.ok(joined.text === `${leading} [redacted] ${UPSTREAM_TEXT} [redacted]`);
    assert.equal(masked.result.structuredContent?.body, "test [redacted]");
    assert.equal(masked.result._meta?.label, "[redacted]");
    assert.ok(!JSON.stringify(masked.result).includes(secret), "Mask the resource and its metadata.");
    assert.equal(accessCalls, 11, "Page reads must not repeat GitHub operations.");
    assert.equal(calls, beforeDisconnect + 5);
    const beforeWrites = calls;
    for (const write of writes) {
      reply = { content: [{ type: "text", text: `Created issue. ${UPSTREAM_TEXT}` }] };
      const writing = read("issue_write", { ...otherRepo, method: "create", title: "Test" });
      await waitForUpstream(write.started.promise, writing);
      expiredSession = "immediate";
      reply = { content: [{ type: "text", text: "Refreshed" }] };
      const fresh = await read("list_issues", write.scenario === "user" ? privateRepo : otherRepo);
      assert.equal(fresh.texts.join(""), "Refreshed");
      if (write.scenario === "revoked") {
        rejectCall = true;
        await assert.rejects(read("list_issues", otherRepo));
      }
      write.release.resolve();
      const created = await writing;
      if (write.scenario === "revoked") {
        assert.ok(created.result.isError && !created.cursor && !created.texts.join("").includes("Created issue."));
        continue;
      }
      assert.ok(!created.result.isError && created.cursor, "A session refresh lost the reply to a successful write.");
      assert.ok((await collect(created)).text === `Created issue. ${UPSTREAM_TEXT}`, "The write reply lost data.");
    }
    assert.equal(writeCount, writes.length);
    assert.equal(refusals, 3);
    assert.equal(calls, beforeWrites + 2 * writes.length);
    return {
      githubMcpWritesDuringRefresh: writeCount,
      githubMcpUpstreamTextChars: UPSTREAM_TEXT.length,
      githubMcpProxiedTextChars: first.result.content.reduce(
        (sum, item) => sum + (item.type === "text" ? item.text.length : 0),
        0,
      ),
      githubMcpLargestPageBytes: largestPage,
      githubMcpRecoveredMultipartPages: recovered.count,
      githubMcpRecoveredTextPages: details.count,
      githubMcpAccessChecks: accessCalls,
      githubMcpUpstreamCalls: calls,
    };
  } finally {
    release.resolve();
    expire.resolve();
    connectNow.resolve();
    for (const write of writes) write.release.resolve();
    await textClient.close();
    await client.close();
    await Effect.runPromise(proxy.stop());
    upstream.closeAllConnections();
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
  }
}

async function listen(server: HttpServer): Promise<number> {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address !== "object") throw new Error("Loopback server address missing.");
  return address.port;
}

async function run(command: string, args: string[], electron = false): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectRoot,
      stdio: "inherit",
      env: electron ? withoutElectronRuntimeFlags(process.env) : process.env,
    });
    let force: NodeJS.Timeout | undefined;
    const timeout = setTimeout(() => {
      child.kill("SIGTERM");
      force = setTimeout(() => child.kill("SIGKILL"), 3_000);
    }, 120_000);
    child.once("error", (error) => {
      clearTimeout(timeout);
      clearTimeout(force);
      reject(error);
    });
    child.once("exit", (code, signal) => {
      clearTimeout(timeout);
      clearTimeout(force);
      if (code === 0 && signal === null) resolve();
      else reject(new Error(`Tool result size process failed (${code ?? signal}).`));
    });
  });
}

async function output(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: projectRoot, stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    child.stdout.on("data", (chunk: Buffer) => {
      text += chunk.toString("utf8");
    });
    child.once("error", reject);
    child.once("exit", (code) => (code === 0 ? resolve(text) : reject(new Error("Unable to read the source SHA."))));
  });
}

function asTransport(inner: {
  start(): Promise<void>;
  send: Transport["send"];
  close(): Promise<void>;
  onclose?: (() => void) | undefined;
  onerror?: ((error: Error) => void) | undefined;
  onmessage?: Transport["onmessage"] | undefined;
  setProtocolVersion?: ((version: string) => void) | undefined;
}): Transport {
  const transport: Transport = {
    start: () => {
      inner.onclose = () => transport.onclose?.();
      inner.onerror = (error) => transport.onerror?.(error);
      inner.onmessage = (message, extra) => transport.onmessage?.(message, extra);
      return inner.start();
    },
    send: (message, options) => inner.send(message, options),
    close: () => inner.close(),
    setProtocolVersion: (version) => inner.setProtocolVersion?.(version),
  };
  return transport;
}
