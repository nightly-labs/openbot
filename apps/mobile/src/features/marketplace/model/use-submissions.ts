import type { CommunityListing, CommunitySubmission } from "@openbot/contracts/community-marketplace";
import { skipToken, useQuery } from "@tanstack/react-query";
import { useMobileSession, useQueryScope } from "@/features/auth/context/mobile-session-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { myCommunitySubmissions } from "../api/marketplace-catalog";
import type { MarketplaceKind } from "./marketplace-listings";

export type MobileSubmission = Omit<CommunitySubmission, "listing"> & {
  listing: Extract<CommunityListing, { kind: MarketplaceKind }>;
};

export function isMobileSubmission(entry: CommunitySubmission): entry is MobileSubmission {
  return entry.listing.kind === "app" || entry.listing.kind === "agent" || entry.listing.kind === "skill";
}

export function useSubmissions() {
  const { session } = useMobileSession();
  const key = queryKeys.marketplaceSubmissions(useQueryScope());
  const query = useQuery({
    queryKey: key,
    queryFn: session ? ({ signal }) => myCommunitySubmissions(session, signal) : skipToken,
    retry: false,
    gcTime: 0,
  });
  return { session, key, query };
}
