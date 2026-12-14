import { chatTagReferences, referenceName } from "@openbot/contracts/chat-tag-references";
import type { DraftAttachment } from "@openbot/contracts/ipc";
import type { AppTranslate } from "@openbot/i18n";
import { referenceChipClasses } from "@openbot/ui/reference-chip";
import { usesTouchLayout } from "@openbot/ui/utils";
import { createStaticAvatarSvg } from "../../bloub-avatar";
import type { ComposerAgent, ComposerBrowserTab, ComposerMcpServer, ComposerSkill, ComposerThread } from "../../data";
import type { TextValue } from "../../text";
import { appendAttachmentReferenceVisual } from "./AttachmentReference";
import { tabTitle } from "./composer-picker";

export const MENTION_PATTERN = /@\[([^\]]+)]\(([^)]+)\)/g;

export function truncateComposerValue(value: string, limit: number): string {
  if (value.length <= limit) return value;
  let result = "";
  let cursor = 0;
  for (const match of value.matchAll(MENTION_PATTERN)) {
    const index = match.index ?? 0;
    const text = value.slice(cursor, index);
    if (result.length + text.length >= limit) {
      return result + text.slice(0, limit - result.length);
    }
    result += text;
    if (result.length + match[0].length > limit) return result;
    result += match[0];
    cursor = index + match[0].length;
  }
  return result + value.slice(cursor, cursor + limit - result.length);
}

type TokenText = Pick<TextValue, "t" | "format">;

export interface AttachmentTokenActions {
  tooltipId: string;
  open: (attachment: DraftAttachment, keepTooltip?: boolean) => void;
  showTooltip: (anchor: HTMLElement, content: string) => void;
  hideTooltip: (anchor: HTMLElement) => void;
  remove: (token: HTMLElement) => void;
}

export function createAttachmentToken(
  attachment: DraftAttachment,
  actions: AttachmentTokenActions,
  { t, format }: TokenText,
): HTMLSpanElement {
  const token = document.createElement("span");
  token.className = "composer-file-reference";
  token.contentEditable = "false";
  token.dataset.attachmentReferenceId = attachment.id;
  token.dataset.attachmentReferenceName = attachment.name;
  token.setAttribute("role", "button");
  token.setAttribute("tabindex", "0");
  token.setAttribute("aria-label", t("composer.token.attachment", { name: attachment.name }));
  token.setAttribute("aria-describedby", actions.tooltipId);
  if (attachment.kind === "image" && attachment.previewUrl) {
    const preview = document.createElement("img");
    preview.className = "composer-file-reference-image";
    preview.src = attachment.previewUrl;
    preview.alt = "";
    preview.draggable = false;
    token.append(preview);
  } else appendAttachmentReferenceVisual(token, attachment.name);
  const name = document.createElement("span");
  name.className = "inline-file-reference-name";
  name.textContent = attachment.name;
  token.append(name);
  const size = document.createElement("span");
  size.className = "composer-file-reference-size";
  size.textContent = format.fileSize(attachment.size);
  token.append(size);
  const showTooltip = () => actions.showTooltip(token, attachment.name);
  const hideTooltip = () => actions.hideTooltip(token);
  token.addEventListener("pointerenter", showTooltip);
  token.addEventListener("pointerleave", hideTooltip);
  token.addEventListener("focus", showTooltip);
  token.addEventListener("blur", hideTooltip);
  token.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideTooltip();
      return;
    }
    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      event.stopPropagation();
      actions.remove(token);
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    actions.open(attachment);
  });
  token.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (usesTouchLayout()) showTooltip();
    actions.open(attachment, usesTouchLayout());
  });
  return token;
}

export function syncAttachmentTokens(
  editor: HTMLDivElement,
  attachments: DraftAttachment[],
  actions: AttachmentTokenActions,
  text: TokenText,
): void {
  for (const token of editor.querySelectorAll<HTMLElement>("[data-attachment-reference-id]")) {
    const attachment = attachments.find((candidate) => candidate.id === token.dataset.attachmentReferenceId);
    if (!attachment) token.replaceWith(document.createTextNode(token.dataset.attachmentReferenceName ?? ""));
    else if (attachment.name !== token.dataset.attachmentReferenceName)
      token.replaceWith(createAttachmentToken(attachment, actions, text));
  }
}

