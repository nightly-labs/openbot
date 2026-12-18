import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ProviderRuntimeSnapshot } from "@openbot/contracts/ipc";
import { zipSync } from "fflate";
import { afterEach, describe, expect, it } from "vitest";
import lockValue from "../../native-runtime.lock.json";
import { parseAgentRuntimeLock } from "../../scripts/agent-runtime-lock";
import { runCauseEffect } from "../backend/effect-boundary";
import { tarExecutable } from "./provider-runtime-archive";
import type { RuntimeTarget } from "./provider-runtime-descriptors";
import { ProviderRuntimeManager, runtimeTarget } from "./provider-runtime-manager";
import { antigravityAssetName, antigravityReleaseUrl, REMOTE_RUNTIME_LOCK_URL } from "./provider-runtime-releases";

const GITHUB_LATEST_URL = "https://api.github.com/repos/google-antigravity/antigravity-cli/releases/latest";
const BLOCKLIST_URL = "https://raw.githubusercontent.com/openbot-hub/openbot/main/provider-runtime-blocklist.json";
const WAIT_MS = 15_000;

const cleanups: Array<() => Promise<void> | void> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

function sha256(data: Buffer | Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function currentTarget(): RuntimeTarget {
  const target = runtimeTarget(process.platform, process.arch);
  if (!target) throw new Error(`Unsupported test platform: ${process.platform}-${process.arch}`);
  return target;
}

interface FakeArchive {
  version: string;
  target: RuntimeTarget;
  executable: "antigravity" | "antigravity.exe";
  assetName: string;
  url: string;
  archiveBytes: Buffer;
  assetSha256: string;
  binarySha256: string;
  installedBytes: number;
}

async function buildFakeAntigravityArchive(version: string, target: RuntimeTarget): Promise<FakeArchive> {
  const executable = target === "win32-x64" ? "antigravity.exe" : "antigravity";
  const assetName = antigravityAssetName(target);
  const url = antigravityReleaseUrl(version, target);
  const script = `#!/bin/sh\necho ${version}\n`;
  const binaryBytes = Buffer.from(script, "utf8");
  const work = await mkdtemp(join(tmpdir(), "openbot-agy-archive-"));
  try {
    let archiveBytes: Buffer;
    if (target === "win32-x64") {
      archiveBytes = Buffer.from(zipSync({ [executable]: new Uint8Array(binaryBytes) }));
    } else {
      const binaryPath = join(work, executable);
      await writeFile(binaryPath, binaryBytes, { mode: 0o755 });
      const archivePath = join(work, assetName);
      execFileSync(tarExecutable(), ["-czf", archivePath, "-C", work, executable]);
      archiveBytes = await readFileBytes(archivePath);
    }
    return {
      version,
      target,
      executable,
      assetName,
      url,
      archiveBytes,
      assetSha256: sha256(archiveBytes),
      binarySha256: sha256(binaryBytes),
      installedBytes: binaryBytes.byteLength,
    };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function readFileBytes(path: string): Promise<Buffer> {
  const { readFile } = await import("node:fs/promises");
  return readFile(path);
}

function lockWithAntigravity(archive: FakeArchive) {
  const lock = parseAgentRuntimeLock(structuredClone(lockValue));
  lock.antigravity.version = archive.version;
  lock.antigravity.artifacts[archive.target] = {
    url: archive.url,
    assetSha256: archive.assetSha256,
    downloadBytes: archive.archiveBytes.byteLength,
    installedBytes: archive.installedBytes,
    executable: archive.executable,
    files: { [`bin/${archive.executable}`]: archive.binarySha256 },
  };
  return lock;
}

async function seedInstalledPinned(root: string, archive: FakeArchive): Promise<void> {
  const binDir = join(root, "antigravity", archive.target, archive.version, "bin");
  await mkdir(binDir, { recursive: true });
  await writeFile(join(binDir, archive.executable), `#!/bin/sh\necho ${archive.version}\n`, { mode: 0o755 });
}

function waitForStatus(
  manager: ProviderRuntimeManager,
  check: (snapshot: ProviderRuntimeSnapshot) => boolean,
): Promise<ProviderRuntimeSnapshot> {
  const current = manager.getStatus();
  if (check(current)) return Promise.resolve(current);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      manager.off("status", listener);
      reject(new Error("Timed out waiting for provider runtime status."));
    }, WAIT_MS);
    const listener = (snapshot: ProviderRuntimeSnapshot) => {
      if (!check(snapshot)) return;
      clearTimeout(timer);
      manager.off("status", listener);
      resolve(snapshot);
    };
    manager.on("status", listener);
  });
}

