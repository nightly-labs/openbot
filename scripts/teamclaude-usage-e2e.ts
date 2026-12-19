import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  type AccountRateLimitGroupResult,
  type AccountRateLimitsReadResult,
  decodeAccountRateLimitsReadResult,
} from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/teamclaude-usage-e2e");
const PROXY_KEY = "tc-e2e-proxy-key-5f19";
const WRONG_KEY = "tc-e2e-wrong-key-08aa";
const FIVE_HOUR_RESET = 1_800_000_000_000;
const WEEK_RESET = 1_800_400_000_000;
const SDK_USAGE = { rate_limits_available: false, rate_limits: null };

const QUOTA = {
  accounts: [
    {
      name: "second",
      type: "oauth",
      disabled: false,
      status: "active",
      buckets: {
        fiveHour: { utilization: 0.25, remaining: 0.75, resetAt: FIVE_HOUR_RESET, source: "headers" },
        weeklyShared: { utilization: 1, remaining: 0, resetAt: WEEK_RESET, source: "headers" },
        weeklyFable: null,
      },
    },
    {
      name: "main",
      type: "oauth",
      disabled: false,
      status: "active",
      buckets: {
        fiveHour: { utilization: 0.1, remaining: 0.9, resetAt: FIVE_HOUR_RESET, source: "headers" },
        weeklyShared: { utilization: 0.4, remaining: 0.6, resetAt: WEEK_RESET, source: "headers" },
        weeklyFable: { utilization: 0.7, remaining: 0.3, resetAt: WEEK_RESET, source: "headers" },
      },
    },
    { name: "parked", type: "oauth", disabled: true, status: "active", buckets: {} },
  ],
  aggregate: {
    fiveHour: { utilization: 0.175, remaining: 0.825, nextResetAt: FIVE_HOUR_RESET },
    weeklyShared: { utilization: 0.7, remaining: 0.3, nextResetAt: WEEK_RESET },
  },
};

interface Hit {
  path: string;
  key: string | null;
}

function listen(handler: (path: string, key: string | null) => { status: number; body: string }) {
  const hits: Hit[] = [];
  const server = createServer((request, response) => {
    const key = typeof request.headers["x-api-key"] === "string" ? request.headers["x-api-key"] : null;
    const path = request.url ?? "";
    hits.push({ path, key });
    const answer = handler(path, key);
    response.writeHead(answer.status, { "content-type": "application/json" });
    response.end(answer.body);
  });
  return new Promise<{ server: Server; url: string; hits: Hit[] }>((started) =>
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = address !== null && typeof address === "object" ? address.port : 0;
      started({ server, url: `http://127.0.0.1:${port}`, hits });
    }),
  );
}

