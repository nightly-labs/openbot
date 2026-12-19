import { createHash } from "node:crypto";
import type { CommunityListing } from "@openbot/contracts/community-marketplace";
import { Effect, Schema } from "effect";
import { strToU8, zipSync } from "fflate";
import { type AppsD1Bindings, appsD1, copyAppsCreatorProfile } from "./apps-d1";
import type { CommunityPublication } from "./community-marketplace";
import { marketplaceCache, purgeCatalog } from "./marketplace-cache";
import type { WorkerBindings } from "./types";

type Bindings = AppsD1Bindings & Pick<WorkerBindings, "SKILLS" | "CATALOG_CACHE">;

class PublicationError extends Schema.TaggedError<PublicationError>()("PublicationError", {}) {}

function publicationCall<A>(operation: () => Promise<A>) {
  return Effect.tryPromise({ try: operation, catch: () => new PublicationError({}) });
}

function skillArchive(listing: Extract<CommunityListing, { kind: "skill" }>, slug: string) {
  const text = `---\nname: ${slug}\ndescription: ${JSON.stringify(listing.tagline)}\n---\n\n${listing.payload.instructions}\n`;
  const bytes = zipSync({ "SKILL.md": strToU8(text) }, { level: 0, mtime: new Date(2000, 0, 1) });
  const sha = createHash("sha256").update(bytes).digest("hex");
  return { bytes, sha, key: `skills/${listing.id}/versions/${listing.revision}-${sha}.zip` };
}

export const applyCommunityPublication = Effect.fn("CommunityPublication.apply")(function* (
  bindings: Bindings,
  { listing, active, ownerId, sequence }: CommunityPublication,
) {
  if (listing.kind !== "agent" && listing.kind !== "skill") return yield* new PublicationError({});
  yield* copyAppsCreatorProfile(bindings, ownerId);
  const database = appsD1(bindings);
  const catalog = listing.kind === "agent" ? "agents" : "skills";
  const slug = `community-${listing.id}`;
  const createdAt = Date.parse(listing.updatedAt);
  const statements = [
    database
      .prepare(`INSERT INTO marketplace_${catalog} (
      id, owner_user_id, approved_version_id, verified, created_at, updated_at, community_sequence${catalog === "skills" ? ", slug" : ""}
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6${catalog === "skills" ? ", ?7" : ""})
    ON CONFLICT(id) DO UPDATE SET approved_version_id = excluded.approved_version_id,
      verified = excluded.verified, updated_at = excluded.updated_at, community_sequence = excluded.community_sequence
    WHERE owner_user_id = excluded.owner_user_id AND community_sequence > 0 AND community_sequence < excluded.community_sequence`)
      .bind(
        listing.id,
        ownerId,
        active ? listing.revision : null,
        Number(active && listing.verified),
        createdAt,
        sequence,
        ...(catalog === "skills" ? [slug] : []),
      ),
  ];
  if (active && listing.kind === "agent") {
    statements.push(
      database
        .prepare(`INSERT INTO marketplace_agent_versions (
      id, agent_id, version, name, title, description, avatar_seed, skills_json, routines_json, status, created_at, reviewed_at
    ) SELECT ?1, id, (SELECT coalesce(max(version), 0) + 1 FROM marketplace_agent_versions WHERE agent_id = ?2),
      ?3, ?4, ?5, id, '[]', '[]', 'approved', ?6, ?7 FROM marketplace_agents
    WHERE id = ?2 AND approved_version_id = ?1 AND community_sequence = ?8 AND owner_user_id = ?9
    ON CONFLICT(id) DO NOTHING`)
        .bind(
          listing.revision,
          listing.id,
          listing.name,
          listing.tagline,
          listing.payload.instructions,
          createdAt,
          Date.now(),
          sequence,
          ownerId,
        ),
    );
  } else if (active && listing.kind === "skill") {
    const archive = skillArchive(listing, slug);
    yield* publicationCall(() =>
      bindings.SKILLS.put(archive.key, archive.bytes, {
        httpMetadata: { contentType: "application/zip", cacheControl: "no-store" },
      }),
    );
    statements.push(
      database
        .prepare(`INSERT INTO marketplace_skill_versions (
      id, skill_id, version, name, description, category, status, bundle_key, bundle_sha256, files_json, created_at, reviewed_at
    ) SELECT ?1, id, (SELECT coalesce(max(version), 0) + 1 FROM marketplace_skill_versions WHERE skill_id = ?2),
      ?3, ?4, 'other', 'approved', ?5, ?6, '["SKILL.md"]', ?7, ?8 FROM marketplace_skills
    WHERE id = ?2 AND approved_version_id = ?1 AND community_sequence = ?9 AND owner_user_id = ?10
    ON CONFLICT(id) DO NOTHING`)
        .bind(
          listing.revision,
          listing.id,
          listing.name,
          listing.tagline,
          archive.key,
          archive.sha,
          createdAt,
          Date.now(),
          sequence,
          ownerId,
        ),
    );
  }
  yield* publicationCall(() => database.batch(statements));
  yield* purgeCatalog(marketplaceCache(bindings), catalog);
});
