import {
  type ChatChartSpec,
  chatChartHeading,
  isChatChartLanguage,
  parseChatChart,
} from "@openbot/contracts/chat-chart";
import {
  type DashboardPageIcon,
  type DashboardPageView,
  type DashboardStatTile,
  dashboardPageActionId,
  isDashboardPagePassword,
  parseDashboardStats,
} from "@openbot/contracts/ipc";
import { markdownPlainText as blockPlainText } from "@openbot/contracts/markdown-preview-text";
import {
  ArrowUp,
  Bot,
  Button,
  buttonVariants,
  Check,
  CircleCheck,
  Clock3,
  ConfirmDialog,
  DropdownMenu,
  Ellipsis,
  EyeOff,
  Field,
  Globe2,
  IconButton,
  Input,
  LabelTooltip,
  LabelTooltipTrigger,
  Layers,
  Link,
  LoaderCircle,
  Lock,
  MessageCircle,
  MessageCirclePlus,
  MessagesSquare,
  RefreshCw,
  Star,
  Textarea,
  Trash2,
  TriangleAlert,
  X,
} from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import { ProviderModelPicker } from "@openbot/ui/components/ProviderModelPicker";
import { ChatVisual } from "@openbot/ui/features/conversation/ChatVisual";
import {
  type MarkdownActionState,
  MarkdownMessageText,
  markdownBlocks,
  markdownPlainText,
} from "@openbot/ui/features/conversation/MarkdownMessageText";
import { useText } from "@openbot/ui/text";
import { type JSX, Portal } from "@solidjs/web";
import {
  type ComponentProps,
  createMemo,
  createSignal,
  For,
  flush,
  Match,
  onCleanup,
  onSettled,
  Show,
  Switch,
  untrack,
} from "solid-js";
import { prefersReducedMotion } from "../../utils";
import { DashboardChart, DashboardChartToggle } from "./DashboardChart";
import { DashboardPageIconMenu } from "./DashboardPageIcon";
import { createClock, relativeTime, upcomingTime } from "./dashboard-time";

export type DashboardModelPicker = ComponentProps<typeof ProviderModelPicker>;

export type DashboardPageDocumentProps = Readonly<{
  readOnly: boolean;
  draftState: ReturnType<typeof createDashboardPageDraft>;
  page: DashboardPageView;
  agentName: string | undefined;
  onSend: (text: string) => Promise<void>;
  onRemove: () => void;
  main?: boolean | undefined;
  onMakeMain?: (() => void) | undefined;
  onSetIcon?: ((icon: DashboardPageIcon | null) => void) | undefined;
  onOpenChat?: (() => void) | undefined;
  onOpenLink: (url: string) => void;
  publishing?: DashboardPagePublishing | undefined;
  remoteContent?: boolean | undefined;
  htmlSource?: string | null | undefined;
  actionsMount?: HTMLElement | undefined;
  modelPicker?: DashboardModelPicker | undefined;
}>;

export type DashboardPagePublishing = Readonly<{
  canPublish: boolean;
  busy: boolean;
  publicUrl: string | undefined;
  protected: boolean;
  outdated: boolean;
  onPublish: (password?: string | null) => void;
  onUnpublish: () => void;
  onCopy: (url: string) => void;
}>;

type ChartPart = { kind: "chart"; id: string; spec: ChatChartSpec | null; title: string; context: string };
type StatPart = { id: string; tile: DashboardStatTile; context: string };
type MarkdownPart = { kind: "markdown"; id: string; block: string; raw: string; context: string; label: string };
type ItemPart = { kind: "item"; id: string; text: string; actions: string; context: string; label: string };
type PagePart = { kind: "stats"; id: string; tiles: StatPart[] } | ChartPart | MarkdownPart | ItemPart;
type PageRow = { kind: "charts"; id: string; charts: ChartPart[] } | { kind: "part"; id: string; part: PagePart };
type PageSection = { id: string; title: string; parts: PagePart[] };
type PagePanel = { id: string; title: string; rows: PageRow[]; items: number; wide: boolean };
type PartRef = { id: string; label: string; context: string };
type Point = { x: number; y: number };
type QuoteMark = { text: string; height: number };
type PageComment = Point & {
  id: string;
  partId: string;
  label: string;
  context: string;
  quote: string;
  height: number;
  text: string;
  sent: symbol | false;
  pageId: string;
  updatedAt: string;
};
type PageChoice = {
  group: string;
  partId: string;
  partLabel: string;
  action: string;
  label: string;
  context: string;
  sent: symbol | false;
  pageId: string;
  updatedAt: string;
};
type NoteRow = { id: string; partId: string; text: string };
type NoteKind = "comment" | "choice";
type SelectedQuote = { part: PartRef; point: Point; mark: QuoteMark; range: Range; left: number; top: number };
type Comments = {
  active: () => boolean;
  frame: (element: HTMLElement, part: () => PartRef) => () => void;
  forPart: (partId: string) => PageComment[];
  number: (id: string) => number;
  editing: (id: string) => boolean;
  editingPart: (partId: string) => boolean;
  highlighted: (partId: string) => boolean;
  place: (part: PartRef, point: Point, mark?: QuoteMark) => void;
  save: (id: string, text: string) => void;
  remove: (id: string) => void;
  close: (id: string) => void;
  edit: (id: string) => void;
};
type StatusKind = "sending" | "waiting" | "sent" | "failed";
type Status = { kind: StatusKind; pageId: string; updatedAt: string };

const STATS_LANGUAGE = "stats";
const CHART_HEIGHT = 240;
const WAIT_MS = 180_000;
const LABEL_LENGTH = 60;
const TRAILING_ACTIONS = /(?:\s*\[[^\]\n]+\]\(action:[^)\s]+(?:\s+"[^"\n]*")?\))+\s*$/u;
const SUBHEADING = /^#{3,}/u;
const LIST_ITEM = /^(?:[-*+]|\d+[.)])\s+/u;
const KEYBOARD_POINT: Point = { x: 0.97, y: 0.5 };
const KEYBOARD_POINT_STEP = 0.05;
const FLIP_AT = 0.55;
const QUOTE_HIGHLIGHT = "dashboard-comment-quote";

let commentSeq = 0;

function nextCommentId(): string {
  commentSeq += 1;
  return `comment-${commentSeq}`;
}

function shortLabel(text: string): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  return flat.length > LABEL_LENGTH ? `${flat.slice(0, LABEL_LENGTH - 1)}…` : flat;
}

function inSection(heading: string | undefined, raw: string): string {
  return heading ? `${heading}\n\n${raw}` : raw;
}

function statParts(id: string, source: string, heading: string | undefined): StatPart[] {
  return parseDashboardStats(source).map((tile, index) => ({
    id: `${id}-${index}`,
    tile,
    context: inSection(heading, [tile.value, tile.label, tile.note].filter(Boolean).join(" | ")),
  }));
}

function trailingActions(raw: string): { text: string; actions: string } | null {
  const match = TRAILING_ACTIONS.exec(raw);
  if (!match) return null;
  return { text: raw.slice(0, match.index).trim(), actions: match[0].trim() };
}

function itemPart(id: string, text: string, actions: string, heading: string | undefined): ItemPart {
  const raw = `${text} ${actions}`;
  return {
    kind: "item",
    id,
    text,
    actions,
    context: inSection(heading, raw),
    label: shortLabel(markdownPlainText(text)),
  };
}

