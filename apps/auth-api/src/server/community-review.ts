import type { CommunityListing } from "@openbot/contracts/community-marketplace";
import { containsSecret } from "@openbot/logging";
import { Effect, Schema } from "effect";
import {
  COMMUNITY_REPOSITORY,
  type GitHubInstallationTokens,
  GitHubInstallationTokensError,
} from "./github-installation-tokens";

type Repository = Effect.Success<ReturnType<GitHubInstallationTokens["communityRepository"]>>;

const SETTLE_MS = 2 * 60_000;
const MISSING_RUN_MS = 60 * 60_000;

export interface CommunityProposal {
  readonly revision: string;
  readonly listing_id: string;
  readonly head_sha: string;
  readonly blob_sha: string;
}

const sha = Schema.String.check(Schema.isPattern(/^[a-f0-9]{40}$/u));
const object = Schema.Struct({ sha });
const commit = Schema.Struct({ sha, commit: Schema.Struct({ tree: object }) });
const ref = Schema.Struct({ object });
const number = Schema.Int.check(Schema.isGreaterThan(0));
const pullNumber = Schema.Struct({ number });
const repository = Schema.Struct({ full_name: Schema.String });
const pull = Schema.Struct({
  number,
  state: Schema.String,
  merged_at: Schema.NullOr(Schema.String),
  head: Schema.Struct({ ref: Schema.String, sha, repo: Schema.NullOr(repository) }),
  base: Schema.Struct({ ref: Schema.String, repo: repository }),
});
const reviews = Schema.Array(
  Schema.Struct({
    author_association: Schema.String,
    state: Schema.String,
    body: Schema.NullOr(Schema.String),
  }),
);
const runs = Schema.Struct({
  workflow_runs: Schema.Array(
    Schema.Struct({
      event: Schema.String,
      path: Schema.String,
      display_title: Schema.String,
      repository,
      head_repository: Schema.NullOr(repository),
      head_branch: Schema.NullOr(Schema.String),
      head_sha: sha,
      status: Schema.String,
      conclusion: Schema.NullOr(Schema.String),
      pull_requests: Schema.Array(
        Schema.Struct({
          number,
          head: object,
          base: Schema.Struct({ ref: Schema.String }),
        }),
      ),
    }),
  ),
});
const tree = Schema.Struct({
  truncated: Schema.Literal(false),
  tree: Schema.Array(
    Schema.Struct({
      path: Schema.String,
      type: Schema.String,
      mode: Schema.String,
      sha,
      size: Schema.optional(Schema.Number),
    }),
  ),
});

function pathOf(id: string) {
  return `listings/${id}.json`;
}

function branchOf(revision: string) {
  return `submissions/${revision}`;
}

function mismatch() {
  return new GitHubInstallationTokensError(409, "review_conflict", "The review does not match the submission.");
}

export const prepareCommunityReview = Effect.fn("CommunityReview.prepare")(function* (
  api: Repository,
  base: string,
  listing: CommunityListing,
) {
  const parent = yield* api.get(`/commits/${encodeURIComponent(base)}`, commit);
  const blob = yield* api.post(
    "/git/blobs",
    { content: `${JSON.stringify(listing, null, 2)}\n`, encoding: "utf-8" },
    object,
  );
  const change = yield* api.post(
    "/git/trees",
    {
      base_tree: parent.commit.tree.sha,
      tree: [{ path: pathOf(listing.id), mode: "100644", type: "blob", sha: blob.sha }],
    },
    object,
  );
  const head = yield* api.post(
    "/git/commits",
    {
      message: `Submit ${listing.kind} ${listing.id} version ${listing.version}`,
      parents: [parent.sha],
      tree: change.sha,
    },
    object,
  );
  return { head_sha: head.sha, blob_sha: blob.sha };
});

function matchesPull(result: typeof pull.Type, base: string, proposal: CommunityProposal) {
  return (
    result.head.sha === proposal.head_sha &&
    result.head.ref === branchOf(proposal.revision) &&
    result.head.repo?.full_name === COMMUNITY_REPOSITORY &&
    result.base.ref === base &&
    result.base.repo.full_name === COMMUNITY_REPOSITORY
  );
}

const recoverPull = Effect.fn("CommunityReview.recover")(function* (
  api: Repository,
  base: string,
  proposal: CommunityProposal,
) {
  const params = new URLSearchParams({ state: "all", head: `openbot-hub:${branchOf(proposal.revision)}`, base });
  const found = yield* api.get(`/pulls?${params}`, Schema.Array(pull));
  return found.find((item) => matchesPull(item, base, proposal))?.number;
});

