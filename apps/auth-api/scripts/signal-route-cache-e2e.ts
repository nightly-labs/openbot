import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { IngressRoute } from "@openbot/contracts/signal-protocol/ingress-queue";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ProbeOptions, ProbeRequest } from "./signal-route-cache-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "signal-route-cache");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "signal-route-cache-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const ENTRY_URL = "wss://signal.test/v1/signal";
const HOME_URLS: Record<string, string> = { a: "wss://signal-a.test/v1/signal", b: "wss://signal-b.test/v1/signal" };
const HOMES = Object.entries(HOME_URLS)
  .map(([id, url]) => `${id}=${url}`)
  .join(", ");
const OWNER = "owner";
const HOSTS = ["h-off", "h-on", "h-move", "h-equal-off", "h-equal-on"] as const;
const SLACK_APP = "A0SLACK";
const TELEGRAM_BOT = "7000000001";
const TELEGRAM_CHAT = "-1009000001";

interface D1Call {
  session: string;
  sql: string;
}

interface ProbeResult {
  ok: boolean;
  value?: unknown;
  code?: string;
  d1: D1Call[];
}

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const tokenOf = (hostId: string) => `token-${hostId}`;
const tokenHash = (token: string) => createHash("sha256").update(token).digest("base64url");
const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

function seedSql(): string {
  const rows = [
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(OWNER)}, 'email:owner@example.test', 'owner@example.test', 'Owner', 1, 1);`,
  ];
  for (const hostId of HOSTS)
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, ${quote(OWNER)}, ${quote(hostId)}, ${quote(tokenHash(tokenOf(hostId)))}, ${quote(`key-${hostId}`)}, 1, 1, 1);`,
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${hostId}:${OWNER}`)}, ${quote(hostId)}, ${quote(OWNER)}, 'owner', 'active', 1, 1);`,
    );
  rows.push(
    `INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at) VALUES ('T0OFF', 'h-off', ${quote(OWNER)}, ${quote(SLACK_APP)}, 'U0BOT', 1);`,
    `INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at) VALUES ('T0ON', 'h-on', ${quote(OWNER)}, ${quote(SLACK_APP)}, 'U0BOT', 1);`,
    `INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at) VALUES ('T0GONE', 'h-on', ${quote(OWNER)}, ${quote(SLACK_APP)}, 'U0BOT', 1);`,
    `INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('111', 'h-on', ${quote(OWNER)}, 1);`,
    `INSERT INTO telegram_chat_routes(bot_id, chat_id, host_id, account_id, linked_at) VALUES (${quote(TELEGRAM_BOT)}, ${quote(TELEGRAM_CHAT)}, 'h-on', ${quote(OWNER)}, 1);`,
    `INSERT INTO webhook_routes(route_id, host_id, account_id, connected_at) VALUES ('wh-on', 'h-on', ${quote(OWNER)}, 1);`,
  );
  return rows.join("\n");
}

async function ticketKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: "ticket-1" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: "ticket-1" }] }),
    REMOTE_TICKET_KEY_ID: "ticket-1",
  };
}

async function startProbe(): Promise<Unstable_DevWorker> {
  const work = join(OUT, "probe");
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "signal-route-cache",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "signal-route-cache", migrations_dir: MIGRATIONS },
      ],
      vars: { ...(await ticketKeys()), REMOTE_SIGNAL_URL: ENTRY_URL, REMOTE_SIGNAL_HOMES: HOMES },
    }),
  );
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  const wrangler = (args: string[]) => run(WRANGLER, args, { cwd: work, env, maxBuffer: 64 * 1024 * 1024 });
  await wrangler(["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", config]);
  const seed = join(work, "seed.sql");
  await writeFile(seed, seedSql());
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seed]);
  return unstable_dev(ENTRY, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

function caller(worker: Unstable_DevWorker) {
  return async (options: ProbeOptions, request: ProbeRequest): Promise<ProbeResult> => {
    const response = await worker.fetch("http://probe.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ options, request }),
    });
    const text = await response.text();
    if (!response.headers.get("content-type")?.includes("application/json"))
      throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
    return JSON.parse(text);
  };
}

const ON: ProbeOptions = { cache: "on" };
const OFF: ProbeOptions = { cache: "off" };
const routeReads = (result: ProbeResult) =>
  result.d1.filter((call) =>
    /FROM (slack_workspace_routes|discord_guild_routes|telegram_chat_routes|webhook_routes)/u.test(call.sql),
  );
const homeReads = (result: ProbeResult) =>
  result.d1.filter((call) => /SELECT (signal_home, )?ingress_signal_home FROM remote_hosts/u.test(call.sql));
const homeWrites = (result: ProbeResult) =>
  result.d1.filter((call) => call.sql.startsWith("UPDATE remote_hosts SET signal_home = ?"));
const racedReads = (result: ProbeResult) =>
  result.d1.filter((call) => call.sql === "SELECT signal_home FROM remote_hosts WHERE host_id = ? LIMIT 1");
const ingressWrites = (result: ProbeResult) =>
  result.d1.filter((call) => call.sql.startsWith("UPDATE remote_hosts SET ingress_signal_home = ?"));
