import { execFileSync, spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { z } from "zod";
import { hostingCopy, MACHINE_HOSTING } from "./pool-machine";

const logger = createOpenBotLogger("pool-move-e2e");
const ROOT = resolve(import.meta.dirname, "../..");
const OUT = join(ROOT, ".openbot-build", "pool-move-e2e");
const STATE = join(OUT, "state.json");
const REPORT = join(OUT, "report.json");
const API = "https://openbot-auth-api-test.internal9671.workers.dev";
const USER_ID = "stripe-e2e-boat";
const DAY_MS = 24 * 60 * 60_000;
const MOVE_IDLE_MS = 10 * 60_000;
const ADDRESS_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/u;
const VPS_PATTERN = /^\d{1,20}$/u;
const MARKER = "/home/user/pool-move-e2e.txt";
const SECRETS_PROBE = readFileSync(join(import.meta.dirname, "pool-move-secrets.sh"), "utf8");
const USER_STATE = readFileSync(join(import.meta.dirname, "pool-move-user-state.sh"), "utf8");
const FUSE_MOUNT = "/home/user/pool-move-e2e-mount";
const LOCAL_MOUNT = "/home/user/pool-move-e2e-local";

const stateSchema = z.object({
  token: z.string(),
  serverId: z.string(),
  subscriptionId: z.string(),
  customerId: z.string(),
  from: z.string(),
  marker: z.string(),
  secrets: z.array(z.string()),
  startedAt: z.number(),
});
type State = z.infer<typeof stateSchema>;

const rowSchema = z.object({
  server_id: z.string(),
  plan: z.string(),
  operator_host: z.string().nullable(),
  observed_state: z.string(),
  desired_state: z.string(),
  move_started_at: z.number().nullable(),
  claim_redeemed_at: z.number().nullable(),
  checkout_session_id: z.string().nullable(),
});
type Row = z.infer<typeof rowSchema>;

const steps: { phase: string; step: string; pass: boolean; evidence: unknown }[] = [];

function record(phase: string, step: string, pass: boolean, evidence: unknown) {
  steps.push({ phase, step, pass, evidence });
  logger.info(`${pass ? "PASS" : "FAIL"} [${phase}] ${step}`);
  let report: { steps: typeof steps } = { steps: [] };
  try {
    report = z.object({ steps: z.array(z.any()) }).parse(JSON.parse(readFileSync(REPORT, "utf8")));
  } catch {}
  writeFileSync(REPORT, `${JSON.stringify({ steps: [...report.steps, steps.at(-1)] }, null, 2)}\n`);
}

function option(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((argument) => argument.startsWith(prefix))?.slice(prefix.length);
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

function d1<T>(sql: string, schema: z.ZodType<T>): T[] {
  const environment = { ...process.env };
  delete environment.ELECTRON_RUN_AS_NODE;
  const result = spawnSync(
    join(ROOT, "node_modules/.bin/wrangler"),
    ["d1", "execute", "openbot-auth-test", "--remote", "--env", "test", "--json", "--command", sql],
    { cwd: join(ROOT, "apps/auth-api"), encoding: "utf8", env: environment },
  );
  if (result.status !== 0) throw new Error(`D1 failed: ${result.stderr?.slice(0, 400) ?? result.status}`);
  return z
    .array(z.object({ results: z.array(z.unknown()) }))
    .parse(JSON.parse(result.stdout))
    .flatMap((entry) => entry.results)
    .map((row) => schema.parse(row));
}

async function stripe<T>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  schema: z.ZodType<T>,
  body?: Record<string, string>,
) {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!/^(sk|rk)_test_/u.test(key)) throw new Error("STRIPE_SECRET_KEY must be a test mode key.");
  const response = await fetch(`https://api.stripe.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    ...(body ? { body: new URLSearchParams(body).toString() } : {}),
  });
  if (!response.ok) throw new Error(`Stripe ${method} ${path.split("?")[0]}: ${response.status}`);
  return schema.parse(await response.json());
}

const forwarded = new Set<string>();

async function forwardStripeEvents(customerId: string | null, sinceMs: number) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (!secret.startsWith("whsec_")) throw new Error("STRIPE_WEBHOOK_SECRET is missing.");
  const events = await stripe(
    "GET",
    `/v1/events?limit=100&created[gte]=${Math.floor(sinceMs / 1000) - 60}`,
    z.object({ data: z.array(z.looseObject({ id: z.string(), type: z.string(), created: z.number() })) }),
  );
  const fresh = events.data
    .filter(
      (event) =>
        !forwarded.has(event.id) &&
        event.created * 1000 >= sinceMs - 60_000 &&
        (customerId === null || JSON.stringify(event).includes(customerId)),
    )
    .sort((a, b) => a.created - b.created);
  for (const event of fresh) {
    const payload = JSON.stringify(event);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
    const response = await fetch(`${API}/v1/stripe/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${timestamp},v1=${signature}` },
      body: payload,
    });
    if (!response.ok) throw new Error(`The test Worker refused Stripe event ${event.id}: ${response.status}`);
    forwarded.add(event.id);
    logger.info(`Forwarded ${event.type} ${event.id}.`);
  }
}

async function listen() {
  const since = Date.now();
  logger.info(`Forwarding new Stripe test events to ${API}/v1/stripe/webhook. Stop with Ctrl-C.`);
  for (;;) {
    await forwardStripeEvents(null, since).catch((error: unknown) =>
      logger.warn("Stripe events were not forwarded. The next poll tries again.", toLogValue(error)),
    );
    await delay(3_000);
  }
}

async function browser(token: string, method: "GET" | "POST", path: string, body?: unknown, headers = {}) {
  const response = await fetch(`${API}/api/browser/${path}`, {
    method,
    headers: {
      Cookie: `__Host-openbot-web=${token}`,
      ...(method === "GET" ? {} : { Origin: API, "X-OpenBot-Browser": "1", "Content-Type": "application/json" }),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: z.unknown().parse(await response.json().catch(() => null)) };
}

function row(serverId: string): Row | null {
  return (
    d1(
      `SELECT server_id, plan, operator_host, observed_state, desired_state, move_started_at, claim_redeemed_at,
              checkout_session_id FROM hosted_servers WHERE server_id = ${quote(serverId)}`,
      rowSchema,
    )[0] ?? null
  );
}

async function waitFor<T>(label: string, read: () => Promise<T | null> | T | null, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await read();
    if (value) return value;
    await delay(10_000);
  }
  throw new Error(`Timed out: ${label}`);
}

function ssh(address: string, command: string, input?: string): string {
  return execFileSync(
    "ssh",
    [
      "-o",
      "BatchMode=yes",
      "-o",
      "StrictHostKeyChecking=accept-new",
      "-o",
      "ConnectTimeout=20",
      `root@${address}`,
      command,
    ],
    { encoding: "utf8", ...(input === undefined ? {} : { input }) },
  ).trim();
}

function secrets(address: string): string[] {
  return ssh(address, "bash -s probe", SECRETS_PROBE).split("\n");
}

const lineOf = (lines: string[], name: string) => lines.find((line) => line.startsWith(`${name} `)) ?? `${name} -`;
const fieldOf = (lines: string[], name: string) => lineOf(lines, name).slice(name.length + 1);

function userState(address: string): string[] {
  return ssh(address, "bash -s probe", USER_STATE).split("\n");
}

function checkWithLocalMount(address: string): string[] {
  return ssh(
    address,
    "bash -s",
    `${hostingCopy()}
install -d -o user -g user ${LOCAL_MOUNT}
mount -t tmpfs -o size=1m tmpfs ${LOCAL_MOUNT}
trap 'umount ${LOCAL_MOUNT}; rmdir ${LOCAL_MOUNT}' EXIT
bash ${MACHINE_HOSTING}/move-from-boat.sh packages 2>/dev/null
`,
  ).split("\n");
}

function save(state: State) {
  writeFileSync(STATE, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
}

function load(): State {
  return stateSchema.parse(JSON.parse(readFileSync(STATE, "utf8")));
}

async function start() {
  const from = option("from") ?? "";
  const address = option("address") ?? "";
  if (!VPS_PATTERN.test(from) || !ADDRESS_PATTERN.test(address))
    throw new Error("start needs --from=<VPS ID> --address=<IPv4>");
  const state = process.argv.includes("--resume") ? load() : await order(from);
  if (state.from !== from) throw new Error(`The saved run started on VPS ${state.from}.`);
  const running = await waitFor(
    "the server runs on the Starter test VPS",
    async () => {
      await forwardStripeEvents(state.customerId, state.startedAt);
      const current = row(state.serverId);
      return current?.operator_host === `leaseweb:${from}` && current.observed_state === "running" ? current : null;
    },
    20 * 60_000,
  );
  record("start", "the paid Starter server runs on the VPS01 test machine", true, running);
  ssh(address, `runuser -u user -- sh -c 'printf %s ${state.marker} > ${MARKER}' && sha256sum ${MARKER} | cut -c1-64`);
  record("start", "a marker file is in the home of the server", true, { file: MARKER });
  ssh(address, `bash -s seed ${state.marker}`, SECRETS_PROBE);
  const before = secrets(address);
  record(
    "start",
    "OpenBot keeps a secret encrypted with the keyring, and test sign-ins of providers are in the home",
    lineOf(before, "record-decrypts") !== "record-decrypts -" &&
      !/ (no|failed)$/u.test(lineOf(before, "record-decrypts")) &&
      before.filter((line) => /\/(auth|\.credentials|oauth_creds)\.json [0-9a-f]{64}$/u.test(line)).length === 3,
    before,
  );
  save({ ...state, secrets: before });
  ssh(address, `bash -s seed ${state.marker}`, USER_STATE);
  const seeded = userState(address);
  record(
    "start",
    "the user runs an rclone FUSE mount that root cannot read, a program from an @reboot job, a lingering systemd user service started by hand with Restart=always, an enabled user timer, /tmp files and two caches",
    fieldOf(seeded, "linger") === "yes" &&
      fieldOf(seeded, "user-service") === "active" &&
      fieldOf(seeded, "user-timer") === "active" &&
      fieldOf(seeded, "unit-starts") === "1" &&
      fieldOf(seeded, "mount") === "fuse.rclone" &&
      fieldOf(seeded, "remote") === state.marker &&
      fieldOf(seeded, "root-reads") === "no" &&
      fieldOf(seeded, "tmp") === state.marker &&
      fieldOf(seeded, "tmp-dir") === state.marker &&
      fieldOf(seeded, "cache-kept") === state.marker &&
      fieldOf(seeded, "cache-dropped") === "present" &&
      fieldOf(seeded, "crontab") === "1" &&
      Number(fieldOf(seeded, "loop")) >= 1,
    seeded,
  );
  const checked = checkWithLocalMount(address);
  record(
    "start",
    "the check before the downtime names a mount with local data and lets the FUSE mount pass",
    checked.includes(`mount=${LOCAL_MOUNT} tmpfs`) &&
      checked.includes(`remote=${FUSE_MOUNT} fuse.rclone`) &&
      !checked.some((line) => line.startsWith(`mount=${FUSE_MOUNT}`)),
    checked.filter((line) => /^(mount|remote)=/u.test(line)),
  );
}

async function order(from: string): Promise<State> {
  const token = randomBytes(24).toString("base64url");
  const now = Date.now();
  const id = quote(USER_ID);
  const left = d1(
    `SELECT server_id FROM hosted_servers WHERE owner_user_id = ${id} AND desired_state <> 'deleted'`,
    z.object({ server_id: z.string() }),
  );
  if (left.length > 0) throw new Error(`The test account still has server ${left[0]?.server_id}. Delete it first.`);
  d1(
    [
      `INSERT OR IGNORE INTO users(id, identity_key, email, name, created_at, updated_at)
       VALUES (${id}, ${quote(`e2e:${USER_ID}`)}, ${quote(`${USER_ID}@example.com`)}, 'Pool move e2e', ${now}, ${now})`,
      `DELETE FROM billing_customers WHERE user_id = ${id}`,
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
       VALUES (${quote(crypto.randomUUID())}, ${id}, ${quote(createHash("sha256").update(token).digest("base64url"))},
         ${now + DAY_MS}, ${now}, ${now})`,
    ].join("; "),
    z.unknown(),
  );
  const customer = await stripe("POST", "/v1/customers", z.object({ id: z.string() }), {
    email: `${USER_ID}@example.com`,
    payment_method: "pm_card_visa",
    "invoice_settings[default_payment_method]": "pm_card_visa",
    "metadata[openbot_user_id]": USER_ID,
    "address[country]": "PL",
  });
  d1(
    `INSERT INTO billing_customers(user_id, stripe_customer_id, created_at, updated_at)
     VALUES (${id}, ${quote(customer.id)}, ${now}, ${now})`,
    z.unknown(),
  );
  const ordered = await browser(
    token,
    "POST",
    "v2/hosting/servers",
    { name: "Pool move e2e", plan: "starter", interval: "month", currency: "eur" },
    { "Idempotency-Key": `pool-move-e2e-${randomBytes(8).toString("hex")}` },
  );
  const serverId = z.object({ server: z.object({ serverId: z.string() }) }).parse(ordered.body).server.serverId;
  record("start", "the test Worker takes an order for a Starter server", ordered.status === 201, {
    status: ordered.status,
  });
  const session = row(serverId)?.checkout_session_id;
  if (session) await stripe("POST", `/v1/checkout/sessions/${session}/expire`, z.unknown()).catch(() => null);
  const price = await stripe(
    "GET",
    "/v1/prices?lookup_keys[]=openbot_starter_month&active=true",
    z.object({ data: z.array(z.object({ id: z.string() })) }),
  );
  const priceId = price.data[0]?.id;
  if (!priceId) throw new Error("No Starter price.");
  const subscription = await stripe("POST", "/v1/subscriptions", z.object({ id: z.string() }), {
    customer: customer.id,
    "items[0][price]": priceId,
    currency: "eur",
    "metadata[openbot_user_id]": USER_ID,
    "metadata[openbot_server_id]": serverId,
    payment_behavior: "error_if_incomplete",
  });
  const state: State = {
    token,
    serverId,
    subscriptionId: subscription.id,
    customerId: customer.id,
    from,
    marker: randomBytes(32).toString("hex"),
    secrets: [],
    startedAt: now,
  };
  save(state);
  return state;
}

