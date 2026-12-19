import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Stream } from "effect";
import { Tar } from "effect/encoding";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { assertSafeArchive, extractArchive, listArchiveNames } from "../src/main/provider-runtime-archive";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-runtime-tar-fallback-e2e");
const ROOTS = ["bin", "codex-path", "codex-package.json"];
const ROOT_ERROR = "wrong root";
const root = await mkdtemp(join(tmpdir(), "openbot-tar-fallback-"));

interface Check {
  name: string;
  passed: boolean;
  detail: string;
}

const checks: Check[] = [];
const record = (name: string, passed: boolean, detail: string) => checks.push({ name, passed, detail });

async function outcome(effect: Effect.Effect<unknown, { readonly cause: unknown }>): Promise<string> {
  try {
    await runCauseEffect(effect);
    return "ok";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function treeDigest(folder: string): Record<string, string> {
  const result: Record<string, string> = {};
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      const key = relative(folder, path).split("\\").join("/");
      if (entry.isDirectory()) {
        result[`${key}/`] = "dir";
        walk(path);
      } else result[key] = createHash("sha256").update(readFileSync(path)).digest("hex");
    }
  };
  walk(folder);
  return result;
}

async function encodedArchive(name: string, entries: readonly Tar.Entry[]): Promise<string> {
  const chunks = await Effect.runPromise(
    Stream.fromIterable(entries).pipe(Stream.pipeThroughChannel(Tar.encode()), Stream.runCollect),
  );
  const path = join(root, name);
  writeFileSync(path, gzipSync(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)))));
  return path;
}

const failure = {
  unsafe: sourceText("error.provider.archiveUnsafePath"),
  special: sourceText("error.provider.archiveSpecialFile"),
};

