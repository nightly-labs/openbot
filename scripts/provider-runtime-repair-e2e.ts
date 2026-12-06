import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { chmod, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { ProviderRuntimeSnapshot } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import lockValue from "../native-runtime.lock.json";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { ProviderRuntimeManager } from "../src/main/provider-runtime-manager";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-runtime-repair-e2e");
const WAIT_MS = 30_000;
const VERSION = "999.0.0";
const HOST = "codex-code-mode-host";
const root = await mkdtemp(join(tmpdir(), "openbot-provider-runtime-repair-"));

interface Step {
  phase: string;
  version: string | null;
  hostPresent: boolean;
  installFolderInode: number | null;
  archiveRequests: number;
  activations: number;
}

interface Report {
  passed: boolean;
  installed?: Step;
  repaired?: Step;
  removedAgain?: Step;
  error?: string;
}

const report: Report = { passed: false };

const packageRoot = join(root, "package");
mkdirSync(join(packageRoot, "bin"), { recursive: true });
mkdirSync(join(packageRoot, "codex-path"), { recursive: true });
writeFileSync(join(packageRoot, "codex-package.json"), JSON.stringify({ version: VERSION }));
writeFileSync(join(packageRoot, "bin", "codex"), `#!/bin/sh\necho "codex-cli ${VERSION}"\n`);
await chmod(join(packageRoot, "bin", "codex"), 0o755);
writeFileSync(join(packageRoot, "bin", HOST), "host");
writeFileSync(join(packageRoot, "codex-path", "rg"), "rg");
const archivePath = join(root, "codex.tar.gz");
execFileSync("tar", ["-czf", archivePath, "-C", packageRoot, "bin", "codex-path", "codex-package.json"]);
const archive = readFileSync(archivePath);
const license = Buffer.from("Apache License 2.0 (test copy)\n");
const sha256 = (value: Buffer) => createHash("sha256").update(value).digest("hex");

const pinned = parseAgentRuntimeLock(lockValue);
const lock = {
  ...pinned,
  codex: {
    ...pinned.codex,
    version: VERSION,
    tag: `rust-v${VERSION}`,
    licenseSha256: sha256(license),
    artifacts: {
      ...pinned.codex.artifacts,
      "linux-x64": {
        ...pinned.codex.artifacts["linux-x64"],
        assetSha256: sha256(archive),
        downloadBytes: archive.length,
        installedBytes: 1_000_000,
      },
    },
  },
};

let archiveRequests = 0;
let activations = 0;
const fetchImpl = async (input: string | URL | Request): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/LICENSE")) return new Response(license);
  if (url.endsWith(".tar.gz")) {
    archiveRequests += 1;
    return new Response(archive, { headers: { "content-length": String(archive.length) } });
  }
  return new Response("not found", { status: 404 });
};

const manager = new ProviderRuntimeManager({
  root: join(root, "store"),
  downloadRoot: join(root, "downloads"),
  platform: "linux",
  architecture: "x64",
  lock,
  fetchImpl,
  availableDiskBytes: async () => Number.MAX_SAFE_INTEGER,
  updateRuntime: (_runtime, install) =>
    install().pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          activations += 1;
        }),
      ),
      Effect.asVoid,
    ),
});

function step(): Step {
  const codex = manager.getStatus().providers.codex;
  const executable = manager.executablePath("codex");
  const installFolder = executable ? dirname(dirname(executable)) : null;
  return {
    phase: codex.phase,
    version: codex.version,
    hostPresent: executable ? existsSync(join(dirname(executable), HOST)) : false,
    installFolderInode: installFolder && existsSync(installFolder) ? statSync(installFolder).ino : null,
    archiveRequests,
    activations,
  };
}

function waitForRepair(): Promise<ProviderRuntimeSnapshot> {
  return new Promise((resolveWait, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out waiting for the Codex repair.")), WAIT_MS);
    const listener = (snapshot: ProviderRuntimeSnapshot) => {
      if (snapshot.providers.codex.phase !== "ready" || archiveRequests < 2) return;
      clearTimeout(timer);
      manager.off("status", listener);
      resolveWait(snapshot);
    };
    manager.on("status", listener);
  });
}

try {
  await runCauseEffect(manager.initialize());
  await runCauseEffect(manager.downloadAndWait("codex"));
  report.installed = step();
  const executable = manager.executablePath("codex");
  if (!executable) throw new Error("The managed Codex has no executable path.");

  await rm(join(dirname(executable), HOST));
  const repaired = waitForRepair();
  await runCauseEffect(manager.repairDamagedCopies());
  await repaired;
  report.repaired = step();

  await rm(join(dirname(executable), HOST));
  await runCauseEffect(manager.repairDamagedCopies());
  await runCauseEffect(manager.repairDamagedCopies());
  report.removedAgain = step();

  report.passed =
    report.installed.phase === "ready" &&
    report.installed.hostPresent &&
    report.installed.archiveRequests === 1 &&
    report.repaired.phase === "ready" &&
    report.repaired.version === VERSION &&
    report.repaired.hostPresent &&
    report.repaired.archiveRequests === 2 &&
    report.repaired.activations === report.installed.activations + 1 &&
    report.repaired.installFolderInode === report.installed.installFolderInode &&
    report.removedAgain.archiveRequests === 2 &&
    !report.removedAgain.hostPresent;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  await runCauseEffect(manager.stop()).catch(() => undefined);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(
  `provider-runtime-repair-e2e: ${report.passed ? "passed" : "failed"}, report in ${OUT}/report.json\n`,
);
if (!report.passed) process.exit(1);
