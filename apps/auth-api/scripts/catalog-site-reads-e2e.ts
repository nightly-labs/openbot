import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { DASHBOARD_ARTIFACT_DESCRIPTION } from "@openbot/contracts/artifact-links";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { CatalogFlags, ProbeOptions, ProbeRequest, SeedIds } from "./catalog-site-reads-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "catalog-site-reads");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "catalog-site-reads-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const OWNER = "catalog-owner";
const SITE = "site-probe";
const UPLOADS = ["up-off", "up-on", "up-end-off", "up-end-on", "up-gone-off", "up-gone-on", "up-race-on"] as const;
const INDEX = { path: "index.html", body: "<h1>", mimeType: "text/html" };
const SCRIPT = { path: "app.js", body: "go()", mimeType: "text/javascript" };
const MANIFEST = [INDEX, SCRIPT].map((file) => ({
  path: file.path,
  size: new TextEncoder().encode(file.body).byteLength,
  mimeType: file.mimeType,
}));

interface D1Call {
  session: string;
  sql: string;
}

interface ProbeResult {
  ok: boolean;
  value?: unknown;
  code?: string;
  flags?: CatalogFlags[];
  ids?: SeedIds;
  paths?: string[];
  d1: D1Call[];
}

const steps: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  steps.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