function mockFetchFor(options: {
  upstream?: FakeArchive;
  remoteLock?: ReturnType<typeof lockWithAntigravity>;
  archives: readonly FakeArchive[];
  blocked?: readonly string[];
}) {
  const byUrl = new Map(options.archives.map((archive) => [archive.url, archive]));
  return async (input: string | URL | Request): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === BLOCKLIST_URL) {
      return new Response(JSON.stringify({ schemaVersion: 1, blocked: { antigravity: options.blocked ?? [] } }), {
        headers: { "content-type": "application/json" },
      });
    }
    if (url === REMOTE_RUNTIME_LOCK_URL && options.remoteLock) {
      return new Response(JSON.stringify(options.remoteLock), {
        headers: { "content-type": "application/json" },
      });
    }
    if (url === GITHUB_LATEST_URL && options.upstream) {
      return new Response(
        JSON.stringify({
          tag_name: options.upstream.version,
          assets: [
            {
              name: options.upstream.assetName,
              size: options.upstream.archiveBytes.byteLength,
              digest: `sha256:${options.upstream.assetSha256}`,
            },
          ],
        }),
        { headers: { "content-type": "application/json" } },
      );
    }
    const archive = byUrl.get(url);
    if (archive) {
      return new Response(new Uint8Array(archive.archiveBytes), {
        status: 200,
        headers: { "content-length": String(archive.archiveBytes.byteLength) },
      });
    }
    throw new TypeError(`Unmocked fetch URL: ${url}`);
  };
}

