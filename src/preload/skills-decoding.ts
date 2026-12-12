import {
  createAgentTemplateShareUrl,
  isAgentTemplateId,
  isAgentTemplateShareOrigin,
} from "@openbot/contracts/agent-template-links";
import {
  type AgentPublicationPreview,
  type AgentSubmission,
  type AgentTemplateDetail,
  type AgentTemplatePreview,
  type AgentTemplatePublication,
  type AvatarImageInput,
  GITHUB_SKILL_INSTRUCTIONS_MAX_LENGTH,
  GITHUB_SKILLS_PER_LINK,
  type GithubSkill,
  type GithubSkillSource,
  INSTALLED_SKILL_ORIGINS,
  type InstalledSkill,
  type InstallMarketplaceAgentResult,
  isAgentTemplateDetail,
  isAgentTemplateRoutine,
  isAgentTemplateSkill,
  isAvatarHue,
  isAvatarSeed,
  isGithubCommit,
  isRoutineSchedule,
  isSkillCategory,
  isSkillNote,
  type LibrarySkill,
  type MarketplaceAgentDetail,
  type MarketplaceAgentPage,
  type MarketplaceAgentSummary,
  type MarketplaceSkillDetail,
  type MarketplaceSkillPage,
  parseGithubSkillId,
  SKILL_DESCRIPTION_MAX_LENGTH,
  type SkillmdSkillPage,
  type SkillmdSkillSummary,
  type SkillPackagePreview,
  type SkillSubmission,
  toAgentTemplateSnapshot,
} from "@openbot/contracts/ipc";
import {
  decodeRecord,
  nullableString,
  requiredBoolean,
  requiredNumber,
  requiredString,
} from "@openbot/contracts/ipc-decoding";
import { decodePluginCatalog, type PluginCatalog } from "@openbot/contracts/plugin-catalog";
import { isBoolean, isDynamicRecord, isNumber, isOneOf, isString } from "@openbot/contracts/runtime-values";
import { decodeAgent } from "./agent-decoding";

function decodeSkillSummary(value: unknown) {
  const item = decodeRecord(value, "marketplace skill");
  if (!isSkillCategory(item.category)) throw new Error("Invalid skill category.");
  return {
    id: requiredString(item, "id"),
    slug: requiredString(item, "slug"),
    name: requiredString(item, "name"),
    description: requiredString(item, "description"),
    category: item.category,
    creatorName: requiredString(item, "creatorName"),
    creatorAvatarUrl: item.creatorAvatarUrl === undefined ? null : nullableString(item, "creatorAvatarUrl"),
    version: requiredNumber(item, "version"),
    installs: requiredNumber(item, "installs"),
    featured: requiredBoolean(item, "featured"),
    ...(isBoolean(item.verified) ? { verified: item.verified } : {}),
    iconUrl: nullableString(item, "iconUrl"),
    updatedAt: requiredString(item, "updatedAt"),
  };
}

export function decodeSkillPage(value: unknown): MarketplaceSkillPage {
  const page = decodeRecord(value, "marketplace page");
  if (!Array.isArray(page.skills)) throw new Error("Invalid marketplace skills.");
  return { skills: page.skills.map(decodeSkillSummary), nextCursor: nullableString(page, "nextCursor") };
}

export function decodeSkillmdSkillPage(value: unknown): SkillmdSkillPage {
  const page = decodeRecord(value, "SkillMD page");
  if (!Array.isArray(page.skills)) throw new Error("Invalid SkillMD skills.");
  return {
    skills: page.skills.map(decodeSkillmdSkillSummary),
    nextOffset: page.nextOffset === null ? null : requiredNumber(page, "nextOffset"),
  };
}

function decodeSkillmdSkillSummary(value: unknown): SkillmdSkillSummary {
  const item = decodeRecord(value, "SkillMD skill");
  if (item.verified !== true) throw new Error("Invalid SkillMD verification.");
  return {
    slug: requiredString(item, "slug"),
    name: requiredString(item, "name"),
    description: requiredString(item, "description"),
    category: requiredString(item, "category"),
    verified: true,
  };
}

export function decodeNullablePluginCatalog(value: unknown): PluginCatalog | null {
  return value === null ? null : decodePluginCatalog(value);
}

export function decodeSkillDetails(value: unknown): MarketplaceSkillDetail[] {
  if (!Array.isArray(value)) throw new Error("Invalid local skill list.");
  return value.map(decodeSkillDetail);
}

