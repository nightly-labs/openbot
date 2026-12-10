import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import { Schema } from "effect";
import { exportPKCS8, exportSPKI, generateKeyPair, importSPKI, jwtVerify } from "jose";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ProbeAnswer, ProbeRequest } from "./github-installation-tokens-worker";

const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "github-installation-tokens-e2e");
const ENTRY = join(APP, "scripts", "github-installation-tokens-worker.ts");
const APP_ID = 7;
const OTHER_APP_ID = 8;
const CLIENT_ID = "Iv1.e2e";
const MINT_TAIL_DELAY_MS = 1500;
const MINT_HEAD_PIECE = 8;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

interface Installation {
  id: number;
  appId: number;
  account: string;
  permissions: Record<string, string>;
  repositories: number;
}

interface Access {
  installations: number[];
  push: (installation: number, index: number) => boolean;
}

const INSTALLATIONS: Installation[] = [
  {
    id: 1,
    appId: APP_ID,
    account: "org1",
    permissions: { contents: "write", administration: "write", metadata: "read" },
    repositories: 650,
  },
  {
    id: 2,
    appId: APP_ID,
    account: "org2",
    permissions: { contents: "write", pull_requests: "write", metadata: "read" },
    repositories: 1000,
  },
  { id: 3, appId: OTHER_APP_ID, account: "org3", permissions: { contents: "write" }, repositories: 10 },
  { id: 4, appId: APP_ID, account: "org4", permissions: { administration: "write" }, repositories: 10 },
];

const users = new Map<string, Access>([
  ["ghu_alice", { installations: [1, 2, 3, 4], push: (installation, index) => installation === 2 || index % 2 === 0 }],
  ["ghu_bob", { installations: [1], push: (_, index) => index === 1 }],
]);
const revoked = new Set<string>();
const pushOverrides = new Map<string, boolean>();

interface FakeStats {
  userGets: number;
  conditionalGets: number;
  notModified: number;
  listingBytes: number;
  mints: number;
  mintTailsDelayed: number;
  mintTailsWritten: number;
  mintsClosedEarly: number;
}

function emptyStats(): FakeStats {
  return {
    userGets: 0,
    conditionalGets: 0,
    notModified: 0,
    listingBytes: 0,
    mints: 0,
    mintTailsDelayed: 0,
    mintTailsWritten: 0,
    mintsClosedEarly: 0,
  };
}

interface FakeState {
  etagByPath: boolean;
  mintOrder: "github" | "reversed";
  delayMintTail: boolean;
  minted: Map<
    string,
    { installation: number; repositoryIds: readonly number[]; permissions: Readonly<Record<string, string>> }
  >;
  conditionalBy: Map<string, number>;
  stats: FakeStats;
}

const fake: FakeState = {
  etagByPath: false,
  mintOrder: "github",
  delayMintTail: false,
  minted: new Map(),
  conditionalBy: new Map(),
  stats: emptyStats(),
};

function resetStats() {
  fake.stats = emptyStats();
  fake.conditionalBy.clear();
}

const MintRequest = Schema.fromJsonString(
  Schema.Struct({
    repository_ids: Schema.optional(Schema.Array(Schema.Number)),
    permissions: Schema.Record(Schema.String, Schema.String),
  }),
);
const decodeMintRequest = Schema.decodeUnknownSync(MintRequest);
const ProbeAnswerSchema = Schema.Union([
  Schema.Struct({
    ok: Schema.Literal(true),
    installations: Schema.mutable(
      Schema.Array(
        Schema.Struct({
          installationId: Schema.Number,
          account: Schema.String,
          token: Schema.String,
          expiresAt: Schema.String,
          repositories: Schema.Array(Schema.String),
        }),
      ),
    ),
  }),
  Schema.Struct({ ok: Schema.Literal(false), status: Schema.Number, code: Schema.String }),
]);
const decodeProbeAnswer: (text: string) => ProbeAnswer = Schema.decodeUnknownSync(
  Schema.fromJsonString(ProbeAnswerSchema),
);

const { privateKey, publicKey } = await generateKeyPair("RS256", { extractable: true });
const pem = await exportPKCS8(privateKey);
const verificationKey = await importSPKI(await exportSPKI(publicKey), "RS256");