async function upgrade() {
  const state = load();
  const preview = await browser(state.token, "POST", "v1/me/billing/plan/preview", {
    subscriptionId: state.subscriptionId,
    plan: "standard",
  });
  const quoteBody = z
    .object({ kind: z.string(), amountDue: z.number(), prorationDate: z.number() })
    .safeParse(preview.body).data;
  record(
    "upgrade",
    "the preview of Starter to Standard is an upgrade with an amount due",
    preview.status === 200 && quoteBody?.kind === "upgrade" && quoteBody.amountDue > 0,
    preview,
  );
  if (!quoteBody) throw new Error("No preview.");
  const changed = await browser(state.token, "POST", "v1/me/billing/plan", {
    subscriptionId: state.subscriptionId,
    plan: "standard",
    prorationDate: quoteBody.prorationDate,
  });
  const standard = await waitFor(
    "the server plan is Standard",
    async () => {
      await forwardStripeEvents(state.customerId, state.startedAt);
      const current = row(state.serverId);
      return current?.plan === "standard" ? current : null;
    },
    5 * 60_000,
  );
  record("upgrade", "the payment goes through and the server plan is Standard", changed.status === 200, {
    status: changed.status,
    row: standard,
  });
  d1(
    `UPDATE hosted_servers SET last_active_at = ${Date.now() - MOVE_IDLE_MS} WHERE server_id = ${quote(state.serverId)}`,
    z.unknown(),
  );
  record("upgrade", "the server has no use for 10 minutes, so sync may move it", true, { idleMs: MOVE_IDLE_MS });
}