function listItems(id: string, raw: string, heading: string | undefined): ItemPart[] | null {
  const lines = raw.split("\n");
  const items = lines.map((line, index) => {
    if (!LIST_ITEM.test(line)) return null;
    const split = trailingActions(line.replace(LIST_ITEM, ""));
    return split && split.text !== "" ? itemPart(`${id}-${index}`, split.text, split.actions, heading) : null;
  });
  return items.every((item) => item !== null) ? items : null;
}

function markdownPart(id: string, block: string, raw: string, heading: string | undefined): MarkdownPart {
  return {
    kind: "markdown",
    id,
    block,
    raw,
    context: inSection(heading, raw),
    label: shortLabel(blockPlainText(raw)),
  };
}

function withActions(parts: PagePart[], id: string, raw: string, heading: string | undefined): void {
  const split = trailingActions(raw);
  const last = parts.at(-1);
  if (split && split.text !== "") {
    parts.push(itemPart(id, split.text, split.actions, heading));
    return;
  }
  if (split && last?.kind === "markdown" && last.block === "paragraph") {
    parts[parts.length - 1] = itemPart(last.id, last.raw, split.actions, heading);
    return;
  }
  parts.push(markdownPart(id, "paragraph", raw, heading));
}

type PageCharts = Map<string, ChatChartSpec | null>;

function pageSections(
  markdown: string,
  previousCharts: PageCharts,
): { sections: PageSection[]; definitions: string; charts: PageCharts } {
  const { blocks, definitions } = markdownBlocks(markdown);
  const charts: PageCharts = new Map();
  const sections: PageSection[] = [{ id: "intro", title: "", parts: [] }];
  let heading: string | undefined;
  blocks.forEach((block, index) => {
    const id = `part-${index}`;
    if (block.type === "heading" && !SUBHEADING.test(block.raw)) {
      heading = block.raw;
      sections.push({ id, title: markdownPlainText(block.text), parts: [] });
      return;
    }
    const parts = sections[sections.length - 1]?.parts ?? [];
    if (block.type === "code" && block.lang === STATS_LANGUAGE) {
      parts.push({ kind: "stats", id, tiles: statParts(id, block.text, heading) });
      return;
    }
    if (block.type === "code" && isChatChartLanguage(block.lang)) {
      const key = `${block.lang}\n${block.text}`;
      const spec = charts.get(key) ?? previousCharts.get(key) ?? parseChatChart(block.text, block.lang);
      charts.set(key, spec);
      const title = spec ? chatChartHeading(spec) : "";
      parts.push({ kind: "chart", id, spec, title, context: inSection(heading, block.raw) });
      return;
    }
    if (block.type === "paragraph") {
      withActions(parts, id, block.raw, heading);
      return;
    }
    const items = block.type === "list" ? listItems(id, block.raw, heading) : null;
    if (items) parts.push(...items);
    else parts.push(markdownPart(id, block.type, block.raw, heading));
  });
  return { sections, definitions, charts };
}

function pageRows(parts: readonly PagePart[]): PageRow[] {
  const rows: PageRow[] = [];
  for (const part of parts) {
    const last = rows.at(-1);
    if (part.kind === "chart" && last?.kind === "charts" && last.charts.length < 2) {
      last.charts.push(part);
      continue;
    }
    rows.push(
      part.kind === "chart" ? { kind: "charts", id: part.id, charts: [part] } : { kind: "part", id: part.id, part },
    );
  }
  return rows;
}

function needsFullWidth(parts: readonly PagePart[]): boolean {
  const charts = parts.filter((part) => part.kind === "chart").length;
  return (
    charts > 1 || parts.some((part) => part.kind === "stats" || (part.kind === "markdown" && part.block === "table"))
  );
}

function pagePanels(sections: readonly PageSection[]): PagePanel[] {
  const panels = sections.map(
    (section): PagePanel => ({
      id: section.id,
      title: section.title,
      rows: pageRows(section.parts),
      items: section.parts.filter((part) => part.kind === "item").length,
      wide: needsFullWidth(section.parts),
    }),
  );
  let open: PagePanel | null = null;
  for (const panel of panels) {
    if (panel.wide) {
      if (open) open.wide = true;
      open = null;
    } else {
      open = open ? null : panel;
    }
  }
  if (open) open.wide = true;
  return panels;
}

function startsInsideCommentUi(event: MouseEvent): boolean {
  const target = event.target;
  if (!(target instanceof Element) || target.closest("[data-comment-ui]")) return true;
  const selection = window.getSelection();
  return selection !== null && !selection.isCollapsed;
}

function unit(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function isRtl(element: HTMLElement): boolean {
  return getComputedStyle(element).direction === "rtl";
}

function fittingSide(composer: HTMLElement, flip: string | undefined): string | undefined {
  const bounds = composer.closest(".dashboard-doc-scroll")?.getBoundingClientRect();
  if (!bounds) return flip;
  const box = composer.getBoundingClientRect();
  const startOverflow = isRtl(composer) ? box.right - bounds.right : bounds.left - box.left;
  const endOverflow = isRtl(composer) ? bounds.left - box.left : box.right - bounds.right;
  if (flip !== undefined && startOverflow > 0) return undefined;
  if (flip === undefined && endOverflow > 0) return "";
  return flip;
}

function framePoint(frame: HTMLElement, clientX: number, clientY: number): Point {
  const rect = frame.getBoundingClientRect();
  const inline = isRtl(frame) ? rect.right - clientX : clientX - rect.left;
  return { x: unit(inline / rect.width), y: unit((clientY - rect.top) / rect.height) };
}

function actionGroup(partId: string, raw: string, action: string): string {
  const line = raw
    .split("\n")
    .findIndex((text) =>
      Array.from(text.matchAll(/\]\(\s*<?(action:[^\s)>]+)/gu)).some(
        ([, href]) => dashboardPageActionId(href ?? "") === action,
      ),
    );
  return `${partId}:${Math.max(line, 0)}`;
}

function markQuote(range: Range | null): void {
  if (typeof CSS === "undefined" || !("highlights" in CSS)) return;
  if (range) CSS.highlights.set(QUOTE_HIGHLIGHT, new Highlight(range));
  else CSS.highlights.delete(QUOTE_HIGHLIGHT);
}

function selectionStart(range: Range): Element | null {
  const node = range.startContainer;
  return node instanceof Element ? node : node.parentElement;
}

function quoteText(selection: Selection): string {
  return selection.toString().replace(/\s+/gu, " ").trim();
}

