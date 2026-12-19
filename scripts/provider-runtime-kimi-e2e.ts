import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { zipSync } from "fflate";
import lockValue from "../native-runtime.lock.json";
import { startCliCodeLogin } from "../src/backend/agent/cli-code-login";
import { kimiLoginArgs } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { tarExecutable } from "../src/main/provider-runtime-archive";
import { providerRuntimeDescriptor, type RuntimeTarget } from "../src/main/provider-runtime-descriptors";
import { ProviderRuntimeManager, runtimeTarget } from "../src/main/provider-runtime-manager";
import { latestRelease } from "../src/main/provider-runtime-releases";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";

const out = resolve(import.meta.dirname, "../.openbot-build/provider-runtime-kimi-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-kimi-download-"));
const packages = process.env.OPENBOT_KIMI_PACKAGES;
const configuredPath = process.env.OPENBOT_KIMI_PATH;
const host = runtimeTarget(process.platform, process.arch);
const registry = "https://registry.npmjs.org/@moonshot-ai/kimi-code/latest";
const repository = "https://github.com/MoonshotAI/kimi-code";
const targets: RuntimeTarget[] = [];
const report = {
  passed: false,
  officialArchives: Boolean(packages),
  targets,
  automaticUpgrade: false,
  corruptCopiesRejected: 0,
};
const hash = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");

async function checkExternalCli(manager: ProviderRuntimeManager, current: string, next: string) {
  try {
    await runCauseEffect(manager.initialize());
    manager.setSystemVersion("kimi", current);
    manager.startUpdateChecks();
    const system = (await runCauseEffect(manager.checkForUpdates())).providers.kimi;
    assert.equal(system.phase, "ready");
    assert.equal(system.version, current);
    assert.equal(system.availableVersion, next);
    process.env.OPENBOT_KIMI_PATH = join(root, "own", "kimi");
    manager.setSystemVersion("kimi", null);
    const configured = (await runCauseEffect(manager.checkForUpdates())).providers.kimi;
    assert.equal(configured.phase, "ready");
    assert.equal(configured.version, current);
    assert.equal(configured.availableVersion, null);
  } finally {
    delete process.env.OPENBOT_KIMI_PATH;
    await runCauseEffect(manager.stop());
  }
}

async function checkLogin(executable: string, folder: string) {
  const env = { HOME: folder, KIMI_CODE_HOME: join(folder, "state") };
  for (const region of ["global", "mainland-cn"] as const) {
    const argv = await runCauseEffect(kimiLoginArgs({ executable }, env, { code: true, region }));
    assert.deepEqual(argv, ["login", "--region", region]);
    if (packages) continue;
    const prompt = await runCauseEffect(
      Effect.scoped(
        Effect.gen(function* () {
          const login = yield* startCliCodeLogin({ flow: "device", executable, argv, env, timeoutMs: 5_000 });
          return yield* login.prompt;
        }),
      ),
    );
    assert.ok(prompt?.flow === "device");
    assert.equal(prompt.userCode, "TEST-CODE");
    assert.equal(prompt.verificationUrl, "https://kimi.example/device");
  }
}

