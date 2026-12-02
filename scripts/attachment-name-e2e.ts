import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, open, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { isOpenableAttachmentName } from "@openbot/contracts/attachment-files";
import { Effect } from "effect";
import { AttachmentFiles } from "../src/backend/attachment-files";

const workspace = dirname(dirname(import.meta.filename));
const artifactPath = join(workspace, ".openbot-build", "attachment-name-e2e.json");
const longFileName = `${"🏝️".repeat(36)}.md`;
const longPastedName = `${"🏝️".repeat(80)}.md`;

const cases = [
  { source: "🏝️ Offshore notes.md", expected: "🏝️ Offshore notes.md" },
  { source: "Plain notes.md", expected: "Plain notes.md" },
  { source: "Report (final), Q&A #2.md", expected: "Report (final), Q&A #2.md" },
  { source: "👩‍👩‍👧 family plan.md", expected: "👩‍👩‍👧 family plan.md" },
  { source: "Zażółć gęślą jaźń.md", expected: "Zażółć gęślą jaźń.md" },
  { source: "invoice‮gpj.md", expected: "invoicegpj.md" },
  { source: 'a<b>c|d?e*f:g"h.md', expected: "a-b-c-d-e-f-g-h.md" },
  { source: "con.md", expected: "_con.md" },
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

    const sources = await Promise.all(paths.map(async (path) => ({ path, handle: await open(path, "r") })));
    const generated = await Effect.runPromise(files.stageGenerated({ sources })).finally(() =>
      Promise.all(sources.map((source) => source.handle.close())),
    );
    const drafts = await Effect.runPromise(files.prepareDrafts(paths, []));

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

    return {
      status: "pass",
      cases: results,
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
