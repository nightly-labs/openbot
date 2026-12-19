import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { type CommunityListing, decodeCommunityListing } from "@openbot/contracts/community-marketplace";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { COMMUNITY_REPOSITORY, GitHubInstallationTokens } from "../src/server/github-installation-tokens";

const repo = { id: 1503068030, full_name: COMMUNITY_REPOSITORY, private: true };
const parent = "0".repeat(40);

interface Pull {
  number: number;
  state: string;
  merged_at: string | null;
  head: { ref: string; sha: string; repo: typeof repo };
  base: { ref: string; repo: typeof repo };
  blob: string;
  listing: CommunityListing;
}

function read<T>(map: Map<string, T>, key: string) {
  const item = map.get(key);
  assert(item, "Expected Git object");
  return item;
}

export class ReviewRepository {
  readonly blobs = new Map<string, CommunityListing>();
  readonly trees = new Map<string, string>();
  readonly commits = new Map<string, string>();
  readonly refs = new Map<string, string>();
  readonly pulls: Pull[] = [];
  readonly listings = new Map<string, string>();
  readonly verified = new Set<string>();
  readonly errors: unknown[] = [];
  check = "success";
  feedback = "OpenBot: Please add instructions.\nPrivate discussion";
  truncated = false;
  offline = false;
  denyWriter = false;
  loseResponse = false;
  requests = 0;
  beforeReadPull: (() => Promise<void>) | undefined;
  objectId = 0;

  sha() {
    return (++this.objectId).toString(16).padStart(40, "0");
  }

  pull(revision: string) {
    const found = this.pulls.find((pull) => pull.listing.revision === revision);
    assert(found);
    return found;
  }

  merge(revision: string) {
    const pull = this.pull(revision);
    pull.state = "closed";
    pull.merged_at = new Date().toISOString();
    this.listings.set(pull.listing.id, pull.blob);
    return pull;
  }

  fetch = async (input: string, init: RequestInit) => {
    this.requests++;
    if (this.offline) return new Response(null, { status: 503 });
    if (
      this.denyWriter &&
      input.endsWith("/access_tokens") &&
      typeof init.body === "string" &&
      init.body.includes('"contents":"write"')
    )
      return new Response(null, { status: 403 });
    try {
      if (this.beforeReadPull && /\/pulls\/\d+$/u.test(input)) await this.beforeReadPull();
      return Response.json(this.answer(new URL(input), init));
    } catch (error) {
      this.errors.push(error);
      throw error;
    }
  };