function PartFrame(props: {
  part: PartRef;
  comments: Comments;
  class: string;
  tone?: string | undefined;
  children: JSX.Element;
}) {
  const { t } = useText();
  const partComments = () => props.comments.forPart(props.part.id);
  const editing = () => props.comments.editingPart(props.part.id);
  const placeAt = (point: Point) => props.comments.place(props.part, point);
  let unregister: (() => void) | undefined;
  onCleanup(() => unregister?.());
  return (
    <div
      class={`dashboard-part ${props.class}`}
      data-highlight={editing() || props.comments.highlighted(props.part.id) ? "" : undefined}
      data-commenting={editing() ? "" : undefined}
      data-tone={props.tone}
      ref={(element) => {
        element.addEventListener(
          "click",
          (event) => {
            if (!props.comments.active() || startsInsideCommentUi(event)) return;
            event.preventDefault();
            event.stopPropagation();
            placeAt(framePoint(element, event.clientX, event.clientY));
          },
          { capture: true },
        );
        unregister = props.comments.frame(element, () => props.part);
      }}
    >
      {props.children}
      <Show when={props.comments.active()}>
        <IconButton
          variant="ghost"
          size="icon-xs"
          class="dashboard-part-select"
          data-comment-ui=""
          label={t("dashboard.doc.part.select", { part: props.part.label })}
          onClick={() => {
            const offset = partComments().length * KEYBOARD_POINT_STEP;
            placeAt({ x: unit(KEYBOARD_POINT.x - offset), y: KEYBOARD_POINT.y });
          }}
        >
          <MessageCirclePlus aria-hidden="true" />
        </IconButton>
      </Show>
      <For each={partComments()} keyed={(value) => value.id}>
        {(value) => (
          <CommentPin
            comment={value()}
            number={props.comments.number(value().id)}
            editing={props.comments.editing(value().id)}
            comments={props.comments}
          />
        )}
      </For>
    </div>
  );
}

function CommentPin(props: { comment: PageComment; number: number; editing: boolean; comments: Comments }) {
  const { t, format } = useText();
  const position = () => ({
    "--comment-x": String(props.comment.x),
    "--comment-y": String(props.comment.y),
    "--comment-h": String(props.comment.height),
  });
  const flip = () => (props.comment.x > FLIP_AT ? "" : undefined);
  const editable = () => props.comment.text !== "" && !props.comment.sent && !props.editing;
  return (
    <>
      <Show
        when={editable()}
        fallback={
          <span
            class="dashboard-comment-pin"
            style={position()}
            data-sent={props.comment.sent ? "" : undefined}
            aria-hidden="true"
          >
            <Show when={props.comment.text !== ""}>{format.number(props.number)}</Show>
          </span>
        }
      >
        <Button
          variant="default"
          size="icon-xs"
          class="dashboard-comment-pin"
          style={position()}
          data-flip={flip()}
          data-comment-ui=""
          aria-label={t("dashboard.doc.comment.edit", { part: props.comment.label })}
          onClick={() => props.comments.edit(props.comment.id)}
        >
          {format.number(props.number)}
          <span class="dashboard-comment-peek" aria-hidden="true">
            {props.comment.text}
          </span>
        </Button>
      </Show>
      <Show when={props.editing}>
        <CommentComposer comment={props.comment} comments={props.comments} style={position()} flip={flip()} />
      </Show>
    </>
  );
}

function CommentComposer(props: {
  comment: PageComment;
  comments: Comments;
  style: Record<string, string>;
  flip: string | undefined;
}) {
  const { t } = useText();
  const [text, setText] = createSignal(props.comment.text);
  const saved = props.comment.text !== "";
  const commit = () => props.comments.save(props.comment.id, text());
  const [flip, setFlip] = createSignal(props.flip);
  let form: HTMLFormElement | undefined;
  let input: HTMLInputElement | undefined;
  onSettled(() => {
    if (form) setFlip(fittingSide(form, props.flip));
    input?.focus({ preventScroll: true });
    form?.scrollIntoView({ block: "nearest" });
  });
  return (
    <form
      ref={(element) => {
        form = element;
      }}
      class="dashboard-comment-composer"
      style={props.style}
      data-flip={flip()}
      data-comment-ui=""
      onSubmit={(event) => {
        event.preventDefault();
        commit();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        props.comments.close(props.comment.id);
      }}
      onFocusOut={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && form?.contains(next)) return;
        commit();
      }}
    >
      <Input
        ref={(element) => {
          input = element;
        }}
        class="dashboard-comment-input"
        size="sm"
        value={text()}
        onValueChange={setText}
        placeholder={t("dashboard.doc.comment.placeholder")}
        aria-label={t("dashboard.doc.comment.label", { part: props.comment.label })}
      />
      <Show
        when={saved}
        fallback={
          <IconButton
            type="submit"
            variant="default"
            size="icon-xs"
            class="dashboard-comment-send dashboard-comment-accent"
            label={t("dashboard.doc.comment.save")}
            disabled={text().trim() === ""}
          >
            <ArrowUp aria-hidden="true" />
          </IconButton>
        }
      >
        <IconButton
          variant="ghost"
          size="icon-xs"
          class="dashboard-comment-remove"
          label={t("dashboard.doc.comment.remove")}
          onClick={() => props.comments.remove(props.comment.id)}
        >
          <Trash2 aria-hidden="true" />
        </IconButton>
        <IconButton
          type="submit"
          variant="default"
          size="icon-xs"
          class="dashboard-comment-send dashboard-comment-accent"
          label={t("dashboard.doc.comment.save")}
        >
          <Check aria-hidden="true" />
        </IconButton>
      </Show>
    </form>
  );
}

function CommentModeToggle(props: { on: boolean; onToggle: () => void }) {
  const { t } = useText();
  return (
    <LabelTooltip content={t("dashboard.doc.comment.hint")} placement="bottom">
      <LabelTooltipTrigger
        as={Button}
        variant={props.on ? "default" : "ghost"}
        size={props.on ? "sm" : "icon-sm"}
        class={props.on ? "dashboard-comment-mode dashboard-comment-accent" : "dashboard-comment-mode"}
        aria-pressed={props.on ? "true" : "false"}
        aria-label={props.on ? undefined : t("dashboard.doc.comment.mode")}
        onClick={() => props.onToggle()}
      >
        <MessageCircle aria-hidden="true" />
        <Show when={props.on}>
          <span>{t("dashboard.doc.comment.modeOn")}</span>
        </Show>
      </LabelTooltipTrigger>
    </LabelTooltip>
  );
}

