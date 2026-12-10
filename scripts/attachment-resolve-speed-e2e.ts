import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, open, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Effect } from "effect";
import { AttachmentFiles } from "../src/backend/attachment-files";

const workspace = dirname(dirname(import.meta.filename));
const artifactPath = join(workspace, ".openbot-build", "attachment-resolve-speed-e2e.json");
const FILE_BYTES = 100 * 1024 * 1024;
const VIDEO_PIECE_BYTES = 512 * 1024;
const REPEATED_RESOLVES = 200;
const SETTLED_MS = 2_100;

async function untilSettled(path: string): Promise<void> {
  for (;;) {
    const metadata = await stat(path, { bigint: true });
    const changed = Number((metadata.mtimeNs > metadata.ctimeNs ? metadata.mtimeNs : metadata.ctimeNs) / 1_000_000n);
    const remaining = changed + SETTLED_MS - Date.now();
    if (remaining <= 0) return;
    await new Promise((done) => setTimeout(done, remaining));
  }
}

async function timed<T>(work: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const started = performance.now();
  const value = await work();
  return { value, ms: performance.now() - started };
}

async function overwriteFirstByte(path: string, value: number): Promise<void> {
  const handle = await open(path, "r+");
  try {
    await handle.write(Buffer.from([value]), 0, 1, 0);
  } finally {
    await handle.close();
  }
}

async function run() {
  const root = await mkdtemp(join(tmpdir(), "openbot-attachment-resolve-speed-"));
  try {
    const files = new AttachmentFiles({ userDataPath: join(root, "user-data"), sharedRoot: join(root, "shared") });
    await Effect.runPromise(files.initialize());
    const sourceDirectory = join(root, "sources");
    await mkdir(sourceDirectory, { recursive: true });
    const sourcePath = join(sourceDirectory, "clip.mp4");
    const bytes = randomBytes(FILE_BYTES);
    await writeFile(sourcePath, bytes);
    const drafts = await Effect.runPromise(files.prepareDrafts([sourcePath], []));
    const draft = drafts[0];
    assert.ok(draft);
    const [attachment] = await Effect.runPromise(
      files.commitMessageTransfer(
        "speed-transfer",
        { kind: "user" },
        ["recipient"],
        "speed-message",
        new Date().toISOString(),
        [draft.path],
      ),
    );
    assert.ok(attachment);
    await untilSettled(attachment.path);

    const first = await timed(() => Effect.runPromise(files.resolveTransfer(attachment)));
    assert.ok(first.value);
    const repeated = await timed(async () => {
      for (let index = 0; index < REPEATED_RESOLVES; index += 1)
        assert.ok(await Effect.runPromise(files.resolveTransfer(attachment)));
    });
    const repeatedMs = repeated.ms / REPEATED_RESOLVES;

    const original = bytes[0] ?? 0;
    await overwriteFirstByte(attachment.path, (original + 1) % 256);
    const changed = await Effect.runPromise(files.resolveTransfer(attachment));
    assert.equal(changed, null, "a changed file with the same size must be refused");
    await overwriteFirstByte(attachment.path, original);
    const restored = await Effect.runPromise(files.resolveTransfer(attachment));
    assert.ok(restored, "the file with its original bytes must resolve again");

    const videoPieces = Math.ceil(FILE_BYTES / VIDEO_PIECE_BYTES);
    return {
      status: "pass",
      fileBytes: FILE_BYTES,
      firstResolveMs: Math.round(first.ms * 10) / 10,
      repeatedResolveMs: Math.round(repeatedMs * 1000) / 1000,
      speedup: Math.round(first.ms / repeatedMs),
      videoPieces,
      fullVideoResolveMsBefore: Math.round(first.ms * videoPieces),
      fullVideoResolveMsAfter: Math.round(first.ms + repeatedMs * (videoPieces - 1)),
      changedFileRefused: true,
      restoredFileResolved: true,
    };
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

try {
  const report = await run();
  await mkdir(dirname(artifactPath), { recursive: true });
  await writeFile(artifactPath, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Attachment resolve speed E2E passed. Report: ${artifactPath}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  await mkdir(dirname(artifactPath), { recursive: true });
  await writeFile(artifactPath, `${JSON.stringify({ status: "fail", error: message }, null, 2)}\n`);
  process.stderr.write(`Attachment resolve speed E2E failed: ${message}\n`);
  process.exitCode = 1;
}