function owner(login: string) {
  const api = `https://api.github.com/users/${login}`;
  return {
    login,
    id: 1,
    node_id: "MDQ6VXNlcjE=",
    avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
    gravatar_id: "",
    url: api,
    html_url: `https://github.com/${login}`,
    followers_url: `${api}/followers`,
    following_url: `${api}/following{/other_user}`,
    gists_url: `${api}/gists{/gist_id}`,
    starred_url: `${api}/starred{/owner}{/repo}`,
    subscriptions_url: `${api}/subscriptions`,
    organizations_url: `${api}/orgs`,
    repos_url: `${api}/repos`,
    events_url: `${api}/events{/privacy}`,
    received_events_url: `${api}/received_events`,
    type: "Organization",
    site_admin: false,
  };
}

const URL_FIELDS = [
  "forks",
  "keys",
  "collaborators",
  "teams",
  "hooks",
  "issue_events",
  "events",
  "assignees",
  "branches",
  "tags",
  "blobs",
  "git_tags",
  "git_refs",
  "trees",
  "statuses",
  "languages",
  "stargazers",
  "contributors",
  "subscribers",
  "subscription",
  "commits",
  "git_commits",
  "comments",
  "issue_comment",
  "contents",
  "compare",
  "merges",
  "archive",
  "downloads",
  "issues",
  "pulls",
  "milestones",
  "notifications",
  "labels",
  "releases",
  "deployments",
];

function repositoryId(installation: number, index: number) {
  return installation * 100_000 + index;
}

function fullName(installation: Installation, index: number) {
  return `${installation.account}/repo-${index}`;
}

function canPush(token: string, installation: number, index: number): boolean {
  return pushOverrides.get(`${token}:${installation}:${index}`) ?? users.get(token)?.push(installation, index) ?? false;
}

function repository(installation: Installation, index: number, token: string | null) {
  const name = fullName(installation, index);
  const api = `https://api.github.com/repos/${name}`;
  return {
    id: repositoryId(installation.id, index),
    node_id: "R_kgDOAAAAAA",
    name: `repo-${index}`,
    full_name: name,
    private: true,
    owner: owner(installation.account),
    html_url: `https://github.com/${name}`,
    description: "A repository with a description of normal length for this test.",
    fork: false,
    url: api,
    ...Object.fromEntries(URL_FIELDS.map((field) => [`${field}_url`, `${api}/${field}{/id}`])),
    created_at: "2020-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    pushed_at: "2026-01-01T00:00:00Z",
    clone_url: `https://github.com/${name}.git`,
    ssh_url: `git@github.com:${name}.git`,
    size: 1234,
    language: "TypeScript",
    default_branch: "main",
    topics: ["a", "b"],
    visibility: "private",
    ...(token === null
      ? {}
      : {
          permissions: {
            admin: false,
            maintain: false,
            push: canPush(token, installation.id, index),
            triage: true,
            pull: true,
          },
        }),
  };
}

function send(response: ServerResponse, status: number, body: string, headers: Record<string, string> = {}) {
  response.writeHead(status, { "Content-Type": "application/json", ...headers });
  response.end(body);
}

function sendListing(
  response: ServerResponse,
  path: string,
  ifNoneMatch: string | undefined,
  token: string,
  body: string,
) {
  fake.stats.userGets += 1;
  const etag = fake.etagByPath
    ? `W/"${createHash("sha1").update(path).digest("hex")}"`
    : `W/"${createHash("sha1").update(body).digest("hex")}"`;
  if (ifNoneMatch) {
    fake.stats.conditionalGets += 1;
    fake.conditionalBy.set(token, (fake.conditionalBy.get(token) ?? 0) + 1);
  }
  if (ifNoneMatch === etag) {
    fake.stats.notModified += 1;
    response.writeHead(304, { ETag: etag });
    response.end();
    return;
  }
  fake.stats.listingBytes += Buffer.byteLength(body);
  send(response, 200, body, { ETag: etag });
}

async function appAuthorized(authorization: string | undefined): Promise<boolean> {
  const jwt = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  const verified = await jwtVerify(jwt, verificationKey, { issuer: CLIENT_ID }).catch(() => null);
  return verified !== null;
}

