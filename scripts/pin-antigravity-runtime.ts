import { execFileSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { z } from "zod";
import { ANTIGRAVITY_UPDATE_ENV } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  assertSafeArchive,
  extractArchive,
  extractZipTree,
  rejectNonRegularFiles,
} from "../src/main/provider-runtime-archive";
import type { RuntimeTarget } from "../src/main/provider-runtime-descriptors";
import { antigravityAssetName, antigravityReleaseUrl } from "../src/main/provider-runtime-releases";
import { type AgentRuntimeLock, loadAgentRuntimeLock, parseAgentRuntimeLock } from "./agent-runtime-lock";
import { sha256, sha256File } from "./remote-desktop-runtime-release";

const REPOSITORY = "google-antigravity/antigravity-cli";
const LICENSE = "Proprietary";
const LICENSE_URL = "https://antigravity.google/terms";
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/u;
const SHA256_DIGEST = /^sha256:([0-9a-f]{64})$/u;
const TARGET_IDS: readonly RuntimeTarget[] = ["darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64", "win32-x64"];

const releaseSchema = z.object({
  tag_name: z.string().regex(VERSION_PATTERN),
  assets: z.array(
    z.object({
      name: z.string(),
      size: z.number().int().positive(),
      digest: z.string().regex(SHA256_DIGEST).optional(),
    }),
  ),
});

export type AntigravityRuntimePin = AgentRuntimeLock["antigravity"];
type AntigravityArtifactPin = AntigravityRuntimePin["artifacts"][RuntimeTarget];

export type PinFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface PinAntigravityOptions {
  version?: string | undefined;
  fetchImpl?: PinFetch;
  runBinary?: boolean;
  token?: string | undefined;
}

