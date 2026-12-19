import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  type CommunityDraft,
  type CommunityListing,
  decodeCommunityPage,
  decodeCommunitySubmissions,
  nextCommunityVersion,
  validCommunityUpdateVersion,
} from "@openbot/contracts/community-marketplace";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Result } from "effect";
import { AgentMarketplace } from "../src/server/agent-marketplace";
import { AgentTemplates } from "../src/server/agent-templates";
import { CommunityMarketplace, type CommunityPublication } from "../src/server/community-marketplace";
import { applyCommunityPublication } from "../src/server/community-publication";
import { syncCommunityMarketplace } from "../src/server/community-worker";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { COMMUNITY_REPOSITORY } from "../src/server/github-installation-tokens";
import { SkillMarketplace } from "../src/server/skill-marketplace";
import { createCommunityFixture } from "./community-marketplace-fixture";
import { createReviewGitHub, ReviewRepository } from "./community-marketplace-github";

const report = resolve(import.meta.dirname, "../../../.openbot-build/community-marketplace");
const checks: string[] = [];
const parent = "0".repeat(40);
const run = Effect.runPromise;

async function rejects<A, E>(effect: Effect.Effect<A, E>, code: string) {
  const result = await run(Effect.result(effect));
  assert(Result.isFailure(result) && isDynamicRecord(result.failure) && result.failure.code === code, code);
}

function app(name: string): CommunityDraft {
  return {
    requestId: crypto.randomUUID(),
    kind: "app",
    name,
    version: "1.0.0",
    tagline: "Read a guide",
    notes: "First release",
    payload: { url: "https://example.com/guide" },
  };
}

function update(listing: CommunityListing, version: string): CommunityDraft {
  return {
    ...app(listing.name),
    version,
    baseRevision: listing.revision,
    listingId: listing.id,
    notes: "New release",
  };
}

const fixture = await createCommunityFixture();
const { database, user, otherUser, bindings } = fixture;
const repository = new ReviewRepository();
const github = createReviewGitHub(repository);
const deliveries: CommunityPublication[] = [];
let interruptDelivery = false;
const marketplace = new CommunityMarketplace({
  database,
  github,
  publish: (change) =>
    Effect.gen(function* () {
      deliveries.push(change);
      yield* applyCommunityPublication(bindings, change);
      if (interruptDelivery) return yield* Effect.fail(new Error("Lost acknowledgement"));
    }),
});
const sync = () => run(marketplace.sync());
const list = async () => decodeCommunityPage(await run(marketplace.list())).listings;
const mine = async () => decodeCommunitySubmissions(await run(marketplace.mine(user.id)));
const submit = async (input: CommunityDraft) => (await run(marketplace.submit(user, input))).listing;
const agents = new AgentMarketplace(bindings);
const skills = new SkillMarketplace(bindings);

