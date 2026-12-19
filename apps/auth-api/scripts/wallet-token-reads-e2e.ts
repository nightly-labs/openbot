import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ProbeOptions, ProbeRequest, ProbeSession } from "./wallet-token-reads-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "wallet-token-reads");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "wallet-token-reads-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const DAY_MS = 86_400_000;
const STALE_LIMIT_MS = 31_000;
const START = Date.now();
const OWNER = "u-owner";
const TOKEN_USER = "u-token";
const WALLET_USERS = ["u-wallet-off", "u-wallet-on"] as const;
const HOSTS = ["h-a", "h-b", "h-c", "h-d"] as const;
const TOKENS = [
  "hash-off-live",
  "hash-off-revoked",
  "hash-on-live",
  "hash-on-revoked",
  "hash-lag-live",
  "hash-lag-revoked",
  "hash-object-live",
  "hash-object-dead",
] as const;
const DIRECTORY_TOKENS = ["hash-object-live", "hash-object-dead"] as const;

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

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
let clock = START;
const tick = () => {
  clock += 10;
  return clock;
};

function seedSql(): string {
  const users = [OWNER, TOKEN_USER, ...WALLET_USERS, "u-welcome-off", "u-welcome-on"];
  const rows = users.map(
    (id) =>
      `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(id)}, ${quote(`email:${id}@example.test`)}, ${quote(`${id}@example.test`)}, ${quote(id)}, 1, 1);`,
  );
  for (const hostId of HOSTS)
    rows.push(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) VALUES (${quote(hostId)}, ${quote(OWNER)}, ${quote(hostId)}, ${quote(`machine-${hostId}`)}, ${quote(`key-${hostId}`)}, 1, 1, 1);`,
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${hostId}:${OWNER}`)}, ${quote(hostId)}, ${quote(OWNER)}, 'owner', 'active', 1, 1);`,
    );
  for (const userId of WALLET_USERS)
    for (const hostId of ["h-a", "h-b"])
      rows.push(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES (${quote(`${hostId}:${userId}`)}, ${quote(hostId)}, ${quote(userId)}, 'member', 'active', 1, 1);`,
      );
  for (const tokenHash of TOKENS)
    rows.push(
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at) VALUES (${quote(`s-${tokenHash}`)}, ${quote(TOKEN_USER)}, ${quote(tokenHash)}, ${START + DAY_MS}, 1, 1, NULL);`,
    );
  for (const tokenHash of DIRECTORY_TOKENS)
    rows.push(
      `INSERT INTO session_token_directory(token_hash, user_id, kind, session_id, created_at) VALUES (${quote(tokenHash)}, ${quote(TOKEN_USER)}, 'auth', ${quote(`s-${tokenHash}`)}, 1);`,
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
      name: "wallet-token-reads",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "wallet-token-reads", migrations_dir: MIGRATIONS },
        {
          binding: "HOST_DB",
          database_name: "openbot-hosts",
          database_id: "wallet-hosts",
          migrations_dir: join(APP, "migrations-hosts"),
        },
      ],
      vars: { ...(await ticketKeys()), REMOTE_SIGNAL_URL: "wss://signal.test/v1/signal" },
    }),
  );
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
  const wrangler = (args: string[]) => run(WRANGLER, args, { cwd: work, env, maxBuffer: 64 * 1024 * 1024 });
  await wrangler(["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", config]);
  const seed = join(work, "seed.sql");
  await writeFile(seed, seedSql());
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seed]);
  await wrangler(["d1", "migrations", "apply", "openbot-hosts", "--local", "--persist-to", state, "-c", config]);
  const active = join(work, "host.sql");
  await writeFile(
    active,
    `
    UPDATE host_d1_state SET truth = 'host', reverse = 1 WHERE id = 1;
    INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at)
    VALUES ('h-current', 'u-wallet-on', 'New host', 1, 1);
    INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
    VALUES ('current', 'h-current', 'u-wallet-on', 'owner', 'active', 1, 1);
  `,
  );
  await wrangler(["d1", "execute", "openbot-hosts", "--local", "--persist-to", state, "-c", config, "--file", active]);
  return unstable_dev(ENTRY, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

type Probe = (options: ProbeOptions, request: ProbeRequest) => Promise<ProbeResult>;

function caller(worker: Unstable_DevWorker): Probe {
  return async (options, request) => {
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

const reads = (pattern: RegExp, session?: string) => (result: ProbeResult) =>
  result.d1.filter((call) => pattern.test(call.sql) && (session === undefined || call.session === session));
const walletReads = reads(/FROM remote_hosts h JOIN remote_memberships m/u);
const currencyReads = reads(/SELECT currency FROM billing_subscriptions/u);
const ownerReads = reads(/FROM auth_sessions WHERE token_hash IN/u);
const liveFilterReads = reads(/FROM auth_sessions WHERE token_hash IN .* AND revoked_at IS NULL AND expires_at > \?$/u);
const emailReads = reads(/^SELECT lower\(email\) AS email FROM users WHERE id = \?1$/u);
const serverOwnerReads = reads(/^SELECT owner_user_id FROM remote_hosts WHERE host_id = \?1$/u);
const sessionsOf = (calls: D1Call[]) => calls.map((call) => call.session);
const servers = (result: ProbeResult): string[] =>
  Array.isArray(result.value) ? result.value.filter((value): value is string => typeof value === "string") : [];

const wallet = (serverWallets: "on" | "off", now = tick()): ProbeOptions => ({
  serverWallets,
  tokenOwners: "off",
  now,
});
const tokens = (tokenOwners: "on" | "off", laggingReplica = false): ProbeOptions => ({
  serverWallets: "off",
  tokenOwners,
  laggingReplica,
  now: tick(),
});
const session = (tokenHash: string): ProbeSession => ({
  hostId: "h-a",
  sessionId: `rs-${tokenHash}-${clock}`,
  userId: TOKEN_USER,
  membershipId: `h-a:${TOKEN_USER}`,
  tokenHash,
});

async function walletOffKeepsReplicaReads(probe: Probe) {
  const userId = "u-wallet-off";
  const first = await probe(wallet("off"), { op: "credits-state", userId, reads: "replica" });
  const second = await probe(wallet("off"), { op: "credits-state", userId, reads: "replica" });
  const request = await probe(wallet("off"), { op: "credits-state", userId, reads: "request" });
  check(
    "G8 off: each credits GET reads server wallets from the replica, a request read uses the primary",
    first.ok &&
      second.ok &&
      request.ok &&
      walletReads(first).length === 1 &&
      walletReads(second).length === 1 &&
      currencyReads(first).length === 1 &&
      currencyReads(second).length === 1 &&
      sessionsOf(walletReads(second)).join() === "replica" &&
      sessionsOf(currencyReads(second)).join() === "replica" &&
      sessionsOf(walletReads(request)).join() === "primary" &&
      sessionsOf(currencyReads(request)).join() === "primary",
    { first: first.value, second: walletReads(second), request: walletReads(request) },
  );
}

async function walletOnCachesAndPurges(probe: Probe) {
  const userId = "u-wallet-on";
  const first = await probe(wallet("on"), { op: "credits-state", userId, reads: "replica" });
  const second = await probe(wallet("on"), { op: "credits-state", userId, reads: "replica" });
  check(
    "G8 on: a repeat credits GET in 30 s reads no server wallets from D1",
    first.ok &&
      second.ok &&
      walletReads(first).length === 1 &&
      walletReads(second).length === 0 &&
      currencyReads(first).length === 1 &&
      currencyReads(second).length === 0 &&
      JSON.stringify(first.value) === JSON.stringify(second.value),
    { first: first.value, second: second.value, d1: walletReads(second) },
  );

  await probe(wallet("on"), { op: "add-member-quietly", hostId: "h-c", userId });
  for (const reads of ["replica", "request"] as const) {
    const live = await probe({ ...wallet("on"), hostPrimary: true }, { op: "credits-state", userId, reads });
    check(
      `the ${reads} wallet read uses the host primary when a cached membership is stale`,
      live.ok && sessionsOf(walletReads(live)).join() === "primary" && servers(live).join() === "h-current:owner",
      { servers: live.value, reads: walletReads(live) },
    );
  }
  const stale = await probe(wallet("on"), { op: "credits-state", userId, reads: "replica" });
  const expired = await probe(wallet("on", clock + STALE_LIMIT_MS), { op: "credits-state", userId, reads: "replica" });
  clock += STALE_LIMIT_MS;
  check(
    "G8 on: a change that this Worker does not purge shows after the 30 s TTL",
    stale.ok &&
      expired.ok &&
      !servers(stale).includes("h-c:member") &&
      servers(expired).includes("h-c:member") &&
      walletReads(expired).length === 1,
    { stale: stale.value, expired: expired.value },
  );

  const cached = await probe(wallet("on"), { op: "credits-state", userId, reads: "replica" });
  const revoked = await probe(wallet("on"), {
    op: "revoke-member",
    actorUserId: OWNER,
    hostId: "h-a",
    membershipId: `h-a:${userId}`,
  });
  const afterRevoke = await probe(wallet("on"), { op: "credits-state", userId, reads: "replica" });
  check(
    "G8 on: a member revoke purges the cache, the next GET does not show the server",
    cached.ok &&
      walletReads(cached).length === 0 &&
      revoked.ok &&
      afterRevoke.ok &&
      walletReads(afterRevoke).length === 1 &&
      !servers(afterRevoke).includes("h-a:member"),
    { revoked, afterRevoke: afterRevoke.value },
  );

  await probe(wallet("on"), { op: "add-member-quietly", hostId: "h-d", userId });
  const request = await probe(wallet("on"), { op: "credits-state", userId, reads: "request" });
  const afterRequest = await probe(wallet("on"), { op: "credits-state", userId, reads: "replica" });
  check(
    "G8 on: a request read (after a transfer or a redeem) replaces the cached list",
    request.ok &&
      afterRequest.ok &&
      sessionsOf(walletReads(request)).join() === "primary" &&
      walletReads(afterRequest).length === 0 &&
      currencyReads(afterRequest).length === 0 &&
      servers(afterRequest).includes("h-d:member") &&
      JSON.stringify(request.value) === JSON.stringify(afterRequest.value),
    { request: request.value, afterRequest: afterRequest.value },
  );

  await probe(wallet("on"), { op: "set-license-quietly", userId, currency: "usd", status: "active" });
  const staleCurrency = await probe(wallet("on"), { op: "credits-currency", userId, reads: "replica" });
  const purged = await probe(wallet("on"), { op: "purge-locked-currency", userId });
  const afterPurge = await probe(wallet("on"), { op: "credits-currency", userId, reads: "replica" });
  const cachedUsd = await probe(wallet("on"), { op: "credits-currency", userId, reads: "replica" });
  const licenseCached = await probe(wallet("on"), { op: "license-currency", userId, reads: "replica" });
  await probe(wallet("on"), { op: "set-license-quietly", userId, currency: "pln", status: "active" });
  const licenseRequest = await probe(wallet("on"), { op: "license-currency", userId, reads: "request" });
  const licenseAfterRequest = await probe(wallet("on"), { op: "license-currency", userId, reads: "replica" });
  check(
    "G8 on: locked currency caches unlocked and locked answers across credits and license reads and refreshes on purge or request read",
    staleCurrency.ok &&
      staleCurrency.value === "eur" &&
      currencyReads(staleCurrency).length === 0 &&
      purged.ok &&
      afterPurge.ok &&
      afterPurge.value === "usd" &&
      sessionsOf(currencyReads(afterPurge)).join() === "replica" &&
      cachedUsd.ok &&
      cachedUsd.value === "usd" &&
      currencyReads(cachedUsd).length === 0 &&
      licenseCached.ok &&
      licenseCached.value === "usd" &&
      currencyReads(licenseCached).length === 0 &&
      licenseRequest.ok &&
      licenseRequest.value === "pln" &&
      sessionsOf(currencyReads(licenseRequest)).join() === "primary" &&
      licenseAfterRequest.ok &&
      licenseAfterRequest.value === "pln" &&
      currencyReads(licenseAfterRequest).length === 0,
    {
      stale: staleCurrency.value,
      afterPurge: afterPurge.value,
      afterPurgeD1: currencyReads(afterPurge),
      cachedUsdD1: currencyReads(cachedUsd),
      licenseCached: { value: licenseCached.value, d1: currencyReads(licenseCached) },
      licenseRequest: { value: licenseRequest.value, d1: currencyReads(licenseRequest) },
      licenseAfterRequest: { value: licenseAfterRequest.value, d1: currencyReads(licenseAfterRequest) },
    },
  );
}

async function tokensOffKeepOldReads(probe: Probe) {
  const live = await probe(tokens("off"), { op: "session-open", session: session("hash-off-live") });
  await probe(tokens("off"), { op: "revoke-token", tokenHash: "hash-off-revoked", at: tick() });
  const revoked = await probe(tokens("off"), { op: "session-open", session: session("hash-off-revoked") });
  const again = await probe(tokens("off"), { op: "session-open", session: session("hash-off-revoked") });
  check(
    "G9 off: owner reads use the old live filter, a revoked token reads the replica and the primary each time",
    live.ok &&
      live.value === true &&
      sessionsOf(liveFilterReads(live)).join() === "replica" &&
      revoked.ok &&
      revoked.value === false &&
      sessionsOf(liveFilterReads(revoked)).join() === "replica,primary" &&
      again.ok &&
      again.value === false &&
      sessionsOf(liveFilterReads(again)).join() === "replica,primary",
    { live: ownerReads(live), revoked: ownerReads(revoked), again: ownerReads(again) },
  );
}

async function tokensOnCutPrimaryReads(probe: Probe) {
  const live = await probe(tokens("on"), { op: "session-open", session: session("hash-on-live") });
  check(
    "G9 on: a live token reads only the replica",
    live.ok && live.value === true && sessionsOf(ownerReads(live)).join() === "replica",
    ownerReads(live),
  );

  const before = await probe(tokens("on"), { op: "session-open", session: session("hash-on-revoked") });
  await probe(tokens("on"), { op: "revoke-token", tokenHash: "hash-on-revoked", at: tick() });
  const revoked = await probe(tokens("on"), { op: "session-open", session: session("hash-on-revoked") });
  const again = await probe(tokens("on"), { op: "session-open", session: session("hash-on-revoked") });
  check(
    "G9 on: a revoked token fails at once from the replica row, then with no D1 read",
    before.ok &&
      before.value === true &&
      revoked.ok &&
      revoked.value === false &&
      sessionsOf(ownerReads(revoked)).join() === "replica" &&
      again.ok &&
      again.value === false &&
      ownerReads(again).length === 0,
    { revoked: ownerReads(revoked), again: ownerReads(again) },
  );

  const lagLive = await probe(tokens("on", true), { op: "session-open", session: session("hash-lag-live") });
  await probe(tokens("on"), { op: "revoke-token", tokenHash: "hash-lag-revoked", at: tick() });
  const lagRevoked = await probe(tokens("on", true), { op: "session-open", session: session("hash-lag-revoked") });
  check(
    "G9 on: when the replica does not have the row, the primary decides (live passes, revoked fails)",
    lagLive.ok &&
      lagLive.value === true &&
      sessionsOf(ownerReads(lagLive)).join() === "replica,primary" &&
      lagRevoked.ok &&
      lagRevoked.value === false &&
      sessionsOf(ownerReads(lagRevoked)).join() === "replica,primary",
    { lagLive: ownerReads(lagLive), lagRevoked: ownerReads(lagRevoked) },
  );

  const unknown = await probe(tokens("on"), { op: "session-open", session: session("hash-unknown") });
  const unknownAgain = await probe(tokens("on"), { op: "session-open", session: session("hash-unknown") });
  check(
    "G9 on: a token that the primary does not have fails, then with no D1 read",
    unknown.ok &&
      unknown.value === false &&
      sessionsOf(ownerReads(unknown)).join() === "replica,primary" &&
      unknownAgain.ok &&
      unknownAgain.value === false &&
      ownerReads(unknownAgain).length === 0,
    { unknown: ownerReads(unknown), unknownAgain: ownerReads(unknownAgain) },
  );

  const objectLive = await probe(tokens("on"), { op: "object-owners", hashes: ["hash-object-live"], valid: true });
  const objectDead = await probe(tokens("on"), { op: "object-owners", hashes: ["hash-object-dead"], valid: false });
  check(
    "G9 on: with the object session source, the B2 directory and the session truth answer with no auth_sessions read",
    objectLive.ok &&
      JSON.stringify(objectLive.value) === JSON.stringify({ "hash-object-live": TOKEN_USER }) &&
      ownerReads(objectLive).length === 0 &&
      objectDead.ok &&
      JSON.stringify(objectDead.value) === "{}" &&
      ownerReads(objectDead).length === 0,
    { objectLive, objectDead },
  );
}

async function ownerLookups(probe: Probe) {
  const results: Record<string, ProbeResult> = {};
  for (const mode of ["off", "on"] as const) {
    const userId = `u-welcome-${mode}`;
    await probe(tokens(mode), { op: "balance", payer: { wallet: "personal", userId } });
    results[`personal-${mode}`] = await probe(tokens(mode), { op: "balance", payer: { wallet: "personal", userId } });
    results[`server-${mode}`] = await probe(tokens(mode), {
      op: "balance",
      payer: { wallet: "server", serverId: "h-b" },
    });
  }
  const sessions = (key: string, select: (result: ProbeResult) => D1Call[]) => {
    const result = results[key];
    return result?.ok ? sessionsOf(select(result)).join() : `failed:${result?.code}`;
  };
  const seen = {
    personalOff: sessions("personal-off", emailReads),
    personalOn: sessions("personal-on", emailReads),
    serverOff: sessions("server-off", serverOwnerReads),
    serverOn: sessions("server-on", serverOwnerReads),
  };
  check(
    "G50/G51: welcome email and server owner reads use the primary when off and the replica when on",
    seen.personalOff === "primary" &&
      seen.personalOn === "replica" &&
      seen.serverOff === "primary" &&
      seen.serverOn === "replica",
    seen,
  );
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const worker = await startProbe();
let failure: unknown = null;
try {
  const probe = caller(worker);
  await walletOffKeepsReplicaReads(probe);
  await walletOnCachesAndPurges(probe);
  await tokensOffKeepOldReads(probe);
  await tokensOnCutPrimaryReads(probe);
  await ownerLookups(probe);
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