export async function pinAntigravityRuntime(input: PinAntigravityOptions = {}): Promise<AntigravityRuntimePin> {
  const fetchImpl = input.fetchImpl ?? fetch;
  if (input.version !== undefined && !VERSION_PATTERN.test(input.version)) {
    throw new Error(`Not an Antigravity CLI release version: ${input.version}`);
  }
  const token = [input.token, process.env.GITHUB_TOKEN, process.env.GH_TOKEN]
    .find((value) => Boolean(value?.trim()))
    ?.trim();
  const releaseUrl = input.version
    ? `https://api.github.com/repos/${REPOSITORY}/releases/tags/${encodeURIComponent(input.version)}`
    : `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const release = releaseSchema.parse(
    JSON.parse(Buffer.from(await fetchBytes(fetchImpl, releaseUrl, headers)).toString("utf8")),
  );
  if (input.version !== undefined && release.tag_name !== input.version) {
    throw new Error(`Expected release ${input.version}, received ${release.tag_name}.`);
  }
  const version = release.tag_name;
  const pinTarget = (target: RuntimeTarget) => pinArtifact(fetchImpl, target, version, release.assets, input.runBinary);
  const artifacts: AntigravityRuntimePin["artifacts"] = {
    "darwin-arm64": await pinTarget("darwin-arm64"),
    "darwin-x64": await pinTarget("darwin-x64"),
    "linux-x64": await pinTarget("linux-x64"),
    "linux-arm64": await pinTarget("linux-arm64"),
    "win32-x64": await pinTarget("win32-x64"),
  };
  return {
    version,
    license: LICENSE,
    licenseUrl: LICENSE_URL,
    artifacts,
  };
}

async function pinArtifact(
  fetchImpl: PinFetch,
  target: RuntimeTarget,
  version: string,
  assets: readonly z.output<typeof releaseSchema>["assets"][number][],
  runBinary = true,
): Promise<AntigravityArtifactPin> {
  const assetName = antigravityAssetName(target);
  const asset = assets.find((entry) => entry.name === assetName);
  const expectedSha256 = asset?.digest ? (SHA256_DIGEST.exec(asset.digest)?.[1] ?? null) : null;
  if (!asset || !expectedSha256) {
    throw new Error(`Release ${version} is missing a SHA-256 asset entry for ${assetName}.`);
  }
  const url = antigravityReleaseUrl(version, target);
  const archiveBytes = await fetchBytes(fetchImpl, url);
  if (archiveBytes.byteLength !== asset.size) {
    throw new Error(`Expected ${asset.size} bytes for ${assetName}, received ${archiveBytes.byteLength}.`);
  }
  const actualSha256 = sha256(archiveBytes);
  if (actualSha256 !== expectedSha256) {
    throw new Error(`SHA-256 mismatch for ${assetName}: expected ${expectedSha256}, received ${actualSha256}.`);
  }
  const executable = target === "win32-x64" ? "antigravity.exe" : "antigravity";
  const temporaryRoot = await mkdtemp(join(tmpdir(), "openbot-antigravity-pin-"));
  try {
    const archive = join(temporaryRoot, assetName);
    const bin = join(temporaryRoot, "bin");
    await writeFile(archive, archiveBytes, { mode: 0o600 });
    await mkdir(bin, { recursive: true });
    const message = `The ${target} Antigravity archive has an unexpected layout.`;
    if (target === "win32-x64") {
      await runCauseEffect(extractZipTree(archive, bin, [executable], message));
    } else {
      await runCauseEffect(assertSafeArchive(archive, [executable], message));
      await runCauseEffect(extractArchive(archive, bin));
      await runCauseEffect(rejectNonRegularFiles(bin));
    }
    const binary = join(bin, executable);
    const info = await stat(binary);
    if (!info.isFile()) {
      throw new Error(`The ${target} Antigravity archive is missing ${executable}.`);
    }
    if (runBinary && target === `${process.platform}-${process.arch}`) {
      if (target !== "win32-x64") await chmod(binary, 0o755);
      const printed = execFileSync(binary, ["--version"], {
        encoding: "utf8",
        env: { ...process.env, ...ANTIGRAVITY_UPDATE_ENV },
        windowsHide: true,
      }).trim();
      if (printed !== version) {
        throw new Error(`The ${target} binary prints "${printed}" and not "${version}".`);
      }
    }
    return {
      url,
      assetSha256: expectedSha256,
      downloadBytes: archiveBytes.byteLength,
      installedBytes: info.size,
      executable,
      files: {
        [`bin/${executable}`]: await sha256File(binary),
      },
    };
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true });
  }
}

async function fetchBytes(fetchImpl: PinFetch, url: string, headers: Record<string, string> = {}): Promise<Buffer> {
  const response = await fetchImpl(url, {
    headers: { "User-Agent": "OpenBot-runtime-pin", ...headers },
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`${url} answered HTTP ${response.status}.`);
  return Buffer.from(await response.arrayBuffer());
}

export function isPinnedAlready(pin: AntigravityRuntimePin, lock: AgentRuntimeLock): boolean {
  return JSON.stringify(pin) === JSON.stringify(lock.antigravity);
}

function findObjectSpan(source: string, openBraceIndex: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = openBraceIndex; index < source.length; index += 1) {
    const ch = source[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }
  throw new Error('Could not find the end of the "antigravity" block in native-runtime.lock.json.');
}

export function pinAntigravityLockDocument(source: string, pin: AntigravityRuntimePin): string {
  const parsed = JSON.parse(source);
  parseAgentRuntimeLock({ ...parsed, antigravity: pin });
  const keyMatch = /^ {2}"antigravity": \{/mu.exec(source);
  if (!keyMatch || keyMatch.index === undefined) {
    throw new Error('Could not find the "antigravity" block in native-runtime.lock.json.');
  }
  const openBraceIndex = keyMatch.index + keyMatch[0].length - 1;
  const closeBraceEnd = findObjectSpan(source, openBraceIndex);
  const formatted = JSON.stringify(pin, null, 2)
    .split("\n")
    .map((line, index) => (index === 0 ? line : `  ${line}`))
    .join("\n");
  const updated = `${source.slice(0, openBraceIndex)}${formatted}${source.slice(closeBraceEnd)}`;
  const verified = parseAgentRuntimeLock(JSON.parse(updated));
  if (!isPinnedAlready(pin, verified)) {
    throw new Error("Updated native-runtime.lock.json did not match the pinned Antigravity entry.");
  }
  return updated;
}

export function parseCliArgs(argv: readonly string[]): { version?: string | undefined; dryRun: boolean } {
  let version: string | undefined;
  let dryRun = false;
  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}. Usage: bun run pin:antigravity-runtime [version] [--dry-run]`);
    } else if (version === undefined) {
      version = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}. Usage: bun run pin:antigravity-runtime [version] [--dry-run]`);
    }
  }
  return { version, dryRun };
}

if (import.meta.main) {
  const { version, dryRun } = parseCliArgs(process.argv.slice(2));
  const pin = await pinAntigravityRuntime({ version });
  const sourceRoot = process.cwd();
  const lockPath = resolve(sourceRoot, "native-runtime.lock.json");
  const lock = await loadAgentRuntimeLock(sourceRoot).catch(() => null);
  for (const target of TARGET_IDS) {
    if (target !== `${process.platform}-${process.arch}`) {
      process.stdout.write(`This host cannot run the ${target} binary, so its version is not asserted.\n`);
    }
  }
  if (dryRun) {
    process.stdout.write(`${JSON.stringify({ antigravity: pin }, null, 2)}\n`);
    if (lock && isPinnedAlready(pin, lock)) {
      process.stdout.write(`native-runtime.lock.json already pins Antigravity CLI ${pin.version}.\n`);
    } else {
      process.stdout.write(`Run without --dry-run to update native-runtime.lock.json.\n`);
    }
  } else if (lock && isPinnedAlready(pin, lock)) {
    process.stdout.write(`native-runtime.lock.json already pins Antigravity CLI ${pin.version}.\n`);
  } else {
    const raw = await readFile(lockPath, "utf8");
    await writeFile(lockPath, pinAntigravityLockDocument(raw, pin));
    process.stdout.write(
      `Pinned Antigravity CLI ${pin.version} in native-runtime.lock.json. Merge to main to trigger the update for OpenBot users.\n`,
    );
  }
}
