import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { request as sendHttp } from "node:http";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { decodeMcpManagementState, parseMcpManagementInput } from "@openbot/contracts/openbot-mcp";
import { registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { callMcpServerTool, inspectMcpServer, type McpToolArguments } from "../src/backend/mcp-probe";
import { NO_MCP_TOOL_RUNTIMES } from "../src/backend/mcp-provider-shapes";
import { listenLoopbackExact } from "../src/main/listen-loopback";
import { digest } from "../src/main/openbot-mcp-access";
import { OpenBotMcpServer } from "../src/main/openbot-mcp-server";
import type { OpenBotMcpOptions } from "../src/main/openbot-mcp-tools";

export async function checkOpenBotMcp(
  root: string,
  agentId: string,
  otherId: string,
  specialist: string,
  options: OpenBotMcpOptions,
  pass: (name: string, passed: boolean) => void,
) {
  const socket = createServer();
  const port = await listenLoopbackExact(socket, () => new Error("Missing test port"), 0);
  await new Promise<void>((done) => socket.close(() => done()));
  const cli = resolve(import.meta.dirname, "../resources/cli/openbot-mcp.mjs");
  const manage = (...args: string[]) =>
    promisify(execFile)("node", [cli, ...args], {
      env: { ...process.env, OPENBOT_MCP_DIR: root, OPENBOT_MCP_PORT: String(port) },
    });
  let server = new OpenBotMcpServer(root, { ...options, publicOrigin: "https://openbot.invalid" });
  const setup = await manage("grant", "editor", agentId);
  await manage("grant", "peer", agentId, otherId);
  const credential = async (name: string) => `Bearer ${await readFile(join(root, "clients", name), "utf8")}`;
  const editor = await credential("editor");
  const peer = await credential("peer");
  pass("MCP setup keeps the bearer token out of client configuration", !setup.stdout.includes(editor.slice(7)));
  const clientConfig = z
    .object({
      mcpServers: z.object({
        "openbot-editor": z.object({
          command: z.string(),
          args: z.array(z.string()),
          env: z.object({ OPENBOT_MCP_DIR: z.string() }),
        }),
      }),
    })
    .parse(JSON.parse(setup.stdout.slice(setup.stdout.indexOf("{")))).mcpServers["openbot-editor"];
  const url = `http://127.0.0.1:${port}/mcp`;
  const config: McpServerConfig = {
    id: "review",
    name: "review",
    transport: "http",
    enabled: true,
    url,
    headers: [{ key: "Authorization", value: editor }],
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
  };
  const call = async (name: string, args: McpToolArguments, authorization = editor) => {
    const response = await runCauseEffect(
      callMcpServerTool(
        { ...config, headers: [{ key: "Authorization", value: authorization }] },
        name,
        args,
        NO_MCP_TOOL_RUNTIMES,
      ),
    );
    if ("error" in response) throw new Error(response.error);
    return response.result;
  };
  const post = (authorization: string, headers = {}) =>
    fetch(url, { method: "POST", headers: { authorization, ...headers }, body: "{}" });
  await manage("grant", "timed", agentId);
  const timed = await credential("timed");
  const deadline = new Date(Date.now() + 3600000).toISOString();
  await writeFile(
    join(root, "grants", `${digest(timed.slice(7))}.json`),
    JSON.stringify({
      name: "timed",
      agentIds: [agentId],
      expiresAt: deadline,
    }),
  );
  await manage("grant", "expired", agentId);
  const expired = await credential("expired");
  await writeFile(
    join(root, "grants", `${digest(expired.slice(7))}.json`),
    JSON.stringify({
      name: "expired",
      agentIds: [agentId],
      expiresAt: new Date(0).toISOString(),
    }),
  );
  await Effect.runPromise(server.start());
  try {
    pass(
      "MCP rejects missing credentials and web origins",
      (await post("")).status === 401 && (await post(editor, { origin: "https://example.com" })).status === 403,
    );
    const http = await runCauseEffect(inspectMcpServer(config));
    assert.equal(http.error, null);
    const stdioConfig: McpServerConfig = {
      ...config,
      transport: "stdio",
      url: "",
      headers: [],
      command: clientConfig.command,
      args: clientConfig.args,
      env: [{ key: "OPENBOT_MCP_DIR", value: clientConfig.env.OPENBOT_MCP_DIR }],
    };
    const stdio = await runCauseEffect(inspectMcpServer(stdioConfig));
    assert.equal(stdio.error, null);
    pass(
      "OpenBot discovers the same MCP task tools over HTTP and stdio",
      http.tools.includes("start_task") && JSON.stringify(http.tools) === JSON.stringify(stdio.tools),
    );
    const list = await call("list_agents", {});
    const local = await runCauseEffect(callMcpServerTool(stdioConfig, "list_agents", {}, NO_MCP_TOOL_RUNTIMES));
    assert.ok("result" in local);
    assert.deepEqual(local.result.structuredContent, list.structuredContent);
    assert.deepEqual(z.object({ agents: z.array(z.object({ id: z.string() })) }).parse(list.structuredContent), {
      agents: [{ id: agentId }],
    });
    const { checkMcpActions } = await import("./openbot-mcp-actions-e2e");
    await checkMcpActions(server, agentId, call, pass, options.actions?.());
    const manageGrant = async (input: Parameters<OpenBotMcpServer["manage"]>[0]) =>
      decodeMcpManagementState(await Effect.runPromise(server.manage(parseMcpManagementInput(input))));
    const catalog = await manageGrant({ action: "list" });
    pass(
      "CLI keys have no expiry",
      ["editor", "peer"].every((name) => catalog.grants.find((item) => item.name === name)?.expiresAt === null),
    );
    pass(
      "Startup preserves an existing authorization deadline",
      catalog.grants.find((item) => item.name === "timed")?.expiresAt === deadline,
    );
    await manageGrant({ action: "revoke", name: "timed" });
    pass("An expired key stays blocked after startup", (await post(expired)).status === 401);
    await manageGrant({ action: "revoke", name: "expired" });
    const sample = {
      name: "expiry-check",
      agentIds: [agentId],
      actions: ["tasks"],
      resourceIds: [],
      runsPerHour: 1,
    };
    await assert.rejects(
      manageGrant({ action: "create", ...sample, agentIds: Array.from({ length: 101 }, () => agentId) }),
      /Invalid OpenBot MCP data/,
    );
    const issued = await manageGrant({ action: "create", ...sample });
    assert.ok(issued.connection);
    const sampleAuth = `Bearer ${issued.connection.apiKey}`;
    const path = join(root, "grants", `${digest(issued.connection.apiKey)}.json`);
    pass(
      "A new API key has no expiry on the host or in the owner view",
      JSON.parse(await readFile(path, "utf8")).expiresAt === null &&
        issued.grants.find((item) => item.name === sample.name)?.expiresAt === null,
    );
    const listedSample = await manageGrant({ action: "list" });
    const listedGrant = listedSample.grants.find((item) => item.name === sample.name);
    pass(
      "The owner view lists the URL and stdio configuration of a key again, never the key",
      listedGrant?.url === issued.connection.url &&
        listedGrant.config === issued.config &&
        !listedSample.connection &&
        !JSON.stringify(listedSample).includes(issued.connection.apiKey),
    );
    await writeFile(path, JSON.stringify(sample));
    pass("A malformed grant with no lifetime cannot use its scopes", (await post(sampleAuth)).status === 401);
    await writeFile(path, JSON.stringify({ ...sample, expiresAt: null, actions: ["tasks", "review"] }));
    pass("A legacy key that required review cannot run unattended", (await post(sampleAuth)).status === 401);
    await manageGrant({ action: "revoke", name: sample.name });
    await writeFile(path, JSON.stringify({ ...sample, expiresAt: null }));
    pass("An orphaned grant file cannot restore a revoked key", (await post(sampleAuth)).status === 401);
    await manageGrant({
      action: "create",
      name: "catalog",
      agentIds: [agentId],
      actions: catalog.actions,
      resourceIds: [],
      runsPerHour: 10,
    });
    const discovery = await runCauseEffect(
      inspectMcpServer({ ...config, headers: [{ key: "Authorization", value: await credential("catalog") }] }),
    );
    assert.equal(discovery.error, null);
    const listing = await fetch(url, {
      method: "POST",
      headers: {
        authorization: await credential("catalog"),
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    });
    const allTools = z
      .object({ result: z.object({ tools: z.array(z.object({ name: z.string() })) }) })
      .parse(await listing.json())
      .result.tools.map((tool) => tool.name);
    pass(
      "The MCP client can discover every permission category",
      discovery.toolCount === allTools.length &&
        [
          "start_task",
          "read_task_file",
          "run_workflow",
          "schedule_routine",
          "search_chat",
          "create_memory",
          "post_channel_message",
          "create_agent",
          "list_library_folders",
          "update_table_cell",
          "update_dashboard_text",
          "rename_customer",
          "set_member_role",
          "schedule_server_update",
        ].every((tool) => allTools.includes(tool)),
    );
    await manageGrant({ action: "revoke", name: "catalog" });
    const proxied = (path: string, body: string, authorization = "") =>
      new Promise<{ status?: number | undefined; body: string }>((resolve, reject) => {
        const req = sendHttp(
          {
            host: "127.0.0.1",
            port,
            path,
            method: "POST",
            headers: {
              host: "openbot.invalid",
              authorization,
              accept: "application/json, text/event-stream",
              "content-type": path === "/mcp" ? "application/json" : "application/x-www-form-urlencoded",
            },
          },
          (response) => {
            let text = "";
            response.setEncoding("utf8");
            response.on("data", (chunk) => {
              text += chunk;
            });
            response.on("end", () => resolve({ status: response.statusCode, body: text }));
            response.on("error", reject);
          },
        );
        req.on("error", reject);
        req.end(body);
      });
    await manageGrant({
      action: "create",
      name: "paired",
      agentIds: [agentId],
      actions: ["tasks"],
      resourceIds: [],
      runsPerHour: 10,
    });
    const original = await credential("paired");
    const link = (await manageGrant({ action: "invite", name: "paired" })).invite;
    assert.ok(link);
    const exchangeBody = new URLSearchParams({ invite: new URL(link).hash.slice(1) }).toString();
    const exchanged = await proxied("/mcp/invite", exchangeBody);
    assert.equal(exchanged.status, 200);
    const remoteToken = z.object({ access_token: z.string() }).parse(JSON.parse(exchanged.body)).access_token;
    const bearer = `Bearer ${remoteToken}`;
    const listTools = JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
    pass(
      "The real host exchanges an invite once and separates remote and local grants",
      (await proxied("/mcp/invite", exchangeBody)).status === 400 &&
        (await post(original)).status === 401 &&
        (await post(bearer)).status === 401 &&
        (await proxied("/mcp", listTools, editor)).status === 401 &&
        (await proxied("/mcp", listTools, bearer)).body.includes("start_task"),
    );
    pass(
      "A peer key lasts until revocation",
      !("expires_in" in JSON.parse(exchanged.body)) &&
        (await manageGrant({ action: "list" })).grants.find((item) => item.name === "paired")?.expiresAt === null,
    );
    await manageGrant({ action: "revoke", name: "paired" });
    pass("Revoking a peer disables the exchanged token", (await proxied("/mcp", listTools, bearer)).status === 401);
    const remoteKey = await manageGrant({
      action: "create",
      name: "external",
      actions: ["tasks"],
      agentIds: [agentId],
      resourceIds: [],
      runsPerHour: 10,
      remoteKey: true,
    });
    assert.ok(remoteKey.connection);
    const external = `Bearer ${remoteKey.connection.apiKey}`;
    const unauthorizedCall = JSON.stringify({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "create_agent", arguments: { name: "Outside scope", requestId: "forbidden" } },
    });
    const blocked = await proxied("/mcp", unauthorizedCall, external);
    const refused = z
      .union([
        z.object({ error: z.object({ code: z.number() }) }),
        z.object({ result: z.object({ isError: z.literal(true) }) }),
      ])
      .safeParse(JSON.parse(blocked.body));
    pass(
      "An HTTPS key works only on its origin and cannot call tools outside its scope",
      remoteKey.connection.url === "https://openbot.invalid/mcp" &&
        remoteKey.grants.find((item) => item.name === "external")?.expiresAt === null &&
        !remoteKey.config &&
        (await post(external)).status === 401 &&
        (await proxied("/mcp", listTools, external)).body.includes("start_task") &&
        refused.success &&
        !options.agents.listAgents().some((entry) => entry.name === "Outside scope"),
    );
    const externalListed = (await manageGrant({ action: "list" })).grants.find((item) => item.name === "external");
    pass(
      "The owner view lists the HTTPS URL of an HTTPS key without a stdio configuration",
      externalListed?.url === "https://openbot.invalid/mcp" && !externalListed.config,
    );
    await manageGrant({ action: "revoke", name: "external" });
    pass(
      "Revoking a direct HTTPS key blocks it immediately",
      (await proxied("/mcp", listTools, external)).status === 401,
    );
    const settings = await manageGrant({
      action: "create",
      name: "reviewer",
      actions: ["tasks", "files", "publish"],
      agentIds: [agentId],
      resourceIds: [],
      runsPerHour: 1,
      maxConcurrent: 1,
    });
    const reviewer = await credential("reviewer");
    pass(
      "The local API key is returned only at creation and stays out of activity",
      settings.connection?.url === url &&
        settings.connection.apiKey === reviewer.slice(7) &&
        !JSON.stringify(await manageGrant({ action: "list" })).includes(reviewer.slice(7)),
    );
    const configured = settings.config ?? "";
    pass(
      "Connected apps creates a working token-free config without restarting",
      configured.includes("openbot-reviewer") && !configured.includes(reviewer.slice(7)),
    );
    const discovered = await runCauseEffect(
      inspectMcpServer({ ...config, headers: [{ key: "Authorization", value: reviewer }] }),
    );
    const published = discovered.tools.find((name) => name.startsWith("ask_"));
    assert.ok(published);
    pass(
      "Only granted actions and named agents appear in discovery",
      !discovered.tools.includes("stop_task") && discovered.tools.includes("read_task_file"),
    );
    const request = {
      requestId: "attach",
      text: "Read this file",
      files: [{ name: "sample.txt", mimeType: "text/plain", data: Buffer.from("Sample data").toString("base64") }],
    };
    const response = await call(published, request, reviewer);
    pass("The task and file scopes start work on the first call", !response.isError);
    const different = await call(published, { ...request, text: "Changed" }, reviewer);
    pass("Changing a submitted request cannot start a second task", different.isError === true);
    const attachmentReceipt = z.object({ receipt: z.string() }).parse(response.structuredContent).receipt;
    const complete = await call("wait_for_task", { receipt: attachmentReceipt, seconds: 10 }, reviewer);
    pass(
      "The completion event returns the answer and preserves the document",
      z.object({ state: z.string() }).parse(complete.structuredContent).state === "completed" &&
        options.mailbox.getDelivery(attachmentReceipt)?.delivery.attachments[0]?.name === "sample.txt",
    );
    const returned = z.object({ files: z.array(z.object({ id: z.string() })) }).parse(complete.structuredContent)
      .files[0];
    assert.ok(returned);
    const downloaded = await call("read_task_file", { receipt: attachmentReceipt, fileId: returned.id }, reviewer);
    const bytes = z.object({ data: z.base64() }).parse(downloaded.structuredContent).data;
    pass(
      "The app can download only a file from its own completed reply",
      bytes.startsWith("iVBORw0K") &&
        (await call("read_task_file", { receipt: attachmentReceipt, fileId: "another" }, reviewer)).isError === true,
    );
    const notification = await fetch(url, {
      method: "POST",
      headers: {
        authorization: reviewer,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 9,
        method: "tools/call",
        params: {
          name: "wait_for_task",
          arguments: { receipt: attachmentReceipt, seconds: 1 },
          _meta: { progressToken: "test-progress" },
        },
      }),
    });
    const events = await notification.text();
    pass(
      "An MCP subscriber receives completion and a final response",
      events.includes("notifications/progress") && events.includes("test-progress") && events.includes('"id":9'),
    );
    const history = await call("list_tasks", { query: "this file" }, reviewer);
    pass(
      "History recovers a lost receipt and excludes other apps",
      JSON.stringify(history.structuredContent).includes(attachmentReceipt) &&
        !JSON.stringify((await call("list_tasks", {})).structuredContent).includes(attachmentReceipt),
    );
    pass(
      "Hourly quota limits new work but permits exact retries",
      (await call(published, { ...request, requestId: "next" }, reviewer)).isError === true &&
        z.object({ receipt: z.string() }).parse((await call(published, request, reviewer)).structuredContent)
          .receipt === attachmentReceipt,
    );
    const usage = await manageGrant({ action: "list" });
    pass(
      "The owner sees usage and activity for the active key",
      usage.grants.find((item) => item.name === "reviewer")?.used === 1 &&
        usage.activity.some((entry) => entry.name === "reviewer" && entry.outcome === "rate_limited"),
    );
    await manageGrant({ action: "revoke", name: "reviewer" });
    pass("Revocation blocks the scoped key", (await post(reviewer)).status === 401);
    await assert.rejects(manage("grant", "budget", agentId, "--budget-usd", "0"));
    await assert.rejects(manage("grant", "budget", agentId, "--max-concurrent", "1.5"));
    await manage("grant", "budget", agentId, "--budget-usd", "0.25", "--max-concurrent", "2");
    const limits = (await manageGrant({ action: "list" })).grants.find((item) => item.name === "budget");
    pass(
      "The CLI sets the grant budget and concurrency limit",
      limits?.budgetUsd === 0.25 && limits.maxConcurrent === 2,
    );
    const budget = await credential("budget");
    const paid = await call("start_task", { agentId, text: "A paid turn", requestId: "initial" }, budget);
    const paidRef = z.object({ receipt: z.string() }).parse(paid.structuredContent);
    await call("wait_for_task", paidRef, budget);
    const spend = z.object({ costUsd: z.number() }).parse((await call("get_usage", {}, budget)).structuredContent);
    pass(
      "An estimated cost above budget blocks another task",
      spend.costUsd === 0.5 &&
        JSON.stringify(
          (await call("start_task", { agentId, text: "Next", requestId: "second" }, budget)).content,
        ).includes("budget_limited"),
    );
    await manageGrant({ action: "revoke", name: "budget" });
    const savePeer = options.savePeer;
    assert.ok(savePeer);
    const peers = await runCauseEffect(
      savePeer({ config: { ...config, id: "", enabled: false, name: "peer-specialist", headers: [] } }),
    );
    const specialistServer = peers.find((item) => item.name === "peer-specialist");
    assert.ok(specialistServer);
    await manageGrant({
      action: "create",
      name: "specialist",
      agentIds: [specialist, agentId],
      actions: ["tasks", "delegate"],
      resourceIds: [specialistServer.id, agentId],
      runsPerHour: 10,
    });
    const downstream = await credential("specialist");
    await runCauseEffect(
      savePeer({
        config: { ...specialistServer, enabled: true, headers: [{ key: "Authorization", value: downstream }] },
      }),
    );
    await manageGrant({
      action: "create",
      name: "outbound",
      agentIds: [agentId],
      actions: ["tasks", "delegate"],
      resourceIds: [specialistServer.id, specialist],
      runsPerHour: 10,
    });
    const outbound = await credential("outbound");
    const delegated = await call("start_task", { agentId, text: "STEP:mcp-approved", requestId: "one-hop" }, outbound);
    const job = z.object({ receipt: z.string() }).parse(delegated.structuredContent);
    await call("wait_for_task", { ...job, seconds: 10 }, outbound);
    const records = await call("list_tasks", {}, downstream);
    pass(
      "The selected peer receives a single onward task",
      z.object({ tasks: z.array(z.object({ text: z.string() })) }).parse(records.structuredContent).tasks.length === 1,
    );
    await manageGrant({ action: "revoke", name: "outbound" });
    await manageGrant({ action: "revoke", name: "specialist" });
    const input = { agentId, text: "STEP:mcp-delegate", requestId: "review" };
    const peerAgents = z
      .object({ agents: z.array(z.object({ id: z.string() })) })
      .parse((await call("list_agents", {}, peer)).structuredContent).agents;
    pass(
      "MCP accepts a full-access agent with Computer Use when named in the grant",
      peerAgents.some((agent) => agent.id === otherId),
    );
    pass(
      "MCP denies unlisted agents and invalid inputs",
      (await call("start_task", { ...input, agentId: otherId })).isError === true &&
        (await call("start_task", { ...input, text: " " })).isError === true,
    );
    const receiptSchema = z.object({ taskRef: z.string(), receipt: z.string() });
    const start = await call("start_task", input);
    assert.ok(!start.isError, JSON.stringify(start.content));
    const { taskRef, receipt } = receiptSchema.parse(start.structuredContent);
    const retry = receiptSchema.parse((await call("start_task", input)).structuredContent);
    pass(
      "MCP retries return one receipt and reject a changed request",
      retry.receipt === receipt && (await call("start_task", { ...input, text: "Different" })).isError === true,
    );
    pass(
      "Another MCP grant cannot read, change or stop the task",
      (await call("get_task_result", { receipt }, peer)).isError === true &&
        (await call("send_task_message", { taskRef, text: "Other", requestId: "other" }, peer)).isError === true &&
        (await call("stop_task", { taskRef }, peer)).isError === true,
    );
    const answer = async (id: string, expected = "completed") => {
      const deadline = Date.now() + 15000;
      do {
        const response = await call("get_task_result", { receipt: id });
        const status = z.object({ state: z.string(), answer: z.string().nullable() }).parse(response.structuredContent);
        if (status.state === expected) return status.answer;
        assert.ok(["queued", "starting", "running"].includes(status.state), status.state);
      } while (Date.now() < deadline);
      throw new Error("MCP task did not finish");
    };
    pass("MCP returns the final answer", (await answer(receipt)) === "Done.");
    const oauth = await manageGrant({
      ...sample,
      action: "create",
      name: "oauth-only",
      redirectUri: "https://client.invalid/callback",
    });
    const oauthDeadline = oauth.grants.find((item) => item.name === "oauth-only")?.expiresAt;
    const oauthList = await manageGrant({ action: "list" });
    const oauthCode = z.object({ code: z.string() }).parse(JSON.parse(oauth.config ?? "{}")).code;
    const oauthListed = oauthList.grants.find((item) => item.name === "oauth-only");
    pass(
      "The owner view lists the HTTPS URL of an OAuth key without its code",
      oauthListed?.url === "https://openbot.invalid/mcp" &&
        !oauthListed.config &&
        !JSON.stringify(oauthList).includes(oauthCode),
    );
    await Effect.runPromise(server.stop());
    server = new OpenBotMcpServer(root, options);
    await Effect.runPromise(server.start());
    const restarted = await manageGrant({ action: "list" });
    pass(
      "Restart keeps OAuth time limited and API keys valid until revoked",
      !!oauthDeadline &&
        Date.parse(oauthDeadline) > Date.now() &&
        restarted.grants.find((item) => item.name === "oauth-only")?.expiresAt === oauthDeadline &&
        restarted.grants.find((item) => item.name === "peer")?.expiresAt === null,
    );
    await manageGrant({ action: "revoke", name: "oauth-only" });
    pass(
      "MCP receipts survive a server restart",
      receiptSchema.parse((await call("start_task", input)).structuredContent).receipt === receipt &&
        (await answer(receipt)) === "Done.",
    );
    registerSecretValue("mcp-test-private-value");
    const follow = receiptSchema.parse(
      (await call("send_task_message", { taskRef, text: "STEP:mcp-redact", requestId: "follow" })).structuredContent,
    );
    pass(
      "MCP returns a redacted follow-up with a new receipt",
      follow.taskRef === taskRef &&
        follow.receipt !== receipt &&
        (await answer(follow.receipt)) === "Result: [redacted]",
    );
    const running = receiptSchema.parse(
      (await call("send_task_message", { taskRef, text: "STEP:mcp-wait", requestId: "wait" })).structuredContent,
    );
    await answer(running.receipt, "running");
    const queued = receiptSchema.parse(
      (await call("start_task", { ...input, text: "Queued", requestId: "queued" }, peer)).structuredContent,
    );
    assert.equal(options.mailbox.getDelivery(queued.receipt)?.delivery.status, "queued");
    await manage("revoke", "peer");
    assert.ok(!(await call("stop_task", { taskRef })).isError);
    pass("MCP interrupts active work", (await answer(running.receipt, "interrupted")) === null);
    for (const name of ["close_task", "reopen_task"]) {
      pass(`MCP accepts ${name} for the owner`, !(await call(name, { taskRef })).isError);
    }

    pass(
      "MCP revokes access without a host restart",
      (await post(peer)).status === 401 && !(await call("list_agents", {})).isError,
    );
    return queued.receipt;
  } finally {
    await Effect.runPromise(server.stop());
  }
}
