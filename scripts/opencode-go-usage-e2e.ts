import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { planLimitRows, planLimitWindowKind } from "@openbot/team-client/plan-limits";
import { normalizeAccountUsage } from "../src/backend/agent/account-usage";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { readOpenCodeGoUsage } from "../src/backend/opencode-usage";
import type { AccountRateLimitsReadResult } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-go-usage-e2e");
const USAGE_URL = "https://opencode.ai/zen/go/v1/usage";
const RESETS_AT = "2026-11-01T10:00:00.000Z";

interface UsageCase {
  readonly sent: readonly string[];
  readonly reading: AccountRateLimitsReadResult;
}

interface Report {
  passed: boolean;
  noKey?: UsageCase;
  environmentKey?: UsageCase;
  savedKey?: UsageCase;
  savedKeyRejected?: UsageCase;
  authFileKey?: UsageCase;
  authFileConsoleKey?: UsageCase;
  selfHostedAuthFileConsole?: UsageCase;
  authFileGoKeyFirst?: UsageCase;
  authFileGoKeyRefused?: UsageCase;
  inlineAuthConsole?: UsageCase;
  consoleKey?: UsageCase;
  consoleKeyRejected?: UsageCase;
  selfHostedConsole?: UsageCase;
  oauthConsole?: UsageCase;
  inlineAuth?: UsageCase;
  allRejected?: UsageCase;
  storedGoKey?: UsageCase;
  storedGoKeyAfterConsole?: UsageCase;
}

const report: Report = { passed: false };
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-go-usage-e2e-"));
const dataDirectory = join(root, "data", "opencode");
const authFile = join(dataDirectory, "auth.json");
const databaseFile = join(dataDirectory, "opencode.db");

let accepted = new Set<string>();
let sent: string[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = Object.assign(
  async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url !== USAGE_URL) throw new Error(`Unexpected request to ${url}.`);
    const headers = new Headers(init?.headers);
    const userAgent = headers.get("user-agent") ?? "";
    if (!userAgent.trim()) return Response.json({ error: "missing user-agent" }, { status: 403 });
    const key = headers.get("authorization")?.replace(/^Bearer /u, "") ?? "";
    sent.push(key);
    if (!accepted.has(key)) return Response.json({ error: "unauthorized" }, { status: 401 });
    const window = (percent: number) => ({ percent, resetsAt: RESETS_AT });
    return Response.json({ usage: { rolling: window(12), weekly: window(30), monthly: window(55) } });
  },
  { preconnect: realFetch.preconnect },
);

process.env.XDG_DATA_HOME = join(root, "data");
for (const name of ["OPENCODE_API_KEY", "OPENCODE_AUTH_CONTENT", "OPENCODE_DB"]) delete process.env[name];

interface CredentialRow {
  readonly id: string;
  readonly value: unknown;
  readonly active: number | null;
  readonly created: number;
  readonly integration?: string;
}

function writeDatabase(rows: readonly CredentialRow[]) {
  const database = new DatabaseSync(databaseFile);
  try {
    database.exec("PRAGMA journal_mode = WAL");
    database.exec(`CREATE TABLE IF NOT EXISTS credential (
      id text PRIMARY KEY, integration_id text, label text NOT NULL, value text NOT NULL,
      connector_id text, method_id text, active integer, time_created integer NOT NULL, time_updated integer NOT NULL)`);
    database.exec("DELETE FROM credential");
    const insert = database.prepare(
      "INSERT INTO credential (id, integration_id, label, value, active, time_created, time_updated) VALUES (?, ?, 'OpenCode', ?, ?, ?, ?)",
    );
    for (const row of rows)
      insert.run(
        row.id,
        row.integration ?? "opencode",
        JSON.stringify(row.value),
        row.active,
        row.created,
        row.created,
      );
  } finally {
    database.close();
  }
}

async function readUsage(savedKey: string | null, accept: readonly string[]): Promise<UsageCase> {
  accepted = new Set(accept);
  sent = [];
  const reading = await runCauseEffect(readOpenCodeGoUsage(savedKey));
  return { sent, reading };
}

const goReading = {
  limitId: "opencode",
  primary: { usedPercent: 12, windowDurationMins: 300, resetsAt: Date.parse(RESETS_AT) / 1_000 },
  secondary: { usedPercent: 55, windowDurationMins: 43_200, resetsAt: Date.parse(RESETS_AT) / 1_000 },
};

