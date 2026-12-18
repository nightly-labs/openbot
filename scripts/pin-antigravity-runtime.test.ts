import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { tarExecutable } from "../src/main/provider-runtime-archive";
import type { RuntimeTarget } from "../src/main/provider-runtime-descriptors";
import { antigravityAssetName, antigravityReleaseUrl } from "../src/main/provider-runtime-releases";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";
import {
  isPinnedAlready,
  type PinFetch,
  parseCliArgs,
  pinAntigravityLockDocument,
  pinAntigravityRuntime,
} from "./pin-antigravity-runtime";

const TARGETS: readonly RuntimeTarget[] = ["darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64", "win32-x64"];

function sha256(data: Buffer | Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

async function createFakeRelease(version: string) {
  const work = await mkdtemp(join(tmpdir(), "openbot-pin-agy-test-"));
  const assets: { name: string; size: number; digest: string }[] = [];
  const downloads = new Map<string, Buffer>();
  const expectedBinaries = new Map<RuntimeTarget, { sha256: string; size: number }>();
  try {
    for (const target of TARGETS) {
      const executable = target === "win32-x64" ? "antigravity.exe" : "antigravity";
      const assetName = antigravityAssetName(target);
      const binaryBytes = Buffer.from(`#!/bin/sh\necho ${version}\n# ${target}\n`, "utf8");
      expectedBinaries.set(target, { sha256: sha256(binaryBytes), size: binaryBytes.byteLength });
      let archiveBytes: Buffer;
      if (target === "win32-x64") {
        archiveBytes = Buffer.from(zipSync({ [executable]: new Uint8Array(binaryBytes) }));
      } else {
        const dir = join(work, target);
        const { mkdir } = await import("node:fs/promises");
        await mkdir(dir, { recursive: true });
        await writeFile(join(dir, executable), binaryBytes, { mode: 0o755 });
        const archivePath = join(work, `${target}-${assetName}`);
        execFileSync(tarExecutable(), ["-czf", archivePath, "-C", dir, executable]);
        archiveBytes = await readFile(archivePath);
      }
      assets.push({ name: assetName, size: archiveBytes.byteLength, digest: `sha256:${sha256(archiveBytes)}` });
      downloads.set(antigravityReleaseUrl(version, target), archiveBytes);
    }
    return { assets, downloads, expectedBinaries };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

describe("pin-antigravity-runtime", () => {
  it("pins all five targets from a release and rewrites only the antigravity block in native-runtime.lock.json", async () => {
    const version = "1.9.0";
    const release = await createFakeRelease(version);
    const fetchImpl: PinFetch = async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url === "https://api.github.com/repos/google-antigravity/antigravity-cli/releases/tags/1.9.0") {
        return new Response(JSON.stringify({ tag_name: version, assets: release.assets }), {
          headers: { "content-type": "application/json" },
        });
      }
      const bytes = release.downloads.get(url);
      if (bytes) return new Response(new Uint8Array(bytes), { status: 200 });
      return new Response("not found", { status: 404 });
    };

    const pin = await pinAntigravityRuntime({ version, fetchImpl, runBinary: false });
    expect(pin.version).toBe(version);
    expect(pin.license).toBe("Proprietary");
    expect(pin.licenseUrl).toBe("https://antigravity.google/terms");
    for (const target of TARGETS) {
      const executable = target === "win32-x64" ? "antigravity.exe" : "antigravity";
      const expected = release.expectedBinaries.get(target);
      expect(pin.artifacts[target].installedBytes).toBe(expected?.size);
      expect(pin.artifacts[target].files[`bin/${executable}`]).toBe(expected?.sha256);
    }

    const original = await readFile(resolve(import.meta.dirname, "../native-runtime.lock.json"), "utf8");
    const updated = pinAntigravityLockDocument(original, pin);
    const parsed = parseAgentRuntimeLock(JSON.parse(updated));
    expect(isPinnedAlready(pin, parsed)).toBe(true);
    expect(updated).toContain('"darwin-arm64": ["Sunshine.app/Contents/MacOS/Sunshine", "web-server", "streamer"]');
  });

  it("rejects an archive whose digest does not match the release asset digest", async () => {
    const version = "1.9.1";
    const release = await createFakeRelease(version);
    const badAssets = release.assets.map((asset, index) =>
      index === 0 ? { ...asset, digest: `sha256:${"0".repeat(64)}` } : asset,
    );
    const fetchImpl: PinFetch = async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url === "https://api.github.com/repos/google-antigravity/antigravity-cli/releases/latest") {
        return new Response(JSON.stringify({ tag_name: version, assets: badAssets }), {
          headers: { "content-type": "application/json" },
        });
      }
      const bytes = release.downloads.get(url);
      if (bytes) return new Response(new Uint8Array(bytes), { status: 200 });
      return new Response("not found", { status: 404 });
    };

    await expect(pinAntigravityRuntime({ fetchImpl, runBinary: false })).rejects.toThrow("SHA-256 mismatch");
  });

  it("parses CLI arguments", () => {
    expect(parseCliArgs([])).toEqual({ version: undefined, dryRun: false });
    expect(parseCliArgs(["1.5.5"])).toEqual({ version: "1.5.5", dryRun: false });
    expect(parseCliArgs(["1.5.5", "--dry-run"])).toEqual({ version: "1.5.5", dryRun: true });
    expect(parseCliArgs(["--dry-run"])).toEqual({ version: undefined, dryRun: true });
    expect(() => parseCliArgs(["--unknown"])).toThrow("Unknown option");
  });
});