function mintBody(
  installation: Installation,
  token: string,
  ids: readonly number[],
  permissions: Readonly<Record<string, string>>,
) {
  const wanted = new Set(ids);
  const repositories: unknown[] = [];
  for (let index = 0; index < installation.repositories; index += 1)
    if (wanted.has(repositoryId(installation.id, index))) repositories.push(repository(installation, index, null));
  const expiresAt = new Date(Date.now() + 60 * 60_000).toISOString().replace(/\.\d+Z$/, "Z");
  const head = { token, expires_at: expiresAt };
  const rest = { permissions, repository_selection: "selected", repositories };
  return {
    expiresAt,
    text: JSON.stringify(fake.mintOrder === "github" ? { ...head, ...rest } : { ...rest, ...head }),
  };
}

async function streamMint(response: ServerResponse, text: string) {
  response.writeHead(201, { "Content-Type": "application/json" });
  let closed = false;
  response.on("close", () => {
    closed = true;
  });
  if (!fake.delayMintTail) {
    response.end(text);
    return;
  }
  const head = text.slice(0, 200);
  for (let start = 0; start < head.length; start += MINT_HEAD_PIECE) {
    response.write(head.slice(start, start + MINT_HEAD_PIECE));
    await new Promise((done) => setImmediate(done));
  }
  fake.stats.mintTailsDelayed += 1;
  await new Promise((done) => setTimeout(done, MINT_TAIL_DELAY_MS));
  if (closed || response.destroyed) {
    fake.stats.mintsClosedEarly += 1;
    return;
  }
  fake.stats.mintTailsWritten += 1;
  response.end(text.slice(head.length));
}

let mintCounter = 0;
const mintExpiry = new Map<string, string>();

const github = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", async () => {
    const url = new URL(request.url ?? "/", "http://github.test");
    const authorization = request.headers.authorization;
    const ifNoneMatch =
      typeof request.headers["if-none-match"] === "string" ? request.headers["if-none-match"] : undefined;
    if (url.pathname === "/app") {
      if (!(await appAuthorized(authorization))) return send(response, 401, "{}");
      return send(response, 200, JSON.stringify({ id: APP_ID }));
    }
    const minting = /^\/app\/installations\/(\d+)\/access_tokens$/.exec(url.pathname);
    if (minting && request.method === "POST") {
      if (!(await appAuthorized(authorization))) return send(response, 401, "{}");
      const installation = INSTALLATIONS.find((entry) => entry.id === Number(minting[1]));
      if (!installation) return send(response, 404, "{}");
      const body = decodeMintRequest(Buffer.concat(chunks).toString("utf8"));
      mintCounter += 1;
      const token = `ghs_e2e${installation.id}x${mintCounter}`;
      const ids = body.repository_ids ?? [];
      fake.stats.mints += 1;
      const minted = mintBody(installation, token, ids, body.permissions);
      fake.minted.set(token, { installation: installation.id, repositoryIds: ids, permissions: body.permissions });
      mintExpiry.set(token, minted.expiresAt);
      return streamMint(response, minted.text);
    }
    const token = authorization?.startsWith("token ") ? authorization.slice(6) : "";
    const access = users.get(token);
    if (!access || revoked.has(token)) return send(response, 401, "{}");
    const path = `${url.pathname}${url.search}`;
    if (url.pathname === "/user/installations") {
      const installations = INSTALLATIONS.filter((entry) => access.installations.includes(entry.id)).map((entry) => ({
        id: entry.id,
        app_id: entry.appId,
        account: owner(entry.account),
        events: [],
        permissions: entry.permissions,
        repository_selection: "all",
      }));
      return sendListing(
        response,
        path,
        ifNoneMatch,
        token,
        JSON.stringify({ total_count: installations.length, installations }),
      );
    }
    const listing = /^\/user\/installations\/(\d+)\/repositories$/.exec(url.pathname);
    if (listing) {
      const installation = INSTALLATIONS.find((entry) => entry.id === Number(listing[1]));
      if (!installation || !access.installations.includes(installation.id)) return send(response, 404, "{}");
      const perPage = Number(url.searchParams.get("per_page") ?? 30);
      const page = Number(url.searchParams.get("page") ?? 1);
      const repositories: unknown[] = [];
      for (let index = (page - 1) * perPage; index < Math.min(installation.repositories, page * perPage); index += 1)
        repositories.push(repository(installation, index, token));
      return sendListing(
        response,
        path,
        ifNoneMatch,
        token,
        JSON.stringify({ total_count: installation.repositories, repositories }),
      );
    }
    send(response, 404, "{}");
  });
});
await new Promise<void>((done) => github.listen(0, "127.0.0.1", done));
const address = github.address();
if (!address || typeof address === "string") throw new Error("The fake GitHub server has no port.");
const githubOrigin = `http://127.0.0.1:${address.port}`;