const homeId = (result: ProbeResult) =>
  result.value && typeof result.value === "object" && "id" in result.value ? result.value.id : undefined;
const sqlOf = (calls: D1Call[]) => calls.map((call) => `${call.session}: ${call.sql}`);
const hostCall = (hostId: string) => ({ hostId, token: tokenOf(hostId) });

const ROUTES: Record<string, IngressRoute> = {
  slack: { platform: "slack", appId: SLACK_APP, teamId: "T0ON" },
  "slack uninstall": { platform: "slack", appId: SLACK_APP, teamId: "T0GONE" },
  discord: { platform: "discord", guildId: "111" },
  telegram: { platform: "telegram", botId: TELEGRAM_BOT, chatId: TELEGRAM_CHAT },
  webhook: { platform: "webhook", routeId: "wh-on" },
  unknown: { platform: "slack", appId: SLACK_APP, teamId: "T0NONE" },
};

async function offKeepsOldReads(probe: ReturnType<typeof caller>) {
  const route: IngressRoute = { platform: "slack", appId: SLACK_APP, teamId: "T0OFF" };
  const first = await probe(OFF, { op: "route-host", route });
  const second = await probe(OFF, { op: "route-host", route });
  check(
    "off: each route lookup reads D1",
    first.value === "h-off" &&
      second.value === "h-off" &&
      routeReads(first).length > 0 &&
      routeReads(second).length > 0,
    { first: sqlOf(first.d1), second: sqlOf(second.d1) },
  );
  const homeFirst = await probe(OFF, { op: "ingress-home", hostId: "h-off" });
  const homeSecond = await probe(OFF, { op: "ingress-home", hostId: "h-off" });
  check("off: each ingress home lookup reads D1", homeReads(homeFirst).length > 0 && homeReads(homeSecond).length > 0, {
    first: sqlOf(homeFirst.d1),
    second: sqlOf(homeSecond.d1),
  });
}

async function onAnswersRepeatsFromCache(probe: ReturnType<typeof caller>) {
  const expected: Record<string, string | null> = {
    slack: "h-on",
    "slack uninstall": "h-on",
    discord: "h-on",
    telegram: "h-on",
    webhook: "h-on",
    unknown: null,
  };
  for (const [name, route] of Object.entries(ROUTES)) {
    const first = await probe(ON, { op: "route-host", route });
    const second = await probe(ON, { op: "route-host", route });
    check(
      `on: a repeated ${name} route lookup makes 0 D1 queries`,
      first.value === expected[name] &&
        second.value === expected[name] &&
        routeReads(first).length > 0 &&
        second.d1.length === 0,
      { first: { value: first.value, d1: sqlOf(first.d1) }, second: { value: second.value, d1: sqlOf(second.d1) } },
    );
  }
  const homeFirst = await probe(ON, { op: "ingress-home", hostId: "h-on" });
  const homeSecond = await probe(ON, { op: "ingress-home", hostId: "h-on" });
  check(
    "on: a repeated ingress home lookup makes 0 D1 queries",
    homeReads(homeFirst).length > 0 && homeSecond.d1.length === 0 && homeId(homeSecond) === homeId(homeFirst),
    { first: sqlOf(homeFirst.d1), second: sqlOf(homeSecond.d1) },
  );
}

async function unlinkAndLinkPurge(probe: ReturnType<typeof caller>) {
  const unlinks: [string, ProbeRequest][] = [
    ["slack", { op: "slack-unlink", ...hostCall("h-on"), teamId: "T0ON" }],
    ["slack uninstall", { op: "slack-uninstall", appId: SLACK_APP, teamId: "T0GONE", removedAt: Date.now() }],
    ["discord", { op: "discord-unlink", ...hostCall("h-on"), guildId: "111" }],
    ["webhook", { op: "webhook-unlink", ...hostCall("h-on"), routeId: "wh-on" }],
  ];
  for (const [name, request] of unlinks) {
    const route = ROUTES[name];
    if (!route) throw new Error(`No route ${name}.`);
    const cached = await probe(ON, { op: "route-host", route });
    const unlinked = await probe(ON, request);
    const after = await probe(ON, { op: "route-host", route });
    const again = await probe(ON, { op: "route-host", route });
    check(
      `on: a ${name} unlink purges the route entry`,
      cached.value === "h-on" &&
        cached.d1.length === 0 &&
        unlinked.ok &&
        after.value === null &&
        routeReads(after).length > 0 &&
        again.value === null &&
        again.d1.length === 0,
      {
        cached: { value: cached.value, d1: sqlOf(cached.d1) },
        unlinked: { ok: unlinked.ok, code: unlinked.code },
        after: { value: after.value, d1: sqlOf(after.d1) },
        again: { value: again.value, d1: sqlOf(again.d1) },
      },
    );
  }
  const route: IngressRoute = { platform: "webhook", routeId: "wh-new" };
  const before = await probe(ON, { op: "route-host", route });
  const cachedBefore = await probe(ON, { op: "route-host", route });
  const linked = await probe(ON, { op: "webhook-register", ...hostCall("h-on"), routeId: "wh-new" });
  const after = await probe(ON, { op: "route-host", route });
  check(
    "on: a webhook link purges the cached empty answer",
    before.value === null &&
      cachedBefore.d1.length === 0 &&
      linked.ok &&
      after.value === "h-on" &&
      routeReads(after).length > 0,
    {
      before: before.value,
      cachedBefore: sqlOf(cachedBefore.d1),
      linked: { ok: linked.ok, code: linked.code },
      after: { value: after.value, d1: sqlOf(after.d1) },
    },
  );
}

