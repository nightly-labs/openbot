import type { ConversationSubagentStatus, ConversationSubagentStepKind } from "@openbot/contracts/ipc";
import {
  Badge,
  Brain,
  Button,
  buttonVariants,
  ChevronRight,
  CircleCheck,
  Clock3,
  Code,
  File,
  Globe2,
  LoaderCircle,
  MessageCircle,
  Minus,
  Pencil,
  Popover,
  Puzzle,
  RadialProgress,
  Search,
  TriangleAlert,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { prefersReducedMotion } from "@openbot/ui/utils";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, createUniqueId, For, Match, Show, Switch, untrack } from "solid-js";
import { ActivityShine } from "./ActivityShine";

export type RunStatus = ConversationSubagentStatus | "queued" | "waiting";

export interface RunRow {
  id: string;
  title: string;
  status: RunStatus;
  stateLabel: string;
  startedAt: string;
  endedAt: string | null | undefined;
  text: string;
  glyph?: ConversationSubagentStepKind | undefined;
  description?: string | undefined;
  onOpen?: (() => void) | undefined;
  onShow?: (() => void) | undefined;
}

export interface RunGroupModel {
  kind: "subagents" | "routines";
  rows: readonly RunRow[];
}

const LABELS = {
  subagents: {
    label: "chat.subagents.label",
    running: "chat.subagents.running",
    ran: "chat.subagents.ran",
    progress: "chat.subagents.progressLabel",
  },
  routines: {
    label: "routine.settings.routines",
    running: "routine.card.running",
    ran: "routine.card.ran",
    progress: "routine.card.progressLabel",
  },
} as const;

const active = (row: RunRow) => row.status === "running" || row.status === "queued" || row.status === "waiting";

export function createClock(running: () => boolean) {
  const [now, setNow] = createSignal(Date.now());
  createEffect(running, (active) => {
    setNow(Date.now());
    if (!active) return;
    const nextSecond = () => 1_000 - (Date.now() % 1_000);
    const tick = () => {
      setNow(Date.now());
      timer = window.setTimeout(tick, nextSecond());
    };
    let timer = window.setTimeout(tick, nextSecond());
    return () => window.clearTimeout(timer);
  });
  return now;
}

function timeOf(value: string | null, fallback: number): number {
  const time = value === null ? Number.NaN : Date.parse(value);
  return Number.isFinite(time) ? time : fallback;
}

export function elapsedMs(row: { startedAt: string; endedAt: string | null }, now: number): number {
  return timeOf(row.endedAt, now) - timeOf(row.startedAt, now);
}

export function useDuration() {
  const { t } = useText();
  return (ms: number) => {
    const total = Math.max(0, Math.floor(ms / 1_000));
    if (total < 60) return t("chat.subagents.seconds", { seconds: total });
    return t("chat.subagents.minutes", {
      minutes: Math.floor(total / 60),
      seconds: String(total % 60).padStart(2, "0"),
    });
  };
}

export function StepGlyph(props: { kind: ConversationSubagentStepKind; class: string }): JSX.Element {
  return (
    <Switch>
      <Match when={props.kind === "thinking"}>
        <Brain class={props.class} aria-hidden="true" />
      </Match>
      <Match when={props.kind === "search"}>
        <Search class={props.class} aria-hidden="true" />
      </Match>
      <Match when={props.kind === "read"}>
        <File class={props.class} aria-hidden="true" />
      </Match>
      <Match when={props.kind === "web"}>
        <Globe2 class={props.class} aria-hidden="true" />
      </Match>
      <Match when={props.kind === "edit"}>
        <Pencil class={props.class} aria-hidden="true" />
      </Match>
      <Match when={props.kind === "command"}>
        <Code class={props.class} aria-hidden="true" />
      </Match>
      <Match when={props.kind === "text"}>
        <MessageCircle class={props.class} aria-hidden="true" />
      </Match>
      <Match when={props.kind === "tool"}>
        <Puzzle class={props.class} aria-hidden="true" />
      </Match>
    </Switch>
  );
}

