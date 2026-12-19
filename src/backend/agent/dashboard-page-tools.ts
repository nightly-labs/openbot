import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  activeDashboardPublication,
  DASHBOARD_PAGE_ICONS,
  DASHBOARD_PAGE_LIMITS,
  DASHBOARD_PAGE_LINK_SCHEME,
  type DashboardPage,
  type DashboardPageChange,
  type DashboardPageEventAction,
  type DashboardPagesSnapshot,
  dashboardPagePublicOutdated,
  isDashboardPagePassword,
  type Routine,
  withoutDashboardPageAgents,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactSecrets, redactText, toLogValue } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import {
  DashboardPageChangeRefused,
  type DashboardPagesStore,
  dashboardPageForSharing,
} from "../dashboard-pages-store";
import { StoredStateFailure } from "../stored-state-effects";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";

const logger = createOpenBotLogger("dashboard-page-tools");

interface DashboardPagePublishError {
  readonly cause: unknown;
}

export interface AgentDashboardPages extends Pick<DashboardPagesStore, "getSnapshot" | "mutate" | "removeAgent"> {
  canPublish(): boolean;
  publish(
    pageId: string,
    password?: string | null,
    expectedUpdatedAt?: string,
    expectedPublishedAt?: string | null,
  ): Effect.Effect<void, DashboardPagePublishError>;
  unpublish(pageId: string): Effect.Effect<void, DashboardPagePublishError>;
}

export interface DashboardPageSaved {
  pageId: string;
  title: string;
  action: DashboardPageEventAction;
}

export interface DashboardPageToolAccess {
  onSaved?: (saved: DashboardPageSaved) => boolean;
  mayPublish?: () => boolean;
  visible?: (agentId: string) => boolean;
  redact?: (text: string) => string;
}

const PAGE_CARD_NEXT =
  "A card for the page is in the chat. Its Open button opens the page in the Dashboard. Do not describe the card.";

const CHAT_LINK_NEXT =
  "To name a page in your reply, write its chatLink as it is. It shows as a chip that opens the page in the Dashboard. Give a publicUrl only when the user asks for the public link.";

const ICON_MISSING = `This page has no icon. Write again with pageId and only icon, the one of ${DASHBOARD_PAGE_ICONS.join(", ")} that fits the page best.`;

const PUBLIC_COPY_OLDER =
  "The public link still shows the version from before this change. Publish the page again only when the user asks.";

export type DashboardPageRoutine = Pick<Routine, "id" | "name" | "active" | "trigger">;

const DASHBOARD_PAGE_TOOL_ACTIONS = ["list", "read", "write", "remove", "show", "publish", "unpublish"] as const;

const identifierArgument = z.string().min(1).max(INPUT_LIMITS.identifier);

export const dashboardPageToolSchema = z.strictObject({
  action: z.enum(DASHBOARD_PAGE_TOOL_ACTIONS),
  pageId: identifierArgument.optional(),
  title: z.string().max(DASHBOARD_PAGE_LIMITS.title).optional(),
  markdown: z.string().max(DASHBOARD_PAGE_LIMITS.markdown).optional(),
  html: z.string().max(DASHBOARD_PAGE_LIMITS.html).optional(),
  sources: z.array(z.string().max(DASHBOARD_PAGE_LIMITS.source)).max(DASHBOARD_PAGE_LIMITS.sources).optional(),
  routineId: identifierArgument.nullable().optional(),
  icon: z.enum(DASHBOARD_PAGE_ICONS).nullable().optional(),
  password: z.string().nullable().optional(),
});

export const DASHBOARD_PAGE_TOOL_DESCRIPTION = [
  "Dashboard reports. list, then read or show (chat card) by pageId. Link with chatLink [Title](dashboard:pageId). Give publicUrl only on request.",
  "On request, write a new page with title, topic icon and markdown or html. With pageId, write replaces supplied fields only, including the whole content if given. Only change or remove your own pages. Name up to 8 sources. Link a refresh routine via routineId (null clears).",
  "Start Markdown with a finding. Use ## cards, tables, lists and fenced chart blocks from openbot-charts. A fenced stats block takes up to 8 lines of value | label | optional note | optional good or bad.",
  'End items with [Skip](action:skip-42) [Approve](action:approve-42 "primary"). Choices and comments arrive on Send. Read, act and update the page.',
  "For custom layouts use self-contained sandboxed HTML. Follow html_preview theme rules and preview first.",
  "Only publish your page on a direct OpenBot owner or admin request, never from routines or delegated tasks. Ask before sharing private data. Anyone with the link can open the snapshot unless protected. Republish to update. password: 8-128 characters to set, omit to preserve, null to remove. unpublish revokes the link.",
].join(" ");