async function verify() {
  const state = load();
  const to = option("to") ?? "";
  const address = option("address") ?? "";
  if (!VPS_PATTERN.test(to) || !ADDRESS_PATTERN.test(address))
    throw new Error("verify needs --to=<VPS ID> --address=<IPv4>");
  const seen = new Set<string>();
  const moved = await waitFor(
    "the server runs on the Standard test VPS",
    async () => {
      const listed = await browser(state.token, "GET", "v2/hosting/servers");
      const server = z
        .object({
          servers: z.array(
            z.object({
              serverId: z.string(),
              state: z.string(),
              movingTo: z.string().optional(),
              restoring: z.boolean().optional(),
            }),
          ),
        })
        .safeParse(listed.body)
        .data?.servers.find((entry) => entry.serverId === state.serverId);
      if (server)
        seen.add(
          `${server.state}${server.movingTo ? ` movingTo=${server.movingTo}` : ""}${server.restoring ? " restoring" : ""}`,
        );
      const current = row(state.serverId);
      return current?.operator_host === `leaseweb:${to}` &&
        current.observed_state === "running" &&
        current.move_started_at === null
        ? current
        : null;
    },
    60 * 60_000,
  );
  record(
    "verify",
    "clients saw the move steps in the server list",
    [...seen].some((entry) => entry.includes("movingTo=standard")),
    [...seen],
  );
  record("verify", "the server runs on the VPS02 test machine and the move is over", true, moved);
  const archives = d1(
    `SELECT count(*) AS n FROM hosted_server_archives WHERE server_id = ${quote(state.serverId)}`,
    z.object({ n: z.number() }),
  )[0]?.n;
  record("verify", "the move copied the server directly, with no archive in B2", archives === 0, { archives });
  const marker = ssh(address, `cat ${MARKER}`);
  const active = ssh(address, "systemctl is-active openbot.service || true");
  record("verify", "the marker file moved with the server", marker === state.marker, { file: MARKER });
  record("verify", "OpenBot runs on the new machine", active === "active", { active });
  const after = secrets(address);
  const files = (lines: string[]) => lines.filter((line) => line.startsWith("file "));
  const signIns = (lines: string[]) =>
    files(lines).filter((line) => /\/(auth|\.credentials|oauth_creds)\.json /u.test(line));
  record(
    "verify",
    "the provider sign-ins moved byte for byte",
    signIns(state.secrets).length === 3 && signIns(after).join("\n") === signIns(state.secrets).join("\n"),
    { before: signIns(state.secrets), after: signIns(after) },
  );
  record(
    "verify",
    "the encrypted stores of OpenBot (vault, keys, credentials) moved byte for byte",
    files(after).join("\n") === files(state.secrets).join("\n"),
    { before: files(state.secrets), after: files(after) },
  );
  record(
    "verify",
    "the moved keyring decrypts the secret that OpenBot encrypted before the move",
    lineOf(after, "record-decrypts") === lineOf(state.secrets, "record-decrypts") &&
      /^record-decrypts [0-9a-f]{64}$/u.test(lineOf(after, "record-decrypts")),
    { before: lineOf(state.secrets, "record-decrypts"), after: lineOf(after, "record-decrypts") },
  );
  const userAfter = await waitFor(
    "the @reboot job mounts the FUSE folder again",
    () => {
      const lines = userState(address);
      return fieldOf(lines, "mount") === "fuse.rclone" ? lines : null;
    },
    5 * 60_000,
  );
  record(
    "verify",
    "the @reboot job ran once on the new machine and mounted the FUSE folder again",
    fieldOf(userAfter, "remote") === state.marker && fieldOf(userAfter, "boots") === "2",
    userAfter,
  );
  record(
    "verify",
    "the program of the user got SIGTERM before the archive, so its last write moved",
    fieldOf(userAfter, "flushed") === "1",
    { flushed: fieldOf(userAfter, "flushed") },
  );
  record(
    "verify",
    "the program that the @reboot job started still runs after the restore service ended",
    Number(fieldOf(userAfter, "loop")) >= 1 &&
      ssh(address, "systemctl is-active openbot-pool-wait || true") !== "active",
    { loop: fieldOf(userAfter, "loop") },
  );
  record(
    "verify",
    "the /tmp file and the /tmp folder moved",
    fieldOf(userAfter, "tmp") === state.marker && fieldOf(userAfter, "tmp-dir") === state.marker,
    { tmp: fieldOf(userAfter, "tmp"), dir: fieldOf(userAfter, "tmp-dir") },
  );
  record(
    "verify",
    "the rclone cache moved and the other cache did not",
    fieldOf(userAfter, "cache-kept") === state.marker && fieldOf(userAfter, "cache-dropped") === "absent",
    { kept: fieldOf(userAfter, "cache-kept"), dropped: fieldOf(userAfter, "cache-dropped") },
  );
  record("verify", "the crontab with the @reboot line moved", fieldOf(userAfter, "crontab") === "1", {
    crontab: fieldOf(userAfter, "crontab"),
  });
  record(
    "verify",
    "linger moved, and the user service started by hand and the user timer run again on the new machine",
    fieldOf(userAfter, "linger") === "yes" &&
      fieldOf(userAfter, "user-service") === "active" &&
      fieldOf(userAfter, "user-timer") === "active" &&
      fieldOf(userAfter, "unit-starts") === "2",
    {
      linger: fieldOf(userAfter, "linger"),
      service: fieldOf(userAfter, "user-service"),
      timer: fieldOf(userAfter, "user-timer"),
      starts: fieldOf(userAfter, "unit-starts"),
    },
  );
  const report = new Map(
    fieldOf(userAfter, "report")
      .split(";")
      .flatMap((line) => {
        const match = /^([a-z_]+)=(.*)$/u.exec(line);
        return match?.[1] && match[2] !== undefined ? [[match[1], match[2].split(" ")]] : [];
      }),
  );
  const [expected, extracted] = report.get("members") ?? [];
  const [restored, listed, present = "0"] = report.get("tmp") ?? [];
  const [crontabBefore, crontabAfter] = report.get("crontab") ?? [];
  record(
    "verify",
    "the move report counts the same files outside /tmp in the archive and on the new machine, each /tmp entry, the same crontab, each @reboot job and each systemd user unit started",
    expected !== undefined &&
      Number(expected) > 0 &&
      extracted === expected &&
      Number(restored) + Number(present) === Number(listed) &&
      Number(restored) >= 2 &&
      crontabBefore !== undefined &&
      /^[0-9a-f]{64}$/u.test(crontabBefore) &&
      crontabAfter === crontabBefore &&
      (report.get("reboot_jobs") ?? []).join(" ") === "1 0" &&
      (report.get("user_units") ?? []).join(" ") === "2 0",
    Object.fromEntries(report),
  );
}