  answer(url: URL, init: RequestInit) {
    assert.equal(url.origin, "https://api.github.com");
    const { pathname, searchParams } = url;
    const body = typeof init.body === "string" ? JSON.parse(init.body) : {};
    assert(isDynamicRecord(body));
    if (pathname === "/app") return { id: 7 };
    if (pathname === "/user/installations")
      return {
        installations: [{ id: 42, app_id: 7, account: { login: "openbot-hub" }, permissions: { contents: "write" } }],
      };
    if (pathname === "/user/installations/42/repositories" || pathname === "/installation/repositories")
      return { total_count: 1, repositories: [{ ...repo, permissions: { push: true } }] };
    if (pathname === "/app/installations/42/access_tokens") {
      assert.equal(init.method, "POST");
      assert(isDynamicRecord(body.permissions));
      const { contents } = body.permissions;
      if (contents === undefined) assert.deepEqual(body, { permissions: { metadata: "read" } });
      else {
        assert(contents === "read" || contents === "write");
        assert.deepEqual(body, {
          repositories: ["openbot-marketplace"],
          permissions: { contents, pull_requests: contents, ...(contents === "read" ? { actions: "read" } : {}) },
        });
      }
      return { token: "local", expires_at: "2099-01-01T00:00:00Z" };
    }
    const root = `/repos/${COMMUNITY_REPOSITORY}`;
    assert(pathname.startsWith(root));
    const path = pathname.slice(root.length);
    if (path === "/installation") return { id: 42 };
    assert.equal(init.redirect, "error");
    if (path === "") return repo;
    if (path === "/commits/main") return { sha: parent, commit: { tree: { sha: parent } } };
    if (path === "/git/blobs") {
      assert.equal(body.encoding, "utf-8");
      assert(typeof body.content === "string");
      const listing = decodeCommunityListing(JSON.parse(body.content));
      assert(
        !listing.verified && !body.content.includes("marketplace-owner") && !body.content.includes("@example.test"),
      );
      const sha = this.sha();
      this.blobs.set(sha, listing);
      return { sha };
    }
    if (path === "/git/trees") {
      assert(Array.isArray(body.tree) && body.tree.length === 1);
      const file = body.tree[0];
      assert(isDynamicRecord(file) && typeof file.sha === "string");
      const listing = read(this.blobs, file.sha);
      assert.deepEqual(file, { path: `listings/${listing.id}.json`, type: "blob", mode: "100644", sha: file.sha });
      assert.equal(body.base_tree, parent);
      const sha = this.sha();
      this.trees.set(sha, file.sha);
      return { sha };
    }
    if (path === "/git/commits") {
      assert(typeof body.message === "string" && typeof body.tree === "string");
      assert.doesNotMatch(body.message, /@|\[skip ci\]/iu);
      assert.deepEqual(body.parents, [parent]);
      const sha = this.sha();
      this.commits.set(sha, read(this.trees, body.tree));
      return { sha };
    }
    if (path === "/git/refs") {
      assert(typeof body.ref === "string" && typeof body.sha === "string");
      assert.match(body.ref, /^refs\/heads\/submissions\/[a-f0-9-]{36}$/u);
      this.refs.set(body.ref.slice("refs/heads/".length), body.sha);
      return { object: { sha: body.sha } };
    }
    if (path === "/pulls" && init.method === "POST") {
      assert(typeof body.head === "string");
      assert.equal(body.base, "main");
      assert.doesNotMatch(JSON.stringify(body), /@|\[skip ci\]/iu);
      const sha = read(this.refs, body.head);
      const blob = read(this.commits, sha);
      const listing = read(this.blobs, blob);
      assert.equal(body.head, `submissions/${listing.revision}`);
      this.pulls.push({
        number: this.pulls.length + 1,
        state: "open",
        merged_at: null,
        head: { ref: body.head, sha, repo },
        base: { ref: body.base, repo },
        blob,
        listing,
      });
      if (this.loseResponse) {
        this.loseResponse = false;
        this.offline = true;
        return {};
      }
      return { number: this.pulls.length };
    }
    if (path === "/pulls")
      return this.pulls.filter(
        (pull) =>
          searchParams.get("head") === `openbot-hub:${pull.head.ref}` && searchParams.get("base") === pull.base.ref,
      );
    if (path.endsWith("/reviews"))
      return [{ state: "CHANGES_REQUESTED", author_association: "MEMBER", body: this.feedback }];
    if (path.startsWith("/pulls/")) return this.pulls[Number(path.split("/")[2]) - 1];
    if (path === "/actions/workflows/review.yml/runs") {
      const pull = this.pulls.find((item) => item.head.sha === searchParams.get("head_sha"));
      assert(pull);
      assert.equal(searchParams.get("event"), "pull_request");
      if (this.check === "missing") return { workflow_runs: [] };
      return {
        workflow_runs: [
          {
            event: "pull_request",
            path: ".github/workflows/review.yml",
            display_title:
              this.check === "wrongTitle" ? "Review #999 into main" : `Review #${pull.number} into ${pull.base.ref}`,
            repository: repo,
            head_repository: this.check === "wrongRepo" ? { full_name: "someone/fork" } : repo,
            head_branch: this.check === "wrongBranch" ? "main" : pull.head.ref,
            head_sha: this.check === "wrongHead" ? parent : pull.head.sha,
            status: this.check === "running" ? "in_progress" : "completed",
            conclusion: this.check === "failure" ? "failure" : "success",
            pull_requests:
              this.check === "unrelated" ? [{ ...pull, number: 999 }] : this.check === "linked" ? [pull] : [],
          },
        ],
      };
    }
    if (path === "/git/trees/main") {
      assert.equal(searchParams.get("recursive"), "1");
      const file = { type: "blob", mode: "100644" };
      return {
        truncated: this.truncated,
        tree: [
          ...Array.from(this.listings, ([id, sha]) => ({ ...file, path: `listings/${id}.json`, sha })),
          ...Array.from(this.verified, (revision) => ({ ...file, path: `verified/${revision}`, sha: parent, size: 0 })),
        ],
      };
    }
    throw new Error("Unexpected GitHub route");
  }
}

export function createReviewGitHub(repository: ReviewRepository) {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return new GitHubInstallationTokens({
    clientId: "marketplace",
    privateKey: privateKey.export({ format: "pem", type: "pkcs8" }).toString(),
    fetch: repository.fetch,
  });
}