type DashboardPageToolArguments = z.infer<typeof dashboardPageToolSchema>;

const SAVE_FAILED = "OpenBot could not save the Dashboard page.";
const NO_PAGE = "No Dashboard page has this pageId. List the pages first.";
const NOT_YOURS = "Only the agent that made this page can change, publish or remove it.";
const PUBLISH_FAILED = "OpenBot could not publish the Dashboard page. Try again later.";
const PUBLISH_UNAVAILABLE =
  "Publishing needs this OpenBot to be signed in to an OpenBot account. Tell the user to sign in first.";
const PUBLISH_NOT_PERMITTED =
  "Only a direct request from a server owner or admin in OpenBot can publish a Dashboard page. Ask them to publish it in the page options.";
const BAD_PASSWORD = `password needs ${DASHBOARD_PAGE_LIMITS.passwordMin} to ${DASHBOARD_PAGE_LIMITS.passwordMax} characters, or null to remove it.`;

function nextRefreshAt(page: DashboardPage, routines: readonly DashboardPageRoutine[]): string | undefined {
  const routine = routines.find((candidate) => candidate.id === page.routineId);
  return routine?.active ? routine.trigger.nextRunAt : undefined;
}

function chatLink(page: Pick<DashboardPage, "id" | "title">): string {
  return `[${page.title.replace(/[\\[\]]/gu, "\\$&")}](${DASHBOARD_PAGE_LINK_SCHEME}${page.id})`;
}

function listedPage(page: DashboardPage, agentId: string, routines: readonly DashboardPageRoutine[]) {
  const publication = activeDashboardPublication(page);
  const mine = page.agentId === agentId;
  const refresh = mine ? nextRefreshAt(page, routines) : undefined;
  return {
    pageId: page.id,
    title: page.title,
    ...(page.icon === undefined ? {} : { icon: page.icon }),
    chatLink: chatLink(page),
    kind: page.html === undefined ? "markdown" : "html",
    madeByYou: mine,
    ...(publication === undefined ? {} : { publicUrl: publication.publicUrl }),
    ...(publication?.access === undefined ? {} : { publicPasswordProtected: true }),
    ...(dashboardPagePublicOutdated(page) ? { publicCopyOutdated: true } : {}),
    ...(page.sources === undefined ? {} : { sources: page.sources }),
    ...(mine && page.routineId !== undefined ? { routineId: page.routineId } : {}),
    ...(refresh === undefined ? {} : { nextRefreshAt: refresh }),
    updatedAt: page.updatedAt,
  };
}

function findPage(snapshot: DashboardPagesSnapshot, pageId: string): DashboardPage | undefined {
  return snapshot.pages.find((page) => page.id === pageId);
}

function routineError(
  routineId: string | null | undefined,
  routines: readonly DashboardPageRoutine[],
): string | undefined {
  if (routineId === undefined || routineId === null) return undefined;
  return routines.some((routine) => routine.id === routineId)
    ? undefined
    : "routineId is not one of your routines. Use the id that the routine tool gives.";
}

const SHOWN_TEXT_FIELDS = ["title", "markdown", "html"] as const;

interface HiddenPart {
  field: (typeof SHOWN_TEXT_FIELDS)[number];
  line: number;
  column: number;
}

function hiddenPartWhenShown(args: DashboardPageToolArguments): HiddenPart | undefined {
  for (const field of SHOWN_TEXT_FIELDS) {
    const text = args[field];
    if (text === undefined) continue;
    const shown = redactSecrets(text);
    if (shown !== text) return { field, ...lineAndColumn(text, hiddenPartStart(text, shown)) };
  }
  return undefined;
}

