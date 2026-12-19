import type { AppAppearancePreference, SetAppAppearancePreferenceInput } from "@openbot/contracts/app-appearance";
import { type CommunityListing, isMarketplaceTheme } from "@openbot/contracts/community-marketplace";

type Theme = Extract<CommunityListing, { kind: "theme" }>;

export type MarketplaceThemeSelection = Pick<AppAppearancePreference, "palette" | "palettes">;

export interface MarketplaceThemeCalls {
  read: () => Promise<MarketplaceThemeSelection>;
  listen: (listener: (selection: MarketplaceThemeSelection) => void) => () => void;
  set: (
    change: { palette: string | null } & Pick<SetAppAppearancePreferenceInput, "marketplaceTheme" | "expectedPalette">,
  ) => Promise<MarketplaceThemeSelection>;
}

export function communityThemeId(listing: Theme): string {
  return `marketplace-${listing.revision}`;
}

export async function applyCommunityTheme(
  listing: Theme,
  { theme }: { theme: MarketplaceThemeCalls },
): Promise<() => Promise<void>> {
  const before = await theme.read();
  const previous = before.palettes.find((palette) => palette.id === before.palette);
  const id = communityThemeId(listing);
  const applied = await theme.set({
    palette: id,
    expectedPalette: before.palette,
    marketplaceTheme: { id, name: listing.name, scheme: listing.payload.scheme, colors: { ...listing.payload.colors } },
  });
  if (applied.palette !== id) throw new Error();
  return async () => {
    await theme.set({
      palette: before.palette,
      expectedPalette: id,
      ...(isMarketplaceTheme(previous) ? { marketplaceTheme: previous } : {}),
    });
  };
}
