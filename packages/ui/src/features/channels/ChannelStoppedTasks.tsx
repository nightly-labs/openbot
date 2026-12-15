import { CHANNEL_ASSIGNMENT_LIMIT_ERROR, type ChannelMember, type ChannelTask } from "@openbot/contracts/ipc";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import {
  Button,
  buttonVariants,
  ChevronDown,
  CirclePause,
  ConfirmDialog,
  DropdownMenu,
  Ellipsis,
  History,
  Play,
  RotateCcw,
  toast,
} from "@openbot/ui";
import { prefersReducedMotion } from "@openbot/ui/utils";
import { createEffect, createMemo, createSignal, createUniqueId, For, onCleanup, Show } from "solid-js";
import type { ComposerAgent } from "../../data";
import { useText } from "../../text";
import { AgentAvatar } from "../agents/AgentAvatar";

type Task = Pick<ChannelTask, "id" | "ownerAgentId" | "error" | "instruction" | "revision" | "retry"> & {
  runAgentIds?: readonly string[];
  state?: ChannelTask["state"];
};
type RetryAction = "retry-now" | "pause-retry";
type TaskKind = "scheduled" | "stopped";
interface TaskRow {
  task: Task;
  kind: TaskKind;
}
interface ChannelStoppedTasksProps {
  tasks: Task[];
  scheduled: Task[];
  activity: Task[];
  agents: readonly ComposerAgent[];
  members: Pick<ChannelMember, "agentId">[];
  name: (agentId: string | null) => string;
  onResume: (taskId: string, recipientAgentId: string | null) => Promise<boolean>;
  onCancel?: ((taskId: string) => Promise<boolean>) | undefined;
  onRetry: (taskId: string, revision: number, type: RetryAction) => Promise<boolean>;
  pending: boolean;
}

const ROW_EXIT_MS = 200;
const ROW_STAGGER_MS = 28;

function createRetainedRows(rows: () => readonly TaskRow[]) {
  const known = new Map<string, TaskRow>();
  const byId = createMemo(() => new Map(rows().map((row) => [row.task.id, row])));
  const [order, setOrder] = createSignal<readonly string[]>([]);
  const [leaving, setLeaving] = createSignal<ReadonlyMap<string, number>>(new Map());
  const [entering, setEntering] = createSignal<ReadonlySet<string>>(new Set());
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  let started = false;
  onCleanup(() => {
    for (const timer of timers.values()) clearTimeout(timer);
  });
  const without = <T,>(items: ReadonlyMap<string, T>, ids: readonly string[]) => {
    if (!ids.some((id) => items.has(id))) return items;
    const next = new Map(items);
    for (const id of ids) next.delete(id);
    return next;
  };
  function finish(id: string) {
    timers.delete(id);
    setOrder((ids) => ids.filter((item) => item !== id));
    setLeaving((items) => without(items, [id]));
    known.delete(id);
  }
  createEffect(rows, (next) => {
    const previous = order();
    const nextIds = new Set(next.map((row) => row.task.id));
    for (const row of next) known.set(row.task.id, row);
    const returning = [...nextIds].filter((id) => timers.has(id));
    for (const id of returning) {
      clearTimeout(timers.get(id));
      timers.delete(id);
    }
    const reduced = prefersReducedMotion();
    const exits: [string, number][] = [];
    let delayIndex = 0;
    for (const [index, id] of previous.entries()) {
      if (nextIds.has(id)) continue;
      if (reduced) {
        known.delete(id);
        continue;
      }
      exits.push([id, index]);
      if (timers.has(id)) continue;
      const delay = delayIndex++ * ROW_STAGGER_MS;
      setLeaving((items) => new Map(items).set(id, delay));
      timers.set(
        id,
        setTimeout(() => finish(id), ROW_EXIT_MS + delay),
      );
    }
    const nextOrder = next.map((row) => row.task.id);
    for (const [id, index] of exits) nextOrder.splice(Math.min(index, nextOrder.length), 0, id);
    const fresh = started && previous.length > 0 && !reduced ? nextOrder.filter((id) => !previous.includes(id)) : [];
    started = true;
    setOrder(nextOrder);
    if (returning.length) setLeaving((items) => without(items, returning));
    if (fresh.length) setEntering((ids) => new Set([...ids, ...fresh]));
  });
  return {
    order,
    row: (id: string) => byId().get(id) ?? known.get(id),
    leaving,
    entering,
    settle: (id: string) =>
      setEntering((ids) => {
        if (!ids.has(id)) return ids;
        const next = new Set(ids);
        next.delete(id);
        return next;
      }),
  };
}