describe.skipIf(process.platform === "win32")("antigravity managed CLI update policy", () => {
  it("does not auto-update from newer upstream GitHub releases, but allows manual update in Settings", async () => {
    const target = currentTarget();
    const root = await mkdtemp(join(tmpdir(), "openbot-agy-manual-"));
    cleanups.push(() => rm(root, { recursive: true, force: true }));
    const v1 = await buildFakeAntigravityArchive("1.5.4", target);
    const v3 = await buildFakeAntigravityArchive("1.5.6", target);
    const bundledLock = lockWithAntigravity(v1);
    await seedInstalledPinned(root, v1);

    const manager = new ProviderRuntimeManager({
      root,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ upstream: v3, remoteLock: bundledLock, archives: [v1, v3] }),
    });
    cleanups.push(() => runCauseEffect(manager.stop()));
    const phases: string[] = [];
    manager.on("status", (snapshot) => phases.push(snapshot.providers.antigravity.phase));

    await runCauseEffect(manager.initialize());
    manager.startUpdateChecks();
    await runCauseEffect(manager.checkForUpdates()).catch(() => undefined);

    expect(phases).not.toContain("downloading");
    const status = manager.getStatus().providers.antigravity;
    expect(status.phase).toBe("ready");
    expect(status.version).toBe("1.5.4");
    expect(status.availableVersion).toBe("1.5.6");

    await runCauseEffect(manager.downloadAndWait("antigravity"));
    const updated = manager.getStatus().providers.antigravity;
    expect(updated.phase).toBe("ready");
    expect(updated.version).toBe("1.5.6");
    expect(updated.availableVersion).toBeNull();
  });

  it("installs the lock version on first download even when a newer upstream release exists", async () => {
    const target = currentTarget();
    const root = await mkdtemp(join(tmpdir(), "openbot-agy-first-install-"));
    cleanups.push(() => rm(root, { recursive: true, force: true }));
    const v1 = await buildFakeAntigravityArchive("1.5.4", target);
    const v2 = await buildFakeAntigravityArchive("1.5.5", target);
    const v3 = await buildFakeAntigravityArchive("1.5.6", target);
    const bundledLock = lockWithAntigravity(v1);
    const remoteLock = lockWithAntigravity(v2);

    const manager = new ProviderRuntimeManager({
      root,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ upstream: v3, remoteLock, archives: [v1, v2, v3] }),
    });
    cleanups.push(() => runCauseEffect(manager.stop()));

    await runCauseEffect(manager.initialize());
    manager.startUpdateChecks();
    await runCauseEffect(manager.checkForUpdates()).catch(() => undefined);
    await runCauseEffect(manager.downloadAndWait("antigravity"));

    const installed = manager.getStatus().providers.antigravity;
    expect(installed.phase).toBe("ready");
    expect(installed.version).toBe("1.5.5");
    expect(installed.availableVersion).toBe("1.5.6");
  });

  it("auto-updates installed users when native-runtime.lock.json advances on main and keeps the version after restart", async () => {
    const target = currentTarget();
    const root = await mkdtemp(join(tmpdir(), "openbot-agy-lock-rollout-"));
    cleanups.push(() => rm(root, { recursive: true, force: true }));
    const v1 = await buildFakeAntigravityArchive("1.5.4", target);
    const v2 = await buildFakeAntigravityArchive("1.5.5", target);
    const v3 = await buildFakeAntigravityArchive("1.5.6", target);
    const bundledLock = lockWithAntigravity(v1);
    const remoteLock = lockWithAntigravity(v2);
    await seedInstalledPinned(root, v1);

    const manager = new ProviderRuntimeManager({
      root,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ upstream: v3, remoteLock, archives: [v1, v2, v3] }),
    });
    cleanups.push(() => runCauseEffect(manager.stop()));

    await runCauseEffect(manager.initialize());
    const updatedToLock = waitForStatus(
      manager,
      (snapshot) =>
        snapshot.providers.antigravity.phase === "ready" && snapshot.providers.antigravity.version === "1.5.5",
    );
    manager.startUpdateChecks();
    const afterRollout = await updatedToLock;

    expect(afterRollout.providers.antigravity.version).toBe("1.5.5");
    expect(afterRollout.providers.antigravity.availableVersion).toBe("1.5.6");
    const recordStat = await stat(join(root, "antigravity", target, "1.5.5", "openbot-install.json"));
    expect(recordStat.isFile()).toBe(true);

    await runCauseEffect(manager.stop());

    const restarted = new ProviderRuntimeManager({
      root,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: async () => {
        throw new TypeError("offline");
      },
    });
    cleanups.push(() => runCauseEffect(restarted.stop()));
    const offlineStatus = await runCauseEffect(restarted.initialize());

    expect(offlineStatus.providers.antigravity.phase).toBe("ready");
    expect(offlineStatus.providers.antigravity.version).toBe("1.5.5");
  });

  it("ignores a remote native-runtime.lock.json entry with an untrusted download URL", async () => {
    const target = currentTarget();
    const root = await mkdtemp(join(tmpdir(), "openbot-agy-bad-lock-"));
    cleanups.push(() => rm(root, { recursive: true, force: true }));
    const v1 = await buildFakeAntigravityArchive("1.5.4", target);
    const v2 = await buildFakeAntigravityArchive("1.5.5", target);
    const bundledLock = lockWithAntigravity(v1);
    const tamperedLock = lockWithAntigravity(v2);
    tamperedLock.antigravity.artifacts[target].url = "https://evil.example/agy_cli.tar.gz";
    await seedInstalledPinned(root, v1);

    const manager = new ProviderRuntimeManager({
      root,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ remoteLock: tamperedLock, archives: [v1, v2] }),
    });
    cleanups.push(() => runCauseEffect(manager.stop()));

    await runCauseEffect(manager.initialize());
    manager.startUpdateChecks();
    await runCauseEffect(manager.checkForUpdates()).catch(() => undefined);

    expect(manager.getStatus().providers.antigravity.version).toBe("1.5.4");
    expect(manager.getStatus().providers.antigravity.availableVersion).toBeNull();
  });
});
