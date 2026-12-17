import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { CentralAuthManager } from "../src/main/central-auth-manager";
import { type HermesImportAgents, HermesImportService } from "../src/main/hermes-import-service";
import { LocalSkillLibrary } from "../src/main/local-skill-library";
import { SkillMarketplaceService } from "../src/main/skill-marketplace-service";

interface CaseReport {
  name: string;
  status: "pass" | "fail";
  reason?: string;
}

const run = Effect.runPromise;
const root = await mkdtemp(join(tmpdir(), "openbot-imported-skill-"));
const reportPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  ".openbot-build",
  "imported-skill-revision-e2e.json",
);
const report: { status: "running" | "pass" | "fail"; cases: CaseReport[]; warnings: string[] } = {
  status: "running",
  cases: [],
  warnings: [],
};

const skillMarkdown = (name: string, body: string) => `---\nname: ${name}\ndescription: Test ${name}.\n---\n${body}\n`;
const NOTES = skillMarkdown("notes", "Write short notes.");
const REPORT_DETAILED = skillMarkdown("report", "1. Collect the numbers.\n2. Check them.\n3. Write three bullets.");
const REPORT_STUB = skillMarkdown("report", "Write a report.");
const REPORT_STUB_EDITED = skillMarkdown("report", "Write a report in three bullets.");

const agents: AgentSummary[] = [];
function agentSummary(id: string, name: string): AgentSummary {
  return {
    id,
    name,
    title: "",
    description: "",
    notifications: false,
    provider: "codex",
    model: "gpt-5",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: join(root, "agents", id),
    preview: "",
    updatedAt: null,
    avatarSeed: id,
    avatarHue: null,
    avatarUrl: null,
  };
}

async function write(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}

async function check(name: string, body: () => Promise<void>): Promise<void> {
  try {
    await body();
    report.cases.push({ name, status: "pass" });
  } catch (error) {
    report.cases.push({
      name,
      status: "fail",
      reason: error instanceof assert.AssertionError ? error.message : "An operation failed.",
    });
  }
}

const library = new LocalSkillLibrary(join(root, "local-skills"), () => agents);
const unusedAuth: Pick<CentralAuthManager, "requestAuthorized" | "downloadAuthorized" | "resolveApiUrl"> = {
  requestAuthorized: () => Effect.die("The test uses no catalog."),
  downloadAuthorized: () => Effect.die("The test uses no catalog."),
  resolveApiUrl: () => "https://example.invalid",
};
const skills = new SkillMarketplaceService(
  unusedAuth,
  () => agents,
  () => Effect.void,
  library,
);
const hermesAgents: HermesImportAgents = {
  listAgents: () => agents,
  agentLimit: () => 100,
  createAgentProfile: (input) =>
    Effect.promise(async () => {
      const created = agentSummary(`agent-${agents.length + 1}`, input.name);
      await mkdir(created.workspacePath, { recursive: true });
      agents.push(created);
      return created;
    }),
  updateAgent: (input) =>
    Effect.sync(() => {
      const agent = agents.find((item) => item.id === input.agentId);
      assert.ok(agent);
      return agent;
    }),
  deleteAgent: () => Effect.die("A successful import deletes no agent."),
  createRoutine: () => undefined,
  listRoutines: () => [],
  createMemory: () => undefined,
  listMemories: () => [],
  memoryLimit: () => 64,
  initializeMemorySelection: () => undefined,
  listMcpServers: () => [],
  saveMcpServer: () => Effect.die("The profiles have no MCP servers."),
};
const hermes = new HermesImportService(
  hermesAgents,
  {
    library: () => library,
    installedRevision: (agentId, skillId) => skills.installedRevision(agentId, skillId),
    installLocal: (input) => skills.installLocal(input),
  },
  join(root, "hermes-links.json"),
  () => "UTC",
);

const hermesRoot = join(root, "hermes");
const profiles = { alpha: REPORT_DETAILED, beta: REPORT_STUB } as const;

async function importProfiles(): Promise<string[]> {
  const preview = await run(hermes.stage(hermesRoot));
  assert.ok(preview, "The Hermes folder has profiles.");
  const result = await run(
    hermes.apply({
      token: preview.token,
      profiles: preview.profiles.map((profile) => ({ key: profile.key, allow: [] })),
    }),
  );
  assert.deepEqual(result.skipped, [], "Each profile is imported.");
  report.warnings.push(...result.warnings);
  return result.warnings;
}

const skillBySlug = async (slug: string) => (await run(library.list())).find((skill) => skill.slug === slug);
const agentNamed = (name: string) => {
  const agent = agents.find((item) => item.name.toLowerCase() === name);
  assert.ok(agent, `The agent ${name} exists.`);
  return agent;
};

