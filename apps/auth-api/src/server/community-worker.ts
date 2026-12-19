import { Effect } from "effect";
import { CommunityMarketplace } from "./community-marketplace";
import { applyCommunityPublication } from "./community-publication";
import { GitHubInstallationTokens } from "./github-installation-tokens";
import { primaryD1 } from "./observed-d1";
import type { WorkerBindings } from "./types";

type Bindings = Pick<
  WorkerBindings,
  | "DB"
  | "SKILLS"
  | "APPS_DB"
  | "APPS_D1_MODE"
  | "APPS_D1_COMPARE_SAMPLE"
  | "APPS_D1_REPLICA_READS"
  | "CATALOG_CACHE"
  | "GITHUB_APP_CLIENT_ID"
  | "GITHUB_APP_PRIVATE_KEY"
  | "COMMUNITY_MARKETPLACE_ENABLED"
  | "AUTH_EXPOSE_DEVELOPMENT_CODE"
>;

export function communityMarketplace(bindings: Bindings) {
  const clientId = bindings.GITHUB_APP_CLIENT_ID?.trim();
  const privateKey = bindings.GITHUB_APP_PRIVATE_KEY?.trim();
  const enabled = bindings.COMMUNITY_MARKETPLACE_ENABLED === "on" && bindings.AUTH_EXPOSE_DEVELOPMENT_CODE !== "true";
  const github =
    enabled && clientId && privateKey
      ? new GitHubInstallationTokens({ clientId, privateKey, fetch: (input, init) => fetch(input, init) })
      : undefined;
  return new CommunityMarketplace({
    database: primaryD1(bindings.DB),
    ...(github ? { github } : {}),
    publish: (change) => applyCommunityPublication(bindings, change),
  });
}

export function syncCommunityMarketplace(bindings: Omit<Bindings, "SKILLS"> & Partial<Pick<Bindings, "SKILLS">>) {
  if (!bindings.SKILLS) return Effect.void;
  return communityMarketplace({ ...bindings, SKILLS: bindings.SKILLS })
    .sync()
    .pipe(Effect.catchCause(() => Effect.sync(() => console.warn("Marketplace synchronization failed."))));
}