function NoteList(props: {
  kind: NoteKind;
  rows: readonly NoteRow[];
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onHighlight: (partId: string | null) => void;
}) {
  const { t } = useText();
  const comment = () => props.kind === "comment";
  const count = () =>
    t(comment() ? "dashboard.doc.comment.count" : "dashboard.doc.choice.count", { count: props.rows.length });
  const icon = (className: string) => (
    <Show when={comment()} fallback={<CircleCheck class={className} aria-hidden="true" />}>
      <MessageCircle class={className} aria-hidden="true" />
    </Show>
  );
  return (
    <DropdownMenu.Root
      placement="top-start"
      gutter={6}
      onOpenChange={(open) => {
        if (!open) props.onHighlight(null);
      }}
    >
      <DropdownMenu.Trigger
        class={
          comment()
            ? `${buttonVariants({ variant: "default", size: "xs" })} dashboard-ask-comments dashboard-comment-accent`
            : `${buttonVariants({ variant: "secondary", size: "xs" })} dashboard-ask-comments`
        }
      >
        {icon("dashboard-ask-comments-icon")}
        <span>{count()}</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="dashboard-comment-menu" aria-label={count()}>
          <For each={props.rows} keyed={(row) => row.id}>
            {(row) => (
              <div
                class="dashboard-comment-menu-row"
                onFocusIn={() => props.onHighlight(row().partId)}
                onPointerEnter={() => props.onHighlight(row().partId)}
              >
                <DropdownMenu.Item
                  class="dashboard-comment-menu-text"
                  onSelectAfterClose={() => props.onSelect(row().id)}
                >
                  {icon("size-4")}
                  <span>{row().text}</span>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  class="dashboard-comment-menu-remove ui-action-menu-danger"
                  aria-label={t(comment() ? "dashboard.doc.comment.remove" : "dashboard.doc.choice.remove")}
                  closeOnSelect={props.rows.length <= 1}
                  onSelect={() => props.onRemove(row().id)}
                >
                  <Trash2 class="size-4" aria-hidden="true" />
                </DropdownMenu.Item>
              </div>
            )}
          </For>
          <DropdownMenu.Separator />
          <DropdownMenu.Item class="ui-action-menu-danger" onSelect={() => props.onClear()}>
            <span>{t(comment() ? "dashboard.doc.comment.clear" : "dashboard.doc.choice.clear")}</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function PageMeta(props: { page: DashboardPageView; agent: string | undefined; now: number }) {
  const { t, format } = useText();
  const sources = () => props.page.sources ?? [];
  const next = () => {
    const at = props.page.nextRefreshAt;
    const time = at ? upcomingTime(at, props.now, format.locale) : undefined;
    return time ? t("dashboard.doc.nextUpdate", { time }) : undefined;
  };
  const updated = () => {
    const time = relativeTime(props.page.updatedAt, props.now, format.locale);
    return time ? t("dashboard.updated", { time }) : undefined;
  };
  return (
    <p class="dashboard-doc-meta">
      <Show when={props.agent}>
        {(agent) => (
          <span class="dashboard-doc-meta-item">
            <Bot aria-hidden="true" />
            {agent()}
          </span>
        )}
      </Show>
      <Show when={sources().length > 0}>
        <LabelTooltip content={format.list(sources())}>
          <LabelTooltipTrigger as="span" tabindex={0} class="dashboard-doc-meta-item">
            <Layers aria-hidden="true" />
            {t("dashboard.doc.sources", { count: sources().length })}
          </LabelTooltipTrigger>
        </LabelTooltip>
      </Show>
      <Show when={next()}>
        {(text) => (
          <span class="dashboard-doc-meta-item">
            <Clock3 aria-hidden="true" />
            {text()}
          </span>
        )}
      </Show>
      <Show when={updated()}>{(text) => <span class="dashboard-doc-meta-item">{text()}</span>}</Show>
      <Show when={props.page.publicUrl}>
        <span class="dashboard-doc-meta-item dashboard-doc-public">
          <Show when={props.page.protected} fallback={<Globe2 aria-hidden="true" />}>
            <Lock aria-hidden="true" />
          </Show>
          {props.page.publicOutdated
            ? t("dashboard.doc.publicOutdated")
            : props.page.protected
              ? t("dashboard.doc.protected")
              : t("dashboard.doc.published")}
        </span>
      </Show>
    </p>
  );
}

function PageMenu(props: {
  readOnly: boolean;
  title: string;
  agent: string | undefined;
  main: boolean;
  icon: DashboardPageIcon | undefined;
  onMakeMain: (() => void) | undefined;
  onSetIcon: ((icon: DashboardPageIcon | null) => void) | undefined;
  onOpenChat: (() => void) | undefined;
  onRemove: () => void;
  publishing: DashboardPagePublishing | undefined;
}) {
  const { t } = useText();
  const [confirming, setConfirming] = createSignal(false);
  const [confirmingPublish, setConfirmingPublish] = createSignal(false);
  const [confirmingUnpublish, setConfirmingUnpublish] = createSignal(false);
  const [editingPassword, setEditingPassword] = createSignal(false);
  const [pendingPassword, setPendingPassword] = createSignal<string | null | undefined>(undefined);
  const changePassword = (password: string | null) => {
    setEditingPassword(false);
    if (props.publishing?.outdated || password === null) setPendingPassword(password);
    else props.publishing?.onPublish(password);
  };
  const protectedPage = () => props.publishing?.protected === true;
  const publicUrl = () => props.publishing?.publicUrl;
  const canPublish = () => props.publishing?.canPublish === true && props.publishing.busy !== true;
  const makeMain = () => (props.main ? undefined : props.onMakeMain);
  const openChat = () => {
    const agent = props.agent;
    const open = props.onOpenChat;
    return agent && open ? { agent, open } : null;
  };
  return (
    <>
      <DropdownMenu.Root placement="bottom-end" gutter={4}>
        <DropdownMenu.Trigger
          class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          aria-label={t("dashboard.doc.options", { title: props.title })}
        >
          <Ellipsis aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content aria-label={t("dashboard.doc.options", { title: props.title })}>
            <Show when={openChat()}>
              {(chat) => (
                <DropdownMenu.Item onSelect={() => chat().open()}>
                  <MessageCircle class="size-4" aria-hidden="true" />
                  <span>{t("dashboard.doc.openChat", { agent: chat().agent })}</span>
                </DropdownMenu.Item>
              )}
            </Show>
            <Show when={makeMain()}>
              {(make) => (
                <DropdownMenu.Item onSelect={() => make()()}>
                  <Star class="size-4" aria-hidden="true" />
                  <span>{t("dashboard.doc.makeMain")}</span>
                </DropdownMenu.Item>
              )}
            </Show>
            <Show when={props.onSetIcon}>
              {(setIcon) => <DashboardPageIconMenu icon={props.icon} onChange={(icon) => setIcon()(icon)} />}
            </Show>
            <Show when={publicUrl()}>
              {(url) => (
                <DropdownMenu.Item onSelect={() => props.publishing?.onCopy(url())}>
                  <Link class="size-4" aria-hidden="true" />
                  <span>{t("dashboard.doc.copyPublicLink")}</span>
                </DropdownMenu.Item>
              )}
            </Show>
            <Show when={canPublish()}>
              <Show
                when={publicUrl()}
                fallback={
                  <DropdownMenu.Item onSelect={() => setConfirmingPublish(true)}>
                    <Globe2 class="size-4" aria-hidden="true" />
                    <span>{t("dashboard.doc.publish")}</span>
                  </DropdownMenu.Item>
                }
              >
                <Show when={props.publishing?.outdated}>
                  <DropdownMenu.Item onSelect={() => props.publishing?.onPublish()}>
                    <RefreshCw class="size-4" aria-hidden="true" />
                    <span>{t("dashboard.doc.updatePublic")}</span>
                  </DropdownMenu.Item>
                </Show>
                <DropdownMenu.Item onSelect={() => setEditingPassword(true)}>
                  <Lock class="size-4" aria-hidden="true" />
                  <span>{protectedPage() ? t("dashboard.doc.password.change") : t("dashboard.doc.password.set")}</span>
                </DropdownMenu.Item>
              </Show>
            </Show>
            <Show when={!props.readOnly}>
              <Show when={publicUrl() !== undefined && props.publishing?.busy !== true}>
                <DropdownMenu.Item onSelect={() => setConfirmingUnpublish(true)}>
                  <EyeOff class="size-4" aria-hidden="true" />
                  <span>{t("dashboard.doc.unpublish")}</span>
                </DropdownMenu.Item>
              </Show>
              <DropdownMenu.Separator />
              <DropdownMenu.Item class="ui-action-menu-danger" onSelect={() => setConfirming(true)}>
                <Trash2 class="size-4" aria-hidden="true" />
                <span>{t("dashboard.doc.remove")}</span>
              </DropdownMenu.Item>
            </Show>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <ConfirmDialog
        open={confirming()}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          props.onRemove();
        }}
        title={t("dashboard.doc.removeConfirm.title", { title: props.title })}
        description={t("dashboard.doc.removeConfirm.text")}
        confirmLabel={t("common.delete")}
      />
      <PasswordDialog
        open={confirmingPublish()}
        required={false}
        onCancel={() => setConfirmingPublish(false)}
        onConfirm={(password) => {
          setConfirmingPublish(false);
          props.publishing?.onPublish(password);
        }}
        title={t("dashboard.doc.publishConfirm.title", { title: props.title })}
        description={t("dashboard.doc.publishConfirm.text")}
        protectedDescription={t("dashboard.doc.publishConfirm.protectedText")}
        label={t("dashboard.doc.password.optional")}
        confirmLabel={t("dashboard.doc.publishConfirm.confirm")}
      />
      <PasswordDialog
        open={editingPassword()}
        required
        onCancel={() => setEditingPassword(false)}
        onConfirm={changePassword}
        onRemove={protectedPage() ? () => changePassword(null) : undefined}
        title={t("dashboard.doc.password.title", { title: props.title })}
        description={t("dashboard.doc.password.text")}
        label={t("dashboard.doc.password.label")}
        confirmLabel={t("dashboard.doc.password.save")}
      />
      <ConfirmDialog
        open={pendingPassword() !== undefined}
        onCancel={() => setPendingPassword(undefined)}
        onConfirm={() => {
          const value = pendingPassword();
          setPendingPassword(undefined);
          if (value !== undefined) props.publishing?.onPublish(value);
        }}
        title={t("dashboard.doc.publishConfirm.title", { title: props.title })}
        description={
          pendingPassword() === null
            ? t("dashboard.doc.publishConfirm.text")
            : t("dashboard.doc.publishConfirm.protectedText")
        }
        confirmLabel={t("dashboard.doc.updatePublic")}
      />
      <ConfirmDialog
        open={confirmingUnpublish()}
        icon={<EyeOff />}
        onCancel={() => setConfirmingUnpublish(false)}
        onConfirm={() => {
          setConfirmingUnpublish(false);
          props.publishing?.onUnpublish();
        }}
        title={t("dashboard.doc.unpublishConfirm.title", { title: props.title })}
        description={t("dashboard.doc.unpublishConfirm.text")}
        confirmLabel={t("dashboard.doc.unpublish")}
      />
    </>
  );
}