export function createMentionToken(agent: ComposerAgent, t: AppTranslate): HTMLSpanElement {
  const token = document.createElement("span");
  token.className = `composer-mention-token ${referenceChipClasses.root}`;
  token.dataset.kind = "agent";
  token.title = agent.name;
  token.contentEditable = "false";
  token.dataset.mentionId = agent.id;
  token.dataset.mentionName = agent.name;
  token.setAttribute("aria-label", t("composer.token.agent", { name: agent.name }));
  const avatar = document.createElement("span");
  avatar.className = `composer-mention-avatar agent-avatar-motion-hover ${referenceChipClasses.icon}`;
  if (agent.avatarUrl) {
    const image = document.createElement("img");
    image.src = agent.avatarUrl;
    image.alt = "";
    image.draggable = false;
    image.addEventListener("error", () => {
      scheduleStaticMentionAvatar(avatar, agent);
    });
    avatar.append(image);
  } else {
    scheduleStaticMentionAvatar(avatar, agent);
  }
  const name = document.createElement("span");
  name.className = referenceChipClasses.name;
  name.textContent = agent.name;
  token.append(avatar, name);
  return token;
}

export function createSkillToken(skill: ComposerSkill, t: AppTranslate): HTMLSpanElement {
  const token = document.createElement("span");
  updateSkillToken(token, skill, t);
  return token;
}

function updateSkillToken(token: HTMLSpanElement, skill: ComposerSkill, t: AppTranslate): void {
  token.className = `composer-mention-token ${referenceChipClasses.root}`;
  token.dataset.kind = "skill";
  token.title = skill.name;
  token.contentEditable = "false";
  token.dataset.skillId = skill.skillId;
  token.dataset.skillName = skill.name;
  token.setAttribute("aria-label", t("composer.token.skill", { name: skill.name }));
  const iconWrap = document.createElement("span");
  iconWrap.className = referenceChipClasses.icon;
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(createChipGlyph("puzzle", PUZZLE_GLYPH));
  const name = document.createElement("span");
  name.className = referenceChipClasses.name;
  name.textContent = skill.name;
  token.replaceChildren(iconWrap, name);
}

type GlyphShape = ["path" | "rect", Record<string, string>];

const PUZZLE_GLYPH: GlyphShape[] = [
  [
    "path",
    {
      d: "M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z",
    },
  ],
];

const BLOCKS_GLYPH: GlyphShape[] = [
  ["path", { d: "M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2" }],
  ["rect", { x: "14", y: "2", width: "8", height: "8", rx: "1" }],
];

const TEXT_QUOTE_GLYPH: GlyphShape[] = [
  ["path", { d: "M17 5H3" }],
  ["path", { d: "M21 12H8" }],
  ["path", { d: "M21 19H8" }],
  ["path", { d: "M3 12v7" }],
];

const APP_WINDOW_GLYPH: GlyphShape[] = [
  ["rect", { x: "2", y: "4", width: "20", height: "16", rx: "2" }],
  ["path", { d: "M10 4v4" }],
  ["path", { d: "M2 8h20" }],
  ["path", { d: "M6 4v4" }],
];

const SPLIT_GLYPH: GlyphShape[] = [
  ["path", { d: "M16 3h5v5" }],
  ["path", { d: "M8 3H3v5" }],
  ["path", { d: "M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3" }],
  ["path", { d: "m15 9 6-6" }],
];

const GLYPH_ATTRIBUTES = {
  width: "24",
  height: "24",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "2",
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
  "aria-hidden": "true",
};

function createChipGlyph(name: string, shapes: GlyphShape[]): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [attribute, value] of Object.entries(GLYPH_ATTRIBUTES)) svg.setAttribute(attribute, value);
  svg.setAttribute("class", `lucide lucide-icon lucide-${name} skill-chip-glyph`);
  for (const [tag, attributes] of shapes) {
    const shape = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [attribute, value] of Object.entries(attributes)) shape.setAttribute(attribute, value);
    svg.append(shape);
  }
  return svg;
}

export function createMcpToken(server: ComposerMcpServer, t: AppTranslate): HTMLSpanElement {
  const token = document.createElement("span");
  updateMcpToken(token, server, t);
  return token;
}

function updateMcpToken(token: HTMLSpanElement, server: ComposerMcpServer, t: AppTranslate): void {
  token.className = `composer-mention-token ${referenceChipClasses.root}`;
  token.dataset.kind = "mcp";
  token.title = server.name;
  token.contentEditable = "false";
  token.dataset.mcpId = server.id;
  token.dataset.mcpName = server.name;
  token.setAttribute("aria-label", t("composer.token.mcp", { name: server.name }));
  const iconWrap = document.createElement("span");
  iconWrap.className = referenceChipClasses.icon;
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(createChipGlyph("blocks", BLOCKS_GLYPH));
  const name = document.createElement("span");
  name.className = referenceChipClasses.name;
  name.textContent = server.name;
  token.replaceChildren(iconWrap, name);
}

