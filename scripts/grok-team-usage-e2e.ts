import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DEFAULT_PROVIDER_ACCOUNT_ID } from "@openbot/contracts/ipc";
import { spentUsageWindow } from "@openbot/team-client/plan-limits";
import { normalizeAccountUsage } from "../src/backend/agent/account-usage";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { GrokAgentClient } from "../src/backend/grok-client";
import { decodeAccountRateLimitsReadResult, decodeRecordResponse } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-team-usage-e2e");
const PERIOD = { type: "USAGE_PERIOD_TYPE_WEEKLY", start: "2026-12-05T16:58:00Z", end: "2026-12-12T16:58:00Z" };
const READ_AT = Date.parse("2026-12-07T15:00:00Z");

const FAKE_GROK = `#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";
const authInfo = JSON.parse(process.env.FAKE_GROK_AUTH_INFO);
const billing = JSON.parse(process.env.FAKE_GROK_BILLING);
const configOptions = [{ id: "model", name: "Model", category: "model", type: "select", currentValue: "grok-4.6", options: [{ value: "grok-4.6", name: "Grok 4.6" }] }];
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\\n");
createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (!message.method) return;
  appendFileSync(process.env.FAKE_GROK_LOG, message.method + "\\n");
  if (message.id === undefined) return;
  if (message.method === "initialize") {
    write({ id: message.id, result: { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [{ id: "cached_token", name: "Cached login" }], agentInfo: { name: "fake-grok", version: "1.0.22" } } });
    return;
  }
  if (message.method === "session/new") {
    write({ id: message.id, result: { sessionId: "grok-session-" + message.id, configOptions } });
    return;
  }
  if (message.method === "session/set_config_option") {
    write({ id: message.id, result: { configOptions } });
    return;
  }
  if (message.method === "_x.ai/auth/info") {
    if (authInfo === "unknown-method") write({ id: message.id, error: { code: -32601, message: "Method not found" } });
    else if (authInfo === "internal-error") write({ id: message.id, error: { code: -32603, message: "Internal error" } });
    else write({ id: message.id, result: authInfo });
    return;
  }
  if (message.method === "_x.ai/billing") {
    write({ id: message.id, result: billing });
    return;
  }
  write({ id: message.id, result: {} });
});
`;

interface Reading {
  readFailed: boolean;
  usedPercent: number | null;
  limitShown: boolean;
  billingRead: boolean;
}

const report: { passed: boolean; readings: Record<string, Reading> } = { passed: false, readings: {} };
const root = await mkdtemp(join(tmpdir(), "openbot-grok-team-usage-"));
const executable = join(root, "grok");
await writeFile(executable, FAKE_GROK, { mode: 0o700 });

async function readUsage(name: string, authInfo: unknown, creditUsagePercent: number): Promise<Reading> {
  const log = join(root, `${name}.log`);
  await writeFile(log, "");
  process.env.FAKE_GROK_AUTH_INFO = JSON.stringify(authInfo);
  process.env.FAKE_GROK_BILLING = JSON.stringify({ config: { creditUsagePercent, currentPeriod: PERIOD } });
  process.env.FAKE_GROK_LOG = log;
  const client = new GrokAgentClient({ executable, version: "1.0.22" }, 5_000);
  try {
    client.start();
    await runCauseEffect(client.request("initialize", {}, decodeRecordResponse));
    const reading = await runCauseEffect(
      client.request("account/rateLimits/read", { model: "grok-4.6" }, decodeAccountRateLimitsReadResult),
    ).catch(() => null);
    const usage = normalizeAccountUsage(reading);
    const methods = (await readFile(log, "utf8")).split("\n");
    const result = {
      readFailed: reading === null,
      usedPercent: reading?.rateLimits?.secondary?.usedPercent ?? null,
      limitShown: spentUsageWindow(usage.limits, "grok", DEFAULT_PROVIDER_ACCOUNT_ID, "grok-4.6", READ_AT) !== null,
      billingRead: methods.includes("_x.ai/billing"),
    };
    report.readings[name] = result;
    return result;
  } finally {
    await runCauseEffect(client.stop()).catch(() => undefined);
  }
}

try {
  const team = await readUsage("teamAccount", { email: "member@example.com", teamName: "Example Team" }, 100);
  assert.equal(team.usedPercent, null, "a Team account shows no personal billing as its plan usage");
  assert.equal(team.limitShown, false, "a Team account gets no usage limit message");
  assert.equal(team.billingRead, false, "a Team account does not read the personal billing");

  const personal = await readUsage("personalAccount", { email: "person@example.com" }, 7);
  assert.equal(personal.usedPercent, 7, "a personal account keeps its plan usage");
  assert.equal(personal.limitShown, false);

  const spent = await readUsage("personalAccountUsedUp", { email: "person@example.com", teamName: " " }, 100);
  assert.equal(spent.usedPercent, 100, "an empty team name is a personal account");
  assert.equal(spent.limitShown, true, "a used-up personal account still gets the usage limit message");

  const olderCli = await readUsage("authInfoUnknownMethod", "unknown-method", 7);
  assert.equal(olderCli.usedPercent, 7, "a Grok CLI with no account read keeps the personal billing reading");

  const failedAccountRead = await readUsage("authInfoFailed", "internal-error", 100);
  assert.equal(failedAccountRead.readFailed, true, "a failed account read fails the usage read");
  assert.equal(failedAccountRead.billingRead, false, "a failed account read does not read the billing");

  report.passed = true;
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