export function decodeSkillDetail(value: unknown): MarketplaceSkillDetail {
  const item = decodeRecord(value, "skill detail");
  const summary = decodeSkillSummary(item);
  if (!Array.isArray(item.files) || !item.files.every(isString)) throw new Error("Invalid skill files.");
  return {
    ...summary,
    versionId: requiredString(item, "versionId"),
    bundleSha256: requiredString(item, "bundleSha256"),
    files: item.files,
    instructions: requiredString(item, "instructions"),
    ...(isString(item.examplePrompt) && item.examplePrompt.trim().length <= 1000
      ? { examplePrompt: item.examplePrompt.trim() }
      : {}),
  };
}

export function decodeSubmission(value: unknown): SkillSubmission {
  const item = decodeRecord(value, "skill submission");
  const status = item.status;
  if (!isSkillCategory(item.category) || !isOneOf(["pending", "approved", "rejected"], status)) {
    throw new Error("Invalid skill submission state.");
  }
  return {
    showCreatorAvatar: item.showCreatorAvatar === undefined ? false : requiredBoolean(item, "showCreatorAvatar"),
    id: requiredString(item, "id"),
    skillId: requiredString(item, "skillId"),
    slug: requiredString(item, "slug"),
    name: requiredString(item, "name"),
    description: requiredString(item, "description"),
    category: item.category,
    version: requiredNumber(item, "version"),
    status,
    rejectionNote: nullableString(item, "rejectionNote"),
    iconUrl: nullableString(item, "iconUrl"),
    createdAt: requiredString(item, "createdAt"),
  };
}

export function decodeSubmissions(value: unknown): SkillSubmission[] {
  if (!Array.isArray(value)) throw new Error("Invalid skill submissions.");
  return value.map(decodeSubmission);
}

export function decodeSkillPreview(value: unknown): SkillPackagePreview | null {
  if (value === null) return null;
  const item = decodeRecord(value, "skill package preview");
  if (!Array.isArray(item.files) || !item.files.every(isString)) throw new Error("Invalid skill package files.");
  return {
    draftId: requiredString(item, "draftId"),
    name: requiredString(item, "name"),
    description: requiredString(item, "description"),
    slug: requiredString(item, "slug"),
    files: item.files,
    size: requiredNumber(item, "size"),
  };
}

export function decodeInstalledSkill(value: unknown): InstalledSkill {
  const item = decodeRecord(value, "installed skill");
  const state = item.state;
  if (!isOneOf(["installed", "update-available", "modified", "needs-repair"], state)) {
    throw new Error("Invalid installed skill state.");
  }
  const description = optionalSkillDescription(item.description);
  return {
    skillId: requiredString(item, "skillId"),
    slug: requiredString(item, "slug"),
    name: requiredString(item, "name"),
    installedVersion: requiredNumber(item, "installedVersion"),
    availableVersion: requiredNumber(item, "availableVersion"),
    state,
    ...(item.enabled === false ? { enabled: false } : item.enabled === true ? { enabled: true } : {}),
    ...(isOneOf(INSTALLED_SKILL_ORIGINS, item.origin) ? { origin: item.origin } : {}),
    ...(description ? { description } : {}),
    ...(isSkillNote(item.location) ? { location: item.location } : {}),
    ...(isSkillNote(item.problem) ? { problem: item.problem } : {}),
  };
}

function optionalSkillDescription(value: unknown): string | undefined {
  if (!isString(value)) return undefined;
  const description = value.trim();
  return description && description.length <= SKILL_DESCRIPTION_MAX_LENGTH ? description : undefined;
}

function decodeGithubSkill(value: unknown): GithubSkill {
  const item = decodeRecord(value, "GitHub skill");
  const id = requiredString(item, "id");
  const instructions = requiredString(item, "instructions");
  if (!parseGithubSkillId(id) || instructions.length > GITHUB_SKILL_INSTRUCTIONS_MAX_LENGTH)
    throw new Error("Invalid GitHub skill.");
  if (!Array.isArray(item.files) || !item.files.every(isString)) throw new Error("Invalid GitHub skill files.");
  return {
    id,
    path: requiredString(item, "path"),
    slug: requiredString(item, "slug"),
    name: requiredString(item, "name"),
    description: requiredString(item, "description"),
    instructions,
    files: item.files,
  };
}

export function decodeGithubSkillSourceFromMain(value: unknown): GithubSkillSource {
  const item = decodeRecord(value, "GitHub skills");
  const commit = requiredString(item, "commit");
  if (!isGithubCommit(commit)) throw new Error("Invalid GitHub commit.");
  if (!Array.isArray(item.skills) || item.skills.length > GITHUB_SKILLS_PER_LINK)
    throw new Error("Invalid GitHub skills.");
  return {
    owner: requiredString(item, "owner"),
    repo: requiredString(item, "repo"),
    commit,
    committedAt: requiredString(item, "committedAt"),
    path: requiredString(item, "path"),
    skills: item.skills.map(decodeGithubSkill),
  };
}