export function createQuoteToken(messageId: string, text: string, t: AppTranslate): HTMLSpanElement {
  const token = document.createElement("span");
  token.className = `composer-mention-token ${referenceChipClasses.root}`;
  token.dataset.kind = "quote";
  token.title = text;
  token.contentEditable = "false";
  token.dataset.quoteMessageId = messageId;
  token.dataset.quoteText = text;
  token.setAttribute("aria-label", t("composer.token.quote", { name: text }));
  const iconWrap = document.createElement("span");
  iconWrap.className = referenceChipClasses.icon;
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(createChipGlyph("text-quote", TEXT_QUOTE_GLYPH));
  const name = document.createElement("span");
  name.className = referenceChipClasses.name;
  name.textContent = text;
  token.append(iconWrap, name);
  return token;
}

export function createTabToken(tab: ComposerBrowserTab, t: AppTranslate): HTMLSpanElement {
  const token = document.createElement("span");
  updateReferenceToken(token, "tab", tab.id, referenceName(tabTitle(tab)), true, t);
  return token;
}

export function createThreadToken(thread: ComposerThread, t: AppTranslate): HTMLSpanElement {
  const token = document.createElement("span");
  updateReferenceToken(token, "thread", thread.id, referenceName(thread.title), true, t);
  return token;
}

function updateReferenceToken(
  token: HTMLSpanElement,
  kind: "tab" | "thread",
  id: string,
  name: string,
  available: boolean,
  t: AppTranslate,
): void {
  token.className = available
    ? `composer-mention-token ${referenceChipClasses.root}`
    : "composer-mention-token composer-tag-unavailable";
  token.dataset.kind = kind;
  token.title = name;
  token.contentEditable = "false";
  if (kind === "tab") {
    token.dataset.tabId = id;
    token.dataset.tabName = name;
  } else {
    token.dataset.threadId = id;
    token.dataset.threadName = name;
  }
  const label =
    kind === "tab"
      ? t(available ? "composer.token.tab" : "composer.token.unavailableTab", { name })
      : t(available ? "composer.token.thread" : "composer.token.unavailableThread", { name });
  token.setAttribute("aria-label", label);
  if (!available) {
    token.textContent = name;
    return;
  }
  const iconWrap = document.createElement("span");
  iconWrap.className = referenceChipClasses.icon;
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(
    kind === "tab" ? createChipGlyph("app-window", APP_WINDOW_GLYPH) : createChipGlyph("split", SPLIT_GLYPH),
  );
  const nameElement = document.createElement("span");
  nameElement.className = referenceChipClasses.name;
  nameElement.textContent = name;
  token.replaceChildren(iconWrap, nameElement);
}

interface EditorReferences {
  tabIds: ReadonlySet<string>;
  threadIds: ReadonlySet<string>;
}

export function syncReferenceTokens(
  editor: HTMLDivElement,
  { tabIds, threadIds }: EditorReferences,
  t: AppTranslate,
): void {
  for (const token of editor.querySelectorAll<HTMLSpanElement>("[data-tab-id], [data-thread-id]")) {
    const kind = token.dataset.tabId ? "tab" : "thread";
    const id = token.dataset.tabId ?? token.dataset.threadId ?? "";
    const name = token.dataset.tabName ?? token.dataset.threadName ?? "";
    const available = kind === "tab" ? tabIds.has(id) : threadIds.has(id);
    if (available === token.classList.contains(referenceChipClasses.root)) continue;
    updateReferenceToken(token, kind, id, name, available, t);
  }
}

function createUnavailableTagToken(
  kind: "agent" | "skill" | "mcp",
  id: string,
  name: string,
  t: AppTranslate,
): HTMLSpanElement {
  const token = document.createElement("span");
  if (kind === "skill") {
    updateUnavailableSkillToken(token, id, name, t);
    return token;
  }
  if (kind === "mcp") {
    updateUnavailableMcpToken(token, id, name, t);
    return token;
  }
  token.className = "composer-mention-token composer-tag-unavailable";
  token.contentEditable = "false";
  token.dataset.mentionId = id;
  token.dataset.mentionName = name;
  token.setAttribute("aria-label", t("composer.token.unavailableAgent", { name }));
  token.textContent = name;
  return token;
}

function updateUnavailableSkillToken(token: HTMLSpanElement, id: string, name: string, t: AppTranslate): void {
  token.className = "composer-mention-token composer-tag-unavailable";
  token.contentEditable = "false";
  token.dataset.skillId = id;
  token.dataset.skillName = name;
  token.setAttribute("aria-label", t("composer.token.unavailableSkill", { name }));
  token.textContent = name;
}

function updateUnavailableMcpToken(token: HTMLSpanElement, id: string, name: string, t: AppTranslate): void {
  token.className = "composer-mention-token composer-tag-unavailable";
  token.contentEditable = "false";
  token.dataset.mcpId = id;
  token.dataset.mcpName = name;
  token.setAttribute("aria-label", t("composer.token.unavailableMcp", { name }));
  token.textContent = name;
}

