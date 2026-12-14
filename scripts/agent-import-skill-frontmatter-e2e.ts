import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { strFromU8, zipSync } from "fflate";
import { parse as parseYaml } from "yaml";
import { type AgentImportAgents, AgentImportService } from "../src/main/agent-import-service";
import { LocalSkillLibrary } from "../src/main/local-skill-library";
import { normalizedFiles, SKILL_FRONTMATTER } from "../src/main/skill-package";

const run = Effect.runPromise;
const root = await mkdtemp(join(tmpdir(), "openbot-import-skill-frontmatter-"));
const reportPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  ".openbot-build",
  "agent-import-skill-frontmatter-e2e.json",
);

interface SavedSkill {
  slug: string;
  name: string;
  description: string;
  frontmatter: string;
}

interface Report {
  status: "running" | "pass" | "fail";
  imported?: string[];
  skipped?: Array<{ key: string; reason: string }>;
  warnings?: string[];
  skills?: SavedSkill[];
  reason?: string;
}
const report: Report = { status: "running" };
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

const agentBoundary: AgentImportAgents = {
  listAgents: () => agents,
  agentLimit: () => 100,
  createAgentProfile: (input) =>
    Effect.promise(async () => {
      const created = agentSummary(`agent-${agents.length + 1}`, input.name);
      await mkdir(created.workspacePath, { recursive: true });
      agents.push(created);
      return created;
    }),
  createRoutine: () => {
    throw new Error("The export has no routines.");
  },
  createMemory: () => undefined,
  memoryLimit: () => 50,
  initializeMemorySelection: () => undefined,
  setAvatar: () => Effect.die("The export has no avatars."),
  deleteAgent: (agentId) =>
    Effect.sync(() => {
      const index = agents.findIndex((agent) => agent.id === agentId);
      if (index >= 0) agents.splice(index, 1);
    }),
  channels: { command: () => Effect.die("The export has no group chats.") },
  createChannelMemory: () => undefined,
  createChannelRoutine: () => undefined,
  deleteChannel: () => Effect.die("The export has no group chats."),
};

const library = new LocalSkillLibrary(join(root, "local-skills"), () => agents);
const importer = new AgentImportService(
  agentBoundary,
  { library: () => library, installLocal: () => Effect.void },
  () => ({ id: "local", name: "Local" }),
  () => "UTC",
  null,
);

const skills: Record<string, string> = {
  alpha:
    "---\nname: Web brief\ndescription: Write briefs: short, cited, and in EUR.\nexample-prompt: Brief me: competitors\n---\nWrite a short brief.\n",
  beta: "---\nname: Web brief\ndescription: Compare sources: news and filings.\n---\nCompare two sources.\n",
  gamma: '---\nname: Broken brief\ndescription: "Never closed\n---\nThis frontmatter cannot be read.\n',
};

const encoder = new TextEncoder();
const archive: Record<string, Uint8Array> = {
  "openbot-import.json": encoder.encode(
    JSON.stringify({
      format: "openbot-agent-import",
      version: 1,
      source: { app: "grok-bot", exportedAt: "2026-12-14T10:00:00Z" },
      agents: Object.keys(skills).map((key) => ({
        key,
        name: `Agent ${key}`,
        title: "",
        description: "You write briefs.",
        avatar: null,
        skills: [`agents/${key}/skills/web-brief`],
        routines: [],
        memories: [],
        files: null,
      })),
    }),
  ),
};
for (const [key, markdown] of Object.entries(skills))
  archive[`agents/${key}/skills/web-brief/SKILL.md`] = encoder.encode(markdown);

try {
  const path = join(root, "export.zip");
  await writeFile(path, zipSync(archive));
  const preview = await run(importer.stage(path));
  assert.deepEqual(
    preview.agents.map((agent) => agent.skillCount),
    [1, 1, 1],
  );
  const result = await run(importer.apply({ token: preview.token, keys: Object.keys(skills), channelKeys: [] }));
  report.imported = result.agents.map((agent) => agent.name);
  report.skipped = result.skipped.map(({ key, reason }) => ({ key, reason }));
  report.warnings = result.warnings;
  assert.deepEqual(report.imported, ["Agent alpha", "Agent beta"], "Both agents with a colon in a value import.");
  assert.deepEqual(
    report.skipped.map(({ key }) => key),
    ["gamma"],
    "Frontmatter that quotes cannot repair still stops its agent.",
  );
  assert.deepEqual(result.warnings, [
    sourceText("error.import.skillRenamed", { name: "Agent beta", skill: "Web brief", renamed: "Web brief 2" }),
  ]);

  report.skills = [];
  for (const listed of await run(library.list())) {
    const detail = await run(library.get(listed.id));
    const files = normalizedFiles(await run(library.bundle(listed.id, detail.version)));
    const frontmatter = strFromU8(files["SKILL.md"] ?? new Uint8Array()).match(SKILL_FRONTMATTER)?.[1] ?? "";
    assert.doesNotThrow(() => parseYaml(frontmatter), `The saved ${listed.slug} frontmatter is valid YAML.`);
    report.skills.push({ slug: listed.slug, name: detail.name, description: detail.description, frontmatter });
  }
  report.skills.sort((a, b) => a.slug.localeCompare(b.slug));
  assert.deepEqual(
    report.skills.map(({ slug, name, description }) => ({ slug, name, description })),
    [
      { slug: "web-brief", name: "Web brief", description: "Write briefs: short, cited, and in EUR." },
      { slug: "web-brief-2", name: "Web brief 2", description: "Compare sources: news and filings." },
    ],
  );
  assert.match(report.skills[0]?.frontmatter ?? "", /^example-prompt: "Brief me: competitors"$/mu);

  report.status = "pass";
} catch (error) {
  report.status = "fail";
  report.reason = error instanceof Error ? error.message : "An operation failed.";
  process.exitCode = 1;
} finally {
  await rm(root, { recursive: true, force: true });
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