export function decodeLibrarySkillsFromMain(value: unknown): LibrarySkill[] {
  if (!Array.isArray(value)) throw new Error("Invalid library skills.");
  return value.map((entry) => {
    const item = decodeRecord(entry, "library skill");
    if (!isString(item.description) || !Array.isArray(item.agentIds) || !item.agentIds.every(isString))
      throw new Error("Invalid library skill.");
    return {
      id: requiredString(item, "id"),
      name: requiredString(item, "name"),
      description: item.description,
      agentIds: [...item.agentIds],
    };
  });
}

export function decodeInstalledSkillsFromMain(value: unknown): InstalledSkill[] {
  if (!Array.isArray(value)) throw new Error("Invalid installed skills.");
  return value.map(decodeInstalledSkill);
}

function decodeMarketplaceAgentSummary(value: unknown): MarketplaceAgentSummary {
  const item = decodeRecord(value, "marketplace agent");
  if (!isAvatarSeed(item.avatarSeed) || (item.avatarHue !== null && !isAvatarHue(item.avatarHue)))
    throw new Error("Invalid marketplace agent avatar.");
  if (item.category !== undefined && !isSkillCategory(item.category)) throw new Error("Invalid agent category.");
  return {
    category: item.category ?? "other",
    id: requiredString(item, "id"),
    name: requiredString(item, "name"),
    title: requiredString(item, "title"),
    description: requiredString(item, "description"),
    creatorName: requiredString(item, "creatorName"),
    creatorAvatarUrl: item.creatorAvatarUrl === undefined ? null : nullableString(item, "creatorAvatarUrl"),
    version: requiredNumber(item, "version"),
    installs: requiredNumber(item, "installs"),
    featured: requiredBoolean(item, "featured"),
    ...(isBoolean(item.verified) ? { verified: item.verified } : {}),
    avatarSeed: item.avatarSeed,
    avatarHue: item.avatarHue,
    avatarUrl: nullableString(item, "avatarUrl"),
    skillCount: requiredNumber(item, "skillCount"),
    routineCount: requiredNumber(item, "routineCount"),
    activeRoutineCount: requiredNumber(item, "activeRoutineCount"),
    updatedAt: requiredString(item, "updatedAt"),
  };
}

export function decodeMarketplaceAgentPage(value: unknown): MarketplaceAgentPage {
  const page = decodeRecord(value, "marketplace agent page");
  if (!Array.isArray(page.agents)) throw new Error("Invalid marketplace agents.");
  return {
    agents: page.agents.map(decodeMarketplaceAgentSummary),
    nextCursor: nullableString(page, "nextCursor"),
  };
}

export function decodeMarketplaceAgentDetail(value: unknown): MarketplaceAgentDetail {
  const item = decodeRecord(value, "marketplace agent detail");
  const summary = decodeMarketplaceAgentSummary(item);
  if (
    !Array.isArray(item.skills) ||
    !item.skills.every((skill) => {
      if (!isDynamicRecord(skill)) return false;
      return [skill.skillId, skill.versionId, skill.slug, skill.name].every(isString) && isNumber(skill.version);
    })
  )
    throw new Error("Invalid marketplace agent skills.");
  if (
    !Array.isArray(item.routines) ||
    !item.routines.every(
      (routine) =>
        isDynamicRecord(routine) &&
        isString(routine.name) &&
        isString(routine.instruction) &&
        isBoolean(routine.active) &&
        isRoutineSchedule(routine.schedule),
    )
  )
    throw new Error("Invalid marketplace agent routines.");
  return {
    ...summary,
    versionId: requiredString(item, "versionId"),
    ...(isBoolean(item.pending) ? { pending: item.pending } : {}),
    skills: item.skills,
    routines: item.routines,
  };
}

export function decodeAgentSubmission(value: unknown): AgentSubmission {
  const item = decodeRecord(value, "agent submission");
  if (
    !isOneOf(["pending", "approved", "rejected"], item.status) ||
    !isAvatarSeed(item.avatarSeed) ||
    (item.avatarHue !== null && !isAvatarHue(item.avatarHue))
  )
    throw new Error("Invalid agent submission.");
  if (item.category !== undefined && !isSkillCategory(item.category)) throw new Error("Invalid agent category.");
  return {
    showCreatorAvatar: item.showCreatorAvatar === undefined ? false : requiredBoolean(item, "showCreatorAvatar"),
    category: item.category ?? "other",
    id: requiredString(item, "id"),
    listingId: requiredString(item, "listingId"),
    name: requiredString(item, "name"),
    title: requiredString(item, "title"),
    description: requiredString(item, "description"),
    version: requiredNumber(item, "version"),
    status: item.status,
    rejectionNote: nullableString(item, "rejectionNote"),
    avatarSeed: item.avatarSeed,
    avatarHue: item.avatarHue,
    avatarUrl: nullableString(item, "avatarUrl"),
    skillCount: requiredNumber(item, "skillCount"),
    routineCount: requiredNumber(item, "routineCount"),
    activeRoutineCount: requiredNumber(item, "activeRoutineCount"),
    createdAt: requiredString(item, "createdAt"),
  };
}