async function startProbe(): Promise<Unstable_DevWorker> {
  const config = join(OUT, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "github-installation-tokens-e2e",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      vars: { GITHUB_ORIGIN: githubOrigin, GITHUB_APP_CLIENT_ID: CLIENT_ID, GITHUB_APP_PRIVATE_KEY: pem },
    }),
  );
  return unstable_dev(ENTRY, {
    config,
    persistTo: join(OUT, "state"),
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

async function issue(worker: Unstable_DevWorker, request: ProbeRequest): Promise<{ answer: ProbeAnswer; ms: number }> {
  const started = performance.now();
  const response = await worker.fetch("http://probe/", { method: "POST", body: JSON.stringify(request) });
  const answer = decodeProbeAnswer(await response.text());
  return { answer, ms: Math.round(performance.now() - started) };
}

function expectedRepositories(token: string): Map<number, string[]> {
  const access = users.get(token);
  const expected = new Map<number, string[]>();
  for (const installation of INSTALLATIONS) {
    if (!access?.installations.includes(installation.id) || installation.appId !== APP_ID) continue;
    if (!Object.keys(installation.permissions).some((name) => name !== "administration")) continue;
    const names: string[] = [];
    for (let index = 0; index < Math.min(installation.repositories, 1000); index += 1)
      if (canPush(token, installation.id, index)) names.push(fullName(installation, index));
    if (names.length > 0) expected.set(installation.id, names);
  }
  return expected;
}

function checkAnswer(name: string, token: string, answer: ProbeAnswer) {
  if (!answer.ok) {
    check(name, false, answer);
    return;
  }
  const expected = expectedRepositories(token);
  const got = new Map<number, string[]>();
  for (const entry of answer.installations)
    got.set(entry.installationId, [...(got.get(entry.installationId) ?? []), ...entry.repositories]);
  const sameSets =
    expected.size === got.size &&
    [...expected].every(
      ([id, names]) => JSON.stringify([...names].sort()) === JSON.stringify([...(got.get(id) ?? [])].sort()),
    );
  const chunksFit = answer.installations.every((entry) => entry.repositories.length <= 500);
  const tokensMatch = answer.installations.every((entry) => {
    const minted = fake.minted.get(entry.token);
    return (
      minted !== undefined &&
      minted.installation === entry.installationId &&
      minted.repositoryIds.length === entry.repositories.length &&
      !("administration" in minted.permissions) &&
      mintExpiry.get(entry.token) === entry.expiresAt
    );
  });
  check(name, sameSets && chunksFit && tokensMatch, {
    installations: answer.installations.map((entry) => ({
      installationId: entry.installationId,
      repositories: entry.repositories.length,
    })),
    sameSets,
    chunksFit,
    tokensMatch,
  });
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
interface Measured extends FakeStats {
  ms: number;
}
const report: {
  baseline?: Measured;
  first?: Measured;
  second?: Measured;
  mintHead?: { ms: number; closedEarly: number; tailsWritten: number };
} = {};
const worker = await startProbe();
try {
  resetStats();
  const baseline = await issue(worker, { userToken: "ghu_alice", cache: false });
  checkAnswer("without the cache, the answer has each writable repository and no other", "ghu_alice", baseline.answer);
  check("without the cache, no request carries an ETag", fake.stats.conditionalGets === 0, { ...fake.stats });
  report.baseline = { ms: baseline.ms, ...fake.stats };

  resetStats();
  const first = await issue(worker, { userToken: "ghu_alice", cache: true });
  checkAnswer("the first call with the cache gives the same repositories", "ghu_alice", first.answer);
  report.first = { ms: first.ms, ...fake.stats };

  resetStats();
  const second = await issue(worker, { userToken: "ghu_alice", cache: true });
  checkAnswer("a revalidated call gives the same repositories", "ghu_alice", second.answer);
  check(
    "a revalidated call sends each user request to GitHub with its ETag and reads no listing body",
    fake.stats.userGets > 0 &&
      fake.stats.conditionalGets === fake.stats.userGets &&
      fake.stats.notModified === fake.stats.userGets &&
      fake.stats.listingBytes === 0,
    { ...fake.stats },
  );
  check("a revalidated call mints new tokens", fake.stats.mints === 3, { mints: fake.stats.mints });
  report.second = { ms: second.ms, ...fake.stats };

  pushOverrides.set("ghu_alice:1:0", false);
  pushOverrides.set("ghu_alice:1:1", true);
  resetStats();
  const changed = await issue(worker, { userToken: "ghu_alice", cache: true });
  checkAnswer("a permission change on GitHub shows at once", "ghu_alice", changed.answer);
  const changedRepositories = changed.answer.ok
    ? changed.answer.installations.flatMap((entry) => entry.repositories)
    : [];
  check(
    "the repository that lost push access gets no token, and the one that got it does",
    !changedRepositories.includes("org1/repo-0") && changedRepositories.includes("org1/repo-1"),
  );
  check("only the changed page sends a new body", fake.stats.notModified === fake.stats.userGets - 1, {
    ...fake.stats,
  });

  const stored = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Array(Schema.String)))(
    await (await worker.fetch("http://probe/stored")).text(),
  );
  check(
    "the cache keeps no readable repository name, account name or token",
    stored.length > 0 && stored.every((entry) => /^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/.test(entry)),
    { entries: stored.length },
  );
  fake.etagByPath = true;
  resetStats();
  const bob = await issue(worker, { userToken: "ghu_bob", cache: true });
  checkAnswer("a second user gets only the repositories of that user", "ghu_bob", bob.answer);
  check("a second user never sends the ETag of another user", (fake.conditionalBy.get("ghu_bob") ?? 0) === 0, {
    ...fake.stats,
  });
  resetStats();
  const bobAgain = await issue(worker, { userToken: "ghu_bob", cache: true });
  checkAnswer("the second user revalidates the own entries", "ghu_bob", bobAgain.answer);
  check("the second user revalidates with the own ETags", fake.stats.notModified === fake.stats.userGets, {
    ...fake.stats,
  });
  fake.etagByPath = false;

  revoked.add("ghu_alice");
  resetStats();
  const refused = await issue(worker, { userToken: "ghu_alice", cache: true });
  check(
    "a revoked GitHub sign-in is refused at once, although cached listings exist",
    !refused.answer.ok && refused.answer.status === 401 && refused.answer.code === "github_unauthorized",
    refused.answer,
  );
  check("a revoked GitHub sign-in gets no token", fake.stats.mints === 0, { ...fake.stats });
  revoked.delete("ghu_alice");

  fake.delayMintTail = true;
  resetStats();
  const head = await issue(worker, { userToken: "ghu_alice", cache: true });
  checkAnswer("tokens come from the start of a slow mint answer", "ghu_alice", head.answer);
  check(
    "the call does not wait for the repository list in the mint answer",
    head.ms < MINT_TAIL_DELAY_MS && fake.stats.mintTailsDelayed === fake.stats.mints,
    { ms: head.ms, delayMs: MINT_TAIL_DELAY_MS, mints: fake.stats.mints },
  );
  await new Promise((done) => setTimeout(done, MINT_TAIL_DELAY_MS + 200));
  report.mintHead = {
    ms: head.ms,
    closedEarly: fake.stats.mintsClosedEarly,
    tailsWritten: fake.stats.mintTailsWritten,
  };
  fake.delayMintTail = false;

  fake.mintOrder = "reversed";
  resetStats();
  const reversed = await issue(worker, { userToken: "ghu_alice", cache: true });
  checkAnswer("a mint answer in another key order is read in full", "ghu_alice", reversed.answer);
  fake.mintOrder = "github";
} finally {
  await worker.stop();
  await new Promise<void>((done) => github.close(() => done()));
}

const passed = checks.every((entry) => entry.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, ...report }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
console.log(JSON.stringify(report));
if (!passed) process.exit(1);
