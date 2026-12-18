import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ProviderRuntimeSnapshot } from "@openbot/contracts/ipc";
import { zipSync } from "fflate";
import lockValue from "../native-runtime.lock.json";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { tarExecutable } from "../src/main/provider-runtime-archive";
import type { RuntimeTarget } from "../src/main/provider-runtime-descriptors";
import { ProviderRuntimeManager, runtimeTarget } from "../src/main/provider-runtime-manager";
import {
  antigravityAssetName,
  antigravityReleaseUrl,
  REMOTE_RUNTIME_LOCK_URL,
} from "../src/main/provider-runtime-releases";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";
import {
  isPinnedAlready,
  type PinFetch,
  parseCliArgs,
  pinAntigravityLockDocument,
  pinAntigravityRuntime,
} from "./pin-antigravity-runtime";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-runtime-antigravity-e2e");
const GITHUB_LATEST_URL = "https://api.github.com/repos/google-antigravity/antigravity-cli/releases/latest";
const BLOCKLIST_URL = "https://raw.githubusercontent.com/openbot-hub/openbot/main/provider-runtime-blocklist.json";
const TARGETS: readonly RuntimeTarget[] = ["darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64", "win32-x64"];
const WAIT_MS = 15_000;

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

interface Report {
  passed: boolean;
  manualUpstream?: {
    versionBeforeManual: string | null;
    offerBeforeManual: string | null;
    versionAfterManual: string | null;
    offerAfterManual: string | null;
  };
  firstInstall?: { version: string | null; offer: string | null };
  systemManualUpdate?: { offerBefore: string | null; versionAfter: string | null };
  rejectedRepair?: { versionAfterRepair: string | null; offerAfterRepair: string | null };
  lockRollout?: {
    versionAfterRollout: string | null;
    offerAfterRollout: string | null;
    versionAfterRestart: string | null;
  };
  untrustedRemoteLock?: { version: string | null; offer: string | null };
  pinScript?: { version: string; digestRejected: boolean };
}