function PasswordDialog(props: {
  open: boolean;
  required: boolean;
  title: string;
  description: string;
  protectedDescription?: string | undefined;
  label: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: (password: string | null) => void;
  onRemove?: (() => void) | undefined;
}) {
  const { t } = useText();
  const [password, setPassword] = createSignal("");
  const [invalid, setInvalid] = createSignal(false);
  const reset = () => {
    setPassword("");
    setInvalid(false);
  };
  const confirm = () => {
    const value = password();
    if (value.length === 0 && !props.required) {
      reset();
      props.onConfirm(null);
      return;
    }
    if (!isDashboardPagePassword(value)) {
      setInvalid(true);
      return;
    }
    reset();
    props.onConfirm(value);
  };
  return (
    <ConfirmDialog
      open={props.open}
      tone="default"
      icon={<Lock />}
      initialFocus="field"
      onCancel={() => {
        reset();
        props.onCancel();
      }}
      onConfirm={confirm}
      {...(props.onRemove
        ? {
            secondaryLabel: t("dashboard.doc.password.remove"),
            onSecondary: () => {
              reset();
              props.onRemove?.();
            },
          }
        : {})}
      title={props.title}
      description={password().length > 0 ? (props.protectedDescription ?? props.description) : props.description}
      confirmLabel={props.confirmLabel}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          confirm();
        }}
      >
        <Field
          label={props.label}
          description={t("dashboard.doc.password.hint")}
          error={invalid() ? t("dashboard.doc.password.invalid") : undefined}
        >
          <Input
            type="password"
            autocomplete="new-password"
            spellcheck={false}
            value={password()}
            onValueChange={(value) => {
              setPassword(value);
              setInvalid(false);
            }}
          />
        </Field>
      </form>
    </ConfirmDialog>
  );
}

function AskTrigger(props: {
  agent: string;
  open: boolean;
  onToggle: () => void;
  ref: (element: HTMLButtonElement) => void;
}) {
  const { t } = useText();
  return (
    <IconButton
      ref={props.ref}
      variant="ghost"
      class="dashboard-ask-trigger"
      label={t("dashboard.doc.ask.open", { agent: props.agent })}
      aria-expanded={props.open ? "true" : "false"}
      onClick={() => props.onToggle()}
    >
      <MessagesSquare aria-hidden="true" />
    </IconButton>
  );
}

function PageStatus(props: { kind: StatusKind; agent: string; onOpenChat: (() => void) | undefined }) {
  const { t } = useText();
  return (
    <p class="dashboard-ask-status" role="status" data-kind={props.kind}>
      <Switch>
        <Match when={props.kind === "sending" || props.kind === "waiting"}>
          <LoaderCircle class="dashboard-ask-spinner" aria-hidden="true" />
          <span>{t("dashboard.doc.updating", { agent: props.agent })}</span>
        </Match>
        <Match when={props.kind === "sent"}>
          <span>{t("dashboard.doc.sent", { agent: props.agent })}</span>
        </Match>
        <Match when={props.kind === "failed"}>
          <TriangleAlert aria-hidden="true" />
          <span>{`${t("dashboard.error.askUpdate")} ${t("dashboard.error.tryAgain")}`}</span>
        </Match>
      </Switch>
      <Show when={props.kind !== "failed" && props.onOpenChat}>
        {(open) => (
          <Button variant="link" size="xs" class="dashboard-ask-link" onClick={() => open()()}>
            {t("dashboard.doc.openChatShort")}
          </Button>
        )}
      </Show>
    </p>
  );
}

export function createDashboardPageDraft() {
  const waitTimers = new Set<number>();
  return {
    comments: createSignal<PageComment[]>([]),
    choices: createSignal<PageChoice[]>([]),
    status: createSignal<Status | null>(null),
    draft: createSignal(""),
    askOpen: createSignal(false),
    waitTimers,
    disposed: false,
    dispose() {
      this.disposed = true;
      for (const timer of waitTimers) window.clearTimeout(timer);
    },
  };
}