export function decodeAgentSubmissions(value: unknown): AgentSubmission[] {
  if (!Array.isArray(value)) throw new Error("Invalid agent submissions.");
  return value.map(decodeAgentSubmission);
}

export function decodeAgentInstallation(value: unknown): InstallMarketplaceAgentResult {
  const item = decodeRecord(value, "agent installation");
  return { agent: decodeAgent(item.agent) };
}

export function decodeAgentPublicationPreview(value: unknown): AgentPublicationPreview {
  const item = decodeRecord(value, "agent publication preview");
  const detail = decodeMarketplaceAgentDetail({
    ...item,
    id: item.agentId,
    creatorName: "",
    version: 1,
    installs: 0,
    featured: false,
    skillCount: Array.isArray(item.skills) ? item.skills.length : -1,
    routineCount: Array.isArray(item.routines) ? item.routines.length : -1,
    activeRoutineCount: Array.isArray(item.routines)
      ? item.routines.filter((routine) => isDynamicRecord(routine) && routine.active === true).length
      : -1,
    updatedAt: "",
    versionId: "preview",
  });
  return {
    agentId: requiredString(item, "agentId"),
    name: detail.name,
    title: detail.title,
    description: detail.description,
    avatarSeed: detail.avatarSeed,
    avatarHue: detail.avatarHue,
    avatarUrl: detail.avatarUrl,
    skills: detail.skills,
    routines: detail.routines,
  };
}

export function decodeAgentTemplatePublication(value: unknown): AgentTemplatePublication {
  const item = decodeRecord(value, "agent template publication");
  const templateId = requiredString(item, "templateId");
  if (!isAgentTemplateId(templateId)) throw new Error("Invalid templateId.");
  let origin: string;
  try {
    origin = new URL(requiredString(item, "shareUrl")).origin;
  } catch {
    throw new Error("Invalid shareUrl.");
  }
  if (!isAgentTemplateShareOrigin(origin)) throw new Error("Invalid shareUrl.");
  return {
    templateId,
    shareUrl: createAgentTemplateShareUrl(templateId, origin),
    publishedAt: requiredString(item, "publishedAt"),
  };
}

export function decodeAgentTemplatePreview(value: unknown): AgentTemplatePreview {
  const item = decodeRecord(value, "agent template preview");
  if (
    !isAvatarSeed(item.avatarSeed) ||
    (item.avatarHue !== null && !isAvatarHue(item.avatarHue)) ||
    !Array.isArray(item.skills) ||
    !item.skills.every(isAgentTemplateSkill) ||
    !Array.isArray(item.routines) ||
    !item.routines.every(isAgentTemplateRoutine)
  )
    throw new Error("Invalid agent template preview.");
  const snapshot = toAgentTemplateSnapshot({
    name: requiredString(item, "name"),
    title: requiredString(item, "title"),
    description: requiredString(item, "description"),
    avatarSeed: item.avatarSeed,
    avatarHue: item.avatarHue,
    skills: item.skills,
    routines: item.routines,
  });
  return {
    ...snapshot,
    agentId: requiredString(item, "agentId"),
    avatarUrl: nullableString(item, "avatarUrl"),
    avatarImage: decodePreviewAvatarImage(item.avatarImage),
    updatedAt: nullableString(item, "updatedAt"),
    publication: item.publication === null ? null : decodeAgentTemplatePublication(item.publication),
    skillsError: nullableString(item, "skillsError"),
  };
}

function decodePreviewAvatarImage(value: unknown): AvatarImageInput | null {
  if (value === null) return null;
  if (
    !isDynamicRecord(value) ||
    !isOneOf(["image/png", "image/jpeg", "image/webp"] as const, value.mimeType) ||
    !(value.bytes instanceof Uint8Array)
  )
    throw new Error("Invalid agent template avatar.");
  return { mimeType: value.mimeType, bytes: value.bytes };
}

export function decodeAgentTemplateDetail(value: unknown): AgentTemplateDetail {
  if (!isAgentTemplateDetail(value) || !isAgentTemplateId(value.id)) throw new Error("Invalid agent template.");
  return {
    ...toAgentTemplateSnapshot(value),
    id: value.id,
    avatarUrl: value.avatarUrl,
    creatorName: value.creatorName,
    updatedAt: value.updatedAt,
  };
}