function seedSql(): string {
  const now = Date.now();
  const expires = now + 60 * 60 * 1000;
  const manifest = JSON.stringify(MANIFEST);
  const totalBytes = MANIFEST.reduce((sum, file) => sum + file.size, 0);
  const rows = [
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES ('report-owner', 'email:report-owner@example.test', 'report-owner@example.test', 'Report owner', 1, 1);`,
    `INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (${quote(OWNER)}, 'email:catalog-owner@example.test', 'catalog-owner@example.test', 'Catalog owner', 1, 1);`,
    `INSERT INTO hosted_sites(id, user_id, hostname, title, description, framework, status, created_at, updated_at, expires_at) VALUES (${quote(SITE)}, ${quote(OWNER)}, 'probe-site', 'Probe', 'Probe site', 'vanilla', 'active', ${now}, ${now}, ${expires});`,
  ];
  for (const label of ["report", "expired", "deleted", "blocked", "unrelated"]) {
    const status = label === "deleted" || label === "blocked" ? label : "active";
    const description = label === "unrelated" ? "Internal details" : DASHBOARD_ARTIFACT_DESCRIPTION;
    rows.push(
      `INSERT INTO hosted_sites(id, user_id, hostname, title, description, framework, status, created_at, updated_at, expires_at) VALUES (${quote(label)}, ${quote(OWNER)}, ${quote(`${label}.openbot.site`)}, 'Weekly', ${quote(description)}, 'vanilla', ${quote(status)}, ${now}, ${now}, ${label === "expired" ? now - 1 : expires});`,
    );
  }
  for (const uploadId of UPLOADS)
    rows.push(
      `INSERT INTO site_deployments(id, site_id, user_id, status, file_count, total_bytes, manifest_json, site_title, site_description, site_framework, site_spa_fallback, idempotency_key, request_hash, created_at, upload_expires_at) VALUES (${quote(uploadId)}, ${quote(SITE)}, ${quote(OWNER)}, 'uploading', ${MANIFEST.length}, ${totalBytes}, ${quote(manifest)}, 'Probe', 'Probe site', 'vanilla', 0, ${quote(uploadId)}, 'hash', ${now}, ${expires});`,
    );
  return rows.join("\n");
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
      name: "catalog-site-reads",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
      d1_databases: [
        { binding: "DB", database_name: "openbot-auth", database_id: "catalog-site-reads", migrations_dir: MIGRATIONS },
      ],
      r2_buckets: [
        { binding: "SKILLS", bucket_name: "catalog-site-reads-skills" },
        { binding: "SITES", bucket_name: "catalog-site-reads-sites" },
      ],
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

type Probe = ReturnType<typeof caller>;

const CATALOG_OFF: ProbeOptions = { catalog: "off", uploads: "off" };
const CATALOG_ON: ProbeOptions = { catalog: "on", uploads: "off" };
const UPLOADS_OFF: ProbeOptions = { catalog: "off", uploads: "off" };
const UPLOADS_ON: ProbeOptions = { catalog: "off", uploads: "on" };
const sqlOf = (calls: D1Call[]) => calls.map((call) => call.sql);
const reads = (result: ProbeResult) => result.d1.filter((call) => call.sql.startsWith("SELECT"));
const deploymentReads = (result: ProbeResult) =>
  result.d1.filter((call) => /^SELECT (\* FROM site_deployments |d\.\*, f\.size)/u.test(call.sql));
const fileReads = (result: ProbeResult) =>
  result.d1.filter((call) => call.sql.startsWith("SELECT size, mime_type FROM site_upload_files"));
const claims = (result: ProbeResult) =>
  result.d1.filter((call) => call.sql.startsWith("UPDATE site_deployments SET in_flight_uploads = CASE"));
const releases = (result: ProbeResult) =>
  result.d1.filter((call) => call.sql.startsWith("UPDATE site_deployments SET in_flight_uploads = MAX"));
const fileRecords = (result: ProbeResult) =>
  result.d1.filter((call) => call.sql.startsWith("INSERT INTO site_upload_files"));
const flagsOf = (result: ProbeResult, id: string) => result.flags?.find((item) => item.id === id);
const skillVerified = (result: ProbeResult, skillId: string) => flagsOf(result, skillId)?.verified;
const agentFeatured = (result: ProbeResult, agentId: string) => flagsOf(result, agentId)?.featured;

function seedId(result: ProbeResult, name: keyof SeedIds): string {
  const id = result.ids?.[name];
  if (id === undefined) throw new Error(`Seed answer has no ${name}: ${JSON.stringify(result)}`);
  return id;
}

async function seed(probe: Probe) {
  const skill = await probe(CATALOG_OFF, { op: "seed-skill", name: "Catalog probe" });
  const agent = await probe(CATALOG_OFF, { op: "seed-agent", name: "Probe" });
  if (!skill.ok || !agent.ok) throw new Error(`Seed failed: ${JSON.stringify({ skill, agent })}`);
  return {
    skillId: seedId(skill, "skillId"),
    slug: seedId(skill, "slug"),
    agentId: seedId(agent, "agentId"),
  };
}

async function catalogOffKeepsReads(probe: Probe, ids: Awaited<ReturnType<typeof seed>>) {
  const requests: ProbeRequest[] = [
    { op: "skills-list" },
    { op: "skills-get", skillId: ids.skillId },
    { op: "skills-page", slug: ids.slug },
    { op: "skills-summaries", skillIds: [ids.skillId] },
    { op: "agents-list" },
    { op: "agents-listing", agentId: ids.agentId },
  ];
  for (const request of requests) {
    const first = await probe(CATALOG_OFF, request);
    const second = await probe(CATALOG_OFF, request);
    check(
      `catalog off: a repeated ${request.op} reads D1 again with the same queries`,
      first.ok &&
        second.ok &&
        reads(first).length > 0 &&
        JSON.stringify(sqlOf(first.d1)) === JSON.stringify(sqlOf(second.d1)),
      { first: sqlOf(first.d1), second: sqlOf(second.d1) },
    );
  }
}

async function catalogOnAnswersFromCache(probe: Probe, ids: Awaited<ReturnType<typeof seed>>) {
  const requests: ProbeRequest[] = [
    { op: "skills-list" },
    { op: "skills-page", slug: ids.slug },
    { op: "skills-summaries", skillIds: [ids.skillId] },
    { op: "agents-list" },
    { op: "agents-listing", agentId: ids.agentId },
  ];
  for (const request of requests) {
    const off = await probe(CATALOG_OFF, request);
    await probe(CATALOG_ON, request);
    const cached = await probe(CATALOG_ON, request);
    check(
      `catalog on: a repeated ${request.op} makes no D1 query and gives the same answer`,
      cached.ok && cached.d1.length === 0 && JSON.stringify(cached.value) === JSON.stringify(off.value),
      { cached: sqlOf(cached.d1) },
    );
  }
}

async function catalogSkillDetailStaysLive(probe: Probe, ids: Awaited<ReturnType<typeof seed>>) {
  await probe(CATALOG_ON, { op: "skills-get", skillId: ids.skillId });
  const again = await probe(CATALOG_ON, { op: "skills-get", skillId: ids.skillId });
  check(
    "catalog on: skills-get is not cached, so its bundle hash matches the content route",
    again.ok && reads(again).length > 0,
    { again: sqlOf(again.d1) },
  );
}

async function catalogUserAnswersStayLive(probe: Probe) {
  for (const op of ["skills-mine", "agents-mine"] as const) {
    await probe(CATALOG_ON, { op });
    const again = await probe(CATALOG_ON, { op });
    check(`catalog on: ${op} for the signed-in user is not cached`, again.ok && reads(again).length > 0, {
      again: sqlOf(again.d1),
    });
  }
}

async function catalogWritesPurge(probe: Probe, ids: Awaited<ReturnType<typeof seed>>) {
  await probe(CATALOG_ON, { op: "agents-list" });
  const before = await probe(CATALOG_ON, { op: "skills-list" });
  const verify = await probe(CATALOG_ON, { op: "skills-verify", skillId: ids.skillId, verified: true });
  const after = await probe(CATALOG_ON, { op: "skills-list" });
  check(
    "catalog on: a skill write purges the skill list, and the next list reads D1 and shows the change",
    verify.ok &&
      skillVerified(before, ids.skillId) === false &&
      reads(after).length > 0 &&
      skillVerified(after, ids.skillId) === true,
    { before: skillVerified(before, ids.skillId), after: skillVerified(after, ids.skillId), d1: sqlOf(after.d1) },
  );

  const settling = await probe(CATALOG_ON, { op: "skills-list" });
  check(
    "catalog on: for 30 s after a write, a list read is not stored, so a lagging replica cannot keep old rows for the TTL",
    settling.ok && reads(settling).length > 0,
    { d1: sqlOf(settling.d1) },
  );

  const agentsKept = await probe(CATALOG_ON, { op: "agents-list" });
  check("catalog on: a skill write does not purge the agent list", agentsKept.ok && agentsKept.d1.length === 0, {
    d1: sqlOf(agentsKept.d1),
  });

  const agentsBefore = await probe(CATALOG_ON, { op: "agents-list" });
  const feature = await probe(CATALOG_ON, { op: "agents-feature", agentId: ids.agentId, featured: true });
  const agentsAfter = await probe(CATALOG_ON, { op: "agents-list" });
  check(
    "catalog on: an agent write purges the agent list, and the next list reads D1 and shows the change",
    feature.ok &&
      agentFeatured(agentsBefore, ids.agentId) === false &&
      reads(agentsAfter).length > 0 &&
      agentFeatured(agentsAfter, ids.agentId) === true,
    {
      before: agentFeatured(agentsBefore, ids.agentId),
      after: agentFeatured(agentsAfter, ids.agentId),
      d1: sqlOf(agentsAfter.d1),
    },
  );
}

const upload = (uploadId: string, file: typeof INDEX): ProbeRequest => ({
  op: "upload",
  uploadId,
  path: file.path,
  body: file.body,
  mimeType: file.mimeType,
});

async function uploadedPaths(probe: Probe, uploadId: string): Promise<string[]> {
  const result = await probe(UPLOADS_OFF, { op: "uploaded-files", uploadId });
  return result.paths ?? [];
}

async function uploadReads(probe: Probe) {
  const off = await probe(UPLOADS_OFF, upload("up-off", INDEX));
  check(
    "uploads off: a new file keeps the old queries (2 deployment reads, 1 file read, claim, insert, release)",
    off.ok &&
      off.d1.length === 6 &&
      deploymentReads(off).length === 2 &&
      fileReads(off).length === 1 &&
      claims(off).length === 1 &&
      fileRecords(off).length === 1 &&
      releases(off).length === 1,
    { d1: sqlOf(off.d1) },
  );
  const on = await probe(UPLOADS_ON, upload("up-on", INDEX));
  check(
    "uploads on: a new file makes 1 read (deployment and file row together), claim, conditional insert, release",
    on.ok &&
      on.d1.length === 4 &&
      reads(on).length === 1 &&
      deploymentReads(on).length === 1 &&
      fileReads(on).length === 0 &&
      claims(on).length === 1 &&
      fileRecords(on).length === 1 &&
      releases(on).length === 1,
    { d1: sqlOf(on.d1) },
  );
  check(
    "uploads on and off: the file row is recorded",
    JSON.stringify(await uploadedPaths(probe, "up-off")) === JSON.stringify([INDEX.path]) &&
      JSON.stringify(await uploadedPaths(probe, "up-on")) === JSON.stringify([INDEX.path]),
  );

  const skipOff = await probe(UPLOADS_OFF, upload("up-off", INDEX));
  const skipOn = await probe(UPLOADS_ON, upload("up-on", INDEX));
  check(
    "an already uploaded file is skipped with no claim: 2 reads with the mode off, 1 read with the mode on",
    skipOff.ok &&
      skipOn.ok &&
      skipOff.d1.length === 2 &&
      claims(skipOff).length === 0 &&
      skipOn.d1.length === 1 &&
      claims(skipOn).length === 0,
    { off: sqlOf(skipOff.d1), on: sqlOf(skipOn.d1) },
  );
}

async function endedUploadsStop(probe: Probe) {
  for (const [options, mode] of [
    [UPLOADS_OFF, "off"],
    [UPLOADS_ON, "on"],
  ] as const) {
    const ended = `up-end-${mode}`;
    const first = await probe(options, upload(ended, INDEX));
    await probe(options, { op: "end-upload", uploadId: ended, how: "abandon" });
    const next = await probe(options, upload(ended, SCRIPT));
    check(
      `uploads ${mode}: after the upload ends, the next file request stops with upload_expired and makes no claim`,
      first.ok && !next.ok && next.code === "upload_expired" && claims(next).length === 0,
      { next: { code: next.code, d1: sqlOf(next.d1) } },
    );

    const gone = `up-gone-${mode}`;
    await probe(options, upload(gone, INDEX));
    await probe(options, { op: "end-upload", uploadId: gone, how: "delete" });
    const missing = await probe(options, upload(gone, SCRIPT));
    check(
      `uploads ${mode}: after the upload row is removed, the next file request stops with upload_not_found`,
      !missing.ok && missing.code === "upload_not_found" && claims(missing).length === 0,
      { missing: { code: missing.code, d1: sqlOf(missing.d1) } },
    );
  }

  const raced = await probe({ ...UPLOADS_ON, endUploadBeforeRecord: true }, upload("up-race-on", SCRIPT));
  check(
    "uploads on: an upload that ends after the claim gets no file row, rereads the deployment, and stops",
    !raced.ok &&
      raced.code === "upload_expired" &&
      deploymentReads(raced).length === 2 &&
      releases(raced).length === 1 &&
      (await uploadedPaths(probe, "up-race-on")).length === 0,
    { raced: { code: raced.code, d1: sqlOf(raced.d1) } },
  );
}

async function longSearchesAnswer(probe: Probe, ids: Awaited<ReturnType<typeof seed>>) {
  const description = "Long search probe keeps the marketplace answering for long search text.";
  const long = await probe(CATALOG_OFF, { op: "seed-skill", name: "Long search", description });
  if (!long.ok) throw new Error(`Seed failed: ${JSON.stringify(long)}`);
  const longId = seedId(long, "skillId");
  const queries = [
    { label: "100 ASCII characters", query: "x".repeat(100) },
    { label: "33 three-byte characters", query: "検".repeat(33) },
    { label: "100 LIKE wildcard characters", query: "%_".repeat(50) },
  ];
  for (const { label, query } of queries) {
    for (const op of ["skills-search", "agents-search"] as const) {
      const result = await probe(CATALOG_OFF, { op, query });
      check(
        `search: ${op} with ${label} answers with no D1 error and no match`,
        result.ok && result.flags?.length === 0,
        {
          code: result.code,
          flags: result.flags,
        },
      );
    }
  }
  const short = await probe(CATALOG_OFF, { op: "skills-search", query: "Catalog probe" });
  check(
    "search: a short skill search still finds only its skill",
    short.ok && JSON.stringify(short.flags?.map((item) => item.id)) === JSON.stringify([ids.skillId]),
    { code: short.code, flags: short.flags },
  );
  const agent = await probe(CATALOG_OFF, { op: "agents-search", query: "Probe" });
  check("search: a short agent search still finds its agent", agent.ok && flagsOf(agent, ids.agentId) !== undefined, {
    code: agent.code,
    flags: agent.flags,
  });
  const prefix = await probe(CATALOG_OFF, { op: "skills-search", query: `${description} More words after the match.` });
  check(
    "search: a long query finds the skill that contains its first 48 bytes",
    prefix.ok && JSON.stringify(prefix.flags?.map((item) => item.id)) === JSON.stringify([longId]),
    { code: prefix.code, flags: prefix.flags },
  );
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const worker = await startProbe();
let failure: unknown = null;
try {
  const probe = caller(worker);
  const published = await probe(UPLOADS_ON, {
    op: "publish-report",
    body: "<!doctype html><h1>Weekly report</h1><p>Approve ✓</p>",
  });
  check(
    "The Worker serves the uploaded report and withdraws its link on deletion",
    published.ok && published.value === true,
    published,
  );
  for (const [label, expected] of Object.entries({
    report: "active",
    expired: "gone",
    deleted: "gone",
    blocked: "gone",
    unrelated: "missing",
    missing: "missing",
    "bad.label": "missing",
  })) {
    const result = await probe(UPLOADS_ON, { op: "artifact", label });
    const data = result.value;
    check(
      `The public report lookup returns ${expected} for ${label} without site management data`,
      result.ok &&
        !!data &&
        typeof data === "object" &&
        "state" in data &&
        data.state === expected &&
        !("description" in data) &&
        (expected === "active"
          ? "title" in data && data.title === "Weekly" && "url" in data && data.url === "https://report.openbot.site/"
          : !("title" in data)),
      result,
    );
  }
  const ids = await seed(probe);
  await catalogOffKeepsReads(probe, ids);
  await catalogOnAnswersFromCache(probe, ids);
  await catalogSkillDetailStaysLive(probe, ids);
  await catalogUserAnswersStayLive(probe);
  await catalogWritesPurge(probe, ids);
  await uploadReads(probe);
  await endedUploadsStop(probe);
  await longSearchesAnswer(probe, ids);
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