let passed = false;
try {
  const local = new CommunityMarketplace({ database, publish: () => Effect.void });
  assert.deepEqual(await run(local.mine(user.id)), []);
  await rejects(local.submit(user, app("Guide")), "community_unavailable");
  await rejects(marketplace.submit(user, { ...app("Guide"), verified: true }), "invalid_submission");
  await rejects(
    marketplace.submit(user, { ...app("Guide"), notes: "password=private-value" }),
    "submission_contains_secret",
  );
  await rejects(
    marketplace.submit(user, { ...app("Guide"), payload: { url: "https://localhost" } }),
    "invalid_submission",
  );
  assert.equal(repository.requests, 0);
  assert.deepEqual(await run(github.issue("local")), []);
  assert.deepEqual(await run(github.repositoryRoutes("local", [COMMUNITY_REPOSITORY])), []);
  checks.push("Input validation, secret detection, local write guard and repository isolation");

  const first = app("Guide [skip ci] @example");
  const original = await submit(first);
  assert.deepEqual(await submit(first), original);
  const reordered = Object.fromEntries(Object.entries(first).reverse());
  assert.deepEqual((await run(marketplace.submit(user, reordered))).listing, original);
  await rejects(marketplace.submit(user, { ...reordered, requestId: crypto.randomUUID() }), "submission_conflict");
  assert.equal(repository.pulls.length, 1);
  await rejects(marketplace.submit(user, { ...first, name: "Changed" }), "submission_conflict");
  await rejects(marketplace.submit(otherUser, update(original, "2.0.0")), "submission_not_found");
  await rejects(marketplace.submit(user, update(original, "2.0.0")), "submission_conflict");
  assert.deepEqual(await run(marketplace.mine(otherUser.id)), []);
  await sync();
  assert.deepEqual(await list(), []);
  assert.equal((await mine())[0]?.status, "inReview");
  checks.push("Owner isolation, idempotency, hidden draft and pending version lock");

  const accepted = repository.merge(original.revision);
  for (const result of ["failure", "wrongHead", "wrongRepo", "wrongBranch", "wrongTitle", "unrelated"]) {
    repository.check = result;
    await sync();
    assert.deepEqual(await list(), []);
  }
  repository.check = "success";
  repository.listings.set(original.id, parent);
  await sync();
  assert.deepEqual(await list(), []);
  repository.listings.set(original.id, accepted.blob);
  let pullReads = 0;
  repository.beforeReadPull = async () => {
    if (++pullReads === 1) await sync();
  };
  await sync();
  repository.beforeReadPull = undefined;
  assert.equal(pullReads, 1);
  assert.deepEqual(await list(), [original]);
  checks.push("Overlapping review jobs check and publish a submission once");
  repository.verified.add(original.revision);
  await sync();
  assert.equal((await list())[0]?.verified, true);
  assert.equal((await mine())[0]?.status, "verified");
  repository.verified.clear();
  await sync();
  assert.equal((await list())[0]?.verified, false);
  repository.verified.add(original.revision);
  await sync();
  checks.push("Merged content, matching validation run, exact blob, verification and revocation");

  await rejects(marketplace.submit(user, update(original, "1.0.0")), "invalid_version");
  const revision = await submit(update(original, "1.1.0"));
  repository.pull(revision.revision).state = "closed";
  await sync();
  const rejected = (await mine())[0];
  assert.equal(rejected?.status, "changesRequested");
  assert.equal(rejected.liveVersion, original.version);
  assert.equal(nextCommunityVersion(rejected), revision.version);
  assert.equal(rejected.feedback, "Please add instructions.");
  assert.equal((await list())[0]?.revision, original.revision);
  await rejects(marketplace.submit(user, update(original, "1.1.0")), "submission_conflict");
  const replacement = await submit(update(revision, "1.1.0"));
  repository.merge(replacement.revision);
  repository.check = "wrongTitle";
  await sync();
  assert.equal((await list())[0]?.revision, original.revision);
  assert.equal((await list())[0]?.verified, true);
  repository.check = "linked";
  await sync();
  assert.deepEqual(await list(), [replacement]);
  assert.deepEqual(
    (await mine())[0]?.versions.map((item) => item.version),
    ["1.1.0", "1.0.0"],
  );
  checks.push("Review feedback, stale updates, version history and no inherited verification");

  repository.loseResponse = true;
  const retry = app("Retry");
  await rejects(marketplace.submit(user, retry), "community_unavailable");
  repository.offline = false;
  const total = repository.pulls.length;
  repository.denyWriter = true;
  repository.verified.add(replacement.revision);
  await rejects(marketplace.sync(), "community_unavailable");
  assert.equal((await list())[0]?.verified, true);
  repository.verified.delete(replacement.revision);
  repository.denyWriter = false;
  await sync();
  assert.equal((await list())[0]?.verified, false);
  checks.push("A denied recovery write does not block unrelated verification or revocation");
  const retried = await submit(retry);
  assert.equal(repository.pulls.length, total);
  repository.merge(retried.revision);
  await sync();
  const page = await run(marketplace.list({ limit: 1 }));
  assert(page.nextCursor);
  const next = await run(marketplace.list({ limit: 1, cursor: page.nextCursor }));
  assert.equal(next.nextCursor, null);
  assert.deepEqual([...page.listings, ...next.listings], await list());
  await rejects(marketplace.list({ cursor: "invalid" }), "invalid_cursor");
  repository.listings.set(retried.id, parent);
  repository.verified.add(retried.revision);
  await sync();
  assert.deepEqual(await list(), [replacement]);
  const removed = (await mine()).find((item) => item.listing.id === retried.id);
  assert.equal(removed?.status, "changesRequested");
  assert.equal(removed.liveVersion, undefined);
  assert.equal(removed.removedVersion, retried.version);
  assert.equal(nextCommunityVersion(removed), "1.0.1");
  assert.equal(validCommunityUpdateVersion(retried.version, removed), false);
  await rejects(marketplace.submit(user, update(retried, retried.version)), "invalid_version");
  checks.push("Recovery after a lost response and stable public pagination");

  const changed = await submit(app("Altered"));
  repository.merge(changed.revision).head.sha = parent;
  await sync();
  assert(!(await list()).some((item) => item.id === changed.id));
  const privateFeedback = await submit(app("Feedback"));
  repository.pull(privateFeedback.revision).state = "closed";
  repository.feedback = "OpenBot: password=private-value";
  await sync();
  assert.equal((await mine()).find((item) => item.listing.id === privateFeedback.id)?.feedback, undefined);
  checks.push("Modified branches and private reviewer text cannot reach users");

  const agent = await submit({
    ...app("Travel planner"),
    kind: "agent",
    payload: { instructions: "Suggest a museum." },
  });
  const skill = await submit({
    ...app("Travel guide"),
    kind: "skill",
    payload: { instructions: "List three museums." },
  });
  repository.merge(agent.revision);
  repository.merge(skill.revision);
  interruptDelivery = true;
  await rejects(marketplace.sync(), "community_unavailable");
  interruptDelivery = false;
  repository.offline = true;
  await rejects(marketplace.sync(), "community_unavailable");
  repository.offline = false;
  await sync();
  assert.equal(deliveries.length, 4);
  const detail = await run(agents.get(agent.id));
  const guide = await run(skills.get(skill.id));
  assert.equal(detail.description, "Suggest a museum.");
  assert.equal(detail.versionId, agent.revision);
  assert.equal(guide.instructions, "List three museums.");
  assert.equal(guide.versionId, skill.revision);
  const content = await run(skills.versionContent(skill.id, skill.revision));
  assert.equal(content.httpMetadata?.cacheControl, "no-store");
  assert.equal((await run(skills.content(skill.id))).httpMetadata?.cacheControl, "no-store");
  const archive = new Uint8Array(await content.arrayBuffer());
  assert(archive.length > 0);
  assert(!(await list()).some((item) => item.kind === "skill" || item.kind === "agent"));
  assert.deepEqual(await run(agents.listMine(user.id)), []);
  assert.deepEqual(await run(skills.mine(user.id)), []);
  await rejects(agents.setVerified(agent.id, true), "agent_not_found");
  await rejects(skills.setVerified(skill.id, true), "skill_not_found");
  await rejects(
    agents.submit({ agentId: agent.id, user, snapshot: { ...detail, agentId: agent.id }, avatar: null }),
    "agent_not_found",
  );
  await rejects(skills.submit({ skillId: skill.id, user, archive, category: "other", icon: null }), "skill_not_found");
  await rejects(agents.review(agent.revision, "approved", null), "submission_not_found");
  await rejects(skills.review(skill.revision, "approve"), "submission_not_found");
  checks.push("D1 and R2 publication, retry after a lost acknowledgement and legacy mutation guards");

  repository.verified.add(agent.revision);
  repository.verified.add(skill.revision);
  await sync();
  assert.equal((await run(agents.get(agent.id))).verified, true);
  assert.equal((await run(skills.get(skill.id))).verified, true);
  repository.listings.clear();
  repository.truncated = true;
  await rejects(marketplace.sync(), "community_unavailable");
  assert.equal((await list()).length, 1);
  repository.truncated = false;
  await sync();
  assert.deepEqual(await list(), []);
  for (const stale of deliveries.filter((entry) => entry.active)) await run(applyCommunityPublication(bindings, stale));
  await rejects(agents.get(agent.id), "agent_not_found");
  await rejects(skills.get(skill.id), "skill_not_found");
  await rejects(skills.versionContent(skill.id, skill.revision), "skill_version_not_found");
  checks.push("Incomplete trees preserve listings, removals revoke downloads and stale writes cannot restore them");

  const dashboard = await submit({
    ...app("Checklist"),
    kind: "dashboard",
    payload: { markdown: "# Guide\n\n- Plan the visit" },
  });
  const theme = await submit({
    ...app("Night"),
    kind: "theme",
    payload: {
      scheme: "dark",
      colors: {
        canvas: "#111111",
        frame: "#222222",
        sidebar: "#333333",
        surface: "#444444",
        text: "#ffffff",
        textMuted: "#bbbbbb",
        border: "#555555",
        accent: "#ffffff",
        accentForeground: "#111111",
        success: "#00ff00",
        warning: "#ffaa00",
        danger: "#ff0000",
      },
    },
  });
  repository.merge(dashboard.revision);
  repository.merge(theme.revision);
  await sync();
  assert.deepEqual((await list()).map((item) => item.kind).sort(), ["dashboard", "theme"]);
  await rejects(marketplace.submit(user, app("Excess")), "submission_limit");
  assert.equal(repository.pulls.length, 10);
  checks.push("Dashboard and theme publication and daily account limit");

  const second = async (input: CommunityDraft) => (await run(marketplace.submit(otherUser, input))).listing;
  const status = async (id: string) =>
    (await run(marketplace.mine(otherUser.id))).find((entry) => entry.listing.id === id)?.status;
  const elapsed = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  for (const check of ["failure", "wrongTitle", "missing", "changedFile"]) {
    repository.check = check;
    const listing = await second(app(check));
    const pull = repository.merge(listing.revision);
    if (check === "changedFile") repository.listings.delete(listing.id);
    await sync();
    assert.equal(await status(listing.id), "inReview");
    pull.merged_at = elapsed;
    await sync();
    assert.equal(await status(listing.id), "changesRequested");
  }
  const rerun = await second(app("Validation"));
  repository.merge(rerun.revision).merged_at = elapsed;
  repository.check = "running";
  await sync();
  assert.equal(await status(rerun.id), "inReview");
  repository.check = "success";
  await sync();
  assert.equal(await status(rerun.id), "listed");
  checks.push("Failed, unrelated, missing and incomplete checks, settlement delay and successful rerun");

  const beforeLimit = repository.requests;
  await rejects(marketplace.submit(otherUser, app("Sixth app")), "listing_limit");
  assert.equal(repository.requests, beforeLimit);
  const updatedApp = await second(update(rerun, "1.0.1"));
  assert.equal(updatedApp.id, rerun.id);
  assert.equal(await status(updatedApp.id), "inReview");
  checks.push("The listing limit blocks a sixth app before GitHub access and still permits a new version");

  const split = { ...bindings, APPS_D1_MODE: "write" };
  await bindings.APPS_DB.prepare("UPDATE apps_d1_state SET truth = 'apps' WHERE id = 1").run();
  const splitService = new CommunityMarketplace({
    database,
    github,
    publish: (change) => applyCommunityPublication(split, change),
  });
  const splitAgents = new AgentMarketplace({ ...bindings, DB: bindings.APPS_DB });
  const splitSkills = new SkillMarketplace({ ...bindings, DB: bindings.APPS_DB });
  const templates = new AgentTemplates({ ...bindings, DB: bindings.APPS_DB });
  const initialSkill = await second({
    ...app("Archive reader"),
    kind: "skill",
    payload: { instructions: "Read the archive." },
  });
  const closingAgent = await second({
    ...app("Archive"),
    kind: "agent",
    payload: { instructions: "Read the archive." },
  });
  const pending = await second({ ...app("Pending"), kind: "dashboard", payload: { markdown: "# Pending" } });
  repository.merge(closingAgent.revision);
  repository.merge(initialSkill.revision);
  repository.verified.add(initialSkill.revision);
  repository.verified.add(closingAgent.revision);
  await run(splitService.sync());
  const templateAgent = await run(splitAgents.get(closingAgent.id));
  assert.equal(templateAgent.verified, true);
  assert.equal((await run(splitSkills.get(initialSkill.id))).verified, true);
  const revisedSkill = await second({
    ...update(initialSkill, "2.0.0"),
    kind: "skill",
    payload: { instructions: "Read a second archive." },
  });
  repository.merge(revisedSkill.revision);
  repository.verified.add(revisedSkill.revision);
  await run(splitService.sync());
  const pinned = await run(splitSkills.getVersion(initialSkill.id, initialSkill.revision));
  assert.equal(pinned.verified, false);
  assert.equal(pinned.instructions, "Read the archive.");
  assert.equal((await run(splitSkills.get(revisedSkill.id))).verified, true);
  const pinnedArchive = await run(splitSkills.versionContent(initialSkill.id, initialSkill.revision));
  assert((await pinnedArchive.arrayBuffer()).byteLength > 0);
  const snapshot = {
    ...templateAgent,
    agentId: templateAgent.id,
    skills: [
      {
        kind: "marketplace",
        skillId: pinned.id,
        versionId: pinned.versionId,
        name: pinned.name,
        slug: pinned.slug,
        version: pinned.version,
      },
    ],
  };
  const template = { sourceAgentId: templateAgent.id, snapshot, avatar: null };
  assert((await run(templates.publish({ ...template, user: otherUser }))).id);
  const closeAccount = async (id: string) => {
    await database.prepare("UPDATE users SET deletion_scheduled_at = ? WHERE id = ?").bind(Date.now(), id).run();
    await run(new D1AuthRepository(database).closeAccount(id, Date.now()));
    assert.deepEqual(await run(marketplace.mine(id)), []);
    const remaining = await database
      .prepare(`SELECT count(*) AS total,
      sum(json_extract(definition, '$.creator') <> 'OpenBot user' OR feedback IS NOT NULL OR status = 'inReview') AS personal
      FROM community_submissions WHERE owner_user_id = ?`)
      .bind(id)
      .first<{ total: number; personal: number }>();
    assert(remaining && remaining.total > 0 && remaining.personal === 0);
  };
  await closeAccount(otherUser.id);
  await run(syncCommunityMarketplace({ ...split, COMMUNITY_MARKETPLACE_ENABLED: "off" }));
  await rejects(splitAgents.get(closingAgent.id), "agent_not_found");
  await rejects(splitSkills.get(revisedSkill.id), "skill_not_found");
  await rejects(splitSkills.getVersion(initialSkill.id, initialSkill.revision), "skill_version_not_found");
  await rejects(splitSkills.versionContent(initialSkill.id, initialSkill.revision), "skill_version_not_found");
  checks.push("Account closure revokes split catalog listings and downloads with GitHub review off");
  repository.merge(pending.revision);
  await run(splitService.sync());
  await rejects(templates.publish({ ...template, user }), "invalid_skill");
  await rejects(splitAgents.submit({ user, snapshot, avatar: null }), "invalid_skill");
  checks.push(
    "Pinned skills keep their reviewed contents without inheriting a new badge and are revoked when delisted",
  );
  await rejects(marketplace.submit(otherUser, app("Denied")), "unauthorized");
  assert.deepEqual((await list()).map((item) => item.kind).sort(), ["dashboard", "theme"]);
  await closeAccount(user.id);
  await sync();
  assert.deepEqual(await list(), []);
  checks.push(
    "Closed accounts keep anonymized history and revoke pending and public listings across both D1 databases",
  );
  assert.deepEqual(repository.errors, []);
  passed = true;
} catch (error) {
  throw repository.errors[0] ?? error;
} finally {
  await fixture.close();
  await mkdir(report, { recursive: true });
  await writeFile(
    join(report, "report.json"),
    `${JSON.stringify({ passed, checks, pulls: repository.pulls.length }, null, 2)}\n`,
  );
}
console.log(`Passed ${checks.length} marketplace scenarios.`);