const root = await mkdtemp(join(tmpdir(), "openbot-teamclaude-usage-"));
const configDirectory = join(root, "claude");
await mkdir(configDirectory, { recursive: true });
for (const name of ["ANTHROPIC_BASE_URL", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"]) delete process.env[name];
process.env.CLAUDE_CONFIG_DIR = configDirectory;

const teamClaude = await listen((path, key) => {
  if (path !== "/teamclaude/quota") return { status: 404, body: "{}" };
  if (key !== PROXY_KEY) return { status: 401, body: JSON.stringify({ error: "unauthorized" }) };
  return { status: 200, body: JSON.stringify(QUOTA) };
});
const gateway = await listen(() => ({ status: 404, body: JSON.stringify({ error: "not found" }) }));

let sdkReads = 0;
const createQuery = () => ({
  async *[Symbol.asyncIterator]() {
    yield { type: "system", subtype: "init" };
  },
  interrupt: async () => undefined,
  supportedModels: async () => [],
  setModel: async () => undefined,
  setPermissionMode: async () => undefined,
  applyFlagSettings: async () => undefined,
  close: () => undefined,
  usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET: async () => {
    sdkReads += 1;
    return SDK_USAGE;
  },
});

async function readUsage(
  environment: Record<string, string>,
  model: string,
): Promise<{ usage: AccountRateLimitsReadResult; sdk: boolean }> {
  const client = new ClaudeAgentClient(
    { executable: "/bin/false", version: "2.1.347" },
    createQuery,
    undefined,
    5_000,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    () => ({ CLAUDE_CONFIG_DIR: configDirectory, ...environment }),
  );
  client.start();
  const before = sdkReads;
  try {
    const usage = await runCauseEffect(
      client.request("account/rateLimits/read", { model }, decodeAccountRateLimitsReadResult),
    );
    return { usage, sdk: sdkReads > before };
  } finally {
    await runCauseEffect(client.stop());
  }
}

async function writeSettings(env: Record<string, string> | null) {
  await writeFile(join(configDirectory, "settings.json"), JSON.stringify(env ? { env } : {}));
}

interface Report {
  result: "pass" | "fail";
  pooled?: { usage: AccountRateLimitsReadResult; sdk: boolean };
  fable?: AccountRateLimitGroupResult | undefined;
  fromSettings?: { sdk: boolean; groups: number | undefined };
  gatewayHits?: number;
  error?: string;
}

const report: Report = { result: "fail" };
try {
  await writeSettings(null);
  const pooled = await readUsage({ ANTHROPIC_BASE_URL: teamClaude.url, ANTHROPIC_API_KEY: PROXY_KEY }, "opus");
  report.pooled = pooled;
  assert.equal(pooled.sdk, false, "a TeamClaude proxy answers the usage without the Claude SDK");
  assert.deepEqual(
    teamClaude.hits.at(-1),
    { path: "/teamclaude/quota", key: PROXY_KEY },
    "OpenBot asks the TeamClaude quota with the proxy key",
  );
  assert.deepEqual(
    pooled.usage.rateLimits,
    {
      limitId: "claude",
      primary: { usedPercent: 17.5, windowDurationMins: 300, resetsAt: FIVE_HOUR_RESET / 1000 },
      secondary: { usedPercent: 70, windowDurationMins: 10_080, resetsAt: WEEK_RESET / 1000 },
    },
    "the main bars show the pool total",
  );
  assert.deepEqual(
    pooled.usage.groups,
    [
      {
        name: "second",
        models: [],
        primary: { usedPercent: 25, windowDurationMins: 300, resetsAt: FIVE_HOUR_RESET / 1000 },
        secondary: { usedPercent: 100, windowDurationMins: 10_080, resetsAt: WEEK_RESET / 1000 },
      },
      {
        name: "main",
        models: [],
        primary: { usedPercent: 10, windowDurationMins: 300, resetsAt: FIVE_HOUR_RESET / 1000 },
        secondary: { usedPercent: 40, windowDurationMins: 10_080, resetsAt: WEEK_RESET / 1000 },
      },
    ],
    "each active account in the pool has its own row, and a disabled account has none",
  );

  const fable = await readUsage({ ANTHROPIC_BASE_URL: teamClaude.url, ANTHROPIC_API_KEY: PROXY_KEY }, "fable");
  const mainFable = fable.usage.groups?.find((group) => group.name === "main");
  report.fable = mainFable;
  assert.equal(mainFable?.secondary?.usedPercent, 70, "a model limit that is fuller than the shared week binds");

  await writeSettings({ ANTHROPIC_BASE_URL: `${teamClaude.url}/`, ANTHROPIC_API_KEY: PROXY_KEY });
  const fromSettings = await readUsage({}, "opus");
  report.fromSettings = { sdk: fromSettings.sdk, groups: fromSettings.usage.groups?.length };
  assert.equal(fromSettings.sdk, false, "the proxy in the Claude settings file is found");
  assert.equal(fromSettings.usage.groups?.length, 2, "the proxy in the Claude settings file gives the pool rows");

  await writeSettings({ ANTHROPIC_BASE_URL: "http://127.0.0.1:9", ANTHROPIC_API_KEY: WRONG_KEY });
  const agentWins = await readUsage({ ANTHROPIC_BASE_URL: teamClaude.url, ANTHROPIC_API_KEY: PROXY_KEY }, "opus");
  assert.equal(agentWins.sdk, false, "the provider environment wins over the Claude settings file");
  await writeSettings(null);

  const wrongKey = await readUsage({ ANTHROPIC_BASE_URL: teamClaude.url, ANTHROPIC_API_KEY: WRONG_KEY }, "opus");
  assert.equal(wrongKey.sdk, true, "a refused proxy key falls back to the Claude SDK usage");
  const fixedKey = await readUsage({ ANTHROPIC_BASE_URL: teamClaude.url, ANTHROPIC_API_KEY: PROXY_KEY }, "opus");
  assert.equal(fixedKey.sdk, false, "a corrected proxy key works at once");

  const gatewayFirst = await readUsage({ ANTHROPIC_BASE_URL: gateway.url, ANTHROPIC_API_KEY: PROXY_KEY }, "opus");
  const gatewayAgain = await readUsage({ ANTHROPIC_BASE_URL: gateway.url, ANTHROPIC_API_KEY: PROXY_KEY }, "opus");
  report.gatewayHits = gateway.hits.length;
  assert.equal(gatewayFirst.sdk && gatewayAgain.sdk, true, "another gateway keeps the Claude SDK usage");
  assert.equal(gateway.hits.length, 1, "OpenBot does not ask another gateway again at each read");

  const hitsBefore = teamClaude.hits.length;
  const direct = await readUsage({}, "opus");
  assert.equal(direct.sdk, true, "without a proxy the Claude SDK reads the usage");
  assert.equal(teamClaude.hits.length, hitsBefore, "without a proxy OpenBot asks no proxy");
  report.result = "pass";
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await new Promise((closed) => teamClaude.server.close(closed));
  await new Promise((closed) => gateway.server.close(closed));
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${report.result === "pass" ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