try {
  const source = join(root, "package");
  const longFolder = join(source, "codex-path", "a".repeat(60), "b".repeat(60));
  mkdirSync(join(source, "bin"), { recursive: true });
  mkdirSync(longFolder, { recursive: true });
  mkdirSync(join(source, "codex-path", "empty"), { recursive: true });
  writeFileSync(join(source, "codex-package.json"), JSON.stringify({ version: "999.0.0" }));
  writeFileSync(join(source, "bin", "codex.exe"), Buffer.alloc(3 * 1024 * 1024 + 17, 7));
  writeFileSync(join(source, "bin", "codex-code-mode-host.exe"), "host");
  writeFileSync(join(longFolder, "rg.exe"), "rg");
  const codexArchive = join(root, "codex.tar.gz");
  execFileSync("tar", ["-czf", codexArchive, "-C", source, "."]);
  const gnuNames = execFileSync("tar", ["-tzf", codexArchive], { encoding: "utf8" }).split("\n").filter(Boolean);

  const systemRoot = join(root, "Windows");
  mkdirSync(join(systemRoot, "System32"), { recursive: true });
  process.env.SystemRoot = systemRoot;
  Object.defineProperty(process, "platform", { value: "win32" });

  const names = await runCauseEffect(listArchiveNames(codexArchive));
  const sameNames =
    JSON.stringify(names.map((name) => name.replace(/\/$/u, ""))) ===
    JSON.stringify(gnuNames.map((name) => name.replace(/\/$/u, "")));
  record("listing without tar.exe matches system tar", sameNames, `${names.length} entries`);

  const checked = await outcome(assertSafeArchive(codexArchive, ROOTS, ROOT_ERROR));
  record("Codex-shaped archive passes the safety check", checked === "ok", checked);

  const destination = join(root, "Użytkownik Ąę", "staging");
  mkdirSync(destination, { recursive: true });
  const extracted = await outcome(extractArchive(codexArchive, destination));
  const sameTree = JSON.stringify(treeDigest(destination)) === JSON.stringify(treeDigest(source));
  record("extraction without tar.exe gives the same files", extracted === "ok" && sameTree, extracted);

  const wrongRoot = await outcome(assertSafeArchive(codexArchive, ["package"], ROOT_ERROR));
  record("an entry outside the allowed roots is refused", wrongRoot === ROOT_ERROR, wrongRoot);

  const traversal = await encodedArchive("traversal.tar.gz", [
    Tar.file("bin/codex.exe", "x"),
    Tar.file("../evil.txt", "evil"),
  ]);
  const traversalChecked = await outcome(assertSafeArchive(traversal, ROOTS, ROOT_ERROR));
  record("a .. entry is refused by the safety check", traversalChecked === failure.unsafe, traversalChecked);
  const traversalTarget = join(root, "traversal", "staging");
  mkdirSync(traversalTarget, { recursive: true });
  const traversalExtracted = await outcome(extractArchive(traversal, traversalTarget));
  record(
    "a .. entry is refused by the extraction and writes nothing outside",
    traversalExtracted === failure.unsafe && !existsSync(join(root, "traversal", "evil.txt")),
    traversalExtracted,
  );

  const symlink = await encodedArchive("symlink.tar.gz", [
    Tar.file("bin/codex.exe", "x"),
    Tar.symlink("bin/link", "codex.exe"),
  ]);
  const symlinkChecked = await outcome(assertSafeArchive(symlink, ROOTS, ROOT_ERROR));
  record("a symlink is refused without links", symlinkChecked === failure.special, symlinkChecked);
  const unsafeLink = await encodedArchive("unsafe-link.tar.gz", [Tar.symlink("bin/link", "../../outside")]);
  const unsafeLinkChecked = await outcome(assertSafeArchive(unsafeLink, ROOTS, ROOT_ERROR, { links: true }));
  record("an unsafe symlink target is refused with links", unsafeLinkChecked === failure.special, unsafeLinkChecked);
  const safeLinkChecked = await outcome(assertSafeArchive(symlink, ROOTS, ROOT_ERROR, { links: true }));
  record("a safe symlink passes the check with links", safeLinkChecked === "ok", safeLinkChecked);
  const symlinkTarget = join(root, "symlink", "staging");
  mkdirSync(symlinkTarget, { recursive: true });
  const symlinkExtracted = await outcome(extractArchive(symlink, symlinkTarget));
  record("the extraction writes no symlink", symlinkExtracted === failure.special, symlinkExtracted);

  const hardlink = await encodedArchive("hardlink.tar.gz", [
    Tar.file("bin/codex.exe", "x"),
    Tar.hardlink("bin/copy.exe", "bin/codex.exe"),
  ]);
  const hardlinkChecked = await outcome(assertSafeArchive(hardlink, ROOTS, ROOT_ERROR, { links: true }));
  record("a hard link is refused", hardlinkChecked === failure.special, hardlinkChecked);

  const duplicate = await encodedArchive("duplicate.tar.gz", [
    Tar.file("bin/codex.exe", "first"),
    Tar.file("bin/codex.exe", "second"),
  ]);
  const duplicateTarget = join(root, "duplicate", "staging");
  mkdirSync(duplicateTarget, { recursive: true });
  const duplicateExtracted = await outcome(extractArchive(duplicate, duplicateTarget));
  record(
    "a repeated entry keeps the last copy, as tar does",
    duplicateExtracted === "ok" && readFileSync(join(duplicateTarget, "bin", "codex.exe"), "utf8") === "second",
    duplicateExtracted,
  );

  const notGzip = join(root, "not-gzip.tar.gz");
  writeFileSync(notGzip, "this is not a gzip file");
  const notGzipChecked = await outcome(assertSafeArchive(notGzip, ROOTS, ROOT_ERROR));
  record("a damaged archive fails", notGzipChecked !== "ok", notGzipChecked);

  const missingChecked = await outcome(listArchiveNames(join(root, "missing.tar.gz")));
  record("a missing archive fails", missingChecked.includes("ENOENT"), missingChecked);

  const brokenTar = join(systemRoot, "System32", "tar.exe");
  writeFileSync(brokenTar, "#!/bin/sh\nexit 2\n");
  await chmod(brokenTar, 0o755);
  const brokenChecked = await outcome(assertSafeArchive(codexArchive, ROOTS, ROOT_ERROR));
  const brokenTarget = join(root, "broken", "staging");
  mkdirSync(brokenTarget, { recursive: true });
  const brokenExtracted = await outcome(extractArchive(codexArchive, brokenTarget));
  record(
    "a tar.exe that starts and fails is not replaced by the fallback",
    brokenChecked !== "ok" && brokenExtracted !== "ok" && readdirSync(brokenTarget).length === 0,
    `${brokenChecked} | ${brokenExtracted}`,
  );
} catch (error) {
  record("script", false, error instanceof Error ? (error.stack ?? error.message) : String(error));
} finally {
  await rm(root, { recursive: true, force: true });
}

const passed = checks.length > 0 && checks.every((check) => check.passed);
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
for (const check of checks) process.stdout.write(`${check.passed ? "PASS" : "FAIL"} ${check.name}: ${check.detail}\n`);
process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
if (!passed) process.exit(1);
