import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { matchingSourceKeys, sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { testMcpServer } from "../src/backend/mcp-probe";

const SECRET = "wp-secret-7f3a9c1e5b";

const SERVER = `
const mode = process.env.MODE;
if (mode === "reason") {
  process.stderr.write("Loading config\\n");
  process.stderr.write("Error: WP_URL is not set (token " + process.env.WP_TOKEN + ")\\n");
  process.exit(1);
}
if (mode === "silent") process.exit(1);
if (mode === "killed") process.kill(process.pid, "SIGKILL");
if (mode === "stdout") {
  process.stdout.write("Loading config\\n");
  process.stdout.write("Error: WP_URL is not set (token " + process.env.WP_TOKEN + ")\\n");
  process.exit(2);
}
if (mode === "banner" || mode === "late") process.stdout.write("Adapter started\\n");
if (mode === "unended") {
  process.stdout.write("Error: WP_URL is not set");
  process.exit(4);
}
if (mode === "split") {
  process.stderr.write("site " + process.env.WP_TOKEN + "\\n" + "y".repeat(990));
  process.exit(1);
}
if (mode === "ansi") {
  process.stderr.write("\\u001b[31mError: colored failure\\u001b[0m\\n");
  process.exit(1);
}
if (mode === "long") {
  process.stderr.write("first line that is cut away\\n" + "x".repeat(5000) + "\\nlast line: missing WP_URL\\n");
  process.exit(1);
}
if (mode !== "late") process.stderr.write("log line\\n".repeat(25000));
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline;
  while ((newline = buffer.indexOf("\\n")) !== -1) {
    const message = JSON.parse(buffer.slice(0, newline));
    buffer = buffer.slice(newline + 1);
    if (message.id === undefined) continue;
    if (mode === "late" && message.method === "tools/list") process.exit(5);
    const result =
      message.method === "initialize"
        ? { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "fake", version: "1" } }
        : message.method === "tools/list"
          ? { tools: [{ name: "publish", inputSchema: { type: "object" } }] }
          : {};
    setTimeout(() => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: message.id, result }) + "\\n"), 1000);
  }
});
`;

function stdioConfig(path: string, mode: string): McpServerConfig {
  return {
    id: `exit-${mode}`,
    name: `exit_${mode}`,
    transport: "stdio",
    enabled: true,
    command: process.execPath,
    args: [path],
    env: [
      { key: "MODE", value: mode },
      { key: "WP_TOKEN", value: SECRET },
    ],
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };
}

const directory = await mkdtemp(join(tmpdir(), "openbot-mcp-exit-"));
try {
  const server = join(directory, "server.mjs");
  await writeFile(server, SERVER);
  const test = (mode: string) => runCauseEffect(testMcpServer(stdioConfig(server, mode), 30_000));

  const reason = await test("reason");
  assert.equal(reason.toolCount, 0);
  assert.ok(reason.error, "a stopped server fails");
  assert.deepEqual(matchingSourceKeys(reason.error), ["error.backend.mcpServerExitedWithCode"]);
  assert.match(reason.error, /exit code 1 /u);
  assert.match(reason.error, /WP_URL is not set/u);
  assert.ok(!reason.error.includes(SECRET), "a configured value is masked");

  const silent = await test("silent");
  assert.equal(silent.error, sourceText("error.backend.mcpServerExitedSilentlyWithCode", { code: "1" }));

  const killed = await test("killed");
  assert.equal(killed.error, sourceText("error.backend.mcpServerExited"));

  const stdout = await test("stdout");
  assert.ok(stdout.error);
  assert.deepEqual(matchingSourceKeys(stdout.error), ["error.backend.mcpServerExitedWithCode"]);
  assert.match(stdout.error, /exit code 2 /u);
  assert.match(stdout.error, /Loading config\nError: WP_URL is not set/u);
  assert.ok(!stdout.error.includes(SECRET), "a configured value is masked in stdout text");

  const unended = await test("unended");
  assert.ok(unended.error);
  assert.match(unended.error, /exit code 4 before it answered\. It wrote: Error: WP_URL is not set$/u);

  const late = await test("late");
  assert.equal(late.error, sourceText("error.backend.mcpServerExitedSilentlyWithCode", { code: "5" }));

  const banner = await test("banner");
  assert.deepEqual(banner, { toolCount: 1, error: null });

  const long = await test("long");
  assert.ok(long.error);
  assert.match(long.error, /…/u);
  assert.match(long.error, /last line: missing WP_URL/u);
  assert.ok(!long.error.includes("first line that is cut away"));
  assert.ok(long.error.length <= INPUT_LIMITS.mcpErrorText);

  const split = await test("split");
  assert.ok(split.error);
  assert.deepEqual(matchingSourceKeys(split.error), ["error.backend.mcpServerExitedWithCode"]);
  for (let start = 1; start < SECRET.length - 4; start++)
    assert.ok(!split.error.includes(SECRET.slice(start)), "no end of the secret value is shown");

  const color = await test("ansi");
  assert.ok(color.error);
  assert.match(color.error, /It wrote: Error: colored failure$/u);
  assert.ok(!color.error.includes("\u001b"));

  const startedAt = Date.now();
  const slow = await test("slow");
  const slowMs = Date.now() - startedAt;
  assert.deepEqual(slow, { toolCount: 1, error: null });

  const report = {
    reason: reason.error,
    silent: silent.error,
    killed: killed.error,
    stdout: stdout.error,
    unended: unended.error,
    late: late.error,
    banner,
    long: long.error,
    split: split.error,
    color: color.error,
    slow: { ...slow, ms: slowMs },
  };
  const out = resolve(".openbot-build/mcp-stdio-exit-output-e2e.json");
  await mkdir(resolve(".openbot-build"), { recursive: true });
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\nPASS - ${out}\n`);
} finally {
  await rm(directory, { recursive: true, force: true });
}
