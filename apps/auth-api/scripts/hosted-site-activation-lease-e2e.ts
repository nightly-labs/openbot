import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Effect, Fiber } from "effect";
import { getPlatformProxy } from "wrangler";
import { HOSTED_SITE_LIMITS, HostedSiteInputError } from "../src/server/hosted-site-contract";
import type { HostedSiteFailure } from "../src/server/hosted-site-effects";
import { HostedSiteService } from "../src/server/hosted-site-service";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT_DIR = join(ROOT, ".openbot-build", "hosted-site-activation-lease");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const USER_ID = "activation-lease-user";
const START = Date.now();
const LEASE = HOSTED_SITE_LIMITS.activationClaimLeaseMs;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
const check = (name: string, passed: boolean, detail?: unknown) => {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
};

const work = await mkdtemp(join(tmpdir(), "hosted-site-activation-lease-e2e-"));
const state = join(work, "state");
const config = join(work, "wrangler.jsonc");
await writeFile(
  config,
  JSON.stringify({
    name: "hosted-site-activation-lease-e2e",
    compatibility_date: "2026-08-18",
    compatibility_flags: ["nodejs_compat"],
    d1_databases: [
      {
        binding: "DB",
        database_name: "openbot-auth-activation-lease",
        database_id: "activation-lease-e2e",
        migrations_dir: join(SOURCE, "migrations"),
      },
    ],
    r2_buckets: [{ binding: "SITES", bucket_name: "activation-lease-sites" }],
  }),
);
await run(
  WRANGLER,
  ["d1", "migrations", "apply", "openbot-auth-activation-lease", "--local", "--persist-to", state, "-c", config],
  {
    cwd: work,
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    maxBuffer: 64 * 1024 * 1024,
  },
);
const proxy = await getPlatformProxy<{ DB: D1Database; SITES: R2Bucket }>({
  configPath: config,
  persist: { path: join(state, "v3") },
  envFiles: [],
});

interface HeldBatch {
  release: () => void;
  fail: () => void;
}

const failureCode = (error: HostedSiteFailure) =>
  error instanceof HostedSiteInputError ? error.code : `${error._tag}: ${error.message}`;

const settle = <A>(effect: Effect.Effect<A, HostedSiteFailure>) =>
  Effect.runPromise(effect.pipe(Effect.match({ onSuccess: () => "ok", onFailure: failureCode })));