export function DashboardPageDocument(props: DashboardPageDocumentProps) {
  const { t, format } = useText();
  const now = createClock();
  const document = createMemo<ReturnType<typeof pageSections>>((previous) =>
    pageSections(props.page.markdown ?? "", previous?.charts ?? new Map()),
  );
  const intro = createMemo(() => pageRows(document().sections[0]?.parts ?? []));
  const panels = createMemo(() => pagePanels(document().sections.slice(1)));
  const state = untrack(() => props.draftState);
  const [comments, setComments] = state.comments;
  const [choices, setChoices] = state.choices;
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [highlightId, setHighlightId] = createSignal<string | null>(null);
  const [commenting, setCommenting] = createSignal(false);
  const [selected, setSelected] = createSignal<SelectedQuote | null>(null);
  const frames = new Map<HTMLElement, () => PartRef>();
  let content: HTMLDivElement | undefined;
  let selecting = false;
  const fades = createScrollFades();
  onSettled(() => fades.stop);
  const [status, setStatus] = state.status;
  const [draft, setDraft] = state.draft;
  const [askOpen, setAskOpen] = state.askOpen;
  let askInput: HTMLTextAreaElement | undefined;
  let askTrigger: HTMLButtonElement | undefined;
  const { waitTimers } = state;

  const agent = () => props.agentName ?? t("dashboard.doc.agentFallback");
  const isLive = (note: { pageId: string; updatedAt: string }) =>
    note.pageId === props.page.id && note.updatedAt === props.page.updatedAt;
  const liveComments = () => comments().filter(isLive);
  const pending = () => liveComments().filter((comment) => !comment.sent && comment.text !== "");
  const liveChoices = () => choices().filter(isLive);
  const pendingChoices = () => liveChoices().filter((choice) => !choice.sent);
  const hasNotes = () => pending().length > 0 || pendingChoices().length > 0;
  const shownStatus = (): StatusKind | null => {
    const value = status();
    if (!value || value.pageId !== props.page.id) return null;
    if (value.kind === "waiting" && value.updatedAt !== props.page.updatedAt) return null;
    return value.kind;
  };
  const sending = () => shownStatus() === "sending";
  const busy = () => {
    const kind = shownStatus();
    return kind === "sending" || kind === "waiting";
  };
  const composerShown = () => !props.readOnly && (askOpen() || hasNotes() || busy());
  const canClose = () => !hasNotes() && !busy();
  const showAsk = (open: boolean) => {
    if (!open && shownStatus() === "failed") setStatus(null);
    setAskOpen(open);
    flush();
    (open ? askInput : askTrigger)?.focus({ preventScroll: true });
  };
  const toggleAsk = () => showAsk(!(composerShown() && canClose()));
  const quoteVisual = (text: string) => {
    setDraft((current) => `${current}${current ? "\n" : ""}“${text}” `);
    if (!askOpen()) showAsk(true);
    else askInput?.focus({ preventScroll: true });
  };
  const withDefinitions = (raw: string) => {
    const definitions = document().definitions;
    return definitions ? `${raw}\n\n${definitions}` : raw;
  };

  const stopEditing = () => {
    setEditingId(null);
    markQuote(null);
  };
  const closeComment = (id: string) => {
    if (editingId() !== id) return;
    stopEditing();
    setComments((list) => list.filter((comment) => comment.id !== id || comment.text !== ""));
  };
  const removeComment = (id: string) => {
    const target = comments().find((comment) => comment.id === id);
    if (editingId() === id) stopEditing();
    if (target && highlightId() === target.partId) setHighlightId(null);
    setComments((list) => list.filter((comment) => comment.id !== id));
  };
  const numbered = () => liveComments().filter((comment) => comment.text !== "");
  const editingPartId = () => {
    const id = editingId();
    return id === null ? null : (liveComments().find((comment) => comment.id === id)?.partId ?? null);
  };
  const commentController: Comments = {
    active: () => !props.readOnly && commenting(),
    frame: (element, part) => {
      frames.set(element, part);
      return () => frames.delete(element);
    },
    forPart: (partId) => liveComments().filter((comment) => comment.partId === partId),
    number: (id) => numbered().findIndex((comment) => comment.id === id) + 1,
    editing: (id) => editingId() === id,
    editingPart: (partId) => editingPartId() === partId,
    highlighted: (partId) => highlightId() === partId,
    place: (part, point, mark) => {
      const open = editingId();
      if (open !== null) closeComment(open);
      const page = props.page;
      const id = nextCommentId();
      const next: PageComment = {
        id,
        partId: part.id,
        label: part.label,
        context: part.context,
        ...point,
        quote: mark?.text ?? "",
        height: mark?.height ?? 0,
        text: "",
        sent: false,
        pageId: page.id,
        updatedAt: page.updatedAt,
      };
      setComments((list) => [...list.filter(isLive), next]);
      setEditingId(id);
    },
    save: (id, text) => {
      if (editingId() !== id) return;
      const value = text.trim();
      stopEditing();
      setComments((list) =>
        value === ""
          ? list.filter((comment) => comment.id !== id)
          : list.map((comment) => (comment.id === id ? { ...comment, text: value } : comment)),
      );
    },
    remove: removeComment,
    close: closeComment,
    edit: (id) => {
      const existing = liveComments().find((comment) => comment.id === id);
      if (!existing || existing.sent) return;
      const open = editingId();
      if (open !== null && open !== id) closeComment(open);
      markQuote(null);
      setEditingId(id);
    },
  };
  const choose = (part: PartRef, raw: string, action: string, label: string) => {
    const group = actionGroup(part.id, raw, action);
    const existing = liveChoices().find((choice) => choice.group === group);
    if (existing?.sent) return;
    const rest = choices().filter((choice) => isLive(choice) && choice.group !== group);
    if (existing?.action === action) {
      setChoices(rest);
      return;
    }
    const page = props.page;
    setChoices([
      ...rest,
      {
        group,
        partId: part.id,
        partLabel: part.label,
        action,
        label,
        context: part.context,
        sent: false,
        pageId: page.id,
        updatedAt: page.updatedAt,
      },
    ]);
  };
  const actionState =
    (part: PartRef, raw: string) =>
    (action: string): MarkdownActionState | undefined => {
      const group = actionGroup(part.id, raw, action);
      const choice = liveChoices().find((item) => item.group === group);
      if (!choice) return undefined;
      return choice.action === action ? "chosen" : "other";
    };
  const removeChoice = (group: string) => setChoices((list) => list.filter((choice) => choice.group !== group));
  const clearChoices = () => {
    setHighlightId(null);
    setChoices((list) => list.filter((choice) => choice.sent));
  };
  const showPart = (partId: string) => {
    for (const [element, part] of frames) {
      if (part().id !== partId) continue;
      element.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      setHighlightId(partId);
      return;
    }
  };
  const clearComments = () => {
    stopEditing();
    setHighlightId(null);
    setComments((list) => list.filter((comment) => comment.sent));
  };
  const toggleCommenting = () => {
    const open = editingId();
    if (commenting() && open !== null) closeComment(open);
    setCommenting((on) => !on);
  };
  const leaveCommenting = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || !commenting() || editingId() !== null) return;
    setCommenting(false);
  };
  window.addEventListener("keydown", leaveCommenting);
  onCleanup(() => window.removeEventListener("keydown", leaveCommenting));

  const readSelection = (): SelectedQuote | null => {
    if (props.readOnly) return null;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0 || !content) return null;
    const range = selection.getRangeAt(0);
    const start = selectionStart(range);
    const frame = start?.closest(".dashboard-part");
    if (!(frame instanceof HTMLElement) || !frame.contains(range.endContainer)) return null;
    if (start?.closest("[data-comment-ui]")) return null;
    const part = frames.get(frame)?.();
    const text = quoteText(selection);
    const lines = [...range.getClientRects()].filter((rect) => rect.width > 0);
    const line = lines[0];
    const end = lines.at(-1);
    if (!part || text === "" || !line || !end) return null;
    const frameRect = frame.getBoundingClientRect();
    const box = content.getBoundingClientRect();
    const rtl = isRtl(content);
    return {
      part,
      point: framePoint(frame, rtl ? end.left : end.right, end.top),
      mark: { text, height: unit(end.height / frameRect.height) },
      range: range.cloneRange(),
      left: rtl ? box.right - line.right : line.left - box.left,
      top: line.top - box.top,
    };
  };
  const startSelecting = (event: PointerEvent) => {
    if (event.target instanceof Element && event.target.closest(".dashboard-quote-comment")) return;
    selecting = true;
    setSelected(null);
  };
  const endSelecting = () => {
    if (!selecting) return;
    selecting = false;
    setSelected(readSelection());
  };
  const followSelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) setSelected(null);
    else if (!selecting) setSelected(readSelection());
  };
  window.document.addEventListener("pointerdown", startSelecting, true);
  window.document.addEventListener("pointerup", endSelecting, true);
  window.document.addEventListener("selectionchange", followSelection);
  onCleanup(() => {
    window.document.removeEventListener("pointerdown", startSelecting, true);
    window.document.removeEventListener("pointerup", endSelecting, true);
    window.document.removeEventListener("selectionchange", followSelection);
    markQuote(null);
  });
  const commentOnSelection = () => {
    const value = selected();
    if (!value) return;
    setSelected(null);
    window.getSelection()?.removeAllRanges();
    commentController.place(value.part, value.point, value.mark);
    markQuote(value.range);
  };

  const send = async (text: string, restore: string, batch: symbol) => {
    const pageId = props.page.id;
    const updatedAt = props.page.updatedAt;
    setStatus({ kind: "sending", pageId, updatedAt });
    try {
      await props.onSend(text);
    } catch {
      if (state.disposed) return;
      setStatus({ kind: "failed", pageId, updatedAt });
      setComments((list) => list.map((item) => (item.sent === batch ? { ...item, sent: false } : item)));
      setChoices((list) => list.map((item) => (item.sent === batch ? { ...item, sent: false } : item)));
      if (restore) setDraft((current) => (current ? [restore, current].join("\n") : restore));
      setAskOpen(true);
      return;
    }
    if (state.disposed) return;
    const waiting: Status = { kind: "waiting", pageId, updatedAt };
    setStatus(waiting);
    const timer = window.setTimeout(() => {
      waitTimers.delete(timer);
      setStatus((current) => (current === waiting ? { ...waiting, kind: "sent" } : current));
      setComments((list) => list.filter((comment) => comment.sent !== batch));
      setChoices((list) => list.filter((choice) => choice.sent !== batch));
    }, WAIT_MS);
    waitTimers.add(timer);
  };

  const draftVisual = (text: string) => {
    setDraft((current) => (current ? [current, text].join("\n") : text));
    setAskOpen(true);
  };

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (props.readOnly) return;
    const request = draft().trim();
    const notes = pending();
    const picked = pendingChoices();
    if ((request === "" && notes.length === 0 && picked.length === 0) || sending()) return;
    const page = props.page;
    const text =
      notes.length > 0 || picked.length > 0
        ? notesPrompt(picked, notes, request)
        : t("dashboard.doc.prompt.ask", { title: page.title, id: page.id, request });
    const batch = Symbol();
    setDraft("");
    stopEditing();
    setComments((list) => list.map((item) => (notes.includes(item) ? { ...item, sent: batch } : item)));
    setChoices((list) => list.map((item) => (picked.includes(item) ? { ...item, sent: batch } : item)));
    void send(text, request, batch);
  };

  const notesPrompt = (picked: readonly PageChoice[], notes: readonly PageComment[], request: string) => {
    const page = props.page;
    const choiceParts = picked.map((choice) =>
      t("dashboard.doc.prompt.choice", { block: choice.context, choice: choice.label, action: choice.action }),
    );
    const commentParts = notes.map((comment) =>
      comment.quote === ""
        ? t("dashboard.doc.prompt.comment", { block: comment.context, comment: comment.text })
        : t("dashboard.doc.prompt.commentQuote", {
            block: comment.context,
            quote: comment.quote,
            comment: comment.text,
          }),
    );
    const parts = [...choiceParts, ...commentParts];
    if (request !== "") parts.push(t("dashboard.doc.prompt.request", { request }));
    const joined = parts.join("\n\n");
    return picked.length > 0
      ? t("dashboard.doc.prompt.notes", { title: page.title, id: page.id, notes: joined })
      : t("dashboard.doc.prompt.comments", { title: page.title, id: page.id, comments: joined });
  };

  const keyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && !event.isComposing && draft() === "" && canClose()) {
      event.preventDefault();
      showAsk(false);
      return;
    }
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    const form = event.currentTarget instanceof HTMLElement ? event.currentTarget.closest("form") : null;
    form?.requestSubmit();
  };

  const statusKind = () => shownStatus();

  const markdown = (raw: string, part: PartRef) => (
    <div class="dashboard-doc-markdown message-markdown">
      <MarkdownMessageText
        imagesAsLinks
        linkFavicons={false}
        body={withDefinitions(raw)}
        agents={[]}
        onSelectAgent={() => undefined}
        onOpenLink={props.onOpenLink}
        onAction={props.readOnly ? undefined : (action, label) => choose(part, raw, action, label)}
        actionState={actionState(part, raw)}
      />
    </div>
  );

  const renderPart = (part: PagePart) => (
    <Switch>
      <Match when={part.kind === "stats" ? part : null}>
        {(stats) => (
          <div class="dashboard-doc-stats">
            <For each={stats().tiles} keyed={(stat) => stat.id}>
              {(stat) => (
                <PartFrame
                  class="dashboard-doc-stat"
                  part={{ id: stat().id, label: stat().tile.label, context: stat().context }}
                  comments={commentController}
                  tone={stat().tile.tone}
                >
                  <span class="dashboard-doc-stat-label">{stat().tile.label}</span>
                  <span class="dashboard-doc-stat-value">{stat().tile.value}</span>
                  <Show when={stat().tile.note}>{(note) => <span class="dashboard-doc-stat-note">{note()}</span>}</Show>
                </PartFrame>
              )}
            </For>
          </div>
        )}
      </Match>
      <Match when={part.kind === "item" ? part : null}>
        {(item) => (
          <PartFrame class="dashboard-doc-item" part={item()} comments={commentController}>
            <div class="dashboard-doc-item-text">{markdown(item().text, item())}</div>
            <div class="dashboard-doc-item-actions">{markdown(item().actions, item())}</div>
          </PartFrame>
        )}
      </Match>
      <Match when={part.kind === "markdown" ? part : null}>
        {(block) => (
          <PartFrame class="dashboard-doc-block" part={block()} comments={commentController}>
            {markdown(block().raw, block())}
          </PartFrame>
        )}
      </Match>
    </Switch>
  );

  const chartLabel = (chart: ChartPart) => chart.title || t("dashboard.doc.chart");
  const renderRows = (rows: readonly PageRow[]) => (
    <For each={rows} keyed={(row) => row.id}>
      {(row) => (
        <Show when={chartsRow(row())} fallback={<PartRow row={row()} render={renderPart} />}>
          {(charts) => <ChartRow row={charts()} label={chartLabel} comments={commentController} />}
        </Show>
      )}
    </For>
  );

  const ownActions = () => props.actionsMount === undefined;
  const actions = () => (
    <>
      <Show when={!props.readOnly}>
        <AskTrigger
          agent={agent()}
          open={composerShown()}
          onToggle={toggleAsk}
          ref={(element) => {
            askTrigger = element;
          }}
        />
        <Show when={props.page.html === undefined}>
          <CommentModeToggle on={commenting()} onToggle={toggleCommenting} />
        </Show>
      </Show>
      <Show when={`${props.page.updatedAt}/${props.page.publishedAt ?? ""}`} keyed>
        {(_version) => (
          <PageMenu
            readOnly={props.readOnly}
            title={props.page.title}
            agent={props.agentName}
            main={props.main === true}
            icon={props.page.icon}
            onMakeMain={props.onMakeMain}
            onSetIcon={props.onSetIcon}
            onOpenChat={props.onOpenChat}
            onRemove={props.onRemove}
            publishing={props.publishing}
          />
        )}
      </Show>
    </>
  );

  return (
    <article
      class="dashboard-doc"
      aria-label={props.page.title}
      data-comment-mode={commenting() ? "" : undefined}
      data-html={props.page.html === undefined ? undefined : ""}
    >
      <div class={["dashboard-doc-scroll", fades.classes()]} ref={fades.bind} onScroll={fades.measure}>
        <div
          class="dashboard-doc-content"
          ref={(element) => {
            content = element;
            fades.watch(element);
          }}
        >
          <Show when={props.actionsMount}>{(mount) => <Portal mount={mount()}>{actions()}</Portal>}</Show>
          <Show when={props.page.html === undefined || ownActions()}>
            <header class="dashboard-doc-header">
              <Show when={props.page.html === undefined}>
                <div class="dashboard-doc-titles">
                  <h2 class="dashboard-doc-title">{props.page.title}</h2>
                  <PageMeta page={props.page} agent={props.agentName} now={now()} />
                </div>
              </Show>
              <Show when={ownActions()}>{actions()}</Show>
            </header>
          </Show>
          <Show when={props.page.html}>
            {(html) => (
              <div class="dashboard-doc-visual">
                <ChatVisual
                  fill
                  src={props.htmlSource ?? undefined}
                  html={props.htmlSource === undefined ? html() : undefined}
                  title={props.page.title}
                  onOpenLink={props.onOpenLink}
                  onQuote={props.readOnly ? undefined : quoteVisual}
                  onMessage={props.readOnly ? undefined : draftVisual}
                  remoteContent={props.remoteContent}
                />
              </div>
            )}
          </Show>
          {renderRows(intro())}
          <Show when={panels().length > 0}>
            <div class="dashboard-doc-panels">
              <For each={panels()} keyed={(panel) => panel.id}>
                {(panel) => (
                  <section class="dashboard-doc-panel" data-wide={panel().wide ? "" : undefined}>
                    <h3 class="dashboard-doc-panel-title">
                      <span>{panel().title}</span>
                      <Show when={panel().items > 0}>
                        <span class="dashboard-doc-panel-count">{format.number(panel().items)}</span>
                      </Show>
                    </h3>
                    {renderRows(panel().rows)}
                  </section>
                )}
              </For>
            </div>
          </Show>
          <Show when={selected()}>
            {(value) => (
              <Button
                variant="secondary"
                size="sm"
                class="dashboard-quote-comment"
                style={{ "--quote-x": `${value().left}px`, "--quote-y": `${value().top}px` }}
                data-comment-ui=""
                onPointerDown={(event) => event.preventDefault()}
                onClick={commentOnSelection}
              >
                <MessageCircle aria-hidden="true" />
                <span>{t("dashboard.doc.comment.mode")}</span>
              </Button>
            )}
          </Show>
        </div>
      </div>
      <Show when={composerShown()}>
        <div class="dashboard-ask-dock">
          <form class="dashboard-ask" onSubmit={submit}>
            <Show when={statusKind()}>
              {(kind) => <PageStatus kind={kind()} agent={agent()} onOpenChat={props.onOpenChat} />}
            </Show>
            <Show when={hasNotes()}>
              <div class="dashboard-ask-notes">
                <Show when={pendingChoices().length > 0}>
                  <NoteList
                    kind="choice"
                    rows={pendingChoices().map((choice) => ({
                      id: choice.group,
                      partId: choice.partId,
                      text: t("dashboard.doc.choice.row", { choice: choice.label, part: choice.partLabel }),
                    }))}
                    onSelect={(group) => {
                      const choice = pendingChoices().find((item) => item.group === group);
                      if (choice) showPart(choice.partId);
                    }}
                    onRemove={removeChoice}
                    onClear={clearChoices}
                    onHighlight={setHighlightId}
                  />
                </Show>
                <Show when={pending().length > 0}>
                  <NoteList
                    kind="comment"
                    rows={pending().map((comment) => ({ id: comment.id, partId: comment.partId, text: comment.text }))}
                    onSelect={(id) => commentController.edit(id)}
                    onRemove={removeComment}
                    onClear={clearComments}
                    onHighlight={setHighlightId}
                  />
                </Show>
              </div>
            </Show>
            <Textarea
              ref={(element: HTMLTextAreaElement) => {
                askInput = element;
              }}
              class="dashboard-ask-input"
              rows={1}
              value={draft()}
              onValueChange={setDraft}
              onKeyDown={keyDown}
              placeholder={hasNotes() ? t("dashboard.doc.ask.placeholderComments") : t("dashboard.doc.ask.placeholder")}
              aria-label={t("dashboard.doc.ask.label", { agent: agent() })}
            />
            <div class="dashboard-ask-footer">
              <Show when={props.modelPicker}>
                {(picker) => (
                  <div class="dashboard-ask-model">
                    <ProviderModelPicker {...picker()} />
                  </div>
                )}
              </Show>
              <div class="dashboard-ask-buttons">
                <Show when={canClose()}>
                  <IconButton
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    class="dashboard-ask-close"
                    label={t("common.close")}
                    onClick={() => showAsk(false)}
                  >
                    <X aria-hidden="true" />
                  </IconButton>
                </Show>
                <IconButton
                  type="submit"
                  variant="default"
                  size="icon-sm"
                  class="dashboard-ask-send"
                  label={t("dashboard.doc.ask.send")}
                  disabled={(draft().trim() === "" && !hasNotes()) || sending()}
                >
                  <ArrowUp aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          </form>
        </div>
      </Show>
    </article>
  );
}