export function RunStatusIcon(props: { status: RunStatus; label: string }) {
  return (
    <span class="subagents-status" data-state={props.status} role="img" aria-label={props.label}>
      <Show when={props.status === "queued"}>
        <Clock3 class="subagents-status-icon" aria-hidden="true" />
      </Show>
      <Show when={props.status === "waiting"}>
        <TriangleAlert class="subagents-status-icon" aria-hidden="true" />
      </Show>
      <Show when={props.status === "running"}>
        <LoaderCircle class="subagents-status-icon" aria-hidden="true" />
      </Show>
      <Show when={props.status === "completed"}>
        <CircleCheck class="subagents-status-icon" aria-hidden="true" />
      </Show>
      <Show when={props.status === "failed"}>
        <X class="subagents-status-icon" aria-hidden="true" />
      </Show>
      <Show when={props.status === "stopped"}>
        <Minus class="subagents-status-icon" aria-hidden="true" />
      </Show>
    </span>
  );
}

function LiveLine(props: { row: RunRow }) {
  return (
    <span class="subagents-live" data-state={props.row.status}>
      <Show when={props.row.glyph}>{(kind) => <StepGlyph kind={kind()} class="subagents-live-glyph" />}</Show>
      <span
        class={["subagents-live-text", { "agent-activity-label": props.row.status === "running" }]}
        title={props.row.text}
      >
        {props.row.text}
        <Show when={props.row.status === "running"}>
          <ActivityShine text={props.row.text} />
        </Show>
      </span>
    </span>
  );
}

function createGroupProgress(rows: () => readonly RunRow[]) {
  const duration = useDuration();
  const total = () => rows().length;
  const running = () => rows().filter(active).length;
  const failed = () => rows().filter((row) => row.status === "failed").length;
  const finished = () => total() - running();
  const now = createClock(() => running() > 0);
  const elapsed = createMemo(() => {
    const current = now();
    const start = Math.min(...rows().map((row) => timeOf(row.startedAt, current)));
    const end = running() > 0 ? current : Math.max(...rows().map((row) => timeOf(row.endedAt ?? null, Number.NaN)));
    return Number.isFinite(end) ? duration(end - start) : undefined;
  });
  return { total, running, failed, finished, now, elapsed };
}

function RunningProgress(props: { finished: number; total: number; kind: RunGroupModel["kind"] }) {
  const { t } = useText();
  const progress = () => t("chat.subagents.progress", { finished: props.finished, total: props.total });
  return (
    <Badge class="subagents-progress">
      <RadialProgress
        class="subagents-ring"
        aria-label={t(LABELS[props.kind].progress)}
        aria-valuetext={progress()}
        value={(props.finished / Math.max(props.total, 1)) * 100}
      />
      <span aria-hidden="true">{progress()}</span>
    </Badge>
  );
}

type RunMenu = (id: string, close?: () => void) => JSX.Element;

function RunList(props: {
  id?: string;
  rows: readonly RunRow[];
  now: () => number;
  selectedId?: string | null | undefined;
  menu?: RunMenu | undefined;
  onSelect?: (row: RunRow) => void;
  close?: () => void;
}) {
  const duration = useDuration();
  const elapsed = (row: RunRow) =>
    row.endedAt === undefined
      ? undefined
      : duration(elapsedMs({ startedAt: row.startedAt, endedAt: row.endedAt }, props.now()));

  return (
    <ul id={props.id} class="subagents-list">
      <For each={props.rows} keyed={(row) => row.id}>
        {(row) => {
          const selected = () => props.selectedId === row().id;
          let requested: RunStatus | undefined;
          createEffect(
            () => row(),
            ({ onShow, status }) => {
              if (!onShow || requested === status) return;
              requested = status;
              untrack(onShow);
            },
          );
          return (
            <li data-run-id={row().id}>
              <Button
                type="button"
                variant="ghost"
                class={["subagents-row", { "subagents-row-selected": selected() }]}
                aria-current={selected() ? "true" : undefined}
                aria-description={row().description}
                disabled={!props.onSelect && !row().onOpen}
                onClick={() => (props.onSelect ? props.onSelect(row()) : row().onOpen?.())}
              >
                <RunStatusIcon status={row().status} label={row().stateLabel} />
                <span class="subagents-row-copy">
                  <span class="subagents-row-title" title={row().title}>
                    {row().title}
                  </span>
                  <LiveLine row={row()} />
                </span>
                <span class="subagents-elapsed">{elapsed(row())}</span>
                <ChevronRight class="subagents-row-chevron" aria-hidden="true" />
              </Button>
              {props.menu?.(row().id, props.close)}
            </li>
          );
        }}
      </For>
    </ul>
  );
}

