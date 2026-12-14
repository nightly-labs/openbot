import {
  type DeleteLibrarySkillsInput,
  type GithubSkillSource,
  githubSkillDetail,
  githubSkillId,
  type HostSkillmdMarketplace,
  type InstalledSkill,
  type InstallSkillmdSkillInput,
  isGithubSkillId,
  type LibrarySkill,
  type MarketplaceSkillDetail,
  type MarketplaceSkillPage,
  type MarketplaceSkillQuery,
  type MarketplaceSkillSummary,
  type OpenBotDesktopApi,
  type SkillCategory,
  type SkillmdSkillQuery,
  type SkillSubmission,
} from "@openbot/contracts/ipc";
import {
  STORY_INSTALLED_SKILLS,
  STORY_MARKETPLACE_SKILL_DETAILS,
  STORY_MARKETPLACE_SKILLS,
  STORY_SKILL_PACKAGE_PREVIEW,
  STORY_SKILL_SUBMISSIONS,
} from "./fixtures";
import { clone, matchesQuery } from "./mock-support";

export interface MockSkillsOptions {
  localSkills?: MarketplaceSkillDetail[];
  installedSkills?: Record<string, InstalledSkill[]>;
}

function storyReleaseNotesSkill(): MarketplaceSkillDetail {
  const skill = STORY_MARKETPLACE_SKILL_DETAILS["skill-release-notes"];
  if (!skill) throw new Error("The release notes skill fixture is missing.");
  return skill;
}
function byUpdate(a: MarketplaceSkillSummary, b: MarketplaceSkillSummary): number {
  return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
}

const SKILL_ORDERS: Record<NonNullable<MarketplaceSkillQuery["sort"]>, typeof byUpdate> = {
  installs: (a, b) => b.installs - a.installs,
  updated: byUpdate,
  name: (a, b) => a.name.localeCompare(b.name),
};

export function mockSkillPage(
  skills: readonly MarketplaceSkillSummary[],
  query: MarketplaceSkillQuery = {},
): MarketplaceSkillPage {
  const matches = skills.filter(
    (skill) =>
      matchesQuery(`${skill.name} ${skill.description} ${skill.creatorName}`, query.query) &&
      (!query.category || skill.category === query.category) &&
      (query.featured !== true || skill.featured) &&
      (query.verified === undefined || (skill.verified === true) === query.verified),
  );
  const ordered = matches.sort(
    query.sort ? SKILL_ORDERS[query.sort] : (a, b) => Number(b.featured) - Number(a.featured) || byUpdate(a, b),
  );
  const start = Number(query.cursor ?? 0);
  const end = start + (query.limit ?? 50);
  return clone({ skills: ordered.slice(start, end), nextCursor: end < ordered.length ? String(end) : null });
}

const SKILLMD_SKILLS = [
  {
    slug: "anthropic/pdf",
    name: "pdf",
    description: "Read, extract, merge, split and create PDF files.",
    category: "Docs & Writing",
    verified: true,
  },
  {
    slug: "anthropic/docx",
    name: "docx",
    description: "Create, read and edit Word documents with tracked changes.",
    category: "Docs & Writing",
    verified: true,
  },
  {
    slug: "anthropic/frontend-design",
    name: "frontend-design",
    description: "Guides distinctive, intentional visual design for web interfaces.",
    category: "Design & Media",
    verified: true,
  },
  {
    slug: "anthropic/xlsx",
    name: "xlsx",
    description: "Create and edit spreadsheets with formulas and charts.",
    category: "Data & Analytics",
    verified: true,
  },
] as const;

const SKILLMD_CATEGORY: Record<string, SkillCategory> = {
  "Docs & Writing": "documents",
  "Design & Media": "design",
  "Data & Analytics": "data-analytics",
};

function skillmdSummary(skill: (typeof SKILLMD_SKILLS)[number]): MarketplaceSkillSummary {
  return {
    id: `skillmd:${skill.slug}`,
    slug: skill.name,
    name: skill.name,
    description: skill.description,
    category: SKILLMD_CATEGORY[skill.category] ?? "other",
    creatorName: "SkillMD",
    version: 1,
    installs: 0,
    featured: false,
    verified: true,
    source: "skillmd",
    iconUrl: null,
    updatedAt: "2026-12-12T00:00:00.000Z",
  };
}