function sha256(data: Buffer | Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function currentTarget(): RuntimeTarget {
  const target = runtimeTarget(process.platform, process.arch);
  if (!target) throw new Error(`Unsupported platform: ${process.platform}-${process.arch}`);
  return target;
}

async function buildFakeAntigravityArchive(version: string, target: RuntimeTarget): Promise<FakeArchive> {
  const executable = target === "win32-x64" ? "antigravity.exe" : "antigravity";
  const assetName = antigravityAssetName(target);
  const url = antigravityReleaseUrl(version, target);
  const binaryBytes = Buffer.from(`#!/bin/sh\necho ${version}\n`, "utf8");
  const work = await mkdtemp(join(tmpdir(), "openbot-agy-e2e-archive-"));
  try {
    let archiveBytes: Buffer;
    if (target === "win32-x64") {
      archiveBytes = Buffer.from(zipSync({ [executable]: new Uint8Array(binaryBytes) }));
    } else {
      await writeFile(join(work, executable), binaryBytes, { mode: 0o755 });
      const archivePath = join(work, assetName);
      execFileSync(tarExecutable(), ["-czf", archivePath, "-C", work, executable]);
      archiveBytes = await readFile(archivePath);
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

async function seedInstalledPinned(root: string, archive: FakeArchive, content?: string): Promise<void> {
  const binDir = join(root, "antigravity", archive.target, archive.version, "bin");
  await mkdir(binDir, { recursive: true });
  await writeFile(join(binDir, archive.executable), content ?? `#!/bin/sh\necho ${archive.version}\n`, {
    mode: 0o755,
  });
}

function waitForStatus(
  manager: ProviderRuntimeManager,
  label: string,
  check: (snapshot: ProviderRuntimeSnapshot) => boolean,
): Promise<ProviderRuntimeSnapshot> {
  const current = manager.getStatus();
  if (check(current)) return Promise.resolve(current);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      manager.off("status", listener);
      reject(new Error(`Timed out waiting for ${label}.`));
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
}): PinFetch {
  const byUrl = new Map(options.archives.map((archive) => [archive.url, archive]));
  return async (input) => {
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

async function createFakePinRelease(version: string) {
  const work = await mkdtemp(join(tmpdir(), "openbot-pin-agy-e2e-"));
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

const root = await mkdtemp(join(tmpdir(), "openbot-provider-runtime-antigravity-e2e-"));
const report: Report = { passed: false };
const managers: ProviderRuntimeManager[] = [];

try {
  if (process.platform !== "win32") {
    const target = currentTarget();
    const v1 = await buildFakeAntigravityArchive("1.5.4", target);
    const v2 = await buildFakeAntigravityArchive("1.5.5", target);
    const v3 = await buildFakeAntigravityArchive("1.5.6", target);
    const bundledLock = lockWithAntigravity(v1);
    const remoteLock = lockWithAntigravity(v2);

    const manualRoot = join(root, "manual");
    await seedInstalledPinned(manualRoot, v1);
    const manual = new ProviderRuntimeManager({
      root: manualRoot,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ upstream: v3, remoteLock: bundledLock, archives: [v1, v3] }),
    });
    managers.push(manual);
    const manualPhases: string[] = [];
    manual.on("status", (snapshot) => manualPhases.push(snapshot.providers.antigravity.phase));
    await runCauseEffect(manual.initialize());
    manual.startUpdateChecks();
    await runCauseEffect(manual.checkForUpdates()).catch(() => undefined);
    assert.ok(!manualPhases.includes("downloading"), "upstream GitHub release must not auto-update Antigravity");
    const beforeManual = manual.getStatus().providers.antigravity;
    assert.equal(beforeManual.version, "1.5.4");
    assert.equal(beforeManual.availableVersion, "1.5.6");
    await runCauseEffect(manual.downloadAndWait("antigravity"));
    const afterManual = manual.getStatus().providers.antigravity;
    assert.equal(afterManual.version, "1.5.6");
    assert.equal(afterManual.availableVersion, null);
    report.manualUpstream = {
      versionBeforeManual: beforeManual.version,
      offerBeforeManual: beforeManual.availableVersion ?? null,
      versionAfterManual: afterManual.version,
      offerAfterManual: afterManual.availableVersion ?? null,
    };

    const first = new ProviderRuntimeManager({
      root: join(root, "first"),
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ upstream: v3, remoteLock, archives: [v1, v2, v3] }),
    });
    managers.push(first);
    await runCauseEffect(first.initialize());
    first.startUpdateChecks();
    await runCauseEffect(first.checkForUpdates()).catch(() => undefined);
    await runCauseEffect(first.downloadAndWait("antigravity"));
    const installed = first.getStatus().providers.antigravity;
    assert.equal(installed.version, "1.5.5");
    assert.equal(installed.availableVersion, "1.5.6");
    report.firstInstall = { version: installed.version, offer: installed.availableVersion ?? null };

    const systemUpdate = new ProviderRuntimeManager({
      root: join(root, "system-update"),
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ upstream: v3, remoteLock, archives: [v1, v2, v3] }),
    });
    managers.push(systemUpdate);
    await runCauseEffect(systemUpdate.initialize());
    systemUpdate.setSystemVersion("antigravity", "1.5.4");
    systemUpdate.startUpdateChecks();
    await runCauseEffect(systemUpdate.checkForUpdates()).catch(() => undefined);
    const systemOffer = systemUpdate.getStatus().providers.antigravity.availableVersion ?? null;
    assert.equal(systemOffer, "1.5.6");
    await runCauseEffect(systemUpdate.downloadAndWait("antigravity"));
    const afterSystemUpdate = systemUpdate.getStatus().providers.antigravity;
    assert.equal(afterSystemUpdate.version, "1.5.6");
    assert.equal(afterSystemUpdate.availableVersion, null);
    report.systemManualUpdate = { offerBefore: systemOffer, versionAfter: afterSystemUpdate.version };

    const repairRoot = join(root, "rejected-repair");
    await seedInstalledPinned(repairRoot, v1, "#!/bin/sh\necho corrupted\n");
    const repair = new ProviderRuntimeManager({
      root: repairRoot,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ upstream: v3, remoteLock, archives: [v1, v2, v3] }),
    });
    managers.push(repair);
    await runCauseEffect(repair.initialize());
    assert.equal(repair.getStatus().providers.antigravity.phase, "not-downloaded");
    const repairedReady = waitForStatus(
      repair,
      "rejected copy repair to pinned lock version",
      (snapshot) =>
        snapshot.providers.antigravity.phase === "ready" && snapshot.providers.antigravity.version === "1.5.5",
    );
    repair.startUpdateChecks();
    const afterRepair = await repairedReady;
    assert.equal(afterRepair.providers.antigravity.version, "1.5.5");
    assert.equal(afterRepair.providers.antigravity.availableVersion, "1.5.6");
    report.rejectedRepair = {
      versionAfterRepair: afterRepair.providers.antigravity.version,
      offerAfterRepair: afterRepair.providers.antigravity.availableVersion ?? null,
    };

    const rolloutRoot = join(root, "rollout");
    await seedInstalledPinned(rolloutRoot, v1);
    const rollout = new ProviderRuntimeManager({
      root: rolloutRoot,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ upstream: v3, remoteLock, archives: [v1, v2, v3] }),
    });
    managers.push(rollout);
    await runCauseEffect(rollout.initialize());
    const rolledOut = waitForStatus(
      rollout,
      "lock rollout to 1.5.5",
      (snapshot) =>
        snapshot.providers.antigravity.phase === "ready" && snapshot.providers.antigravity.version === "1.5.5",
    );
    rollout.startUpdateChecks();
    const afterRollout = await rolledOut;
    assert.equal(afterRollout.providers.antigravity.version, "1.5.5");
    assert.equal(afterRollout.providers.antigravity.availableVersion, "1.5.6");
    const installRecord = await stat(join(rolloutRoot, "antigravity", target, "1.5.5", "openbot-install.json"));
    assert.equal(installRecord.isFile(), true);
    await runCauseEffect(rollout.stop());

    const restarted = new ProviderRuntimeManager({
      root: rolloutRoot,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: async () => {
        throw new TypeError("offline");
      },
    });
    managers.push(restarted);
    const offline = await runCauseEffect(restarted.initialize());
    assert.equal(offline.providers.antigravity.phase, "ready");
    assert.equal(offline.providers.antigravity.version, "1.5.5");
    report.lockRollout = {
      versionAfterRollout: afterRollout.providers.antigravity.version,
      offerAfterRollout: afterRollout.providers.antigravity.availableVersion ?? null,
      versionAfterRestart: offline.providers.antigravity.version,
    };

    const tamperedRoot = join(root, "tampered");
    await seedInstalledPinned(tamperedRoot, v1);
    const tamperedLock = lockWithAntigravity(v2);
    tamperedLock.antigravity.artifacts[target].url = "https://evil.example/agy_cli.tar.gz";
    const tampered = new ProviderRuntimeManager({
      root: tamperedRoot,
      lock: bundledLock,
      isProviderOn: (provider) => provider === "antigravity",
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      fetchImpl: mockFetchFor({ remoteLock: tamperedLock, archives: [v1, v2] }),
    });
    managers.push(tampered);
    await runCauseEffect(tampered.initialize());
    tampered.startUpdateChecks();
    await runCauseEffect(tampered.checkForUpdates()).catch(() => undefined);
    const tamperedStatus = tampered.getStatus().providers.antigravity;
    assert.equal(tamperedStatus.version, "1.5.4");
    assert.equal(tamperedStatus.availableVersion, null);
    report.untrustedRemoteLock = {
      version: tamperedStatus.version,
      offer: tamperedStatus.availableVersion ?? null,
    };
  }

  const pinVersion = "1.9.0";
  const fakeRelease = await createFakePinRelease(pinVersion);
  const pinFetch: PinFetch = async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === "https://api.github.com/repos/google-antigravity/antigravity-cli/releases/tags/1.9.0") {
      return new Response(JSON.stringify({ tag_name: pinVersion, assets: fakeRelease.assets }), {
        headers: { "content-type": "application/json" },
      });
    }
    const bytes = fakeRelease.downloads.get(url);
    if (bytes) return new Response(new Uint8Array(bytes), { status: 200 });
    return new Response("not found", { status: 404 });
  };
  const pin = await pinAntigravityRuntime({ version: pinVersion, fetchImpl: pinFetch, runBinary: false });
  for (const target of TARGETS) {
    const executable = target === "win32-x64" ? "antigravity.exe" : "antigravity";
    const expected = fakeRelease.expectedBinaries.get(target);
    assert.equal(pin.artifacts[target].installedBytes, expected?.size);
    assert.equal(pin.artifacts[target].files[`bin/${executable}`], expected?.sha256);
  }
  const originalLockText = await readFile(resolve(import.meta.dirname, "../native-runtime.lock.json"), "utf8");
  const rewrittenLockText = pinAntigravityLockDocument(originalLockText, pin);
  assert.equal(isPinnedAlready(pin, parseAgentRuntimeLock(JSON.parse(rewrittenLockText))), true);
  assert.ok(
    rewrittenLockText.includes('"darwin-arm64": ["Sunshine.app/Contents/MacOS/Sunshine", "web-server", "streamer"]'),
  );
  assert.deepEqual(parseCliArgs(["1.5.5", "--dry-run"]), { version: "1.5.5", dryRun: true });
  assert.throws(() => parseCliArgs(["--unknown"]), /Unknown option/u);

  const badAssets = fakeRelease.assets.map((asset, index) =>
    index === 0 ? { ...asset, digest: `sha256:${"0".repeat(64)}` } : asset,
  );
  const badPinFetch: PinFetch = async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === GITHUB_LATEST_URL) {
      return new Response(JSON.stringify({ tag_name: pinVersion, assets: badAssets }), {
        headers: { "content-type": "application/json" },
      });
    }
    const bytes = fakeRelease.downloads.get(url);
    if (bytes) return new Response(new Uint8Array(bytes), { status: 200 });
    return new Response("not found", { status: 404 });
  };
  let digestRejected = false;
  try {
    await pinAntigravityRuntime({ fetchImpl: badPinFetch, runBinary: false });
  } catch (error) {
    digestRejected = error instanceof Error && error.message.includes("SHA-256 mismatch");
  }
  assert.equal(digestRejected, true, "pin script must reject mismatched archive digests");
  report.pinScript = { version: pin.version, digestRejected };

  report.passed = true;
} finally {
  for (const manager of managers) await runCauseEffect(manager.stop()).catch(() => undefined);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
