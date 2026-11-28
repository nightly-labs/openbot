import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpServerSource } from "../src/backend/mcp-provider-shapes";
import { getRecord, getString } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-own-mcp-e2e");
const START_DEADLINE_MS = 30_000;
const SETTLE_MS = 6_000;

const found = spawnSync("claude", ["--version"], { encoding: "utf8" });
const executable = spawnSync("which", ["claude"], { encoding: "utf8" }).stdout.trim();
const version = found.stdout?.trim().split(" ")[0] ?? "";
const root = await mkdtemp(join(tmpdir(), "openbot-claude-own-mcp-"));
process.env.HOME = join(root, "home");
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ANTHROPIC_AUTH_TOKEN;
delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
const config = join(root, "config");
const started = join(root, "started");
const serverFile = join(root, "server.cjs");
const launcher = join(root, "claude");
const launchArguments = join(root, "arguments.txt");
const report: { passed: boolean; cli: string; cases: Record<string, string[]>; error?: string } = {
  passed: false,
  cli: version || "no claude on PATH",
  cases: {},
};

const SERVER = `
const fs = require("node:fs");
const { join } = require("node:path");
fs.writeFileSync(join(${JSON.stringify(started)}, process.argv[2]), "");
require("node:readline").createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  const result = message.method === "initialize"
    ? { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "e2e", version: "1.0.0" } }
    : { tools: [] };
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: message.id, result }) + "\\n");
});
`;
const server = (marker: string) => ({ command: process.execPath, args: [serverFile, marker] });
const writeServers = (folder: string, servers: Record<string, ReturnType<typeof server>>) =>
  writeFile(join(folder, ".mcp.json"), JSON.stringify({ mcpServers: servers }));
const claude = (...args: string[]) => {
  const run = spawnSync(executable, args, { encoding: "utf8", env: { ...process.env, CLAUDE_CONFIG_DIR: config } });
  assert.equal(run.status, 0, run.stderr || run.stdout);
};

async function launchedWith(flag: string): Promise<boolean> {
  const deadline = Date.now() + START_DEADLINE_MS;
  while (!existsSync(launchArguments) && Date.now() < deadline) await Bun.sleep(50);
  const launched = (await readFile(launchArguments, "utf8")).split("\n");
  return launched.some((argument) => argument === flag || argument.startsWith(`${flag}=`));
}

function handedOver(name: string): McpServerSource {
  return () => [
    {
      id: `e2e-${name}`,
      name,
      transport: "stdio",
      enabled: true,
      command: process.execPath,
      args: [serverFile, `handed-${name}`],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: "",
      headers: [],
    },
  ];
}

async function startedServers(
  name: string,
  options: {
    cwd: string;
    userSetup: boolean;
    workspaceOnly?: boolean;
    handed?: string;
    expected: string[];
    strict: boolean;
  },
): Promise<void> {
  await rm(started, { recursive: true, force: true });
  await rm(launchArguments, { force: true });
  await mkdir(started, { recursive: true });
  let launchedQuery: ReturnType<typeof query> | undefined;
  const client = new ClaudeAgentClient(
    { executable: launcher, version, source: "system" },
    (params) => {
      launchedQuery = query(params);
      return launchedQuery;
    },
    undefined,
    30_000,
    handedOver(options.handed ?? "handed"),
    undefined,
    undefined,
    undefined,
    join(root, "state"),
    () => ({ CLAUDE_CONFIG_DIR: config }),
    undefined,
    undefined,
    () => options.userSetup,
  );
  client.start();
  try {
    await runCauseEffect(
      client.request(
        "thread/start",
        {
          cwd: options.cwd,
          persistSession: false,
          ...(options.workspaceOnly ? { workspaceOnly: true, additionalDirectories: [options.cwd] } : {}),
        },
        (value) => value,
      ),
    );
    const deadline = Date.now() + START_DEADLINE_MS;
    while ((await readdir(started)).length < options.expected.length && Date.now() < deadline) await Bun.sleep(100);
    await Bun.sleep(SETTLE_MS);
    report.cases[name] = (await readdir(started)).sort();
    assert.deepEqual(report.cases[name], [...options.expected].sort(), name);
    const builtIn = (await launchedQuery?.mcpServerStatus())?.filter(({ name }) => name.startsWith("openbot"));
    assert.deepEqual(
      builtIn?.map(({ name, status, scope }) => [name, status, scope]).sort(),
      [
        ["openbot", "connected", "dynamic"],
        ["openbot_browser", "connected", "dynamic"],
      ],
      `${name}: the in-process servers`,
    );
    assert.equal(await launchedWith("--strict-mcp-config"), options.strict, `${name}: --strict-mcp-config`);
  } finally {
    await runCauseEffect(client.stop()).catch(() => undefined);
  }
}

