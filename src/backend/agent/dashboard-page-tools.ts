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
import { Effect } from "effect";
import { z } from "zod";
import {
  DashboardPageChangeRefused,
  type DashboardPagesStore,
  dashboardPageForSharing,
} from "../dashboard-pages-store";
import { StoredStateFailure } from "../stored-state-effects";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";

export interface DashboardPagePublishError {
  readonly cause: unknown;
}

export interface AgentDashboardPages extends Pick<DashboardPagesStore, "getSnapshot" | "mutate" | "removeAgent"> {
  canPublish(): boolean;
  publish(
    pageId: string,
    password?: string | null,
    expectedUpdatedAt?: string,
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
  "Keep pages on the user's Dashboard. Each page is one Markdown document or one HTML page that you own.",
  "list gives the pageId, title, kind, sources, maker and public link of each page. read with pageId gives its markdown or html.",
  "write with no pageId makes a new page and needs title and markdown or html. write with pageId changes the title, content, sources, routineId or icon that you give; the other fields stay. Give markdown or html, not both; the content that you give replaces the page content and its kind.",
  "Use markdown for reports. Use html only for a page that needs its own layout or scripts, such as an interactive chart or a small tool: one self-contained document with inline CSS and scripts; a CDN library is permitted. It runs in a sandbox with no access to OpenBot.",
  "OpenBot sets the theme variables on :root, dark or light: take each color from var(--foreground), var(--muted-foreground), var(--border), var(--card), var(--accent) or var(--chart-1) to var(--chart-6), give SVG text a fill, and leave html and body with no background. Check an html page with html_preview before you write it.",
  "show with pageId puts a card for the page in the chat; its Open button opens the page in the Dashboard. Use it when you refer to a page that you did not write in this turn.",
  "To name a page in an OpenBot chat reply, write its chatLink, [Title](dashboard:pageId). It shows as a chip that opens the page in the Dashboard. A page has no web address until it is published: do not give a URL for a page, and give its publicUrl only when the user asks for the public link.",
  "publish with pageId puts the page on a public link that anyone with the link can open, and gives the link. A published page does not change when you write it again: the public link keeps the old version until you publish again. Publish only on a direct request from a server owner or admin in OpenBot. Never publish from a routine or a delegated task. Ask before you include private data.",
  "With publish, password protects the public page: a password of 8 to 128 characters sets it, null removes it, and no password keeps the current protection. unpublish with pageId removes the public link.",
  "remove deletes pageId. You can change, publish, unpublish or remove only the pages that you made.",
  "In markdown, start with a summary of 1 or 2 sentences. Then use ## sections, tables, lists, links, and these blocks.",
  "A ```stats block shows number tiles, one tile on each line: value | label | note | tone. note and tone are optional; tone is good or bad; up to 8 tiles.",
  "A ```chart block shows a chart, with the same lines as in the chat.",
  "Each ## section shows as a card with the heading as its title. Two short sections stand side by side; a section with a table, stats or 2 charts uses the full width. Use ### for a heading inside a card.",
  'An action link [Label](action:id) shows as an outline button. With the title "primary" it shows as a filled button, for example [Skip](action:skip-inv-2081) [Approve](action:approve-inv-2081 "primary"). Give the main choice the title "primary" and put it last. Action ids have no spaces; use dashes. Put the action links at the end of a list item or a paragraph to show the buttons at the right of that item, for example in a list of items that need the user\'s OK.',
  "A click on a button does not send a message. It marks the choice on the page, and the choices go to you with the next message that the user sends from the page.",
  "When the user sends choices, comments on parts of the page or a question about it, you get a message that names the pageId. Read the page, do the work, then write the page again.",
  "sources is up to 8 short names of the data that the page uses, such as Gmail or Stripe.",
  `icon is the page icon in the Dashboard tabs, one of ${DASHBOARD_PAGE_ICONS.join(", ")}; null gives the default icon. Always give icon when you make a page: select the icon that fits the topic of the page best. Change the icon of a page later only when the user asks.`,
  "To refresh a page on a schedule, make a routine that writes the page, and give its routineId; routineId null removes the link.",
  "Make a page only when the user asks.",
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

function publishFailure(failure: DashboardPagePublishError): Effect.Effect<OpenBotToolResponse> {
  return Effect.succeed(
    openBotToolFailure(failure.cause instanceof DashboardPageChangeRefused ? failure.cause.message : PUBLISH_FAILED),
  );
}

function publishPage(
  pages: AgentDashboardPages,
  snapshot: DashboardPagesSnapshot,
  agentId: string,
  args: DashboardPageToolArguments,
  mayPublish: () => boolean,
): Effect.Effect<OpenBotToolResponse> {
  const own = ownPage(snapshot, agentId, args);
  if ("error" in own) return Effect.succeed(openBotToolFailure(own.error));
  if (typeof args.password === "string" && !isDashboardPagePassword(args.password))
    return Effect.succeed(openBotToolFailure(BAD_PASSWORD));
  if (!mayPublish()) return Effect.succeed(openBotToolFailure(PUBLISH_NOT_PERMITTED));
  if (!pages.canPublish()) return Effect.succeed(openBotToolFailure(PUBLISH_UNAVAILABLE));
  const pageId = own.page.id;
  return pages.publish(pageId, args.password, own.page.updatedAt).pipe(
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
    Effect.catch(publishFailure),
  );
}

function unpublishPage(
  pages: AgentDashboardPages,
  snapshot: DashboardPagesSnapshot,
  agentId: string,
  args: DashboardPageToolArguments,
): Effect.Effect<OpenBotToolResponse> {
  const own = ownPage(snapshot, agentId, args);
  if ("error" in own) return Effect.succeed(openBotToolFailure(own.error));
  if (!own.page.published) return Effect.succeed(openBotToolFailure("This page is not published."));
  return pages.unpublish(own.page.id).pipe(
    Effect.map(() => openBotToolResult({ pageId: own.page.id, published: false })),
    Effect.catch(publishFailure),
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
  { onSaved = () => false, mayPublish = () => false, visible = () => true }: DashboardPageToolAccess = {},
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
  if (args.action === "publish") return publishPage(pages, snapshot, agentId, args, mayPublish);
  if (args.action === "unpublish") return unpublishPage(pages, snapshot, agentId, args);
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
