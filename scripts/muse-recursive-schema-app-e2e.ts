import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { EXPECTED_SCHEMA_FINGERPRINT } from "@muse-code/sdk";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpServerDrop } from "../src/backend/mcp-provider-shapes";
import { MuseAgentClient } from "../src/backend/muse-client";
import { readJsonl, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/muse-recursive-schema-app-e2e");

const museFixture = `#!${process.execPath}
const fs = require("node:fs");
const readline = require("node:readline");
const send = (entry) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...entry }) + "\\n");
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  const p = message.params || {};
  const result = (value) => send({ id: message.id, result: value });
  if (message.method === "initialize") {
    return result({ experimentalApi: false, grantedCapabilities: ["sessionMcp"],
      museHome: process.env.HOME, platformFamily: "unix", platformOs: process.platform,
      schema: { version: 1, fingerprint: process.env.FIXTURE_FINGERPRINT },
      serverInfo: { name: "recursive-schema-fixture", version: "1" },
      sessionDurability: "durable", userAgent: "local-e2e" });
  }
  if (message.method === "initialized") return;
  if (message.method === "session/start" || message.method === "session/resume") {
    fs.appendFileSync(process.env.FIXTURE_LOG, JSON.stringify({ method: message.method,
      servers: Object.keys((p.config || {}).mcpServers || {}) }) + "\\n");
    return result({ session: { sessionId: p.sessionId } });
  }
  send({ id: message.id, error: { code: -32601, message: "unexpected " + message.method } });
});
`;

const appSource = (tools: unknown[]) => `const fs = require("node:fs");
const readline = require("node:readline");
fs.appendFileSync(process.env.APP_LOG, process.env.APP_NAME + "\\n");
const send = (entry) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...entry }) + "\\n");
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.method === "initialize") return send({ id: message.id, result: {
    protocolVersion: message.params.protocolVersion, capabilities: { tools: {} },
    serverInfo: { name: process.env.APP_NAME, version: "1" } } });
  if (message.method === "tools/list") return send({ id: message.id, result: { tools: ${JSON.stringify(tools)} } });
  if (message.id !== undefined) send({ id: message.id, error: { code: -32601, message: "unsupported" } });
});
`;

const RECURSIVE_TOOLS = [
  { name: "list_voices", inputSchema: { type: "object", properties: { query: { type: "string" } } } },
  {
    name: "agents_create_procedure",
    inputSchema: {
      type: "object",
      properties: { expression: { $ref: "#/$defs/ASTNode-Input" } },
      $defs: {
        "ASTNode-Input": { anyOf: [{ type: "string" }, { $ref: "#/$defs/ASTAdditionOperatorNode-Input" }] },
        "ASTAdditionOperatorNode-Input": {
          type: "object",
          properties: { left: { $ref: "#/$defs/ASTNode-Input" }, right: { $ref: "#/$defs/ASTNode-Input" } },
        },
      },
    },
  },
];

const PATH_LOOP_TOOLS = [
  {
    name: "send_request",
    inputSchema: {
      type: "object",
      properties: {
        body: {
          anyOf: [{ type: "object" }, { type: "array", items: { $ref: "#/properties/body" } }, { type: "string" }],
        },
      },
    },
  },
];

const PLAIN_REF_TOOLS = [
  {
    name: "create_page",
    inputSchema: {
      type: "object",
      properties: {
        parent: { $ref: "#/$defs/Parent" },
        children: { type: "array", items: { $ref: "#/$defs/Parent" } },
      },
      $defs: { Parent: { type: "object", properties: { id: { type: "string" }, enum: { const: { $ref: "#" } } } } },
    },
  },
];

interface Report {
  passed: boolean;
  sessions: { method: string; servers: string[] }[];
  drops: McpServerDrop[][];
  appStarts: string[];
  firstStartMs: number;
  secondStartMs: number;
}

const report: Report = { passed: false, sessions: [], drops: [], appStarts: [], firstStartMs: 0, secondStartMs: 0 };
const root = await mkdtemp(join(tmpdir(), "openbot-muse-recursive-schema-e2e-"));
const clients: AgentClient[] = [];

try {
  const executable = join(root, "muse-fixture.cjs");
  const workspace = join(root, "workspace");
  const home = join(root, "home");
  const sessionLog = join(root, "sessions.jsonl");
  const appLog = join(root, "apps.log");
  await mkdir(workspace);
  await mkdir(home);
  await writeFile(executable, museFixture);
  await chmod(executable, 0o700);
  const app = async (id: string, tools: unknown[] | null, workingDirectory = ""): Promise<McpServerConfig> => {
    const file = join(root, `${id}.cjs`);
    await writeFile(file, tools ? appSource(tools) : "setInterval(() => {}, 1000);\n");
    return {
      id,
      name: id,
      transport: "stdio",
      enabled: true,
      command: process.execPath,
      args: [file],
      env: [
        { key: "APP_LOG", value: appLog },
        { key: "APP_NAME", value: id },
      ],
      envPassthrough: [],
      workingDirectory,
      url: "",
      headers: [],
    };
  };
  const apps = [
    await app("elevenlabs", RECURSIVE_TOOLS),
    await app("apify", PATH_LOOP_TOOLS),
    await app("notion", PLAIN_REF_TOOLS),
    await app("silent", null),
    await app("worker", RECURSIVE_TOOLS, workspace),
  ];
  const client = new MuseAgentClient(
    { executable, version: "fixture" },
    {
      apiKey: () => null,
      requestTimeoutMs: 30_000,
      env: {
        ...process.env,
        HOME: home,
        TMPDIR: root,
        FIXTURE_LOG: sessionLog,
        FIXTURE_FINGERPRINT: EXPECTED_SCHEMA_FINGERPRINT,
      },
      mcpServers: () => apps,
      reportMcpDrops: (_provider, drops) => {
        report.drops.push([...drops]);
      },
    },
  );
  clients.push(client);
  client.start();
  const params = { cwd: workspace, runtimeWorkspaceRoots: [workspace], developerInstructions: "Test agent." };
  let startedAt = Date.now();
  await Promise.all([startThread(client, params), startThread(client, params)]);
  report.firstStartMs = Date.now() - startedAt;
  startedAt = Date.now();
  await startThread(client, params);
  report.secondStartMs = Date.now() - startedAt;
  await runCauseEffect(client.stop());

  report.sessions = await readJsonl<{ method: string; servers: string[] }>(sessionLog);
  report.appStarts = (await readFile(appLog, "utf8")).split("\n").filter(Boolean).sort();
  for (const session of report.sessions) {
    assert.ok(!session.servers.includes("openbot_elevenlabs"), "A $defs loop keeps the app away from Muse.");
    assert.ok(!session.servers.includes("openbot_apify"), "A path loop keeps the app away from Muse.");
    assert.ok(session.servers.includes("openbot_notion"), "An app with refs and no loop goes to Muse.");
    assert.ok(session.servers.includes("openbot_silent"), "An app that does not answer the check goes to Muse.");
    assert.ok(!session.servers.includes("openbot_worker"), "An app with a working directory stays away from Muse.");
  }
  assert.equal(report.sessions.length, 3, "All sessions start.");
  for (const drops of report.drops) {
    const unsupported = drops.filter((drop) => drop.reason === "unsupported_schema");
    assert.deepEqual(
      unsupported.map((drop) => [drop.name, drop.detail]).sort(),
      [
        ["apify", "send_request"],
        ["elevenlabs", "agents_create_procedure"],
      ],
      "Each session reports the left-out apps with the tool that has the loop.",
    );
    assert.ok(
      drops.some((drop) => drop.name === "worker" && drop.reason === "working_directory_unsupported"),
      "An app that Muse refuses for another reason keeps that reason.",
    );
  }
  assert.deepEqual(
    report.appStarts,
    ["apify", "elevenlabs", "notion"],
    "Sessions that open at the same time share one check of each app.",
  );
  assert.ok(report.secondStartMs < 5_000, "The second session reuses the checked results.");
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify({ passed: report.passed, out: join(OUT, "report.json") })}\n`);