export function RunGroup(props: {
  group: RunGroupModel;
  selectedId?: string | null | undefined;
  menu?: RunMenu | undefined;
}) {
  const { t } = useText();
  const listId = createUniqueId();
  const rows = () => props.group.rows;
  const labels = () => LABELS[props.group.kind];
  const { total, running, failed, finished, now, elapsed: groupElapsed } = createGroupProgress(rows);
  const stopped = () => (props.group.kind === "routines" ? rows().filter((row) => row.status === "stopped").length : 0);
  const done = () => finished() - failed() - stopped();
  const [choice, setChoice] = createSignal<boolean>();
  const single = () => props.group.kind === "routines" && total() === 1;
  const expanded = () => single() || (choice() ?? running() > 0);
  return (
    <section
      class="subagents-group"
      role={props.group.kind === "routines" ? "group" : undefined}
      aria-label={t(labels().label)}
      data-single-routine={single() ? "" : undefined}
    >
      <Show when={!single()}>
        <Button
          type="button"
          variant="ghost"
          class="subagents-group-header"
          aria-expanded={expanded() ? "true" : "false"}
          aria-controls={expanded() ? listId : undefined}
          onClick={() => setChoice(!expanded())}
        >
          <span class="subagents-group-title">
            {running() > 0 ? t(labels().running, { count: total() }) : t(labels().ran, { count: total() })}
          </span>
          <Show
            when={running() > 0}
            fallback={
              <Badge class="subagents-progress">
                <Show when={done() > 0 || props.group.kind === "subagents"}>
                  {t("chat.subagents.done", { count: done() })}
                </Show>
                <Show when={stopped() > 0}>
                  <span>
                    {done() > 0 ? "· " : ""}
                    {t("routine.card.stopped", { count: stopped() })}
                  </span>
                </Show>
                <Show when={failed() > 0}>
                  <span class="subagents-progress-failed">
                    {failed() < total() || props.group.kind === "subagents" ? "· " : ""}
                    {t("chat.subagents.failed", { count: failed() })}
                  </span>
                </Show>
              </Badge>
            }
          >
            <RunningProgress kind={props.group.kind} finished={finished()} total={total()} />
          </Show>
          <Show when={groupElapsed()}>{(time) => <span class="subagents-elapsed">{time()}</span>}</Show>
          <ChevronRight class="subagents-group-chevron" aria-hidden="true" />
        </Button>
      </Show>
      <Show when={expanded()}>
        <RunList id={listId} rows={rows()} now={now} selectedId={props.selectedId} menu={props.menu} />
      </Show>
    </section>
  );
}

