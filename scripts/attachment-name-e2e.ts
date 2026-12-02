import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, open, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { isOpenableAttachmentName } from "@openbot/contracts/attachment-files";
import { Effect } from "effect";
import { AttachmentFiles, type StoredDraft, type StoredGeneratedAttachment } from "../src/backend/attachment-files";

const workspace = dirname(dirname(import.meta.filename));
const artifactPath = join(workspace, ".openbot-build", "attachment-name-e2e.json");
const longFileName = `${"🏝️".repeat(36)}.md`;
const longPastedName = `${"🏝️".repeat(80)}.md`;

const cases = [
  { source: "🏝️ Offshore notes.md", expected: "🏝️ Offshore notes.md" },
  { source: "Plain notes.md", expected: "Plain notes.md" },
  { source: "Report (final), Q&A #2.md", expected: "Report (final), Q&A #2.md" },
  { source: "👩\u200D👩\u200D👧 family plan.md", expected: "👩\u200D👩\u200D👧 family plan.md" },
  { source: "Zażółć gęślą jaźń.md", expected: "Zażółć gęślą jaźń.md" },
  {
    source: "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F} Plan.md",
    expected: "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F} Plan.md",
  },
  { source: "a\u{E0068}\u{E0069}b.md", expected: "ab.md" },
  { source: "invoice\u202Egpj.md", expected: "invoicegpj.md" },
  { source: 'a<b>c|d?e*f:g"h.md', expected: "a-b-c-d-e-f-g-h.md" },
  { source: "x$(id)`y`'z'%20.md", expected: "x-(id)-y-z-20.md" },
  { source: "con.md", expected: process.platform === "win32" ? "_con.md" : "con.md" },
  { source: "notes.md..", expected: "notes.md" },
];

function digest(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function graphemeList(value: string): string[] {
  return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value), (part) => part.segment);
}

async function writeSource(root: string, index: number, name: string): Promise<string> {
  const directory = join(root, "sources", String(index));
  await mkdir(directory, { recursive: true });
  const path = join(directory, name);
  await writeFile(path, `# source ${index}\n`);
  return path;
}

async function run() {
  const root = await mkdtemp(join(tmpdir(), "openbot-attachment-name-"));
  try {
    const files = new AttachmentFiles({ userDataPath: join(root, "user-data"), sharedRoot: join(root, "shared") });
    await Effect.runPromise(files.initialize());
    const paths = await Promise.all(cases.map((item, index) => writeSource(root, index, item.source)));

    const generated: StoredGeneratedAttachment[] = [];
    const drafts: StoredDraft[] = [];
    for (const path of paths) {
      const handle = await open(path, "r");
      const staged = await Effect.runPromise(files.stageGenerated({ sources: [{ path, handle }] })).finally(() =>
        handle.close(),
      );
      generated.push(...staged);
      drafts.push(...(await Effect.runPromise(files.prepareDrafts([path], []))));
    }

    const results = [];
    for (const [index, item] of cases.entries()) {
      const agentFile = generated[index];
      const userFile = drafts[index];
      assert.ok(agentFile && userFile);
      assert.equal(agentFile.name, item.expected, `agent file name for ${JSON.stringify(item.source)}`);
      assert.equal(userFile.name, item.expected, `uploaded file name for ${JSON.stringify(item.source)}`);
      assert.equal(basename(agentFile.path), agentFile.name);
      assert.equal(basename(userFile.path), userFile.name);
      const resolved = await Effect.runPromise(files.resolveTransfer(agentFile));
      assert.ok(resolved, `agent file resolves for ${JSON.stringify(item.source)}`);
      assert.ok(await Effect.runPromise(files.resolveDraft(userFile)));
      assert.ok(isOpenableAttachmentName(resolved.path));
      const exported = await Effect.runPromise(files.exportAttachment(agentFile));
      assert.ok(exported);
      assert.ok(basename(exported.relativePath).endsWith(`-${item.expected}`));
      results.push({
        source: item.source,
        agentFileName: agentFile.name,
        uploadedFileName: userFile.name,
        archiveName: basename(exported.relativePath),
        resolved: true,
        openable: true,
      });
    }

    const longPath = await writeSource(root, cases.length, longFileName);
    const longDrafts = await Effect.runPromise(
      files.prepareDrafts(
        [longPath],
        [{ name: longPastedName, mimeType: "text/markdown", bytes: Buffer.from("# pasted\n") }],
      ),
    );
    assert.equal(longDrafts.length, 2);
    for (const longDraft of longDrafts) {
      assert.ok(longDraft.name.endsWith(".md"));
      assert.ok(Buffer.byteLength(longDraft.name) <= 240);
      assert.ok(!/\p{Cs}/u.test(longDraft.name));
      assert.ok(graphemeList(longDraft.name.slice(0, -3)).every((grapheme) => grapheme === "🏝️"));
      assert.ok(await Effect.runPromise(files.resolveDraft(longDraft)));
    }

    const longHandle = await open(longPath, "r");
    const [longAgentFile] = await Effect.runPromise(
      files.stageGenerated({ sources: [{ path: longPath, handle: longHandle }] }),
    ).finally(() => longHandle.close());
    assert.ok(longAgentFile);
    const longExport = await Effect.runPromise(files.exportAttachment(longAgentFile));
    assert.ok(longExport);
    const longArchiveName = basename(longExport.relativePath);
    assert.ok(Buffer.byteLength(longArchiveName) <= 255);
    assert.ok(longArchiveName.endsWith(".md"));

    const [surrogateDraft] = await Effect.runPromise(
      files.prepareDrafts([], [{ name: "a\uD83D.md", mimeType: "text/markdown", bytes: Buffer.from("# a\n") }]),
    );
    assert.ok(surrogateDraft);
    assert.ok(!/\p{Cs}/u.test(surrogateDraft.name));
    assert.equal(basename(surrogateDraft.path), surrogateDraft.name);

    return {
      status: "pass",
      cases: results,
      longArchiveNameBytes: Buffer.byteLength(longArchiveName),
      surrogateName: surrogateDraft.name,
      longNames: longDrafts.map((draft) => ({
        characters: draft.name.length,
        bytes: Buffer.byteLength(draft.name),
        name: draft.name,
      })),
    };
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

await mkdir(dirname(artifactPath), { recursive: true });
try {
  const report = await run();
  await writeFile(
    artifactPath,
    `${JSON.stringify(
      {
        ...report,
        head: execFileSync("git", ["rev-parse", "HEAD"], { cwd: workspace, encoding: "utf8" }).trim(),
        implementationSha256: digest(await readFile(join(workspace, "src/backend/attachment-files.ts"))),
      },
      null,
      2,
    )}\n`,
  );
  process.stdout.write(`Attachment name E2E passed. Report: ${artifactPath}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  await writeFile(artifactPath, `${JSON.stringify({ status: "fail", error: message }, null, 2)}\n`);
  process.stderr.write(`Attachment name E2E failed: ${message}\n`);
  process.exitCode = 1;
}
