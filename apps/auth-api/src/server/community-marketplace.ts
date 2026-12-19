import {
  type CommunityDraft,
  type CommunityListing,
  type CommunityPage,
  type CommunitySubmission,
  compareCommunityVersions,
  decodeCommunityListing,
  isCommunityDraft,
  isCommunityListing,
} from "@openbot/contracts/community-marketplace";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { containsSecret } from "@openbot/logging";
import { Effect, Result, Schema } from "effect";
import {
  type CommunityProposal,
  inspectCommunityReview,
  openCommunityReview,
  prepareCommunityReview,
  readCommunityTree,
} from "./community-review";
import { sha256 } from "./crypto";
import type { GitHubInstallationTokens } from "./github-installation-tokens";
import {
  decodeMarketplaceCursor,
  encodeMarketplaceCursor,
  MarketplaceQueryError,
  marketplaceCreatorName,
  normalizeMarketplaceLimit,
} from "./marketplace-pagination";
import type { AuthUser } from "./types";

export const COMMUNITY_BODY_LIMIT = 256 * 1024;
const REVIEW_CLAIM_MS = 5 * 60_000;

export interface CommunityPublication {
  listing: CommunityListing;
  ownerId: string;
  sequence: number;
  active: boolean;
}

interface Options {
  database: D1Database;
  github?: GitHubInstallationTokens;
  base?: string;
  publish: (change: CommunityPublication) => Effect.Effect<void, Error>;
}

type Repository = Effect.Success<ReturnType<GitHubInstallationTokens["communityRepository"]>>;

interface PendingRow extends CommunityProposal {
  pull_number: number | null;
  request_hash: string;
  checked_at: number;
}

interface DefinitionRow {
  definition: string;
  verified: number;
}

interface MineRow extends DefinitionRow {
  status: "inReview" | "changesRequested" | "listed";
  feedback: string | null;
  live_version: string | null;
  removed_version: string | null;
}

interface PublicationRow {
  listing_id: string;
  revision: string;
  verified: number;
  sequence: number;
}

interface DeliveryRow extends DefinitionRow, PublicationRow {
  owner_user_id: string;
  active: number;
}

export class CommunityMarketplaceError extends Schema.TaggedError<CommunityMarketplaceError>()(
  "CommunityMarketplaceError",
  { status: Schema.Number, code: Schema.String, message: Schema.String },
) {
  constructor(status: number, code: string, message: string) {
    super({ status, code, message });
  }
}

class CommunityStorageError extends Schema.TaggedError<CommunityStorageError>()("CommunityStorageError", {}) {}

function storage<A>(operation: () => Promise<A>) {
  return Effect.tryPromise({ try: operation, catch: () => new CommunityStorageError({}) });
}

function unavailable() {
  return new CommunityMarketplaceError(503, "community_unavailable", "The marketplace review service is unavailable.");
}

function conflict() {
  return new CommunityMarketplaceError(
    409,
    "submission_conflict",
    "Refresh your submissions before you make a change.",
  );
}

function limit() {
  return new CommunityMarketplaceError(429, "submission_limit", "You reached the submission limit.");
}

function readListing(row: DefinitionRow): CommunityListing {
  const listing = decodeCommunityListing(JSON.parse(row.definition));
  listing.verified = row.verified === 1;
  return listing;
}

function canonicalSubmission(draft: CommunityDraft): string {
  return JSON.stringify(draft, (key, value: unknown) => {
    if (key === "requestId") return undefined;
    if (!isDynamicRecord(value)) return value;
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((field) => [field, value[field]]),
    );
  });
}

const ACTIVE_OWNER = "EXISTS (SELECT 1 FROM users WHERE id = ?1 AND deleted_at IS NULL)";

const CURRENT = `FROM community_submissions s
  LEFT JOIN community_publications p ON p.listing_id = s.listing_id
  LEFT JOIN community_submissions live ON live.revision = p.revision
  WHERE s.owner_user_id = ?1 AND ${ACTIVE_OWNER}
  AND NOT EXISTS (SELECT 1 FROM community_submissions newer WHERE newer.listing_id = s.listing_id AND newer.base_revision = s.revision)`;

const PENDING_COLUMNS = "revision, listing_id, head_sha, blob_sha, request_hash, pull_number, checked_at";

const DAILY_QUOTA = "(SELECT count(*) FROM community_submissions WHERE owner_user_id = ?1 AND created_at >= ?2) < 10";
const LISTING_QUOTA = `(?3 <> '' OR (SELECT count(*) FROM community_submissions
  WHERE owner_user_id = ?1 AND kind = ?4 AND base_revision = '') < 5)`;

