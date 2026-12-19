import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { selectedThemePalette } from "@openbot/contracts/app-appearance";
import { type CommunityListing, decodeCommunityListing } from "@openbot/contracts/community-marketplace";
import { Effect } from "effect";
import { AppearanceService } from "../src/main/appearance-service";
import { parseAppAppearancePreference } from "../src/main/ipc/app-inputs";
import { decodeAppAppearancePreference } from "../src/preload/app-decoding";
import {
  applyCommunityTheme,
  communityThemeId,
  type MarketplaceThemeCalls,
} from "../src/renderer/src/features/settings/community-theme";

const output = resolve(import.meta.dirname, "../.openbot-build/community-themes-e2e");
await mkdir(output, { recursive: true });
const profile = await mkdtemp(join(output, "profile-"));
const paletteDirectory = join(profile, "themes");
const path = join(profile, "appearance.json");
const local = join(paletteDirectory, "local.json");

const colors = {
  canvas: "#151a22",
  frame: "#151a22",
  sidebar: "#212733",
  surface: "#2b313d",
  text: "#fafafa",
  textMuted: "#bbc8d9",
  border: "#515964",
  accent: "#8bc4fa",
  accentForeground: "#102030",
  success: "#7fdb91",
  warning: "#ffdb75",
  danger: "#ff8888",
};

function listing(revision: string, version: string, accent: string): Extract<CommunityListing, { kind: "theme" }> {
  const parsed = decodeCommunityListing({
    id: "1f5abe2f-31bb-43f4-a542-0287a76cde7f",
    revision,
    version,
    kind: "theme",
    name: "Evening",
    tagline: "A dark palette",
    creator: "Test author",
    notes: "",
    verified: false,
    updatedAt: "2026-12-01T10:00:00.000Z",
    payload: { scheme: "dark", colors: { ...colors, accent } },
  });
  assert.equal(parsed.kind, "theme");
  return parsed;
}

async function openAppearance() {
  const service = new AppearanceService({ path, paletteDirectory, supportsTransparentWindow: true });
  await Effect.runPromise(service.load());
  return service;
}

try {
  await mkdir(paletteDirectory);
  const original = JSON.stringify({ name: "Local", appearance: "dark", colors });
  await writeFile(local, original);
  const service = await openAppearance();
  assert.equal(service.preference.palette, "local");
  const theme: MarketplaceThemeCalls = {
    read: async () => decodeAppAppearancePreference(service.preference),
    set: async (change) =>
      decodeAppAppearancePreference(await Effect.runPromise(service.set(parseAppAppearancePreference(change)))),
    listen: (listener) => service.subscribe((state) => listener(decodeAppAppearancePreference(state))),
  };
  const selected: (string | null)[] = [];
  const stop = theme.listen((state) => selected.push(state.palette));
  const first = listing("6f9884a1-e055-4f11-8c82-bf014a59d01f", "1.0.0", "#ffcb81");
  const update = listing("d55e0077-2758-487c-8e2a-93bb8f3888be", "1.1.0", "#90fcd4");
  const firstId = communityThemeId(first);
  const updateId = communityThemeId(update);
  const undoFirst = await applyCommunityTheme(first, { theme });
  assert.equal(service.preference.palette, firstId);
  assert.deepEqual(selectedThemePalette((await openAppearance()).preference)?.colors, first.payload.colors);
  const undoUpdate = await applyCommunityTheme(update, { theme });
  await undoFirst();
  const restarted = (await openAppearance()).preference;
  assert.equal(restarted.palette, updateId);
  assert.deepEqual(selectedThemePalette(restarted)?.colors, update.payload.colors);
  assert.deepEqual(
    restarted.palettes.map((entry) => entry.id),
    ["local", updateId],
  );
  await undoUpdate();
  assert.deepEqual(selectedThemePalette((await openAppearance()).preference)?.colors, first.payload.colors);
  await undoFirst();
  assert.equal((await openAppearance()).preference.palette, "local");
  const undoAfterSettings = await applyCommunityTheme(update, { theme });
  await Effect.runPromise(service.set(parseAppAppearancePreference({ appearance: "light", palette: null })));
  await undoAfterSettings();
  stop();
  assert.deepEqual(selected, [firstId, updateId, firstId, "local", updateId, null]);
  const restored = (await openAppearance()).preference;
  assert.equal(restored.appearance, "light");
  assert.equal(restored.palette, null);
  assert.deepEqual(
    restored.palettes.map((entry) => entry.id),
    ["local"],
  );
  assert.equal(await readFile(local, "utf8"), original);
  const unsafe = { ...update.payload, id: updateId, name: update.name, colors: { ...colors, accent: "url(example)" } };
  await assert.rejects(theme.set({ palette: updateId, marketplaceTheme: unsafe }));
  assert.deepEqual((await openAppearance()).preference, restored);
  await writeFile(
    join(output, "report.json"),
    JSON.stringify(
      { selected, restored, update: selectedThemePalette(restarted), invalidThemeRejected: true },
      null,
      2,
    ),
  );
} finally {
  await rm(profile, { recursive: true, force: true });
}