async function install(target: RuntimeTarget) {
  const lock = parseAgentRuntimeLock(lockValue);
  const { version, legacy } = lock.kimi;
  const artifact = lock.kimi.artifacts[target];
  const windows = target === "win32-x64";
  const local = target === host && (!windows || Boolean(packages));
  const folder = join(root, target);
  await mkdir(folder);
  const license = packages ? await readFile(join(packages, "LICENSE")) : Buffer.from("Local license");
  const executable = artifact.executable;
  const archive = join(packages ?? folder, artifact.asset);
  if (!packages) {
    const binary = Buffer.from(`#!/bin/sh
if [ "$1" != "login" ]; then echo ${version}; exit; fi
if [ "$2" = "--help" ]; then echo "kimi login --region device-code"; exit; fi
echo "Opening browser for Kimi device login: https://kimi.example/device" >&2
echo "If the browser did not open, paste the URL above and enter code: TEST-CODE" >&2
read -r input
`);
    if (windows) await writeFile(archive, zipSync({ [executable]: new Uint8Array(binary) }));
    else {
      const source = join(folder, "source");
      await mkdir(source);
      await writeFile(join(source, executable), binary, { mode: 0o755 });
      execFileSync(tarExecutable(), ["-czf", archive, "-C", source, executable]);
    }
    const bytes = await readFile(archive);
    artifact.assetSha256 = hash(bytes);
    artifact.downloadBytes = bytes.length;
    artifact.files = { [executable]: hash(binary) };
    lock.kimi.licenseSha256 = hash(license);
  }
  const hasLegacy = local && !windows;
  if (hasLegacy) {
    const previous = join(folder, "kimi", target, legacy.version);
    const old = `#!/bin/sh\necho "kimi, version ${legacy.version}"\n`;
    await mkdir(join(previous, "bin"), { recursive: true });
    await writeFile(join(previous, "bin", executable), old, { mode: 0o755 });
    await writeFile(join(previous, "LICENSE"), "Old license");
    legacy.licenseSha256 = hash("Old license");
    legacy.artifacts[target].files = { [executable]: hash(old) };
  }
  const tag = `%40moonshot-ai/kimi-code%40${version}`;
  const spec = providerRuntimeDescriptor("kimi").spec(target, lock);
  assert.equal(spec.url, `${repository}/releases/download/${tag}/kimi-code-${target}.${windows ? "zip" : "tar.gz"}`);
  let downloads = 0;
  const manager = (enabled = local) =>
    new ProviderRuntimeManager({
      root: folder,
      platform: windows ? "win32" : target.startsWith("darwin-") ? "darwin" : "linux",
      architecture: target.endsWith("arm64") ? "arm64" : "x64",
      isProviderOn: (provider) => provider === "kimi" && enabled,
      availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
      lock,
      fetchImpl: async (input) => {
        const url = input instanceof Request ? input.url : String(input);
        if (url === registry) return Response.json({ name: "@moonshot-ai/kimi-code", version });
        if (url === spec.url) {
          downloads++;
          return new Response(Bun.file(archive), { headers: { "content-length": String(artifact.downloadBytes) } });
        }
        if (url === `${repository}/raw/${tag}/LICENSE`) return new Response(new Uint8Array(license));
        throw new TypeError("Unexpected download.");
      },
    });
  if (hasLegacy) {
    const disabled = manager(false);
    try {
      await runCauseEffect(disabled.initialize());
      disabled.startUpdateChecks();
      const status = (await runCauseEffect(disabled.checkForUpdates())).providers.kimi;
      assert.equal(status.phase, "ready");
      assert.equal(status.version, legacy.version);
      assert.equal(status.availableVersion, null);
      assert.equal(downloads, 0);
    } finally {
      await runCauseEffect(disabled.stop());
    }
    await checkExternalCli(manager(), legacy.version, version);
    assert.equal(downloads, 0, "A system CLI or an explicit path prevents the automatic upgrade.");
  }
  const first = manager();
  try {
    const initial = (await runCauseEffect(first.initialize())).providers.kimi;
    assert.equal(initial.version, hasLegacy ? legacy.version : null);
    if (hasLegacy) {
      assert.equal(initial.phase, "ready");
      const ready = once(first, "ready", { signal: AbortSignal.timeout(30_000) });
      first.startUpdateChecks();
      assert.equal(first.getStatus().providers.kimi.availableVersion, null, "A managed upgrade needs no user action.");
      const [runtime] = await ready;
      assert.equal(runtime, "kimi");
      report.automaticUpgrade = true;
    } else await runCauseEffect(first.downloadAndWait("kimi"));
    const status = first.getStatus().providers.kimi;
    assert.equal(status.phase, "ready");
    assert.equal(status.version, version);
    assert.equal(downloads, 1);
    const path = first.executablePath("kimi");
    assert.ok(path);
    if (local) await checkLogin(path, folder);
  } finally {
    await runCauseEffect(first.stop());
  }
  const restarted = manager();
  try {
    const restored = (await runCauseEffect(restarted.initialize())).providers.kimi;
    assert.equal(restored.version, version);
    assert.equal(restored.phase, "ready");
    restarted.startUpdateChecks();
    await runCauseEffect(restarted.checkForUpdates());
    assert.equal(downloads, 1);
  } finally {
    await runCauseEffect(restarted.stop());
  }
  await writeFile(join(folder, "kimi", target, version, "LICENSE"), "Damaged copy");
  const damaged = manager();
  try {
    const afterDamage = (await runCauseEffect(damaged.initialize())).providers.kimi;
    assert.notEqual(afterDamage.version, version);
    if (hasLegacy) {
      assert.equal(afterDamage.phase, "ready");
      assert.equal(afterDamage.version, legacy.version);
    }
    report.corruptCopiesRejected++;
  } finally {
    await runCauseEffect(damaged.stop());
  }
  report.targets.push(target);
}

async function releaseChecks() {
  const lock = parseAgentRuntimeLock(lockValue);
  const target = "darwin-arm64";
  const version = "2.99.0";
  const tag = `@moonshot-ai/kimi-code@${version}`;
  const asset = { name: "kimi-code-darwin-arm64.tar.gz", size: 456, digest: `sha256:${"a".repeat(64)}` };
  const lookup = (changes: {
    tag_name?: string;
    prerelease?: boolean;
    assets?: { name: string; size: number; digest: string | null }[];
  }) =>
    runCauseEffect(
      latestRelease("kimi", {
        target,
        lock,
        fetch: async (input) => {
          const url = String(input);
          if (url === registry) return Response.json({ name: "@moonshot-ai/kimi-code", version });
          assert.equal(
            url,
            `https://api.github.com/repos/MoonshotAI/kimi-code/releases/tags/${encodeURIComponent(tag)}`,
          );
          return Response.json({ tag_name: tag, draft: false, prerelease: false, assets: [asset], ...changes });
        },
      }),
    );
  const next = await lookup({});
  assert.equal(next.version, version);
  assert.equal(next.url, `${repository}/releases/download/%40moonshot-ai/kimi-code%40${version}/${asset.name}`);
  assert.equal(next.archiveDigest?.hex, "a".repeat(64));
  await assert.rejects(lookup({ tag_name: "kimi-code-desktop@2.99.0" }));
  await assert.rejects(lookup({ prerelease: true }));
  await assert.rejects(lookup({ assets: [{ ...asset, digest: null }] }));
}

try {
  delete process.env.OPENBOT_KIMI_PATH;
  await releaseChecks();
  for (const target of ["darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64", "win32-x64"] as const)
    await install(target);
  report.passed = true;
  process.stdout.write("Kimi Code download and update checks passed.\n");
} finally {
  if (configuredPath !== undefined) process.env.OPENBOT_KIMI_PATH = configuredPath;
  await mkdir(out, { recursive: true });
  await writeFile(join(out, packages ? "packages.json" : "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { force: true, recursive: true });
}