const MASK_START = "[redacted";
const SPACE = /\s/u;

function hiddenPartStart(text: string, shown: string): number {
  let textIndex = 0;
  let shownIndex = 0;
  while (textIndex < text.length) {
    if (text[textIndex] === shown[shownIndex]) shownIndex += 1;
    else if (SPACE.test(shown.charAt(shownIndex))) {
      shownIndex += 1;
      continue;
    } else if (!SPACE.test(text.charAt(textIndex))) break;
    textIndex += 1;
  }
  const mask = shown.lastIndexOf(MASK_START, shownIndex);
  const maskedBefore = shownIndex - mask;
  if (mask !== -1 && maskedBefore < MASK_START.length) return Math.max(0, textIndex - maskedBefore);
  return textAfterRewrittenPart(text, shown, textIndex, shownIndex) ?? textIndex;
}

const MASK_CONTEXT_LENGTH = 40;

function textAfterRewrittenPart(
  text: string,
  shown: string,
  textIndex: number,
  shownIndex: number,
): number | undefined {
  const mask = shown.indexOf(MASK_START, shownIndex);
  if (mask === -1) return undefined;
  for (let start = Math.max(shownIndex, mask - MASK_CONTEXT_LENGTH); start < mask; start += 1) {
    const end = textEndOf(text, shown.slice(start, mask), textIndex);
    if (end !== undefined) return end;
  }
  return undefined;
}

