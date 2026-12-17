import { isValidSemver } from "@openbot/contracts/release-version";
import { Effect, Option, Schema } from "effect";
import { androidApkRelease, androidApkVersion } from "../lib/android-apk";
import { OPENBOT_LINKS } from "../lib/landing-links";
import { runApiEffect } from "./effect-runtime";

export type AvailableDownloadPlatform = "linux" | "macos" | "windows";

export type DownloadArchitecture = "arm64" | "x64";

interface DownloadManifestConfig {
  extension: ".appimage" | ".dmg" | ".exe";
  manifest: "latest-linux-arm64.yml" | "latest-linux.yml" | "latest-mac.yml" | "latest.yml";
}

const RELEASES_BASE_URL = "https://github.com/openbot-hub/openbot/releases";

const DOWNLOAD_PLATFORMS = ["linux", "macos", "windows"] as const satisfies readonly AvailableDownloadPlatform[];

function downloadManifest(
  platform: AvailableDownloadPlatform,
  architecture: DownloadArchitecture,
): DownloadManifestConfig {
  if (platform === "linux")
    return {
      extension: ".appimage",
      manifest: architecture === "arm64" ? "latest-linux-arm64.yml" : "latest-linux.yml",
    };
  if (platform === "macos") return { extension: ".dmg", manifest: "latest-mac.yml" };
  return { extension: ".exe", manifest: "latest.yml" };
}

export function isAvailableDownloadPlatform(value: string): value is AvailableDownloadPlatform {
  return DOWNLOAD_PLATFORMS.some((platform) => platform === value);
}

export function downloadArchitecture(platform: AvailableDownloadPlatform, arch: string | null): DownloadArchitecture {
  if (platform === "macos") return arch === "x64" ? "x64" : "arm64";
  if (platform === "linux") return arch === "arm64" ? "arm64" : "x64";
  return "x64";
}

function redirect(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      "cache-control": "no-store",
      location,
    },
  });
}

function findInstaller(
  manifest: string,
  extension: DownloadManifestConfig["extension"],
  macArchitecture: DownloadArchitecture | undefined,
): string | undefined {
  const assetLines = manifest.matchAll(/^\s*-\s+url:\s*["']?([^\s"']+)["']?\s*$/gim);
  for (const match of assetLines) {
    const asset = match[1];
    if (!asset?.toLowerCase().endsWith(extension) || !/^[a-z0-9][a-z0-9._+-]+$/i.test(asset)) continue;
    if (macArchitecture && asset.toLowerCase().includes("arm64") !== (macArchitecture === "arm64")) continue;
    return asset;
  }
  return undefined;
}

export function androidApkResponse(): Response {
  const version = androidApkVersion();
  if (version === undefined) return new Response("Not found", { status: 404 });
  return redirect(androidApkRelease(version).url);
}

function fallbackToReleases(platform: AvailableDownloadPlatform, reason: string): Response {
  console.warn(`latest-download: serving the releases page for ${platform} (${reason})`);
  return redirect(OPENBOT_LINKS.releases);
}

class DownloadManifestError extends Schema.TaggedError<DownloadManifestError>()("DownloadManifestError", {}) {}

const readManifest = Effect.fn("LatestDownload.readManifest")(function* (
  manifest: DownloadManifestConfig["manifest"],
  fetcher: typeof fetch,
) {
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      fetcher(`${RELEASES_BASE_URL}/latest/download/${manifest}`, {
        headers: { accept: "text/yaml, text/plain" },
        signal: AbortSignal.any([signal, AbortSignal.timeout(5_000)]),
      }),
    catch: () => new DownloadManifestError({}),
  });
  if (!response.ok) {
    yield* Effect.tryPromise({
      try: () => response.body?.cancel() ?? Promise.resolve(),
      catch: () => new DownloadManifestError({}),
    }).pipe(Effect.ignore);
    return { ok: false, status: response.status, text: "" };
  }
  const text = yield* Effect.tryPromise({
    try: () => response.text(),
    catch: () => new DownloadManifestError({}),
  });
  return { ok: true, status: response.status, text };
});

const latestDownload = Effect.fn("LatestDownload.resolve")(function* (
  platform: AvailableDownloadPlatform,
  fetcher: typeof fetch,
  architecture: DownloadArchitecture,
) {
  const config = downloadManifest(platform, architecture);
  const manifest = yield* readManifest(config.manifest, fetcher);
  if (!manifest.ok) return fallbackToReleases(platform, `manifest status ${manifest.status}`);
  const installer = findInstaller(manifest.text, config.extension, platform === "macos" ? architecture : undefined);
  if (!installer) return fallbackToReleases(platform, `no ${config.extension} asset in the manifest`);
  return redirect(`${RELEASES_BASE_URL}/latest/download/${encodeURIComponent(installer)}`);
});

const PUBLISHED_VERSION_FRESH_MS = 5 * 60_000;

let lastPublishedVersionCheck: { version: string | null; checkedAt: number } | undefined;

const latestPublishedVersion = Effect.fn("LatestDownload.publishedVersion")(function* (fetcher: typeof fetch) {
  const manifest = yield* readManifest("latest-linux.yml", fetcher);
  const version = /^version:\s*["']?([^\s"']+)["']?\s*$/m.exec(manifest.text)?.[1];
  if (!manifest.ok || version === undefined || !isValidSemver(version)) return yield* new DownloadManifestError({});
  return version;
});

export async function publishedDesktopVersion(fetcher: typeof fetch = fetch, now = Date.now()): Promise<string | null> {
  if (lastPublishedVersionCheck && now - lastPublishedVersionCheck.checkedAt < PUBLISHED_VERSION_FRESH_MS)
    return lastPublishedVersionCheck.version;
  const read = await runApiEffect(latestPublishedVersion(fetcher).pipe(Effect.option));
  if (Option.isNone(read)) console.warn("latest-download: could not read the published desktop version");
  const version = Option.isSome(read) ? read.value : (lastPublishedVersionCheck?.version ?? null);
  lastPublishedVersionCheck = { version, checkedAt: now };
  return version;
}

export function latestDownloadResponse(
  platform: AvailableDownloadPlatform,
  fetcher: typeof fetch = fetch,
  architecture: DownloadArchitecture = downloadArchitecture(platform, null),
) {
  return latestDownload(platform, fetcher, architecture).pipe(
    Effect.catch(() => Effect.sync(() => fallbackToReleases(platform, "the manifest request failed"))),
  );
}