try {
  await mkdir(dataDirectory, { recursive: true });

  const none = await readUsage(null, []);
  report.noKey = none;
  assert.deepEqual(none.sent, [], "no request without a key");
  assert.equal(none.reading.rateLimits, null);

  process.env.OPENCODE_API_KEY = "fake-env";
  const env = await readUsage(null, ["fake-env"]);
  report.environmentKey = env;
  assert.deepEqual(env.sent, ["fake-env"]);
  assert.deepEqual(env.reading.rateLimits, goReading, "the environment key reads the Go quota");
  const [limit] = normalizeAccountUsage(env.reading).limits;
  assert.ok(limit);
  const [row] = planLimitRows({ limits: [limit] });
  assert.ok(row);
  assert.deepEqual(
    row.windows.map((w) => w.durationMins),
    [300, 10_080],
    "the badge shows five hours and a week",
  );
  assert.deepEqual(
    row.listedWindows.map((w) => [planLimitWindowKind(w.durationMins).kind, w.remainingPercent]),
    [
      ["fiveHour", 88],
      ["weekly", 70],
      ["monthly", 45],
    ],
    "the stricter monthly limit keeps its own label and percentage",
  );
  const [missingWeek] = planLimitRows({
    limits: [{ id: limit.id, primary: limit.primary, secondary: limit.secondary }],
  });
  const [other] = planLimitRows({ limits: [{ ...limit, id: "codex" }] });
  const [grouped] = planLimitRows({
    limits: [
      {
        id: limit.id,
        primary: limit.primary,
        secondary: limit.secondary,
        groups: [
          { name: "Weekly", models: [], primary: limit.secondary, secondary: null },
          { name: "Monthly", models: [], primary: limit.tertiary ?? null, secondary: null },
        ],
      },
    ],
  });
  assert.deepEqual(grouped?.windows, row.windows);
  assert.deepEqual(grouped?.listedWindows, row.listedWindows, "label grouped periods by duration, not slot");
  assert.deepEqual(
    missingWeek?.windows.map((w) => w.durationMins),
    [300],
  );
  assert.deepEqual(
    missingWeek?.listedWindows.map((w) => w.durationMins),
    [300, 43_200],
  );
  assert.deepEqual(
    other?.windows.map((w) => w.durationMins),
    [300, 10_080, 43_200],
  );

  const saved = await readUsage("fake-saved", ["fake-saved"]);
  report.savedKey = saved;
  assert.deepEqual(saved.sent, ["fake-saved"]);
  assert.deepEqual(saved.reading.rateLimits, goReading);
  const savedRejected = await readUsage("fake-saved", ["fake-env"]);
  report.savedKeyRejected = savedRejected;
  assert.deepEqual(savedRejected.sent, ["fake-saved"], "a rejected saved key does not fall back");
  assert.equal(savedRejected.reading.rateLimits, null);

  await writeFile(
    authFile,
    JSON.stringify({ "opencode-go": { type: "api", key: "fake-auth-file" }, anthropic: { type: "api", key: "x" } }),
  );
  const authFileKey = await readUsage(null, ["fake-auth-file"]);
  report.authFileKey = authFileKey;
  assert.deepEqual(authFileKey.sent, ["fake-auth-file"]);

  delete process.env.OPENCODE_API_KEY;
  await writeFile(authFile, JSON.stringify({ opencode: { type: "api", key: "fake-auth-console" } }));
  const authFileConsole = await readUsage(null, ["fake-auth-console"]);
  report.authFileConsoleKey = authFileConsole;
  assert.deepEqual(authFileConsole.sent, ["fake-auth-console"], "the OpenCode key of auth.json reads the Go quota");
  assert.deepEqual(authFileConsole.reading.rateLimits, goReading);

  await writeFile(
    authFile,
    JSON.stringify({
      opencode: { type: "api", key: "fake-auth-hosted", metadata: { server: "https://console.example.com" } },
    }),
  );
  const authFileHosted = await readUsage(null, ["fake-auth-hosted"]);
  report.selfHostedAuthFileConsole = authFileHosted;
  assert.deepEqual(authFileHosted.sent, [], "a self-hosted Console key of auth.json does not go to opencode.ai");

  await writeFile(
    authFile,
    JSON.stringify({
      "opencode-go": { type: "api", key: "fake-auth-file" },
      opencode: { type: "api", key: "fake-auth-console" },
    }),
  );
  const goKeyFirst = await readUsage(null, ["fake-auth-file", "fake-auth-console"]);
  report.authFileGoKeyFirst = goKeyFirst;
  assert.deepEqual(goKeyFirst.sent, ["fake-auth-file"], "the opencode-go key comes before the OpenCode key");
  const goKeyRefused = await readUsage(null, ["fake-auth-console"]);
  report.authFileGoKeyRefused = goKeyRefused;
  assert.deepEqual(
    goKeyRefused.sent,
    ["fake-auth-file", "fake-auth-console"],
    "a refused Go key tries the OpenCode key",
  );
  assert.deepEqual(goKeyRefused.reading.rateLimits, goReading);

  process.env.OPENCODE_AUTH_CONTENT = JSON.stringify({ opencode: { type: "api", key: "fake-inline-console" } });
  const inlineConsole = await readUsage(null, ["fake-inline-console"]);
  report.inlineAuthConsole = inlineConsole;
  assert.deepEqual(inlineConsole.sent, ["fake-inline-console"], "the OpenCode key of OPENCODE_AUTH_CONTENT is read");
  delete process.env.OPENCODE_AUTH_CONTENT;

  process.env.OPENCODE_API_KEY = "fake-env";
  await writeFile(
    authFile,
    JSON.stringify({ "opencode-go": { type: "api", key: "fake-auth-file" }, anthropic: { type: "api", key: "x" } }),
  );

  writeDatabase([
    { id: "old", value: { type: "key", key: "fake-console-old" }, active: null, created: 1 },
    {
      id: "console",
      value: { type: "key", key: "fake-console", metadata: { server: "https://opencode.ai/console/" } },
      active: 1,
      created: 2,
    },
    { id: "off", value: { type: "key", key: "fake-console-off" }, active: 0, created: 3 },
  ]);
  const consoleKey = await readUsage(null, ["fake-console"]);
  report.consoleKey = consoleKey;
  assert.deepEqual(consoleKey.sent, ["fake-console"], "the active Console row, not the inactive newer one");
  assert.deepEqual(consoleKey.reading.rateLimits, goReading);

  const consoleRejected = await readUsage(null, ["fake-auth-file"]);
  report.consoleKeyRejected = consoleRejected;
  assert.deepEqual(consoleRejected.sent, ["fake-console", "fake-auth-file"]);
  assert.deepEqual(consoleRejected.reading.rateLimits, goReading);

  writeDatabase([
    { id: "old", value: { type: "key", key: "fake-console-old" }, active: null, created: 1 },
    {
      id: "hosted",
      value: { type: "key", key: "fake-hosted", metadata: { server: "https://console.example.com" } },
      active: 1,
      created: 2,
    },
  ]);
  const hosted = await readUsage(null, ["fake-auth-file", "fake-hosted", "fake-console-old"]);
  report.selfHostedConsole = hosted;
  assert.deepEqual(hosted.sent, ["fake-auth-file"]);
  writeDatabase([
    {
      id: "oauth",
      value: { type: "oauth", access: "fake-oauth-access", refresh: "r", expires: 1 },
      active: 1,
      created: 2,
    },
  ]);
  const oauth = await readUsage(null, ["fake-oauth-access"]);
  report.oauthConsole = oauth;
  assert.deepEqual(oauth.sent, ["fake-oauth-access"], "the active OAuth token reads the Go quota");
  assert.deepEqual(oauth.reading.rateLimits, goReading);
  const oauthFallback = await readUsage(null, ["fake-auth-file"]);
  assert.deepEqual(
    oauthFallback.sent,
    ["fake-oauth-access", "fake-auth-file"],
    "a rejected OAuth token falls back to auth.json",
  );
  assert.deepEqual(oauthFallback.reading.rateLimits, goReading);

  writeDatabase([{ id: "console", value: { type: "key", key: "fake-console" }, active: 1, created: 2 }]);
  process.env.OPENCODE_AUTH_CONTENT = JSON.stringify({ "opencode-go": { type: "api", key: "fake-inline" } });
  const inline = await readUsage(null, ["fake-inline"]);
  report.inlineAuth = inline;
  assert.deepEqual(inline.sent, ["fake-inline"]);
  delete process.env.OPENCODE_AUTH_CONTENT;

  const rejected = await readUsage(null, []);
  report.allRejected = rejected;
  assert.deepEqual(rejected.sent, ["fake-console", "fake-auth-file"]);
  assert.equal(rejected.reading.rateLimits, null, "rejected keys give no reading");

  delete process.env.OPENCODE_API_KEY;
  await writeFile(authFile, JSON.stringify({}));
  const storedGoRow = {
    id: "go",
    value: { type: "key", key: "fake-go-stored" },
    active: 1,
    created: 3,
    integration: "opencode-go",
  };
  writeDatabase([storedGoRow]);
  const storedGo = await readUsage(null, ["fake-go-stored"]);
  report.storedGoKey = storedGo;
  assert.deepEqual(storedGo.sent, ["fake-go-stored"], "the opencode-go row of OpenCode 2 reads the Go quota");
  assert.deepEqual(storedGo.reading.rateLimits, goReading);

  writeDatabase([{ id: "console", value: { type: "key", key: "fake-console" }, active: 1, created: 2 }, storedGoRow]);
  const storedGoAfterConsole = await readUsage(null, ["fake-go-stored"]);
  report.storedGoKeyAfterConsole = storedGoAfterConsole;
  assert.deepEqual(
    storedGoAfterConsole.sent,
    ["fake-console", "fake-go-stored"],
    "a refused Console key tries the stored opencode-go key",
  );
  assert.deepEqual(storedGoAfterConsole.reading.rateLimits, goReading);

  report.passed = true;
} finally {
  globalThis.fetch = realFetch;
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