function chartsRow(row: PageRow): Extract<PageRow, { kind: "charts" }> | null {
  return row.kind === "charts" ? row : null;
}

function PartRow(props: { row: PageRow; render: (part: PagePart) => JSX.Element }) {
  const part = () => (props.row.kind === "part" ? props.row.part : null);
  return (
    <Show when={part()} keyed>
      {(value) => props.render(value)}
    </Show>
  );
}

function ChartRow(props: {
  row: Extract<PageRow, { kind: "charts" }>;
  label: (chart: ChartPart) => string;
  comments: Comments;
}) {
  return (
    <div class="dashboard-doc-charts" data-count={props.row.charts.length}>
      <For each={props.row.charts} keyed={(chart) => chart.id}>
        {(chart) => {
          const [showTable, setShowTable] = createSignal(false);
          return (
            <PartFrame
              class="dashboard-doc-chart"
              part={{ id: chart().id, label: props.label(chart()), context: chart().context }}
              comments={props.comments}
            >
              <Show when={chart().spec}>
                <div class="dashboard-doc-chart-header">
                  <h3 class="dashboard-doc-chart-title">{props.label(chart())}</h3>
                  <DashboardChartToggle showTable={showTable()} onToggle={() => setShowTable((shown) => !shown)} />
                </div>
              </Show>
              <DashboardChart
                spec={chart().spec}
                showTable={showTable()}
                title={props.label(chart())}
                fit={{ height: CHART_HEIGHT, legend: true, narrow: false }}
              />
            </PartFrame>
          );
        }}
      </For>
    </div>
  );
}
