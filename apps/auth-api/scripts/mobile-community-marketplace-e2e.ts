import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { CommunityDraft, CommunityPage, CommunitySubmission } from "@openbot/contracts/community-marketplace";
import type {
  MarketplaceAgentPage,
  MarketplaceAgentQuery,
  MarketplaceSkillPage,
  MarketplaceSkillQuery,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { containsSecret } from "@openbot/logging";
import { communitySubmissionError, createCommunityAccount } from "@openbot/team-client/marketplace-catalog";
import { plugin } from "bun";
import { Effect } from "effect";
import { COMMUNITY_BODY_LIMIT } from "../src/server/community-marketplace";
import { ReviewRepository } from "./community-marketplace-github";
import { createFileRoute, shimRouteHandler } from "./file-route-shim";
import { sqliteD1 } from "./sqlite-d1";

const app = resolve(import.meta.dirname, "..");
const output = resolve(app, "../../.openbot-build/mobile-community-marketplace");
const apiUrl = "https://account.openbot.test";
const database = new DatabaseSync(":memory:");
const repo = new ReviewRepository();
const checks: string[] = [];
const limiter = { limit: async () => ({ success: true }) };
const bucket = { get: async () => null, put: async () => null, delete: async () => undefined };
const pending: Promise<unknown>[] = [];
const env = {
  DB: sqliteD1(database),
  SKILLS: bucket,
  AVATARS: bucket,
  SITES: bucket,
  MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
  MARKETPLACE_MUTATION_RATE_LIMITER: limiter,
  MARKETPLACE_UPLOAD_RATE_LIMITER: limiter,
  SITE_REPORT_RATE_LIMITER: limiter,
  GITHUB_TOKEN_RATE_LIMITER: limiter,
  SITE_REPORT_HASH_SECRET: randomBytes(32).toString("base64url"),
  GITHUB_APP_CLIENT_ID: "marketplace",
  GITHUB_APP_PRIVATE_KEY: generateKeyPairSync("rsa", { modulusLength: 2048 })
    .privateKey.export({ format: "pem", type: "pkcs8" })
    .toString(),
  COMMUNITY_MARKETPLACE_ENABLED: "on",
};

function session(id: string) {
  const sessionToken = randomBytes(32).toString("base64url");
  const now = Date.now();
  const name = `Mobile ${id}`;
  database
    .prepare("INSERT INTO users (id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, `email:${id}`, `${id}@example.test`, name, now, now);
  database
    .prepare(
      "INSERT INTO auth_sessions (id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id, id, createHash("sha256").update(sessionToken).digest("base64url"), now + 86_400_000, now, now);
  return { apiUrl, sessionToken, user: { id, name } };
}

type Session = ReturnType<typeof session>;
interface MobileCatalog {
  listCommunityMarketplace(apiUrl: string): Promise<CommunityPage>;
  listMarketplaceAgents(apiUrl: string, query: MarketplaceAgentQuery): Promise<MarketplaceAgentPage>;
  listMarketplaceSkills(apiUrl: string, query: MarketplaceSkillQuery): Promise<MarketplaceSkillPage>;
  myCommunitySubmissions(session: Session): Promise<CommunitySubmission[]>;
  submitToMarketplace(session: Session, draft: CommunityDraft): Promise<CommunitySubmission>;
}

let transportCalls = 0;
async function mobileFetch(input: string, init?: RequestInit) {
  transportCalls++;
  const request = new Request(input, init);
  const url = new URL(request.url);
  assert.equal(url.origin, apiUrl);
  if (request.method === "GET" && !url.pathname.endsWith("/mine")) {
    assert(!request.headers.has("authorization"));
    assert.equal(url.searchParams.get("limit"), "50");
  } else {
    assert(request.headers.get("authorization")?.startsWith("Bearer "));
  }
  const handler = shimRouteHandler(request.method, url.pathname);
  assert(handler, "Unexpected mobile marketplace route");
  const response = await handler({ request, params: {} });
  while (pending.length) await Promise.all(pending.splice(0));
  return response;
}

plugin({
  name: "mobile-community-marketplace",
  setup(build) {
    build.module("expo/fetch", () => ({ exports: { fetch: mobileFetch }, loader: "object" }));
    build.module("cloudflare:workers", () => ({
      exports: { env, waitUntil: (promise: Promise<unknown>) => pending.push(promise) },
      loader: "object",
    }));
    build.module("@tanstack/solid-router", () => ({ exports: { createFileRoute }, loader: "object" }));
  },
});

const originalFetch = globalThis.fetch;
globalThis.fetch = Object.assign(
  (input: string | URL | Request, init?: RequestInit) => repo.fetch(String(input), init ?? {}),
  { preconnect: originalFetch.preconnect },
);
try {
  const migrations = join(app, "migrations");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of (await readdir(migrations)).sort()) database.exec(await readFile(join(migrations, name), "utf8"));
  const owner = session("owner");
  const other = session("other");
  for (const path of [
    "auth/access-token",
    "marketplace/community",
    "marketplace/community/mine",
    "marketplace/agents/index",
    "skills/index",
  ]) {
    await import(join(app, `src/routes/v1/${path}.ts`));
  }
  const { communityMarketplace } = await import(join(app, "src/server/community-worker.ts"));
  const sync = () => Effect.runPromise(communityMarketplace(env).sync());
  const mobile: MobileCatalog = await import(
    join(app, "../mobile/src/features/marketplace/api/marketplace-catalog.ts")
  );
  const draft: CommunityDraft = {
    requestId: crypto.randomUUID(),
    kind: "app",
    name: "Mobile guide",
    tagline: "Read a guide",
    version: "1.0.0",
    notes: "First release",
    payload: { url: "https://example.com/guide" },
  };
  const privateDraft = { ...draft, notes: "password=private-value" };
  const blocked = { message: communitySubmissionError("submission_contains_secret") };
  await import(join(app, "src/routes/api/browser/$.ts"));
  const browserRoute = shimRouteHandler("ANY", "/api/browser/$");
  assert(browserRoute);
  const browser = createCommunityAccount(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        transportCalls++;
        const request = new Request(new URL(String(input), apiUrl), init);
        request.headers.set("Origin", apiUrl);
        return browserRoute({ request, params: {} });
      },
      { preconnect: originalFetch.preconnect },
    ),
    containsSecret,
    true,
  );
  await assert.rejects(mobile.submitToMarketplace(owner, privateDraft), blocked);
  await assert.rejects(Effect.runPromise(browser.submit(privateDraft)), blocked);
  assert.equal(transportCalls, 0);
  checks.push("Mobile and browser reject private drafts before any transport call");
  await assert.rejects(Effect.runPromise(browser.submit(draft)), { message: sourceText("error.auth.signInFirst") });
  await assert.rejects(mobile.submitToMarketplace(owner, { ...draft, notes: ".".repeat(COMMUNITY_BODY_LIMIT) }), {
    message: sourceText("error.marketplace.submissionInvalid"),
  });
  assert.equal(repo.pulls.length, 0);
  checks.push("A missing browser session and an oversized mobile submission show the correct messages");
  const first = await mobile.submitToMarketplace(owner, draft);
  assert.equal(first.status, "inReview");
  assert.deepEqual(await mobile.submitToMarketplace(owner, draft), first);
  assert.equal(repo.pulls.length, 1);
  assert.deepEqual(await mobile.myCommunitySubmissions(owner), [first]);
  assert.deepEqual(await mobile.myCommunitySubmissions(other), []);
  assert.deepEqual((await mobile.listCommunityMarketplace(apiUrl)).listings, []);
  checks.push("Authenticated submission, retry, private history and hidden pending review");

  repo.merge(first.listing.revision);
  await sync();
  assert.deepEqual((await mobile.listCommunityMarketplace(apiUrl)).listings, [first.listing]);
  const update = {
    ...draft,
    requestId: crypto.randomUUID(),
    listingId: first.listing.id,
    baseRevision: first.listing.revision,
    version: "1.1.0",
    notes: "Updated address",
    payload: { url: "https://docs.example.com/mcp" },
  };
  await assert.rejects(mobile.submitToMarketplace(other, update));
  const second = await mobile.submitToMarketplace(owner, update);
  assert.equal(repo.pulls.length, 2);
  assert.deepEqual((await mobile.listCommunityMarketplace(apiUrl)).listings, [first.listing]);
  checks.push("Only the author can update and the first version stays listed while in review");
  repo.merge(second.listing.revision);
  await sync();
  assert.deepEqual((await mobile.listCommunityMarketplace(apiUrl)).listings, [second.listing]);
  repo.verified.add(second.listing.revision);
  await sync();
  assert.equal((await mobile.listCommunityMarketplace(apiUrl)).listings[0]?.verified, true);
  const [history] = await mobile.myCommunitySubmissions(owner);
  assert.equal(history?.status, "verified");
  assert.deepEqual(
    history.versions.map((entry) => entry.version),
    ["1.1.0", "1.0.0"],
  );
  checks.push("Updated catalog, verified badge and ordered version history");
  const agent = await mobile.submitToMarketplace(owner, {
    ...draft,
    requestId: crypto.randomUUID(),
    kind: "agent",
    name: "Mobile planner",
    payload: { instructions: "Plan a trip." },
  });
  const skill = await mobile.submitToMarketplace(owner, {
    ...draft,
    requestId: crypto.randomUUID(),
    kind: "skill",
    name: "Mobile itinerary",
    payload: { instructions: "Suggest a park." },
  });
  repo.merge(agent.listing.revision);
  repo.merge(skill.listing.revision);
  repo.verified.add(agent.listing.revision);
  await sync();
  const query = { sort: "installs", limit: 50 } as const;
  const agents = () => mobile.listMarketplaceAgents(apiUrl, query);
  const skills = () => mobile.listMarketplaceSkills(apiUrl, query);
  const [planner] = (await agents()).agents;
  const [itinerary] = (await skills()).skills;
  assert(planner && itinerary);
  assert.equal(planner.id, agent.listing.id);
  assert.equal(planner.verified, true);
  assert.equal(itinerary.id, skill.listing.id);
  assert(!itinerary.verified);
  checks.push("Mobile agent and skill lists preserve review results");

  const { D1AuthRepository } = await import(join(app, "src/server/d1-auth-repository.ts"));
  database.prepare("UPDATE users SET deletion_scheduled_at = ? WHERE id = ?").run(Date.now(), owner.user.id);
  await Effect.runPromise(new D1AuthRepository(env.DB).closeAccount(owner.user.id, Date.now()));
  await sync();
  await assert.rejects(mobile.myCommunitySubmissions(owner));
  assert.deepEqual((await mobile.listCommunityMarketplace(apiUrl)).listings, []);
  assert.deepEqual((await agents()).agents, []);
  assert.deepEqual((await skills()).skills, []);
  assert.equal(repo.errors.length, 0);
  checks.push("A closed account loses access and its app, agent and skill are removed");
  await mkdir(output, { recursive: true });
  await writeFile(join(output, "report.json"), JSON.stringify({ passed: true, checks }, null, 2));
  process.stdout.write(`PASS ${checks.length} checks. Report: ${join(output, "report.json")}\n`);
} finally {
  globalThis.fetch = originalFetch;
  database.close();
}