export function syncMcpTokens(editor: HTMLDivElement, servers: ComposerMcpServer[], t: AppTranslate): void {
  const available = new Map(servers.filter((server) => server.enabled).map((server) => [server.id, server]));
  for (const token of editor.querySelectorAll<HTMLSpanElement>("[data-mcp-id]")) {
    const id = token.dataset.mcpId;
    if (!id) continue;
    const server = available.get(id);
    if (server) updateMcpToken(token, server, t);
    else updateUnavailableMcpToken(token, id, token.dataset.mcpName ?? "MCP server", t);
  }
}

export function syncSkillTokens(editor: HTMLDivElement, skills: ComposerSkill[], t: AppTranslate): void {
  const available = new Map(
    skills
      .filter((skill) => skill.state !== "needs-repair" && skill.enabled !== false && skill.problem === undefined)
      .map((skill) => [skill.skillId, skill]),
  );
  for (const token of editor.querySelectorAll<HTMLSpanElement>("[data-skill-id]")) {
    const id = token.dataset.skillId;
    if (!id) continue;
    const skill = available.get(id);
    if (skill) updateSkillToken(token, skill, t);
    else updateUnavailableSkillToken(token, id, token.dataset.skillName ?? "Skill", t);
  }
}

export interface EditorTagSources {
  agents: ComposerAgent[];
  skills: ComposerSkill[];
  mcpServers: ComposerMcpServer[];
  attachments: DraftAttachment[];
  references: EditorReferences;
  text: TokenText;
}

export function renderEditorValue(
  editor: HTMLDivElement,
  value: string,
  sources: EditorTagSources,
  attachmentTokenActions: AttachmentTokenActions,
) {
  const { agents, skills, mcpServers, attachments } = sources;
  const { t } = sources.text;
  editor.replaceChildren();
  let cursor = 0;
  for (const match of value.matchAll(MENTION_PATTERN)) {
    const index = match.index ?? 0;
    if (index > cursor) editor.append(document.createTextNode(value.slice(cursor, index)));
    const semanticReference = chatTagReferences(match[0])[0];
    const name = semanticReference?.name ?? match[1] ?? "Agent";
    const target = semanticReference ? `${semanticReference.kind}:${semanticReference.id}` : (match[2] ?? "");
    if (target.startsWith("attachment:")) {
      const id = target.slice("attachment:".length);
      const attachment = attachments.find((candidate) => candidate.id === id);
      editor.append(
        attachment
          ? createAttachmentToken(attachment, attachmentTokenActions, sources.text)
          : document.createTextNode(name),
      );
      cursor = index + match[0].length;
      continue;
    }
    if (target.startsWith("skill:")) {
      const id = target.slice("skill:".length);
      const skill = skills.find(
        (candidate) =>
          candidate.skillId === id &&
          candidate.state !== "needs-repair" &&
          candidate.enabled !== false &&
          candidate.problem === undefined,
      );
      editor.append(skill ? createSkillToken(skill, t) : createUnavailableTagToken("skill", id, name, t));
      cursor = index + match[0].length;
      continue;
    }
    if (semanticReference?.kind === "quote") {
      editor.append(createQuoteToken(semanticReference.id, semanticReference.name, t));
      cursor = index + match[0].length;
      continue;
    }
    if (semanticReference?.kind === "tab" || semanticReference?.kind === "thread") {
      const token = document.createElement("span");
      const { kind, id } = semanticReference;
      const available = kind === "tab" ? sources.references.tabIds.has(id) : sources.references.threadIds.has(id);
      updateReferenceToken(token, kind, id, semanticReference.name, available, t);
      editor.append(token);
      cursor = index + match[0].length;
      continue;
    }
    if (target.startsWith("mcp:")) {
      const id = target.slice("mcp:".length);
      const server = mcpServers.find((candidate) => candidate.id === id && candidate.enabled);
      editor.append(server ? createMcpToken(server, t) : createUnavailableTagToken("mcp", id, name, t));
      cursor = index + match[0].length;
      continue;
    }
    const id = target.startsWith("agent:") ? target.slice("agent:".length) : target;
    const agent = agents.find((candidate) => candidate.id === id);
    editor.append(agent ? createMentionToken(agent, t) : createUnavailableTagToken("agent", id, name, t));
    cursor = index + match[0].length;
  }
  if (cursor < value.length) editor.append(document.createTextNode(value.slice(cursor)));
  if (value.endsWith("\n")) editor.append(document.createElement("br"));
}

function scheduleStaticMentionAvatar(avatar: HTMLElement, agent: ComposerAgent): void {
  queueMicrotask(() => {
    if (!avatar.isConnected) return;
    avatar.replaceChildren(createStaticAvatarSvg(agent.avatarSeed, agent.avatarHue, agent.avatarColor ?? null));
  });
}
