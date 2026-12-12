import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { Effect } from "effect";
import { LocalSkillLibrary } from "../src/main/local-skill-library";
import { inspectArchive } from "../src/main/skill-package";
import { downloadSkillmdBundle, fetchSkillmdDetail, searchSkillmd } from "../src/main/skillmd-marketplace";

const root = mkdtempSync(join(tmpdir(), "openbot-skillmd-e2e-"));
try {
  const page = await searchSkillmd({ query: "pdf", limit: 5 });
  assert.ok(page.skills.length > 0, "SkillMD returned no verified skills.");
  const target = page.skills[0];
  assert.ok(target, "The first SkillMD result is missing.");
  assert.equal(target.verified, true);

  const detail = await fetchSkillmdDetail(target.slug);
  assert.equal(detail.verified, true);
  assert.equal(detail.slug, target.slug);

  const bundle = await downloadSkillmdBundle(detail.bundleUrl);
  assert.ok(bundle.byteLength > 0, "The SkillMD bundle is empty.");
  const archive = inspectArchive(bundle);

  const library = new LocalSkillLibrary(root, () => []);
  const created = await Effect.runPromise(library.createFromBundle(bundle));
  assert.equal(created.slug, archive.slug);
  assert.equal(created.version, 1);

  const duplicate = await Effect.runPromise(library.createFromBundle(bundle).pipe(Effect.result));
  assert.equal(duplicate._tag, "Failure");

  const report = {
    search: { results: page.skills.length, nextOffset: page.nextOffset },
    target: { slug: target.slug, name: target.name, category: target.category },
    archive: { slug: archive.slug, name: archive.name, files: archive.files.length },
    bundleBytes: bundle.byteLength,
    created: { id: created.id, slug: created.slug, version: created.version },
    duplicateRejected: true,
  };
  const out = resolve(import.meta.dirname, "../.openbot-build/skillmd-marketplace-e2e/report.json");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report)}\n`);
} finally {
  rmSync(root, { recursive: true, force: true });
}
