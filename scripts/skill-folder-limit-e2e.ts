import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { listHomeSkills } from "../src/backend/home-skills";
import { listFolderSkills } from "../src/main/skill-folder-discovery";

const OUT = resolve(import.meta.dirname, "../.openbot-build/skill-folder-limit-e2e");
const ROOT_VARIABLE = "OPENBOT_SKILL_FOLDER_LIMIT_E2E_ROOT";
const VALID_SKILLS = 520;
const OTHER_ENTRIES = 40;

if (!process.env[ROOT_VARIABLE]) {
  const root = await mkdtemp(join(tmpdir(), "openbot-skill-folder-limit-e2e-"));
  const child = spawnSync(process.execPath, [import.meta.filename], {
    stdio: "inherit",
    env: { ...process.env, HOME: join(root, "home"), [ROOT_VARIABLE]: root },
  });
  await rm(root, { recursive: true, force: true });
  process.exit(child.status ?? 1);
}

const root = process.env[ROOT_VARIABLE] ?? "";

async function fillSkillFolder(folder: string, prefix = "skill", count = VALID_SKILLS): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    const slug = `${prefix}-${String(index).padStart(3, "0")}`;
    await mkdir(join(folder, slug), { recursive: true });
    await writeFile(
      join(folder, slug, "SKILL.md"),
      `---\nname: ${slug}\ndescription: Test skill ${index}.\n---\nBody\n`,
    );
  }
  for (let index = 0; index < OTHER_ENTRIES; index += 1) {
    await writeFile(join(folder, `aaa-note-${index}.txt`), "Not a skill.");
    await mkdir(join(folder, `aab-empty-${index}`), { recursive: true });
  }
}

const report: { passed: boolean; workspace?: object; claude?: object; home?: object; error?: string } = {
  passed: false,
};
try {
  const workspace = join(root, "workspace");
  await fillSkillFolder(join(workspace, ".agents", "skills"));
  await fillSkillFolder(join(workspace, ".claude", "skills"), "extra", 100);
  await fillSkillFolder(join(root, "home", ".agents", "skills"));

  const listed = await runCauseEffect(listFolderSkills({ provider: "codex", workspacePath: workspace }, new Set()));
  report.workspace = {
    valid: VALID_SKILLS + 100,
    otherEntries: OTHER_ENTRIES * 4,
    listed: listed.length,
    last: listed.at(-1)?.slug,
  };
  assert.equal(listed.length, 500, "The workspace limit counts only skills, for all skill folders together.");
  assert.equal(listed.at(-1)?.slug, "skill-499");
  assert.ok(listed.every((skill) => skill.problem === undefined));

  const claude = await runCauseEffect(listFolderSkills({ provider: "claude", workspacePath: workspace }, new Set()));
  const claudeReadable = claude.filter((skill) => skill.problem === undefined).map((skill) => skill.slug);
  report.claude = { listed: claude.length, readable: claudeReadable.length };
  assert.equal(claude.length, 500);
  assert.equal(claudeReadable.length, 100, "The folders that the provider reads get places first.");
  assert.ok(claudeReadable.every((slug) => slug.startsWith("extra-")));

  const home = await runCauseEffect(listHomeSkills());
  report.home = { valid: VALID_SKILLS, otherEntries: OTHER_ENTRIES * 2, listed: home.length, last: home.at(-1)?.slug };
  assert.equal(home.length, 500, "Entries that are not skills do not use places in the home limit.");
  assert.equal(home.at(-1)?.slug, "skill-499");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
}
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);
process.exit(report.passed ? 0 : 1);