function skillmdDetail(skill: (typeof SKILLMD_SKILLS)[number]): MarketplaceSkillDetail {
  return {
    ...skillmdSummary(skill),
    versionId: "1",
    bundleSha256: "mock",
    files: ["SKILL.md"],
    instructions: `# ${skill.name}\n\n${skill.description}`,
  };
}

const GITHUB_COMMIT = "c5d8b1e2f4a6c8e0b2d4f6a8c0e2b4d6f8a0c2e4";
const GITHUB_SKILLS: readonly (readonly [string, string])[] = [
  ["docx", "Creates, edits and reads Word documents, with tracked changes and comments."],
  ["frontend-design", "Builds distinctive, production-grade web interfaces."],
  ["mcp-builder", "Guides the build of an MCP server in Python or TypeScript."],
  ["pdf", "Extracts text and tables, fills in forms, and merges or splits PDF files."],
  ["skill-creator", "Helps write a new skill and test it."],
  ["xlsx", "Creates and edits spreadsheets with formulas, formatting and charts."],
];

function mockGithubSource(): GithubSkillSource {
  return {
    owner: "anthropics",
    repo: "skills",
    commit: GITHUB_COMMIT,
    committedAt: "2026-10-28T14:12:00.000Z",
    path: "",
    skills: GITHUB_SKILLS.map(([slug, description]) => {
      const path = `skills/${slug}`;
      return {
        id: githubSkillId({ owner: "anthropics", repo: "skills", commit: GITHUB_COMMIT, path }),
        path,
        slug,
        name: slug,
        description,
        instructions: `# ${slug}\n\n${description}\n`,
        files: ["SKILL.md", "reference.md"],
      };
    }),
  };
}

function readMockGithub(link: string): GithubSkillSource {
  const match = /^(?:https?:\/\/)?(?:www\.)?github\.com\/anthropics\/skills(?:\/(?:tree|blob)\/[^/]+\/?(.*))?$/iu.exec(
    link.trim(),
  );
  if (!match) throw new Error("OpenBot cannot open this repository. The repository is private, or it does not exist.");
  const folder = (match[1] ?? "").replace(/\/?SKILL\.md$/iu, "").replace(/\/$/u, "");
  const source = mockGithubSource();
  const skills = source.skills.filter(
    (skill) => !folder || skill.path === folder || skill.path.startsWith(`${folder}/`),
  );
  if (skills.length === 0) throw new Error(`There is no SKILL.md in ${folder}.`);
  return { ...source, path: folder, skills };
}

function mockGithubDetail(skillId: string): MarketplaceSkillDetail | undefined {
  const source = mockGithubSource();
  const skill = source.skills.find((item) => item.id === skillId);
  return skill && githubSkillDetail(source, skill);
}

