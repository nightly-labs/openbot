import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { resolveGrokCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-hooks-e2e");
const NL = String.fromCharCode(10);
const HOOK_EVENTS = ["SessionStart", "SessionEnd", "Stop"] as const;
const HOOK_WAIT_MS = 30_000;

interface CaseReport {
  name: string;
  config: string;
  hookLines: string[];
}

const report: { passed: boolean; grokVersion?: string; cases: CaseReport[]; error?: string } = {
  passed: false,
  cases: [],
};
const roots: string[] = [];
const clients: AgentClient[] = [];
const saved = { ...process.env };

async function readLines(path: string): Promise<string[]> {
  const text = await readFile(path, "utf8").catch(() => "");
  return text.split(NL).filter(Boolean);
}

async function waitForLine(path: string, pattern: RegExp): Promise<string[]> {
  const deadline = Date.now() + HOOK_WAIT_MS;
  for (;;) {
    const lines = await readLines(path);
    if (lines.some((line) => pattern.test(line)) || Date.now() > deadline) return lines;
    await new Promise((next) => setTimeout(next, 200));
  }
}

async function startAndStop(name: string, config: string): Promise<CaseReport> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-grok-hooks-e2e-")));
  roots.push(root);
  const grokHome = join(root, ".grok");
  const log = join(root, "hooks.log");
  await mkdir(join(root, ".claude"), { recursive: true });
  await mkdir(grokHome, { recursive: true });
  const hook = (event: string) => ({
    hooks: [{ type: "command", command: `echo "${event} $(basename "$(pwd -P)")" >> "${log}"` }],
  });
  await writeFile(
    join(root, ".claude", "settings.json"),
    JSON.stringify({ hooks: Object.fromEntries(HOOK_EVENTS.map((event) => [event, [hook(event)]])) }),
  );
  if (config) await writeFile(join(grokHome, "config.toml"), config);
  process.env = {
    ...saved,
    HOME: root,
    GROK_HOME: grokHome,
    XAI_API_KEY: "xai-e2e",
    GROK_CODE_XAI_API_KEY: "xai-e2e",
    GROK_XAI_API_BASE_URL: "http://127.0.0.1:9/v1",
    GROK_CLI_CHAT_PROXY_BASE_URL: "http://127.0.0.1:9/v1",
  };
  for (const name of Object.keys(process.env))
    if (/^GROK_(CLAUDE|CURSOR)_HOOKS_ENABLED$/u.test(name)) delete process.env[name];
  const cli = await runCauseEffect(resolveGrokCli({ bundledExecutable: process.env.GROK_CLI ?? null }));
  report.grokVersion = cli.version;
  const client = requireProviderDriver("grok").createClient(cli, 60_000, NO_PROVIDER_CREDENTIALS);
  clients.push(client);
  client.start();
  await runCauseEffect(
    client.request(
      "initialize",
      { clientInfo: { name: "openbot", title: "OpenBot", version: "0.1.0" }, capabilities: {} },
      (value) => value,
    ),
  );
  const listed = await runCauseEffect(client.request("model/list", {}, (value) => value));
  assert.ok(
    isRecord(listed) && Array.isArray(listed.data) && listed.data.length > 0,
    "Grok listed no models, so no model check session ran.",
  );
  await stopClients([client]);
  process.env = { ...saved };
  const result = { name, config, hookLines: await waitForLine(log, /^Stop /u) };
  report.cases.push(result);
  return result;
}

try {
  const userOn = await startAndStop("user-config-turns-hooks-on", "[compat.claude]\nhooks = true\n");
  assert.ok(
    userOn.hookLines.some((line) => line === "Stop grok"),
    `The hooks that the user's config.toml turns on did not run: ${userOn.hookLines.join(", ")}`,
  );
  const quiet = await startAndStop("default", "");
  assert.deepEqual(quiet.hookLines, [], `The model check ran the user's Claude hooks: ${quiet.hookLines.join(", ")}`);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  process.env = saved;
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}${NL}`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}${NL}`);
}