try {
  const database = proxy.env.DB;
  const heldBatches: HeldBatch[] = [];
  let holdBatches = false;
  const heldDatabase: D1Database = {
    prepare: (query) => database.prepare(query),
    exec: (query) => database.exec(query),
    withSession: (constraintOrBookmark) => database.withSession(constraintOrBookmark),
    dump: () => database.dump(),
    batch: async (statements) => {
      if (holdBatches) {
        await new Promise<void>((release, reject) => {
          heldBatches.push({ release, fail: () => reject(new Error("The held batch failed.")) });
        });
      }
      return database.batch(statements);
    },
  };
  const waitForHeldBatches = async (count: number, owner: Promise<string>) => {
    let settled = false;
    void owner.then(() => {
      settled = true;
    });
    while (heldBatches.length < count && !settled) await new Promise((next) => setTimeout(next, 5));
  };

  await database
    .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(USER_ID, `e2e:${USER_ID}`, "lease@example.test", "Lease", START, START)
    .run();
  let clock = START;
  const sites = new HostedSiteService(heldDatabase, proxy.env.SITES, () => clock);
  const scope = { kind: "unlinked", userId: USER_ID } as const;

  const upload = async (siteId: string | null, html: string, uploadKey: string) => {
    const bytes = new TextEncoder().encode(html);
    const session = await Effect.runPromise(
      sites.createUpload(
        scope,
        {
          title: "Activation lease",
          description: "Activation lease site",
          framework: "vanilla",
          spaFallback: null,
          siteId,
          files: [{ path: "index.html", size: bytes.byteLength, mimeType: "text/html" }],
        },
        uploadKey,
      ),
    );
    await Effect.runPromise(
      sites.uploadFile(
        USER_ID,
        session.uploadId,
        "index.html",
        new Request("http://local/file", {
          method: "PUT",
          body: bytes,
          headers: { "Content-Length": String(bytes.byteLength), "Content-Type": "text/html" },
        }),
      ),
    );
    return session.uploadId;
  };
  const receiptStatus = async (key: string) =>
    (
      await database
        .prepare("SELECT status FROM site_operation_receipts WHERE user_id = ? AND idempotency_key = ?")
        .bind(USER_ID, key)
        .first<{ status: string }>()
    )?.status;
  const deploymentStatus = async (id: string) =>
    (await database.prepare("SELECT status FROM site_deployments WHERE id = ?").bind(id).first<{ status: string }>())
      ?.status;
  const currentDeployment = async (siteId: string) =>
    (
      await database
        .prepare("SELECT current_deployment_id FROM hosted_sites WHERE id = ?")
        .bind(siteId)
        .first<{ current_deployment_id: string }>()
    )?.current_deployment_id;

  const published = await Effect.runPromise(
    sites.activate(USER_ID, await upload(null, "<h1>v1</h1>", "publish-1"), "activate-1"),
  );
  const siteId = published.id;

  clock = START + 60_000;
  const stoppedUpload = await upload(siteId, "<h1>v2</h1>", "replace-2");
  holdBatches = true;
  const stopped = Effect.runFork(sites.activate(USER_ID, stoppedUpload, "activate-2"));
  await waitForHeldBatches(1, Effect.runPromise(Fiber.await(stopped).pipe(Effect.as("stopped"))));
  await Effect.runPromise(Fiber.interrupt(stopped));
  for (const batch of heldBatches.splice(0)) batch.fail();
  holdBatches = false;
  const stoppedReceipt = await receiptStatus("activate-2");
  check("a stopped activation leaves its receipt pending", stoppedReceipt === "pending", stoppedReceipt);

  clock = START + 60_000 + LEASE - 1_000;
  const insideLease = await settle(sites.activate(USER_ID, stoppedUpload, "activate-2"));
  check("a retry inside the lease waits", insideLease === "operation_in_progress", insideLease);

  clock = START + 60_000 + LEASE + 1_000;
  const afterLease = await settle(sites.activate(USER_ID, stoppedUpload, "activate-2"));
  const liveAfterLease = await currentDeployment(siteId);
  check("the same key works after the lease", afterLease === "ok" && liveAfterLease === stoppedUpload, {
    afterLease,
    liveAfterLease,
  });
  const completedReceipt = await receiptStatus("activate-2");
  check("the receipt is completed", completedReceipt === "completed", completedReceipt);

  const replay = await settle(sites.activate(USER_ID, stoppedUpload, "activate-2"));
  check("a completed receipt replays its answer", replay === "ok", replay);

  const conflict = await settle(sites.activate(USER_ID, stoppedUpload, "activate-1"));
  check("a key of another deployment still conflicts", conflict === "idempotency_conflict", conflict);

  clock += 60_000;
  await database
    .prepare(
      `INSERT INTO site_operation_receipts(user_id, idempotency_key, operation, resource_id, status, claim_token,
         response_json, created_at, updated_at) VALUES (?, 'delete-stuck', 'delete', ?, 'pending', 'other', NULL, ?, ?)`,
    )
    .bind(USER_ID, siteId, clock, clock)
    .run();
  clock += LEASE + 1_000;
  const pendingDelete = await settle(sites.delete(scope, siteId, "delete-stuck"));
  check("other operations keep the upload lifetime", pendingDelete === "operation_in_progress", pendingDelete);

  clock += 60_000;
  const racedUpload = await upload(siteId, "<h1>v3</h1>", "replace-3");
  holdBatches = true;
  const formerOwner = settle(sites.activate(USER_ID, racedUpload, "activate-3"));
  await waitForHeldBatches(1, formerOwner);
  clock += LEASE + 1_000;
  const newOwner = settle(sites.activate(USER_ID, racedUpload, "activate-3"));
  await waitForHeldBatches(2, newOwner);
  holdBatches = false;
  heldBatches[0]?.fail();
  const formerOwnerResult = await formerOwner;
  const statusAfterFormerOwner = await deploymentStatus(racedUpload);
  check("a former owner does not roll back a taken claim", statusAfterFormerOwner === "activating", {
    formerOwnerResult,
    statusAfterFormerOwner,
  });
  heldBatches[1]?.release();
  const newOwnerResult = await newOwner;
  const liveAfterRace = await currentDeployment(siteId);
  check("the new owner activates the site", newOwnerResult === "ok" && liveAfterRace === racedUpload, {
    newOwnerResult,
    liveAfterRace,
  });

  heldBatches.splice(0);
  clock += 60_000;
  const keptUpload = await upload(siteId, "<h1>v4</h1>", "replace-4");
  holdBatches = true;
  const blockedOwner = settle(sites.activate(USER_ID, keptUpload, "activate-4"));
  await waitForHeldBatches(1, blockedOwner);
  clock += LEASE + 1_000;
  const failingOwner = settle(sites.activate(USER_ID, keptUpload, "activate-4"));
  await waitForHeldBatches(2, failingOwner);
  holdBatches = false;
  heldBatches[1]?.fail();
  const failingOwnerResult = await failingOwner;
  heldBatches[0]?.release();
  const blockedOwnerResult = await blockedOwner;
  const statusAfterBlockedOwner = await deploymentStatus(keptUpload);
  check(
    "a former owner keeps the upload of a taken claim",
    blockedOwnerResult === "operation_in_progress" && statusAfterBlockedOwner === "uploading",
    { failingOwnerResult, blockedOwnerResult, statusAfterBlockedOwner },
  );
  const keptRetry = await settle(sites.activate(USER_ID, keptUpload, "activate-4"));
  const liveAfterKept = await currentDeployment(siteId);
  check("the kept upload activates on the next retry", keptRetry === "ok" && liveAfterKept === keptUpload, {
    keptRetry,
    liveAfterKept,
  });
} finally {
  await proxy.dispose();
  await rm(work, { recursive: true, force: true });
}

const passed = checks.length > 0 && checks.every((item) => item.passed);
await mkdir(OUT_DIR, { recursive: true });
await writeFile(
  join(OUT_DIR, "report.json"),
  `${JSON.stringify({ generatedAt: new Date().toISOString(), passed, checks }, null, 2)}\n`,
);
for (const item of checks) console.log(`${item.passed ? "PASS" : "FAIL"} ${item.name}`);
if (!passed) process.exit(1);