const catalogCursor = (cursor: string | undefined, limit: number | undefined) =>
  Effect.try({
    try: () => ({ cursor: decodeMarketplaceCursor(cursor, "recent"), limit: normalizeMarketplaceLimit(limit ?? 50) }),
    catch: (error) => (error instanceof MarketplaceQueryError ? error : new CommunityStorageError({})),
  });

export class CommunityMarketplace {
  readonly #db: D1Database;
  readonly #base: string;

  constructor(private readonly options: Options) {
    this.#db = options.database;
    this.#base = options.base ?? "main";
  }

  readonly list = Effect.fn("CommunityMarketplace.list")(function* (
    this: CommunityMarketplace,
    input: { cursor?: string; limit?: number } = {},
  ) {
    const { cursor, limit } = yield* catalogCursor(input.cursor, input.limit);
    const page = yield* storage(() =>
      this.#db
        .prepare(
          `SELECT s.definition, p.verified, p.published_at, p.listing_id
       FROM community_publications p JOIN community_submissions s ON s.revision = p.revision
       WHERE p.active = 1 AND p.catalog = 1
       ${cursor ? "AND (p.published_at, p.listing_id) < (?, ?)" : ""}
       ORDER BY p.published_at DESC, p.listing_id DESC LIMIT ?`,
        )
        .bind(...(cursor ? [cursor.updatedAt, cursor.id] : []), limit + 1)
        .all<DefinitionRow & { published_at: number; listing_id: string }>(),
    );
    const entries = page.results.slice(0, limit);
    const last = entries.at(-1);
    return {
      listings: entries.map(readListing),
      nextCursor:
        last && page.results.length > limit
          ? encodeMarketplaceCursor("recent", { updatedAt: last.published_at, id: last.listing_id })
          : null,
    } satisfies CommunityPage;
  }).bind(this);

  readonly mine = Effect.fn("CommunityMarketplace.mine")(function* (this: CommunityMarketplace, ownerId: string) {
    const rows = yield* storage(() =>
      this.#db
        .prepare(
          `SELECT s.definition, s.feedback,
       CASE WHEN s.status = 'listed' AND p.active = 0 THEN 'changesRequested'
            WHEN s.revision = p.revision AND p.catalog = 0 AND p.sequence > p.applied_sequence THEN 'inReview'
            ELSE s.status END AS status,
       CASE WHEN p.active = 1 AND s.revision = p.revision AND (p.catalog = 1 OR p.applied_sequence = p.sequence) THEN p.verified ELSE 0 END AS verified,
       CASE WHEN p.active = 1 AND (p.catalog = 1 OR p.applied_sequence = p.sequence) THEN live.version END AS live_version,
       CASE WHEN p.active = 0 THEN live.version END AS removed_version
       ${CURRENT} ORDER BY s.created_at DESC, s.rowid DESC`,
        )
        .bind(ownerId)
        .all<MineRow>(),
    );
    if (!rows.results.length) return [];
    const history = yield* storage(() =>
      this.#db
        .prepare(
          `SELECT listing_id, revision, version, json_extract(definition, '$.notes') AS notes, created_at
       FROM community_submissions WHERE owner_user_id = ? AND status = 'listed'
       ORDER BY created_at DESC, rowid DESC`,
        )
        .bind(ownerId)
        .all<{ listing_id: string; revision: string; version: string; notes: string; created_at: number }>(),
    );
    return rows.results.map((row): CommunitySubmission => {
      const listing = readListing(row);
      const { version, notes, updatedAt } = listing;
      return {
        listing,
        status: row.status === "listed" && listing.verified ? "verified" : row.status,
        ...(row.feedback ? { feedback: row.feedback } : {}),
        ...(row.live_version ? { liveVersion: row.live_version } : {}),
        ...(row.removed_version ? { removedVersion: row.removed_version } : {}),
        versions: [
          { version, notes, updatedAt },
          ...history.results
            .filter((item) => item.listing_id === listing.id && item.revision !== listing.revision)
            .map((item) => ({
              version: item.version,
              notes: item.notes,
              updatedAt: new Date(item.created_at).toISOString(),
            })),
        ],
      };
    });
  }).bind(this);