export function ChannelStoppedTasks(props: ChannelStoppedTasksProps) {
  const { t, format, sourceText } = useText();
  const panelId = `channel-tasks-${createUniqueId()}`;
  const [view, setView] = createSignal<"tasks" | "activity" | null>(null);
  const [cancel, setCancel] = createSignal<Task | null>(null);
  const [busy, setBusy] = createSignal(false);
  let disposed = false;
  let locked = false;
  onCleanup(() => {
    disposed = true;
  });
  const open = () => view() !== null;
  const disabled = () => props.pending || busy();
  const matches = (a: Task, b: Pick<Task, "id" | "revision">) => a.id === b.id && a.revision === b.revision;
  const rows = createMemo<readonly TaskRow[]>(() => [
    ...props.scheduled.map((task) => ({ task, kind: "scheduled" as const })),
    ...props.tasks.map((task) => ({ task, kind: "stopped" as const })),
  ]);
  const retained = createRetainedRows(rows);
  const history = createMemo(() => {
    const current = new Set(rows().map((row) => row.task.id));
    return props.activity.filter((task) => !current.has(task.id));
  });
  const activity = () => view() === "activity" && history().length > 0;
  const [now, setNow] = createSignal(Date.now());
  createEffect(
    () => props.scheduled.length > 0,
    (scheduled) => {
      if (!scheduled) return;
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 1000);
      return () => clearInterval(timer);
    },
  );
  const remaining = (at: number) =>
    format.number(Math.max(0, Math.ceil((at - now()) / 1000)), {
      style: "unit",
      unit: "second",
      unitDisplay: "narrow",
    });
  const nextRetry = createMemo(() =>
    props.scheduled.reduce((min, task) => Math.min(min, task.retry?.at ?? Infinity), Infinity),
  );
  const title = () =>
    props.tasks.length && props.scheduled.length
      ? t("channel.retry.needYou")
      : props.tasks.length
        ? t("channel.retry.stopped")
        : t("channel.retry.scheduled");
  const retryNote = () => {
    const [next] = props.scheduled;
    if (!next) return "";
    const time = remaining(nextRetry());
    return props.scheduled.length === 1
      ? t("channel.retry.ownerRetry", { name: props.name(next.ownerAgentId), time })
      : t("channel.retry.in", { time });
  };
  const subject = (task: Task) => markdownPreviewText(task.instruction) || props.name(task.ownerAgentId);
  const reason = (task: Task) => {
    if (task.error !== CHANNEL_ASSIGNMENT_LIMIT_ERROR) return task.error ? sourceText(task.error) : null;
    const names = (task.runAgentIds ?? []).map((agentId) => props.name(agentId));
    return names.length > 1
      ? t("channel.stoppedTask.assignmentLoop", { names: format.list(names) })
      : t("channel.stoppedTask.assignmentLoopMembers");
  };
  function announce(done: Task[], action: "resume" | "cancel" | RetryAction, agentId: string | null) {
    const [first] = done;
    if (!first || action === "pause-retry") return;
    const owner = props.name(first.ownerAgentId);
    const description = done.length === 1 ? subject(first) : undefined;
    const title =
      action === "cancel"
        ? t("channel.retry.canceled")
        : action === "retry-now"
          ? t("channel.retry.retrying", { name: owner })
          : agentId
            ? t("channel.retry.reassigned", { name: props.name(agentId) })
            : done.length === 1
              ? t("channel.retry.continued", { name: owner })
              : t("channel.retry.continuedAll");
    toast(title, { description });
  }
  async function run(tasks: Task[], action: "resume" | "cancel" | RetryAction, agentId: string | null = null) {
    if (locked || disabled()) return;
    locked = true;
    setBusy(true);
    setCancel(null);
    const done: Task[] = [];
    try {
      const scheduled = action === "retry-now" || action === "pause-retry";
      for (const task of tasks) {
        if (disposed) break;
        if (!(scheduled ? props.scheduled : props.tasks).some((item) => matches(item, task))) continue;
        const ok =
          action === "cancel"
            ? await props.onCancel?.(task.id)
            : action === "resume"
              ? await props.onResume(task.id, agentId)
              : await props.onRetry(task.id, task.revision, action);
        if (!ok) break;
        done.push(task);
      }
      if (!disposed) announce(done, action, agentId);
    } finally {
      locked = false;
      setBusy(false);
    }
  }
  const cancelDescription = () => {
    const task = cancel();
    return task ? `${subject(task)} — ${t("channel.retry.confirm")}` : t("channel.retry.confirm");
  };
  const canContinue = (tasks: Task[]) =>
    tasks.every((task) => !task.ownerAgentId || props.members.some((member) => member.agentId === task.ownerAgentId));
  const status = (task: Task) => {
    if (task.state === "completed") return t("chat.marker.status.completed");
    if (task.state === "running") return t("chat.marker.status.inProgress");
    if (task.state === "queued") return t("chat.marker.status.queued");
    if (task.state === "cancelled") return t("chat.marker.status.cancelled");
    if (task.retry?.at != null) return t("channel.retry.in", { time: remaining(task.retry.at) });
    const message = reason(task);
    if (message && message !== t("error.backend.channelTaskStopped")) return message;
    return task.state === "paused" ? t("channel.retry.paused") : t("chat.taskList.stopped");
  };
  function Subject(input: { task: Task }) {
    return (
      <>
        <AgentAvatar
          class="channel-task-face"
          agent={props.agents.find((agent) => agent.id === input.task.ownerAgentId)}
        />
        <span class="channel-task-grow">
          <span class="channel-task-title" title={subject(input.task)}>
            {subject(input.task)}
          </span>
          <span class="channel-task-meta">
            {props.name(input.task.ownerAgentId)} · {status(input.task)}
            <Show when={input.task.retry?.at == null && input.task.retry}>
              {(retry) => (
                <>
                  {" · "}
                  {t("common.retry")} {format.number(retry().attempt)}/{format.number(retry().limit)}{" "}
                  <Show when={retry().fallback}>
                    {(fallback) => (
                      <> · {fallback() === "lead" ? t("channel.members.lead") : t("channel.retry.backupModel")}</>
                    )}
                  </Show>
                </>
              )}
            </Show>
          </span>
        </span>
      </>
    );
  }
  function TaskMenu(input: { task: Task }) {
    const available = () => props.members.filter((member) => member.agentId !== input.task.ownerAgentId);
    return (
      <Show when={available().length || props.onCancel}>
        <DropdownMenu.Root placement="top-end">
          <DropdownMenu.Trigger
            disabled={disabled()}
            class={buttonVariants({ variant: "ghost", size: "icon-xs" })}
            aria-label={`${t("channel.retry.more")} · ${subject(input.task)}`}
            title={t("channel.retry.more")}
          >
            <Ellipsis aria-hidden="true" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content>
              <Show when={available().length}>
                <div class="ui-menu-label">
                  {t("channel.stoppedTask.reassignLabel", { name: props.name(input.task.ownerAgentId) })}
                </div>
                <For each={available()}>
                  {(member) => (
                    <DropdownMenu.Item onSelect={() => void run([input.task], "resume", member.agentId)}>
                      <AgentAvatar
                        class="channel-task-menu-face"
                        agent={props.agents.find((agent) => agent.id === member.agentId)}
                      />
                      {props.name(member.agentId)}
                    </DropdownMenu.Item>
                  )}
                </For>
              </Show>
              <Show when={props.onCancel}>
                <Show when={available().length}>
                  <DropdownMenu.Separator />
                </Show>
                <DropdownMenu.Item class="ui-action-menu-danger" onSelect={() => setCancel(input.task)}>
                  {t("channel.stoppedTask.cancel")}…
                </DropdownMenu.Item>
              </Show>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </Show>
    );
  }
  function RowActions(input: { row: TaskRow }) {
    const task = () => input.row.task;
    return (
      <span class="channel-task-actions">
        <Show
          when={input.row.kind === "scheduled"}
          fallback={
            <>
              <Show when={canContinue([task()])}>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  disabled={disabled()}
                  aria-label={`${t("common.continue")} · ${subject(task())}`}
                  title={t("common.continue")}
                  onClick={() => void run([task()], "resume")}
                >
                  <Play aria-hidden="true" />
                </Button>
              </Show>
              <TaskMenu task={task()} />
            </>
          }
        >
          <Button
            size="icon-xs"
            variant="ghost"
            disabled={disabled()}
            aria-label={`${t("channel.retry.now")} · ${subject(task())}`}
            title={t("channel.retry.now")}
            onClick={() => void run([task()], "retry-now")}
          >
            <RotateCcw aria-hidden="true" />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            disabled={disabled()}
            aria-label={`${t("channel.retry.pause")} · ${subject(task())}`}
            title={t("channel.retry.pause")}
            onClick={() => void run([task()], "pause-retry")}
          >
            <CirclePause aria-hidden="true" />
          </Button>
        </Show>
      </span>
    );
  }
  return (
    <Show when={retained.order().length}>
      <section
        class="channel-paused-tasks"
        aria-label={title()}
        data-open={open() ? "" : undefined}
        data-leaving={rows().length ? undefined : ""}
      >
        <div class="channel-task-bar">
          <Button
            variant="ghost"
            size="sm"
            class="channel-task-open"
            aria-expanded={open() ? "true" : "false"}
            aria-controls={panelId}
            onClick={() => setView(open() ? null : "tasks")}
          >
            <ChevronDown class="channel-task-chevron" aria-hidden="true" />
            <span>{title()}</span>
            <span class="channel-task-count">{format.number(rows().length)}</span>
          </Button>
          <span class="channel-task-side">
            <Show when={!open() && props.scheduled.length}>
              <span class="channel-task-meta">{retryNote()}</span>
            </Show>
            <Show when={open() && history().length}>
              <Button
                variant="ghost"
                size="xs"
                aria-pressed={activity() ? "true" : "false"}
                onClick={() => setView(activity() ? "tasks" : "activity")}
              >
                <History aria-hidden="true" />
                {t("channel.retry.activity")}
              </Button>
            </Show>
            <Show when={open() && !activity() && props.scheduled.length > 1}>
              <Button
                variant="ghost"
                size="xs"
                disabled={disabled()}
                onClick={() => void run(props.scheduled, "pause-retry")}
              >
                {t("channel.retry.pauseAll")}
              </Button>
            </Show>
            <Show when={!activity() && props.tasks.length && canContinue(props.tasks)}>
              <Button variant="ghost" size="xs" disabled={disabled()} onClick={() => void run(props.tasks, "resume")}>
                {props.tasks.length === 1 ? t("common.continue") : t("channel.retry.all")}
              </Button>
            </Show>
          </span>
        </div>
        <div class="channel-task-panel" id={panelId} inert={open() ? undefined : true}>
          <div class="channel-task-panel-inner">
            <Show
              when={!activity()}
              fallback={
                <ul class="channel-task-list">
                  <For each={history()}>
                    {(task) => (
                      <li class="channel-task-slot">
                        <div class="channel-task-slot-inner">
                          <div class="channel-task-row">
                            <Subject task={task} />
                          </div>
                        </div>
                      </li>
                    )}
                  </For>
                </ul>
              }
            >
              <ul class="channel-task-list">
                <For each={retained.order()}>
                  {(id, index) => (
                    <Show when={retained.row(id)}>
                      {(row) => (
                        <li
                          class="channel-task-slot"
                          aria-label={
                            row().kind === "stopped"
                              ? t("channel.stoppedTask.label", { name: props.name(row().task.ownerAgentId) })
                              : undefined
                          }
                          aria-hidden={retained.leaving().has(id) ? "true" : undefined}
                          inert={retained.leaving().has(id) ? true : undefined}
                          data-leaving={retained.leaving().has(id) ? "" : undefined}
                          data-entering={retained.entering().has(id) ? "" : undefined}
                          style={{
                            "--channel-task-index": String(index()),
                            "--channel-task-delay": `${retained.leaving().get(id) ?? 0}ms`,
                          }}
                          onAnimationEnd={(event) => {
                            if (event.target === event.currentTarget) retained.settle(id);
                          }}
                        >
                          <div class="channel-task-slot-inner">
                            <div class="channel-task-row">
                              <Subject task={row().task} />
                              <RowActions row={row()} />
                            </div>
                          </div>
                        </li>
                      )}
                    </Show>
                  )}
                </For>
              </ul>
            </Show>
          </div>
        </div>
      </section>
      <ConfirmDialog
        open={cancel() !== null}
        title={t("channel.stoppedTask.cancel")}
        confirmLabel={t("channel.stoppedTask.cancel")}
        description={cancelDescription()}
        cancelLabel={t("common.back")}
        initialFocus="cancel"
        icon={<CirclePause />}
        onCancel={() => setCancel(null)}
        onConfirm={() => {
          const task = cancel();
          if (task) void run([task], "cancel");
        }}
      />
    </Show>
  );
}