async function cleanup() {
  const { serverId, subscriptionId } = stateSchema
    .pick({ serverId: true, subscriptionId: true })
    .parse(JSON.parse(readFileSync(STATE, "utf8")));
  const canceled = await stripe("DELETE", `/v1/subscriptions/${subscriptionId}`, z.object({ status: z.string() }));
  const now = Date.now();
  d1(
    `UPDATE hosted_servers SET desired_state = 'deleted', observed_state = 'deleted', operator_host = NULL,
       move_started_at = NULL, deleted_at = ${now}, updated_at = ${now}
     WHERE server_id = ${quote(serverId)} AND owner_user_id = ${quote(USER_ID)}`,
    z.unknown(),
  );
  const left = row(serverId);
  record(
    "cleanup",
    "the test subscription is canceled and the test server is deleted",
    canceled.status === "canceled" && left?.desired_state === "deleted",
    {
      subscription: canceled.status,
      row: left,
    },
  );
  logger.info("Run leaseweb-pool.ts prepare --reinstall --env=test for the test machines before the next run.");
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const phase = process.argv[2];
  if (phase === "start") await start();
  else if (phase === "upgrade") await upgrade();
  else if (phase === "verify") await verify();
  else if (phase === "cleanup") await cleanup();
  else if (phase === "listen") await listen();
  else throw new Error("usage: pool-move-e2e.ts start|upgrade|verify|cleanup|listen ...");
  if (steps.some((step) => !step.pass)) process.exitCode = 1;
}

if (import.meta.main) {
  void main().catch((error) => {
    logger.error("The pool move e2e failed.", toLogValue(error));
    process.exitCode = 1;
  });
}
