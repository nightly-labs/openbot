import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const OUT = resolve(import.meta.dirname, "../.openbot-build/skill-load-claude-config-dir-e2e.json");
const BYTES_PER_TOKEN = 4;

const ROOT_VARIABLE = "OPENBOT_SKILL_LOAD_CONFIG_DIR_E2E_ROOT";

if (!process.env[ROOT_VARIABLE]) {
  const created = await mkdtemp(join(tmpdir(), "openbot-skill-load-config-dir-"));
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    HOME: join(created, "home"),
    USERPROFILE: join(created, "home"),
  };
  environment[ROOT_VARIABLE] = created;
  delete environment.CLAUDE_CONFIG_DIR;
  delete environment.OPENBOT_CLAUDE_USER_CONFIG_DIR;
  const child = spawnSync(process.execPath, [import.meta.filename], { stdio: "inherit", env: environment });
  await rm(created, { recursive: true, force: true });
  process.exit(child.status ?? 1);
}

const root = process.env[ROOT_VARIABLE] ?? "";
const home = join(root, "home");
const customConfig = join(root, "custom-claude");

async function writeSkill(configDirectory: string, name: string, tokens: number): Promise<void> {
  const directory = join(configDirectory, "skills", name);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "SKILL.md"), "x".repeat(tokens * BYTES_PER_TOKEN));
}

const report: { passed: boolean; checks: Record<string, number | null>; error?: string } = {
  passed: false,
  checks: {},
};

try {
  const { skillLoadTokens } = await import("../src/backend/agent/skill-loads");
  const { runCauseEffect } = await import("../src/backend/effect-boundary");
  const place = { cwd: null, workspace: null, provider: "claude" };
  const tokens = (skill: string) => runCauseEffect(skillLoadTokens({ skill, path: null }, place));

  await writeSkill(join(home, ".claude"), "default-skill", 100);
  await writeSkill(customConfig, "custom-skill", 200);

  report.checks.unsetDefaultFolder = await tokens("default-skill");
  assert.equal(report.checks.unsetDefaultFolder, 100, "Without CLAUDE_CONFIG_DIR the skill is read from ~/.claude.");
  report.checks.unsetCustomFolder = await tokens("custom-skill");
  assert.equal(report.checks.unsetCustomFolder, null, "Without CLAUDE_CONFIG_DIR the custom folder is not read.");

  process.env.CLAUDE_CONFIG_DIR = customConfig;
  report.checks.setCustomFolder = await tokens("custom-skill");
  assert.equal(report.checks.setCustomFolder, 200, "With CLAUDE_CONFIG_DIR the skill is read from that folder.");
  report.checks.setDefaultFolder = await tokens("default-skill");
  assert.equal(report.checks.setDefaultFolder, null, "With CLAUDE_CONFIG_DIR the skill in ~/.claude is not read.");

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await mkdir(resolve(OUT, ".."), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(report, null, 2)}\n`);
}
