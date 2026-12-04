import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeAccountReadResult } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-saved-key-account-e2e");
const SAVED_KEY = "sk-ant-api03-openbot-e2e-saved-key";
const SLOW_CLI_SECONDS = 60;

interface CaseReport {
  name: string;
  durationMs: number;
  cliStarted: boolean;
  accountType: string | null;
}

const report: { passed: boolean; cases: CaseReport[]; error?: string } = { passed: false, cases: [] };
const root = await mkdtemp(join(tmpdir(), "openbot-claude-saved-key-e2e-"));
const clients: AgentClient[] = [];

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

async function readAccount(name: string, configDirectory: string, executable: string, marker: string) {
  await mkdir(configDirectory, { recursive: true });
  const client = requireProviderDriver("claude").createClient(
    { executable, version: "2.1.331", source: "system" },
    30_000,
    {
      ...NO_PROVIDER_CREDENTIALS,
      accountEnvironment: { CLAUDE_CONFIG_DIR: configDirectory, ANTHROPIC_API_KEY: SAVED_KEY },
    },
  );
  clients.push(client);
  client.start();
  const startedAt = performance.now();
  const result = await runCauseEffect(
    client.request("account/read", { refreshToken: false }, decodeAccountReadResult, 5_000),
  );
  const entry: CaseReport = {
    name,
    durationMs: Math.round(performance.now() - startedAt),
    cliStarted: await exists(marker),
    accountType: result.account?.type ?? null,
  };
  report.cases.push(entry);
  return entry;
}

for (const name of Object.keys(process.env))
  if (/^(ANTHROPIC_|CLAUDE_CODE_|CLAUDE_CONFIG_DIR$|CLAUDE_SECURESTORAGE_)/.test(name)) delete process.env[name];

let passed = false;
try {
  const marker = join(root, "cli-started");
  const executable = join(root, "claude");
  await writeFile(
    executable,
    [
      "#!/bin/sh",
      `touch "${marker}"`,
      `if [ -n "$OPENBOT_E2E_SLOW_CLI" ]; then sleep ${SLOW_CLI_SECONDS}; fi`,
      `printf '%s' '{"loggedIn":true,"authMethod":"api_key","apiProvider":"firstParty","apiKeySource":"ANTHROPIC_API_KEY"}'`,
      "",
    ].join("\n"),
  );
  await chmod(executable, 0o755);

  process.env.OPENBOT_E2E_SLOW_CLI = "1";
  const savedKey = await readAccount("saved key, slow CLI", join(root, "saved-key"), executable, marker);
  assert.equal(savedKey.cliStarted, false, "The saved key account does not start the Claude CLI.");
  assert.equal(savedKey.accountType, "claude", "The saved key account reads as a Claude account.");
  assert.ok(savedKey.durationMs < 5_000, "The saved key account is ready before the CLI could answer.");

  delete process.env.OPENBOT_E2E_SLOW_CLI;
  const cliCases: { name: string; settings?: object; environment?: Record<string, string> }[] = [
    { name: "a gateway in settings.json", settings: { env: { ANTHROPIC_BASE_URL: "https://gateway.invalid" } } },
    { name: "an apiKeyHelper in settings.json", settings: { apiKeyHelper: "echo helper-key" } },
    { name: "a gateway in the process environment", environment: { ANTHROPIC_BASE_URL: "https://gateway.invalid" } },
  ];
  for (const [index, cliCase] of cliCases.entries()) {
    await rm(marker, { force: true });
    const directory = join(root, `cli-case-${index}`);
    await mkdir(directory, { recursive: true });
    if (cliCase.settings) await writeFile(join(directory, "settings.json"), JSON.stringify(cliCase.settings));
    Object.assign(process.env, cliCase.environment);
    const result = await readAccount(`saved key with ${cliCase.name}`, directory, executable, marker);
    for (const name of Object.keys(cliCase.environment ?? {})) delete process.env[name];
    assert.equal(result.cliStarted, true, `With ${cliCase.name}, the Claude CLI check runs.`);
    assert.equal(result.accountType, "claude", `With ${cliCase.name}, the account type is the same.`);
  }
  passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  for (const client of clients) await runCauseEffect(client.stop()).catch(() => undefined);
  await rm(root, { recursive: true, force: true });
}

report.passed = passed;
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(passed ? 0 : 1);