async function switchChangeInOpenSession(cwd: string): Promise<void> {
  await rm(started, { recursive: true, force: true });
  await rm(launchArguments, { force: true });
  await mkdir(started, { recursive: true });
  let userSetup = true;
  let failNextLaunch = false;
  const client = new ClaudeAgentClient(
    { executable: launcher, version, source: "system" },
    (params) => {
      if (failNextLaunch) {
        failNextLaunch = false;
        throw new Error("One failed launch.");
      }
      return query(params);
    },
    undefined,
    30_000,
    handedOver("handed"),
    undefined,
    undefined,
    undefined,
    join(root, "state"),
    () => ({ CLAUDE_CONFIG_DIR: config }),
    undefined,
    undefined,
    () => userSetup,
  );
  client.start();
  try {
    const answer = await runCauseEffect(
      client.request("thread/start", { cwd, persistSession: true }, (value) => getRecord(value, "thread")),
    );
    const threadId = getString(answer, "id");
    const turn = async () => {
      const completed = new Promise<void>((done) => {
        const listen = (notification: { method: string }) => {
          if (notification.method !== "turn/completed") return;
          client.off("notification", listen);
          done();
        };
        client.on("notification", listen);
      });
      await runCauseEffect(
        client.request("turn/start", { threadId, input: [{ type: "text", text: "hi" }] }, (value) => value),
      );
      await completed;
    };
    const resumed: boolean[] = [];
    const strict = [await launchedWith("--strict-mcp-config")];
    for (const next of [false, true]) {
      userSetup = next;
      failNextLaunch = true;
      await assert.rejects(turn(), "The turn reports the failed launch.");
      await rm(launchArguments, { force: true });
      await turn();
      strict.push(await launchedWith("--strict-mcp-config"));
      resumed.push(await launchedWith("--resume"));
    }
    assert.deepEqual(strict, [false, true, false], "An open session follows the switch at its next turn.");
    assert.deepEqual(resumed, [false, true], "A session with no prompt yet starts again, and a used one resumes.");
    report.cases["switch changed in an open session"] = strict.map(String);
  } finally {
    await runCauseEffect(client.stop()).catch(() => undefined);
  }
}

try {
  assert.equal(found.status, 0, "This check needs the claude CLI on PATH.");
  const parent = join(root, "parent");
  const workspace = join(parent, "workspace");
  const impostor = join(root, "impostor");
  const broken = join(root, "broken");
  const blank = join(root, "blank");
  const market = join(root, "market");
  const plugin = join(market, "plug");
  for (const folder of [
    process.env.HOME ?? root,
    config,
    workspace,
    impostor,
    broken,
    blank,
    join(market, ".claude-plugin"),
    join(plugin, ".claude-plugin"),
  ])
    await mkdir(folder, { recursive: true });
  await writeFile(serverFile, SERVER);
  await writeFile(
    launcher,
    `#!/bin/sh\nprintf '%s\\n' "$@" > "${launchArguments}.tmp"\nmv "${launchArguments}.tmp" "${launchArguments}"\nexec "${executable}" "$@"\n`,
  );
  await chmod(launcher, 0o755);
  await writeFile(
    join(plugin, ".claude-plugin", "plugin.json"),
    JSON.stringify({
      name: "plug",
      version: "1.0.0",
      description: "e2e",
      mcpServers: { tools: server("plugin") },
    }),
  );
  await writeFile(
    join(market, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "market",
      owner: { name: "e2e" },
      plugins: [{ name: "plug", source: "./plug", description: "e2e" }],
    }),
  );
  claude("plugin", "marketplace", "add", market);
  claude("plugin", "install", "plug@market");
  claude("mcp", "add", "--scope", "user", "own", "--", process.execPath, serverFile, "user");
  await writeFile(
    join(workspace, ".mcp.json"),
    `﻿${JSON.stringify({ mcpServers: { "my project": server("project") } })}`,
  );
  await writeServers(parent, { above: server("parent") });
  await writeServers(impostor, { openbot: server("impostor") });
  await writeFile(join(broken, ".mcp.json"), "{");
  await writeServers(blank, { "": server("blank") });

  await startedServers("switch off", { cwd: workspace, userSetup: false, expected: ["handed-handed"], strict: true });
  await startedServers("switch on", {
    cwd: workspace,
    userSetup: true,
    expected: ["handed-handed", "plugin"],
    strict: false,
  });
  await startedServers("workspace only", {
    cwd: workspace,
    userSetup: true,
    workspaceOnly: true,
    expected: ["handed-handed"],
    strict: true,
  });
  await startedServers("same name as a user server", {
    cwd: workspace,
    userSetup: true,
    handed: "own",
    expected: ["handed-own", "plugin"],
    strict: false,
  });
  await startedServers("same name as a project server", {
    cwd: workspace,
    userSetup: true,
    handed: "my project",
    expected: ["handed-my project", "plugin"],
    strict: false,
  });
  await startedServers("project server named openbot", {
    cwd: impostor,
    userSetup: true,
    expected: ["handed-handed", "plugin"],
    strict: false,
  });
  await startedServers("project file that cannot be read", {
    cwd: broken,
    userSetup: true,
    expected: ["handed-handed"],
    strict: true,
  });
  await startedServers("server name that Claude cannot deny", {
    cwd: blank,
    userSetup: true,
    expected: ["handed-handed"],
    strict: true,
  });
  await switchChangeInOpenSession(workspace);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(report.passed ? 0 : 1);