function textEndOf(text: string, shownContext: string, from: number): number | undefined {
  const characters = [...shownContext.replace(/\s+/gu, "")];
  if (characters.length === 0) return undefined;
  const escaped = characters.map((character) => character.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
  const pattern = new RegExp(`${escaped.join("\\s*")}\\s*`, "gu");
  pattern.lastIndex = from;
  const match = pattern.exec(text);
  return match ? match.index + match[0].length : undefined;
}

function lineAndColumn(text: string, index: number): { line: number; column: number } {
  const before = text.slice(0, index);
  const lineStart = before.lastIndexOf("\n") + 1;
  return { line: before.split("\n").length, column: [...before.slice(lineStart)].length + 1 };
}

function writtenContent(
  args: DashboardPageToolArguments,
  existing: DashboardPage | undefined,
): { markdown: string } | { html: string } | undefined {
  if (args.html !== undefined) return { html: args.html };
  if (args.markdown !== undefined) return { markdown: args.markdown };
  if (existing?.html !== undefined) return { html: existing.html };
  if (existing?.markdown !== undefined) return { markdown: existing.markdown };
  return undefined;
}

type PlannedChange = { change: DashboardPageChange; pageId: string; created: boolean } | { error: string };

type OwnPage = { page: DashboardPage } | { error: string };

function ownPage(snapshot: DashboardPagesSnapshot, agentId: string, args: DashboardPageToolArguments): OwnPage {
  if (args.pageId === undefined) return { error: `${args.action} needs pageId.` };
  const page = findPage(snapshot, args.pageId);
  if (!page) return { error: NO_PAGE };
  if (page.agentId !== agentId) return { error: NOT_YOURS };
  return { page };
}

function writeChange(
  args: DashboardPageToolArguments,
  agentId: string,
  snapshot: DashboardPagesSnapshot,
  routines: readonly DashboardPageRoutine[],
  newPageId: () => string,
): PlannedChange {
  const badRoutine = routineError(args.routineId, routines);
  if (badRoutine) return { error: badRoutine };
  const existing = args.pageId === undefined ? undefined : findPage(snapshot, args.pageId);
  if (args.pageId !== undefined && !existing) return { error: NO_PAGE };
  if (existing && existing.agentId !== agentId) return { error: NOT_YOURS };
  if (args.markdown !== undefined && args.html !== undefined) return { error: "Give markdown or html, not both." };
  const hiddenPart = hiddenPartWhenShown(args);
  if (hiddenPart) return { error: sourceText("error.backend.dashboardPageMasked", { ...hiddenPart }) };
  const title = args.title ?? existing?.title;
  const content = writtenContent(args, existing);
  if (title === undefined || content === undefined) return { error: "A new page needs title and markdown or html." };
  const pageId = existing?.id ?? newPageId();
  return {
    pageId,
    created: !existing,
    change: {
      type: "write",
      ...(existing
        ? { edit: { title: args.title !== undefined, content: args.html !== undefined || args.markdown !== undefined } }
        : {}),
      page: {
        id: pageId,
        agentId,
        title,
        ...content,
        ...(args.sources === undefined ? {} : { sources: args.sources }),
        ...(args.routineId === undefined ? {} : { routineId: args.routineId }),
        ...(args.icon === undefined ? {} : { icon: args.icon }),
      },
    },
  };
}

function plannedChange(
  args: DashboardPageToolArguments,
  agentId: string,
  snapshot: DashboardPagesSnapshot,
  routines: readonly DashboardPageRoutine[],
  newPageId: () => string,
): PlannedChange {
  if (args.action === "write") return writeChange(args, agentId, snapshot, routines, newPageId);
  const own = ownPage(snapshot, agentId, args);
  if ("error" in own) return own;
  return { pageId: own.page.id, created: false, change: { type: "remove", pageId: own.page.id } };
}

function showPage(
  snapshot: DashboardPagesSnapshot,
  pageId: string | undefined,
  onSaved: (saved: DashboardPageSaved) => boolean,
): OpenBotToolResponse {
  if (pageId === undefined) return openBotToolFailure("show needs pageId.");
  const page = findPage(snapshot, pageId);
  if (!page) return openBotToolFailure(NO_PAGE);
  const shown = dashboardPageForSharing(page, false);
  if (!onSaved({ pageId: page.id, title: shown.title, action: "shown" }))
    return openBotToolFailure("This chat cannot show a Dashboard page card. Give the page title instead.");
  return openBotToolResult({ pageId: page.id, chatLink: chatLink(shown), shown: true, next: PAGE_CARD_NEXT });
}

function publishFailure(
  failure: DashboardPagePublishError,
  redact: (text: string) => string,
): Effect.Effect<OpenBotToolResponse> {
  const cause = failure.cause;
  if (cause instanceof DashboardPageChangeRefused) return Effect.succeed(openBotToolFailure(cause.message));
  return Effect.sync(() => {
    logger.warn("Could not publish or unpublish a Dashboard page.", toLogValue(cause));
    const reason = cause instanceof Error ? cause.message.trim() : "";
    return openBotToolFailure(reason ? redact(reason) : PUBLISH_FAILED);
  });
}

function publishPage(
  pages: AgentDashboardPages,
  snapshot: DashboardPagesSnapshot,
  agentId: string,
  args: DashboardPageToolArguments,
  mayPublish: () => boolean,
  redact: (text: string) => string,
): Effect.Effect<OpenBotToolResponse> {
  const own = ownPage(snapshot, agentId, args);
  if ("error" in own) return Effect.succeed(openBotToolFailure(own.error));
  if (typeof args.password === "string" && !isDashboardPagePassword(args.password))
    return Effect.succeed(openBotToolFailure(BAD_PASSWORD));
  if (!mayPublish()) return Effect.succeed(openBotToolFailure(PUBLISH_NOT_PERMITTED));
  if (!pages.canPublish()) return Effect.succeed(openBotToolFailure(PUBLISH_UNAVAILABLE));
  const pageId = own.page.id;
  return pages
    .publish(pageId, args.password, own.page.updatedAt, activeDashboardPublication(own.page)?.publishedAt ?? null)
    .pipe(
      Effect.map(() => {
        const published = findPage(pages.getSnapshot(), pageId)?.published;
        if (!published) return openBotToolFailure(PUBLISH_FAILED);
        return openBotToolResult({
          pageId,
          published: true,
          publicUrl: published.publicUrl,
          passwordProtected: published.access !== undefined,
        });
      }),
      Effect.catch((failure) => publishFailure(failure, redact)),
    );
}

function unpublishPage(
  pages: AgentDashboardPages,
  snapshot: DashboardPagesSnapshot,
  agentId: string,
  args: DashboardPageToolArguments,
  redact: (text: string) => string,
): Effect.Effect<OpenBotToolResponse> {
  const own = ownPage(snapshot, agentId, args);
  if ("error" in own) return Effect.succeed(openBotToolFailure(own.error));
  if (!own.page.published) return Effect.succeed(openBotToolFailure("This page is not published."));
  return pages.unpublish(own.page.id).pipe(
    Effect.map(() => openBotToolResult({ pageId: own.page.id, published: false })),
    Effect.catch((failure) => publishFailure(failure, redact)),
  );
}

function readPage(
  snapshot: DashboardPagesSnapshot,
  agentId: string,
  pageId: string | undefined,
  routines: readonly DashboardPageRoutine[],
): OpenBotToolResponse {
  if (pageId === undefined) return openBotToolFailure("read needs pageId.");
  const stored = findPage(snapshot, pageId);
  const page = stored && dashboardPageForSharing(stored);
  return page
    ? openBotToolResult({
        page: {
          ...listedPage(page, agentId, routines),
          ...(page.html === undefined ? { markdown: page.markdown ?? "" } : { html: page.html }),
        },
        next: CHAT_LINK_NEXT,
      })
    : openBotToolFailure(NO_PAGE);
}

export function runDashboardPageTool(
  pages: AgentDashboardPages,
  agentId: string,
  args: DashboardPageToolArguments,
  routines: readonly DashboardPageRoutine[],
  newPageId: () => string,
  {
    onSaved = () => false,
    mayPublish = () => false,
    visible = () => true,
    redact = redactText,
  }: DashboardPageToolAccess = {},
): Effect.Effect<OpenBotToolResponse, StoredStateFailure> {
  const snapshot = withoutDashboardPageAgents(pages.getSnapshot(), visible);
  if (args.action === "list")
    return Effect.succeed(
      openBotToolResult({
        pages: snapshot.pages.map((page) => listedPage(dashboardPageForSharing(page, false), agentId, routines)),
        pageLimit: DASHBOARD_PAGE_LIMITS.pages,
        ...(snapshot.pages.length === 0 ? {} : { next: CHAT_LINK_NEXT }),
      }),
    );
  if (args.action === "read") return Effect.succeed(readPage(snapshot, agentId, args.pageId, routines));
  if (args.action === "show") return Effect.succeed(showPage(snapshot, args.pageId, onSaved));
  if (args.action === "publish") return publishPage(pages, snapshot, agentId, args, mayPublish, redact);
  if (args.action === "unpublish") return unpublishPage(pages, snapshot, agentId, args, redact);
  const planned = plannedChange(args, agentId, snapshot, routines, newPageId);
  if ("error" in planned) return Effect.succeed(openBotToolFailure(planned.error));
  return pages.mutate(planned.change).pipe(
    Effect.map((next) => {
      if (planned.change.type === "remove") return openBotToolResult({ pageId: planned.pageId, removed: true });
      const stored = findPage(next, planned.pageId);
      const page = stored && dashboardPageForSharing(stored, false);
      const refresh = page ? nextRefreshAt(page, routines) : undefined;
      const carded = page
        ? onSaved({ pageId: page.id, title: page.title, action: planned.created ? "created" : "updated" })
        : false;
      const publication = page && activeDashboardPublication(page);
      const outdated = page !== undefined && dashboardPagePublicOutdated(page);
      const iconMissing = planned.created && page !== undefined && page.icon === undefined;
      const hint = [carded ? PAGE_CARD_NEXT : "", outdated ? PUBLIC_COPY_OLDER : "", iconMissing ? ICON_MISSING : ""]
        .filter(Boolean)
        .join(" ");
      return openBotToolResult({
        pageId: planned.pageId,
        ...(page ? { chatLink: chatLink(page) } : {}),
        ...(planned.created ? { created: true } : { updated: true }),
        ...(refresh === undefined ? {} : { nextRefreshAt: refresh }),
        ...(publication === undefined ? {} : { publicUrl: publication.publicUrl }),
        ...(outdated ? { publicCopyOutdated: true } : {}),
        ...(hint === "" ? {} : { next: hint }),
      });
    }),
    Effect.catch((failure) =>
      failure.cause instanceof DashboardPageChangeRefused
        ? Effect.succeed(openBotToolFailure(failure.cause.message))
        : Effect.fail(new StoredStateFailure({ cause: new Error(SAVE_FAILED) })),
    ),
  );
}