export function createMockSkills(options: MockSkillsOptions, onChanged: (agentId: string) => void = () => {}) {
  const marketplaceSkills = clone(STORY_MARKETPLACE_SKILLS);
  const localSkills = clone(
    options.localSkills ?? [
      {
        ...storyReleaseNotesSkill(),
        id: "local-skill-11111111-1111-4111-8111-111111111111",
        name: "Weekly summary",
        slug: "weekly-summary",
        creatorName: "Local",
        version: 1,
        versionId: "1",
      },
    ],
  );
  const localRevisions = new Map(localSkills.map((skill) => [`${skill.id}:${skill.version}`, skill]));
  let skillSubmissions = clone(STORY_SKILL_SUBMISSIONS);
  const installedSkills = new Map(Object.entries(clone(options.installedSkills ?? STORY_INSTALLED_SKILLS)));

  function readInstalledSkills(agentId: string): InstalledSkill[] {
    return installedSkills.get(agentId) ?? [];
  }

  function writeInstalled(agentId: string, next: InstalledSkill[]): void {
    installedSkills.set(agentId, next);
    onChanged(agentId);
  }

  const skills: OpenBotDesktopApi["skills"] = {
    localList: async () => clone(localSkills),
    localGet: async ({ skillId, revision }) => {
      const skill = revision
        ? localRevisions.get(`${skillId}:${revision}`)
        : localSkills.find((item) => item.id === skillId);
      if (!skill) throw new Error("Local skill not found.");
      return clone(skill);
    },
    localCreate: async ({ agentId, sourcePath }) => {
      const name = sourcePath.split("/").at(-1) || "New skill";
      const skill = {
        ...storyReleaseNotesSkill(),
        id: `local-skill-${crypto.randomUUID()}`,
        name,
        slug: name,
        creatorName: "Local",
        version: 1,
        versionId: "1",
      };
      localSkills.push(skill);
      localRevisions.set(`${skill.id}:1`, skill);
      await skills.localInstall({ agentId, skillId: skill.id, revision: 1 });
      return clone(skill);
    },
    localRevise: async ({ agentId, skillId, expectedRevision }) => {
      const index = localSkills.findIndex((item) => item.id === skillId);
      const current = localSkills[index];
      if (!current || current.version !== expectedRevision)
        throw new Error("The skill changed. Read its latest revision before revising it.");
      const skill = { ...current, version: expectedRevision + 1, versionId: String(expectedRevision + 1) };
      localSkills[index] = skill;
      localRevisions.set(`${skill.id}:${skill.version}`, skill);
      if (readInstalledSkills(agentId).some((item) => item.skillId === skillId))
        await skills.localInstall({ agentId, skillId, revision: skill.version });
      return clone(skill);
    },
    localInstall: async ({ agentId, skillId, revision }) => {
      const skill = await skills.localGet({ skillId, revision });
      const previous = readInstalledSkills(agentId).find((item) => item.skillId === skillId);
      if (previous?.state === "modified")
        throw new Error("This skill has local changes. Confirm replacement to continue.");
      const installed: InstalledSkill = {
        skillId,
        name: skill.name,
        slug: skill.slug,
        installedVersion: revision,
        availableVersion: revision,
        state: "installed",
        origin: "local",
        enabled: previous?.enabled !== false,
        description: skill.description,
      };
      writeInstalled(agentId, [...readInstalledSkills(agentId).filter((item) => item.skillId !== skillId), installed]);
      return clone(installed);
    },
    list: async (query) => mockSkillPage(marketplaceSkills, query),
    get: async (skillId) => {
      if (skillId.startsWith("local-skill-")) return skills.localGet({ skillId });
      const detail = STORY_MARKETPLACE_SKILL_DETAILS[skillId];
      if (!detail) throw new Error("Skill not found");
      return clone(detail);
    },
    getBySlug: async (slug) => {
      const detail = Object.values(STORY_MARKETPLACE_SKILL_DETAILS).find((skill) => skill.slug === slug);
      if (!detail) throw new Error("Skill not found");
      return clone(detail);
    },
    pluginCatalog: async () => null,
    listMine: async () => clone(skillSubmissions),
    choosePackage: async () => clone(STORY_SKILL_PACKAGE_PREVIEW),
    submit: async (input) => {
      const preview = STORY_SKILL_PACKAGE_PREVIEW;
      const submission: SkillSubmission = {
        id: `submission-${preview.slug}-${skillSubmissions.length + 1}`,
        showCreatorAvatar: input.showCreatorAvatar ?? false,
        skillId: input.skillId ?? `skill-${preview.slug}`,
        slug: preview.slug,
        name: preview.name,
        description: preview.description,
        category: input.category,
        version: 1,
        status: "pending",
        rejectionNote: null,
        iconUrl: null,
        createdAt: new Date().toISOString(),
      };
      skillSubmissions = [submission, ...skillSubmissions];
      return clone(submission);
    },
    listInstalled: async (agentId) =>
      clone(
        readInstalledSkills(agentId).map((skill) => {
          const latest = localSkills.find((item) => item.id === skill.skillId);
          return latest
            ? {
                ...skill,
                availableVersion: latest.version,
                state:
                  skill.state === "installed" && latest.version > skill.installedVersion
                    ? "update-available"
                    : skill.state,
              }
            : skill;
        }),
      ),
    install: async ({ agentId, skillId }) => {
      if (skillId.startsWith("local-skill-")) {
        const skill = await skills.localGet({ skillId });
        return skills.localInstall({ agentId, skillId, revision: skill.version });
      }
      const skill = isGithubSkillId(skillId)
        ? mockGithubDetail(skillId)
        : marketplaceSkills.find((candidate) => candidate.id === skillId);
      if (!skill) throw new Error("Skill not found");
      const previous = readInstalledSkills(agentId).find((item) => item.skillId === skillId);
      const installed: InstalledSkill = {
        skillId: skill.id,
        slug: skill.slug,
        name: skill.name,
        installedVersion: skill.version,
        availableVersion: skill.version,
        state: "installed",
        enabled: previous?.enabled !== false,
        origin: previous?.origin ?? "marketplace",
        description: skill.description,
      };
      writeInstalled(agentId, [...readInstalledSkills(agentId).filter((item) => item.skillId !== skillId), installed]);
      return clone(installed);
    },
    uninstall: async ({ agentId, skillId }) => {
      const skill = readInstalledSkills(agentId).find((item) => item.skillId === skillId);
      if (skill?.origin === "managed") throw new Error("This skill is managed by OpenBot.");
      writeInstalled(
        agentId,
        readInstalledSkills(agentId).filter((item) => item.skillId !== skillId),
      );
    },
    setEnabled: async ({ agentId, skillId, enabled }) => {
      const current = readInstalledSkills(agentId);
      const skill = current.find((item) => item.skillId === skillId);
      if (!skill) throw new Error("Skill not found.");
      if (skill.origin === "managed") throw new Error("This skill is managed by OpenBot.");
      const next: InstalledSkill = { ...skill, enabled };
      writeInstalled(
        agentId,
        current.map((item) => (item.skillId === skillId ? next : item)),
      );
      return clone(next);
    },
  };

  function holders(skillId: string): string[] {
    return [...installedSkills.entries()]
      .filter(([, installed]) => installed.some((item) => item.skillId === skillId))
      .map(([agentId]) => agentId);
  }

  async function listLibrary(): Promise<LibrarySkill[]> {
    return localSkills.map((skill) => ({
      id: skill.id,
      name: skill.name,
      description: skill.description,
      agentIds: holders(skill.id),
    }));
  }

  async function deleteLibrary({ skillIds }: DeleteLibrarySkillsInput): Promise<void> {
    for (const skillId of skillIds) {
      for (const agentId of holders(skillId))
        writeInstalled(
          agentId,
          readInstalledSkills(agentId).filter((item) => item.skillId !== skillId),
        );
      const index = localSkills.findIndex((item) => item.id === skillId);
      if (index >= 0) localSkills.splice(index, 1);
    }
  }

  const skillmd = {
    search: async (query: SkillmdSkillQuery = {}) => {
      const text = (query.query ?? "").trim().toLowerCase();
      const matches = text
        ? SKILLMD_SKILLS.filter((skill) =>
            `${skill.name} ${skill.description} ${skill.category}`.toLowerCase().includes(text),
          )
        : SKILLMD_SKILLS;
      return clone({ skills: matches.map(skillmdSummary), nextCursor: null });
    },
    detail: async (slug: string) => {
      const found = SKILLMD_SKILLS.find((skill) => skill.slug === slug);
      if (!found) throw new Error("Skill not found.");
      return clone(skillmdDetail(found));
    },
    install: async ({ agentId, slug }: InstallSkillmdSkillInput) => {
      const found = SKILLMD_SKILLS.find((skill) => skill.slug === slug);
      if (!found) throw new Error("Skill not found.");
      const existing = localSkills.find((skill) => skill.slug === found.name);
      if (existing) return skills.localInstall({ agentId, skillId: existing.id, revision: existing.version });
      const skill = {
        ...storyReleaseNotesSkill(),
        id: `local-skill-${crypto.randomUUID()}`,
        name: found.name,
        slug: found.name,
        description: found.description,
        creatorName: "Local",
        version: 1,
        versionId: "1",
      };
      localSkills.push(skill);
      localRevisions.set(`${skill.id}:1`, skill);
      return skills.localInstall({ agentId, skillId: skill.id, revision: 1 });
    },
    settings: async (): Promise<HostSkillmdMarketplace> => ({ version: 1, enabled: true }),
    setSettings: async (enabled: boolean): Promise<HostSkillmdMarketplace> => ({ version: 1, enabled }),
  };

  return {
    skills,
    skillmd,
    installedSkills,
    readInstalledSkills,
    listLibrary,
    deleteLibrary,
    readGithub: async (link: string) => clone(readMockGithub(link)),
  };
}