  readonly #current = Effect.fn("CommunityMarketplace.current")(function* (
    this: CommunityMarketplace,
    ownerId: string,
    draft: CommunityDraft,
  ) {
    if (!draft.listingId) return;
    const previous = yield* storage(() =>
      this.#db
        .prepare(`SELECT s.revision, s.status, s.kind, live.version AS live_version,
          (p.catalog = 0 AND p.applied_sequence < p.sequence) AS publishing ${CURRENT} AND s.listing_id = ?2`)
        .bind(ownerId, draft.listingId)
        .first<{
          revision: string;
          status: string;
          kind: string;
          live_version: string | null;
          publishing: number | null;
        }>(),
    );
    if (!previous)
      return yield* new CommunityMarketplaceError(404, "submission_not_found", "The submission was not found.");
    if (
      previous.publishing ||
      previous.status === "inReview" ||
      previous.revision !== draft.baseRevision ||
      previous.kind !== draft.kind
    )
      return yield* conflict();
    if (previous.live_version && compareCommunityVersions(draft.version, previous.live_version) <= 0)
      return yield* new CommunityMarketplaceError(
        400,
        "invalid_version",
        "Choose a version newer than the listed version.",
      );
  }).bind(this);

  readonly #known = (ownerId: string, requestId: string) =>
    storage(() =>
      this.#db
        .prepare(
          `SELECT ${PENDING_COLUMNS} FROM community_submissions WHERE owner_user_id = ?1 AND request_id = ?2 AND ${ACTIVE_OWNER}`,
        )
        .bind(ownerId, requestId)
        .first<PendingRow>(),
    );

  readonly #prepare = Effect.fn("CommunityMarketplace.prepare")(function* (
    this: CommunityMarketplace,
    user: Pick<AuthUser, "name" | "id">,
    draft: CommunityDraft,
    requestHash: string,
    writer: Effect.Effect<Repository, CommunityMarketplaceError>,
  ) {
    const { listingId, baseRevision, requestId, ...content } = draft;
    const now = Date.now();
    const listing: CommunityListing = {
      ...content,
      id: listingId ?? crypto.randomUUID(),
      revision: crypto.randomUUID(),
      creator: marketplaceCreatorName(user.name),
      updatedAt: new Date(now).toISOString(),
      verified: false,
    };
    const definition = JSON.stringify(listing);
    if (containsSecret(definition))
      return yield* new CommunityMarketplaceError(
        400,
        "submission_contains_secret",
        "Remove private information before you submit.",
      );
    if (!isCommunityListing(listing))
      return yield* new CommunityMarketplaceError(400, "invalid_submission", "The submission is invalid.");
    const quota = [user.id, now - 86_400_000, baseRevision ?? "", listing.kind];
    const admission = () =>
      storage(() =>
        this.#db
          .prepare(`SELECT ${ACTIVE_OWNER} AS active, ${DAILY_QUOTA} AS allowed, ${LISTING_QUOTA} AS can_list,
          ?3 = '' AND EXISTS(SELECT 1 FROM community_submissions
             WHERE owner_user_id = ?1 AND request_hash = ?5 AND base_revision = '' AND status <> 'changesRequested') AS duplicate`)
          .bind(...quota, requestHash)
          .first<{ active: number; allowed: number; can_list: number; duplicate: number }>(),
      ).pipe(
        Effect.flatMap((row) => {
          if (!row?.active)
            return Effect.fail(new CommunityMarketplaceError(401, "unauthorized", "Sign in is required."));
          if (row.duplicate) return Effect.fail(conflict());
          if (!row.can_list)
            return Effect.fail(
              new CommunityMarketplaceError(409, "listing_limit", "You can submit up to 5 items of each type."),
            );
          return row.allowed ? Effect.void : Effect.fail(limit());
        }),
      );
    yield* admission();
    const commit = yield* prepareCommunityReview(yield* writer, this.#base, listing).pipe(Effect.mapError(unavailable));
    const reserved = yield* storage(() =>
      this.#db
        .prepare(
          `INSERT INTO community_submissions
         (owner_user_id, base_revision, kind, listing_id, revision, request_id, request_hash, version, definition, created_at, head_sha, blob_sha)
       SELECT ?1, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13 WHERE ${ACTIVE_OWNER} AND ${DAILY_QUOTA} AND ${LISTING_QUOTA}
       ON CONFLICT DO NOTHING RETURNING ${PENDING_COLUMNS}`,
        )
        .bind(
          ...quota,
          listing.id,
          listing.revision,
          requestId,
          requestHash,
          listing.version,
          definition,
          now,
          commit.head_sha,
          commit.blob_sha,
        )
        .first<PendingRow>(),
    );
    if (reserved) return reserved;
    const existing = yield* this.#known(user.id, requestId);
    if (existing) return existing;
    yield* admission();
    return yield* conflict();
  }).bind(this);

  readonly #open = Effect.fn("CommunityMarketplace.open")(function* (
    this: CommunityMarketplace,
    api: Repository,
    proposal: CommunityProposal,
    recover: boolean,
  ) {
    const number = yield* openCommunityReview(api, this.#base, proposal, recover).pipe(Effect.mapError(unavailable));
    yield* storage(() =>
      this.#db
        .prepare("UPDATE community_submissions SET pull_number = ? WHERE revision = ? AND pull_number IS NULL")
        .bind(number, proposal.revision)
        .run(),
    );
    return number;
  }).bind(this);

  readonly submit = Effect.fn("CommunityMarketplace.submit")(function* (
    this: CommunityMarketplace,
    user: Pick<AuthUser, "name" | "id">,
    draft: CommunityDraft | DynamicRecord,
  ) {
    if (!isCommunityDraft(draft))
      return yield* new CommunityMarketplaceError(400, "invalid_submission", "The submission is invalid.");
    const requestHash = yield* sha256(canonicalSubmission(draft)).pipe(Effect.mapError(unavailable));
    const known = yield* this.#known(user.id, draft.requestId);
    if (!known) yield* this.#current(user.id, draft);
    const writer = yield* Effect.cached(
      this.options.github?.communityRepository("write").pipe(Effect.mapError(unavailable)) ??
        Effect.fail(unavailable()),
    );
    const proposal = known ?? (yield* this.#prepare(user, draft, requestHash, writer));
    if (proposal.request_hash !== requestHash) return yield* conflict();
    if (!proposal.pull_number) yield* this.#open(yield* writer, proposal, known !== null);
    const current = (yield* this.mine(user.id)).find((item) => item.listing.id === proposal.listing_id);
    if (!current) return yield* unavailable();
    return current;
  }).bind(this);

  readonly #publish = Effect.fn("CommunityMarketplace.publish")(function* (
    this: CommunityMarketplace,
    row: PendingRow,
    verified: boolean,
  ) {
    yield* storage(() =>
      this.#db.batch([
        this.#db
          .prepare(
            `INSERT INTO community_publications (listing_id, revision, active, verified, catalog, published_at, sequence)
         SELECT listing_id, revision, 1, ?1, kind NOT IN ('agent', 'skill'), ?2, 1
         FROM community_submissions WHERE revision = ?3 AND checked_at = ?4 AND status = 'inReview'
         ON CONFLICT(listing_id) DO UPDATE SET revision = excluded.revision,
           active = 1, verified = excluded.verified, published_at = excluded.published_at,
           sequence = community_publications.sequence + 1, attempted_at = 0`,
          )
          .bind(Number(verified), Date.now(), row.revision, row.checked_at),
        this.#db
          .prepare(
            `UPDATE community_submissions SET status = 'listed' WHERE revision = ?1 AND status = 'inReview'
         AND EXISTS (SELECT 1 FROM community_publications WHERE revision = ?1 AND listing_id = ?2)`,
          )
          .bind(row.revision, row.listing_id),
      ]),
    );
  }).bind(this);

  readonly #returnSubmission = (row: PendingRow, feedback: string | null) =>
    storage(() =>
      this.#db
        .prepare(
          "UPDATE community_submissions SET status = 'changesRequested', feedback = ? WHERE revision = ? AND checked_at = ? AND status = 'inReview'",
        )
        .bind(feedback, row.revision, row.checked_at)
        .run(),
    );

  readonly #reconcile = Effect.fn("CommunityMarketplace.reconcile")(function* (this: CommunityMarketplace) {
    const github = this.options.github;
    if (!github) return;
    const now = Date.now();
    const claim = now + REVIEW_CLAIM_MS;
    const pending = yield* storage(() =>
      this.#db
        .prepare(
          `UPDATE community_submissions SET checked_at = ? WHERE rowid IN
       (SELECT rowid FROM community_submissions WHERE status = 'inReview' AND checked_at <= ? ORDER BY checked_at, rowid LIMIT 20)
       RETURNING ${PENDING_COLUMNS}`,
        )
        .bind(claim, now)
        .all<PendingRow>(),
    );
    if (!pending.results.length) {
      const live = yield* storage(() =>
        this.#db.prepare("SELECT 1 FROM community_publications WHERE active = 1 LIMIT 1").first(),
      );
      if (!live) return;
    }
    const result = yield* Effect.result(this.#inspect(github, pending.results));
    if (pending.results.length) {
      const revisions = pending.results.map((row) => row.revision);
      yield* storage(() =>
        this.#db
          .prepare(`UPDATE community_submissions SET checked_at = ? WHERE checked_at = ?
          AND revision IN (${revisions.map(() => "?").join(",")})`)
          .bind(Date.now(), claim, ...revisions)
          .run(),
      );
    }
    if (Result.isFailure(result)) return yield* result.failure;
  }).bind(this);

  readonly #inspect = Effect.fn("CommunityMarketplace.inspect")(function* (
    this: CommunityMarketplace,
    github: GitHubInstallationTokens,
    pending: PendingRow[],
  ) {
    const api = yield* github.communityRepository("read");
    const writer = yield* Effect.cached(github.communityRepository("write"));
    const reviews = yield* Effect.forEach(
      pending,
      (row) =>
        Effect.gen({ self: this }, function* () {
          const number = row.pull_number ?? (yield* this.#open(yield* writer, row, true));
          const review = yield* inspectCommunityReview(api, this.#base, row, number);
          if (review?.status === "listed") return { row, settled: review.settled };
          if (review?.status === "changesRequested") yield* this.#returnSubmission(row, review.feedback);
          return null;
        }).pipe(Effect.result),
      { concurrency: 3 },
    );
    const active = yield* storage(() =>
      this.#db
        .prepare(
          `SELECT p.listing_id, p.revision, p.verified, p.sequence, approved.blob_sha, proposed.blob_sha AS pending_sha
         FROM community_publications p JOIN community_submissions approved ON approved.revision = p.revision
         LEFT JOIN community_submissions proposed ON proposed.listing_id = p.listing_id
           AND proposed.status = 'inReview' AND proposed.pull_number IS NOT NULL
         WHERE p.active = 1`,
        )
        .all<PublicationRow & { blob_sha: string; pending_sha: string | null }>(),
    );
    const main = yield* readCommunityTree(api, this.#base);
    for (const row of active.results) {
      const sha = main.listings.get(row.listing_id);
      const current = sha === row.blob_sha;
      const exists = current || sha === row.pending_sha;
      const verified = exists && (current || row.verified === 1) && main.verified.has(row.revision);
      if (exists && verified === (row.verified === 1)) continue;
      yield* storage(() =>
        this.#db
          .prepare(
            `UPDATE community_publications SET active = ?, verified = ?, sequence = sequence + 1, attempted_at = 0
         WHERE listing_id = ? AND sequence = ?`,
          )
          .bind(Number(exists), Number(verified), row.listing_id, row.sequence)
          .run(),
      );
    }
    for (const result of reviews) {
      if (Result.isFailure(result) || !result.success) continue;
      const { row, settled } = result.success;
      if (main.listings.get(row.listing_id) === row.blob_sha)
        yield* this.#publish(row, main.verified.has(row.revision));
      else if (settled) yield* this.#returnSubmission(row, null);
    }
    if (reviews.some(Result.isFailure)) return yield* unavailable();
  }).bind(this);

  readonly #deliver = Effect.fn("CommunityMarketplace.deliver")(function* (this: CommunityMarketplace) {
    const changes = yield* storage(() =>
      this.#db
        .prepare(
          `SELECT p.listing_id, p.revision, p.verified, p.sequence, p.active, s.definition, s.owner_user_id
       FROM community_publications p JOIN community_submissions s ON s.revision = p.revision
       WHERE p.catalog = 0 AND p.sequence > p.applied_sequence ORDER BY p.attempted_at LIMIT 20`,
        )
        .all<DeliveryRow>(),
    );
    let failed = false;
    for (const row of changes.results) {
      const result = yield* Effect.result(
        this.options.publish({
          listing: readListing(row),
          active: row.active === 1,
          ownerId: row.owner_user_id,
          sequence: row.sequence,
        }),
      );
      if (Result.isFailure(result)) failed = true;
      yield* storage(() =>
        this.#db
          .prepare(
            `UPDATE community_publications SET attempted_at = ?1, applied_sequence = CASE WHEN ?2 THEN sequence ELSE applied_sequence END
         WHERE listing_id = ?3 AND sequence = ?4 AND sequence > applied_sequence`,
          )
          .bind(Date.now(), Number(Result.isSuccess(result)), row.listing_id, row.sequence)
          .run(),
      );
    }
    if (failed) return yield* unavailable();
  }).bind(this);

  readonly sync = Effect.fn("CommunityMarketplace.sync")(function* (this: CommunityMarketplace) {
    const review = yield* Effect.result(this.#reconcile());
    yield* this.#deliver();
    if (Result.isFailure(review)) return yield* unavailable();
  }).bind(this);
}