try {
  for (const [name, reportSkill] of Object.entries(profiles)) {
    await write(join(hermesRoot, "profiles", name, "SOUL.md"), `You are ${name}.`);
    await write(join(hermesRoot, "profiles", name, "skills", "notes", "SKILL.md"), NOTES);
    await write(join(hermesRoot, "profiles", name, "skills", "report", "SKILL.md"), reportSkill);
  }
  const firstWarnings = await importProfiles();

  await check("identical copies share one revision", async () => {
    const notes = await skillBySlug("notes");
    assert.ok(notes, "The notes skill is in the library.");
    assert.deepEqual(await run(library.revisions(notes.id)), [1]);
  });

  await check("a different copy keeps its own text under a new name", async () => {
    const original = await skillBySlug("report");
    const renamed = await skillBySlug("report-2");
    assert.ok(original && renamed, "Both report skills are in the library.");
    assert.deepEqual(await run(library.revisions(original.id)), [1]);
    assert.match(original.instructions, /Check them/u, "The detailed copy stays the report skill.");
    assert.match(renamed.instructions, /^Write a report\.$/u, "The stub is saved as report 2.");
    assert.ok(
      firstWarnings.some((warning) => warning.includes('"report"') && warning.includes('"report 2"')),
      "The import summary names the rename.",
    );
  });

  await check("no imported agent shows an update", async () => {
    for (const agent of agents) {
      const installed = await run(skills.listInstalled(agent.id));
      assert.deepEqual(
        installed.filter((skill) => skill.state === "update-available").map((skill) => skill.slug),
        [],
        `${agent.name} has no update.`,
      );
    }
  });

  const unchangedWarnings = await importProfiles();

  await check("an unchanged re-import shows no rename notice", async () => {
    assert.deepEqual(unchangedWarnings, []);
  });

  await write(join(hermesRoot, "profiles", "beta", "skills", "report", "SKILL.md"), REPORT_STUB_EDITED);
  await importProfiles();

  await check("a linked re-import updates the agent's own copy in place", async () => {
    const original = await skillBySlug("report");
    const renamed = await skillBySlug("report-2");
    assert.ok(original && renamed);
    assert.deepEqual(await run(library.revisions(original.id)), [1], "The detailed copy gets no revision.");
    assert.deepEqual((await run(library.revisions(renamed.id))).sort(), [1, 2]);
    assert.equal(await skillBySlug("report-3"), undefined, "The re-import makes no third copy.");
    assert.equal(await run(skills.installedRevision(agentNamed("beta").id, renamed.id)), 2);
    const notes = await skillBySlug("notes");
    assert.ok(notes);
    assert.deepEqual(await run(library.revisions(notes.id)), [1], "Unchanged copies get no revision.");
  });

  await write(
    join(hermesRoot, "profiles", "alpha", "skills", "notes", "SKILL.md"),
    skillMarkdown("notes", "Write notes."),
  );
  await importProfiles();

  await check("a linked re-import does not revise a skill that another agent shares", async () => {
    const notes = await skillBySlug("notes");
    const alphaNotes = await skillBySlug("notes-2");
    assert.ok(notes && alphaNotes, "The edited shared skill is saved as notes 2.");
    assert.deepEqual(await run(library.revisions(notes.id)), [1], "The shared skill gets no revision.");
    assert.equal(await run(skills.installedRevision(agentNamed("alpha").id, alphaNotes.id)), 1);
    const betaSkills = await run(skills.listInstalled(agentNamed("beta").id));
    assert.deepEqual(
      betaSkills.filter((skill) => skill.state === "update-available").map((skill) => skill.slug),
      [],
      "Beta is not offered Alpha's edit.",
    );
  });

  await check("an unreadable older revision does not stop the import", async () => {
    const renamed = await skillBySlug("report-2");
    assert.ok(renamed);
    await writeFile(join(root, "local-skills", renamed.id, "1", "bundle.zip"), "damaged");
    const owner = agentNamed("beta");
    await write(join(owner.workspacePath, "damaged-source", "report", "SKILL.md"), skillMarkdown("report", "Other."));
    const imported = await run(library.importSkill(owner.id, "damaged-source/report"));
    assert.equal(imported.skill.slug, "report-3");
  });

  await check("a renamed skill pack renames its child skills", async () => {
    const owner = agentNamed("alpha");
    const other = agentNamed("beta");
    const pack = (agent: AgentSummary, body: string) =>
      Promise.all([
        write(join(agent.workspacePath, "pack-source", "kit", "SKILL.md"), skillMarkdown("kit", body)),
        write(
          join(agent.workspacePath, "pack-source", "kit", "skills", "kit-one", "SKILL.md"),
          skillMarkdown("kit-one", body),
        ),
      ]);
    await pack(owner, "Use kit.");
    await pack(other, "Use kit differently.");
    const first = await run(library.importSkill(owner.id, "pack-source/kit"));
    const second = await run(library.importSkill(other.id, "pack-source/kit"));
    assert.equal(first.skill.slug, "kit");
    assert.equal(second.skill.slug, "kit-2");
    assert.equal(second.renamedFrom, "kit");
    assert.deepEqual(second.skill.files, ["SKILL.md", "skills/kit-2-one/SKILL.md"]);
    await run(skills.installLocal({ agentId: other.id, skillId: second.skill.id, revision: second.skill.version }));
    const child = await readFile(join(other.workspacePath, ".agents", "skills", "kit-2-one", "SKILL.md"), "utf8");
    assert.match(child, /name: kit-2-one/u, "The child skill folder and name follow the new pack name.");
    const again = await run(library.importSkill(other.id, "pack-source/kit"));
    assert.equal(again.skill.id, second.skill.id, "The same copy reuses the renamed pack.");
    assert.equal(again.published, false);
  });

  report.status = report.cases.every((item) => item.status === "pass") ? "pass" : "fail";
} catch (error) {
  report.status = "fail";
  report.cases.push({
    name: "setup",
    status: "fail",
    reason: error instanceof assert.AssertionError ? error.message : "An operation failed.",
  });
} finally {
  if (report.status !== "pass") process.exitCode = 1;
  await rm(root, { recursive: true, force: true });
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