async function homeMoveReplacesEntries(probe: ReturnType<typeof caller>) {
  const host = hostCall("h-move");
  const entry = await probe(ON, { op: "ingress-home", hostId: "h-move" });
  const placed = await probe(ON, { op: "host-ticket", ...host });
  const firstHome = Object.entries(HOME_URLS).find(([, url]) => url === placed.value)?.[0];
  const firstIngress = await probe(ON, { op: "ingress-tickets", ...host, routes: [], home: "place" });
  const afterFirst = await probe(ON, { op: "ingress-home", hostId: "h-move" });
  check(
    "on: an ingress home move replaces the cached ingress home",
    homeId(entry) === null &&
      firstHome !== undefined &&
      ingressWrites(firstIngress).length === 1 &&
      homeReads(firstIngress).length === 0 &&
      homeId(afterFirst) === firstHome &&
      afterFirst.d1.length === 0,
    {
      entry: entry.value,
      placed: placed.value,
      firstIngress: sqlOf(firstIngress.d1),
      afterFirst: { value: afterFirst.value, d1: sqlOf(afterFirst.d1) },
    },
  );
  const failedUrl = firstHome ? HOME_URLS[firstHome] : null;
  const moved = await probe(ON, { op: "host-ticket", ...host, failedSignalUrl: failedUrl ?? null });
  const secondHome = Object.entries(HOME_URLS).find(([, url]) => url === moved.value)?.[0];
  const secondIngress = await probe(ON, { op: "ingress-tickets", ...host, routes: [], home: "place" });
  const afterSecond = await probe(ON, { op: "ingress-home", hostId: "h-move" });
  const stored = await probe(ON, { op: "read-host", hostId: "h-move" });
  check(
    "on: a Signal home move replaces the cached Signal home, and the next ingress ticket follows it without a D1 read",
    secondHome !== undefined &&
      secondHome !== firstHome &&
      homeWrites(moved).length === 1 &&
      homeReads(secondIngress).length === 0 &&
      ingressWrites(secondIngress).length === 1 &&
      homeId(afterSecond) === secondHome &&
      afterSecond.d1.length === 0 &&
      JSON.stringify(stored.value) === JSON.stringify({ signal_home: secondHome, ingress_signal_home: secondHome }),
    {
      moved: { value: moved.value, d1: sqlOf(moved.d1) },
      secondIngress: sqlOf(secondIngress.d1),
      afterSecond: { value: afterSecond.value, d1: sqlOf(afterSecond.d1) },
      stored: stored.value,
    },
  );
  const kept = await probe(ON, { op: "ingress-tickets", ...host, routes: [], home: "place" });
  check(
    "on: an equal ingress home makes no home read and no UPDATE",
    kept.ok && homeReads(kept).length === 0 && ingressWrites(kept).length === 0,
    { kept: sqlOf(kept.d1) },
  );
}

async function staleHostRowKeepsUpdate(probe: ReturnType<typeof caller>) {
  for (const [options, hostId] of [
    [OFF, "h-equal-off"],
    [ON, "h-equal-on"],
  ] as const) {
    const host = hostCall(hostId);
    const placed = await probe(options, { op: "host-ticket", ...host });
    const stale = await probe({ ...options, staleSignalHome: null }, { op: "host-ticket", ...host });
    check(
      `${options.cache}: a host row with an old Signal home still makes its UPDATE and reads D1`,
      homeWrites(placed).length === 1 &&
        stale.value === placed.value &&
        homeWrites(stale).length === 1 &&
        racedReads(stale).length === 1,
      { placed: { value: placed.value, d1: sqlOf(placed.d1) }, stale: { value: stale.value, d1: sqlOf(stale.d1) } },
    );
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const worker = await startProbe();
let failure: unknown = null;
try {
  const probe = caller(worker);
  await offKeepsOldReads(probe);
  await onAnswersRepeatsFromCache(probe);
  await unlinkAndLinkPurge(probe);
  await homeMoveReplacesEntries(probe);
  await staleHostRowKeepsUpdate(probe);
} catch (error) {
  failure = error;
} finally {
  await worker.stop();
}
const passed = failure === null && steps.length > 0 && steps.every((step) => step.passed);
const report = {
  passed,
  ...(failure === null ? {} : { failure: failure instanceof Error ? failure.stack : String(failure) }),
  steps,
};
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const step of steps) process.stdout.write(`${step.passed ? "PASS" : "FAIL"} ${step.name}\n`);
process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
if (!passed) {
  if (failure !== null) process.stderr.write(`${String(failure)}\n`);
  process.exit(1);
}