export const openCommunityReview = Effect.fn("CommunityReview.open")(function* (
  api: Repository,
  base: string,
  proposal: CommunityProposal,
  recover: boolean,
) {
  if (recover) {
    const known = yield* recoverPull(api, base, proposal);
    if (known) return known;
  }
  const head = branchOf(proposal.revision);
  const branch = yield* api
    .post("/git/refs", { ref: `refs/heads/${head}`, sha: proposal.head_sha }, ref)
    .pipe(Effect.catch(() => api.get(`/git/ref/heads/${head}`, ref)));
  if (branch.object.sha !== proposal.head_sha) return yield* mismatch();
  const result = yield* api
    .post(
      "/pulls",
      {
        head,
        base,
        title: `Review marketplace submission ${proposal.listing_id}`,
        body: `Review \`${pathOf(proposal.listing_id)}\` as untrusted data. Merge after validation. To return it, request changes with an OpenBot: message and close this pull request.`,
      },
      pullNumber,
    )
    .pipe(
      Effect.map((item) => item.number),
      Effect.catch((error) =>
        recoverPull(api, base, proposal).pipe(
          Effect.flatMap((known) => (known ? Effect.succeed(known) : Effect.fail(error))),
        ),
      ),
    );
  return result;
});

export const readCommunityTree = Effect.fn("CommunityReview.tree")(function* (api: Repository, base: string) {
  const files = yield* api.get(`/git/trees/${encodeURIComponent(base)}?recursive=1`, tree);
  const listings = new Map<string, string>();
  const verified = new Set<string>();
  for (const file of files.tree) {
    if (file.type !== "blob" || file.mode !== "100644") continue;
    if (file.path.startsWith("listings/") && file.path.endsWith(".json"))
      listings.set(file.path.slice("listings/".length, -".json".length), file.sha);
    if (file.path.startsWith("verified/") && file.size === 0) verified.add(file.path.slice("verified/".length));
  }
  return { listings, verified };
});

function reviewerFeedback(review: (typeof reviews.Type)[number]): string | null {
  if (
    review.state !== "CHANGES_REQUESTED" ||
    (review.author_association !== "OWNER" && review.author_association !== "MEMBER") ||
    !review.body?.startsWith("OpenBot: ")
  )
    return null;
  const message = review.body
    .slice("OpenBot: ".length)
    .split(/[\r\n]/u)[0]
    ?.trim();
  if (
    !message ||
    message.length > 2000 ||
    /[\p{Cc}\p{Cs}\p{Bidi_Control}\u200b\ufeff]/u.test(message) ||
    containsSecret(message)
  )
    return null;
  return message;
}

export const inspectCommunityReview = Effect.fn("CommunityReview.inspect")(function* (
  api: Repository,
  base: string,
  proposal: CommunityProposal,
  pullNumber: number,
) {
  const review = yield* api.get(`/pulls/${pullNumber}`, pull);
  if (review.number !== pullNumber || !matchesPull(review, base, proposal))
    return { status: "changesRequested", feedback: null } as const;
  if (review.state !== "closed") return null;
  if (!review.merged_at) {
    const comments = yield* api.get(`/pulls/${pullNumber}/reviews?per_page=100`, reviews);
    const last = comments.findLast((comment) => comment.state === "CHANGES_REQUESTED");
    return { status: "changesRequested", feedback: last ? reviewerFeedback(last) : null } as const;
  }
  const response = yield* api.get(
    `/actions/workflows/review.yml/runs?event=pull_request&head_sha=${proposal.head_sha}`,
    runs,
  );
  const age = Date.now() - Date.parse(review.merged_at);
  const returned = { status: "changesRequested", feedback: null } as const;
  if (!Number.isFinite(age)) return returned;
  const check = response.workflow_runs.find(
    (run) =>
      run.event === "pull_request" &&
      run.path === ".github/workflows/review.yml" &&
      run.display_title === `Review #${pullNumber} into ${base}` &&
      run.repository.full_name === COMMUNITY_REPOSITORY &&
      run.head_repository?.full_name === COMMUNITY_REPOSITORY &&
      run.head_branch === branchOf(proposal.revision) &&
      run.head_sha === proposal.head_sha &&
      run.pull_requests.every(
        (item) => item.number === pullNumber && item.head.sha === proposal.head_sha && item.base.ref === base,
      ),
  );
  if (!check) return age >= (response.workflow_runs.length ? SETTLE_MS : MISSING_RUN_MS) ? returned : null;
  if (check.status !== "completed") return null;
  if (check.conclusion !== "success") return age >= SETTLE_MS ? returned : null;
  return { status: "listed", settled: age >= SETTLE_MS } as const;
});