const DOCK_IN: KeyframeAnimationOptions = { duration: 340, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
const DOCK_OUT: KeyframeAnimationOptions = { ...DOCK_IN, duration: 260 };

function offset(from: DOMRect, to: DOMRect): string {
  return `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
}

export interface RunDockProps {
  group: RunGroupModel | undefined;
  cardHeader: () => DOMRect | undefined;
  onReveal: (id?: string) => void;
  menu?: RunMenu | undefined;
}

export function RunDock(props: RunDockProps) {
  const { t } = useText();
  const [shown, setShown] = createSignal<RunGroupModel>();
  const [open, setOpen] = createSignal(false);
  let bar: HTMLElement | undefined;
  let leaving: Animation | undefined;
  let restoreFocus = false;
  createEffect(
    () => props.group,
    (group) => {
      if (!group || group.rows.length <= 1) {
        restoreFocus = !!group && untrack(open);
        setOpen(false);
      }
      if (group) {
        leaving?.cancel();
        leaving = undefined;
        setShown(group);
        return;
      }
      if (leaving) return;
      const target = props.cardHeader();
      if (!bar?.isConnected || !target || prefersReducedMotion()) {
        setShown(undefined);
        return;
      }
      const animation = bar.animate(
        [
          { transform: "none", opacity: 1 },
          { transform: offset(target, bar.getBoundingClientRect()), opacity: 0 },
        ],
        DOCK_OUT,
      );
      leaving = animation;
      const done = () => {
        if (leaving !== animation) return;
        leaving = undefined;
        setShown(undefined);
      };
      animation.finished.then(done, done);
    },
  );
  const morphIn = (element: HTMLElement) => {
    bar = element;
    requestAnimationFrame(() => {
      if (!element.isConnected) return;
      if (restoreFocus && document.activeElement === document.body) element.focus({ preventScroll: true });
      restoreFocus = false;
      const from = props.cardHeader();
      if (!from || prefersReducedMotion()) return;
      element.animate(
        [
          { transform: offset(from, element.getBoundingClientRect()), opacity: 0.2 },
          { transform: "none", opacity: 1 },
        ],
        DOCK_IN,
      );
    });
  };
  const focusFirstRun = (list: HTMLElement) => {
    queueMicrotask(() => {
      if (list.isConnected && bar === document.activeElement) {
        list.querySelector<HTMLButtonElement>(".subagents-row")?.focus({ preventScroll: true });
      }
    });
  };
  return (
    <div class="subagents-dock" data-routine-dock={shown()?.kind === "routines" ? "" : undefined}>
      <Show when={shown()}>
        {(group) => {
          const rows = () => group().rows;
          const progress = createGroupProgress(rows);
          const routine = () => group().kind === "routines";
          const single = () => routine() && rows().length === 1;
          const current = () => rows().find((row) => row.status === "waiting") ?? rows().find(active);
          const close = () => {
            setOpen(false);
          };
          const select = (row: RunRow) => {
            close();
            if (row.onOpen) row.onOpen();
            else props.onReveal(row.id);
          };
          const content = () => (
            <>
              <Show
                when={single() && current()}
                fallback={
                  <>
                    <span class="subagents-group-title">
                      {t(LABELS[group().kind].running, { count: progress.total() })}
                    </span>
                    <RunningProgress kind={group().kind} finished={progress.finished()} total={progress.total()} />
                  </>
                }
              >
                {(row) => (
                  <>
                    <RunStatusIcon status={row().status} label={row().stateLabel} />
                    <span class="subagents-row-title" title={row().title}>
                      {row().title}
                    </span>
                  </>
                )}
              </Show>
              <span class="subagents-dock-live">
                <Show when={current()}>{(row) => <LiveLine row={row()} />}</Show>
              </span>
              <span class="subagents-elapsed">{progress.elapsed()}</span>
              <ChevronRight class="subagents-dock-chevron" aria-hidden="true" />
            </>
          );
          return (
            <Show
              when={routine() && !single()}
              fallback={
                <Button
                  ref={morphIn}
                  type="button"
                  variant="ghost"
                  class="subagents-dock-bar no-drag"
                  data-single-routine={single() ? "" : undefined}
                  onClick={() => props.onReveal()}
                >
                  {content()}
                </Button>
              }
            >
              <Popover.Root open={open()} onOpenChange={setOpen} placement="bottom" gutter={4} sameWidth fitViewport>
                <Popover.Trigger
                  ref={morphIn}
                  class={buttonVariants({ variant: "ghost", class: "subagents-dock-bar no-drag" })}
                >
                  {content()}
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content class="ui-popover-menu-surface routine-dock-list" ref={focusFirstRun}>
                    <Popover.Title class="sr-only">{t("routine.settings.routines")}</Popover.Title>
                    <RunList rows={rows()} now={progress.now} menu={props.menu} onSelect={select} close={close} />
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            </Show>
          );
        }}
      </Show>
    </div>
  );
}
