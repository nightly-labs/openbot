import { CHANNEL_ASSIGNMENT_LIMIT_ERROR, type ChannelMember, type ChannelTask } from "@openbot/contracts/ipc";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import {
  Button,
  buttonVariants,
  Checkbox,
  ChevronDown,
  ChevronRight,
  CirclePause,
  ConfirmDialog,
  DropdownMenu,
  Ellipsis,
  History,
  Pause,
  RefreshCw,
} from "@openbot/ui";
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import type { ComposerAgent } from "../../data";
import { useText } from "../../text";
import { AgentAvatar } from "../agents/AgentAvatar";

type Task = Pick<ChannelTask, "id" | "ownerAgentId" | "error" | "instruction" | "revision" | "retry"> & {
  runAgentIds?: readonly string[];
  state?: ChannelTask["state"];
};
type RetryAction = "retry-now" | "pause-retry";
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

export function ChannelStoppedTasks(props: ChannelStoppedTasksProps) {
  return (
    <Show when={props.tasks.length || props.scheduled.length}>
      <TaskPanel {...props} />
    </Show>
  );
}

function TaskPanel(props: ChannelStoppedTasksProps) {
  const { t, format, sourceText } = useText();
  const [detail, setDetail] = createSignal<"review" | "activity" | null>(null);
  const [selection, setSelection] = createSignal<Task[]>([]);
  const [cancel, setCancel] = createSignal<Task[]>([]);
  const [busy, setBusy] = createSignal(false);
  let disposed = false;
  let locked = false;
  onCleanup(() => {
    disposed = true;
  });
  const disabled = () => props.pending || busy();
  const matches = (a: Task, b: Pick<Task, "id" | "revision">) => a.id === b.id && a.revision === b.revision;
  const selected = createMemo(() =>
    props.tasks.length > 1 ? props.tasks.filter((task) => selection().some((item) => matches(item, task))) : [],
  );
  const history = createMemo(() => {
    if (!detail()) return [];
    const current = new Set([...props.tasks, ...props.scheduled].map((task) => task.id));
    return props.activity.filter((task) => !current.has(task.id));
  });
  const activity = () => detail() === "activity" && history().length > 0;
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
  const summary = createMemo(() => {
    if (detail()) return t("channel.retry.hide");
    const [first] = props.tasks;
    const stopped =
      first &&
      (props.tasks.length === 1
        ? t("channel.retry.ownerStopped", { name: props.name(first.ownerAgentId) })
        : `${t("channel.retry.stopped")} (${format.number(props.tasks.length)})`);
    const [next] = props.scheduled;
    if (!next) return stopped;
    const time = remaining(nextRetry());
    const retry =
      props.scheduled.length === 1
        ? t("channel.retry.ownerRetry", { name: props.name(next.ownerAgentId), time })
        : `${t("channel.retry.scheduled")} (${format.number(props.scheduled.length)}) · ${time}`;
    return stopped ? `${stopped} · ${retry}` : retry;
  });
  const subject = (task: Task) => markdownPreviewText(task.instruction) || props.name(task.ownerAgentId);
  const reason = (task: Task) => {
    if (task.error !== CHANNEL_ASSIGNMENT_LIMIT_ERROR) return task.error ? sourceText(task.error) : null;
    const names = (task.runAgentIds ?? []).map((agentId) => props.name(agentId));
    return names.length > 1
      ? t("channel.stoppedTask.assignmentLoop", { names: format.list(names) })
      : t("channel.stoppedTask.assignmentLoopMembers");
  };
  function show(view: ReturnType<typeof detail>) {
    setSelection([]);
    setDetail(view);
  }
  async function run(tasks: Task[], action: "resume" | "cancel" | RetryAction, agentId: string | null = null) {
    if (locked || disabled()) return;
    locked = true;
    setBusy(true);
    setCancel([]);
    try {
      const scheduled = action === "retry-now" || action === "pause-retry";
      for (const task of tasks.map(({ id, revision }) => ({ id, revision }))) {
        if (disposed) break;
        if (!(scheduled ? props.scheduled : props.tasks).some((item) => matches(item, task))) continue;
        const ok =
          action === "cancel"
            ? await props.onCancel?.(task.id)
            : action === "resume"
              ? await props.onResume(task.id, agentId)
              : await props.onRetry(task.id, task.revision, action);
        if (!ok) break;
      }
    } finally {
      locked = false;
      setBusy(false);
    }
  }
  const cancelDescription = () => {
    const [first] = cancel();
    return first && cancel().length === 1
      ? `${subject(first)} — ${t("channel.retry.confirm")}`
      : t("channel.retry.confirm");
  };
  const cancelLabel = (tasks: Task[]) =>
    tasks.length === 1
      ? t("channel.stoppedTask.cancel")
      : `${t("channel.retry.cancel")} (${format.number(tasks.length)})`;
  const canContinue = (tasks: Task[]) =>
    tasks.every((task) => !task.ownerAgentId || props.members.some((member) => member.agentId === task.ownerAgentId));
  function Actions(input: { tasks: Task[]; primary?: boolean }) {
    const single = () => (input.tasks.length === 1 ? input.tasks[0] : undefined);
    const available = () => props.members.filter((member) => member.agentId !== single()?.ownerAgentId);
    const label = () =>
      !input.primary
        ? t("common.continue")
        : `${selected().length ? t("channel.retry.selected") : t("channel.retry.all")} (${format.number(input.tasks.length)})`;
    const menuLabel = () => {
      const task = single();
      return task ? `${t("channel.retry.more")} · ${subject(task)}` : t("channel.retry.more");
    };
    const reassignLabel = () => {
      const task = single();
      return task
        ? t("channel.stoppedTask.reassignLabel", { name: props.name(task.ownerAgentId) })
        : t("channel.stoppedTask.reassign");
    };
    const variant = () => (input.primary ? "default" : "secondary");
    return (
      <div class="channel-task-actions">
        <Show when={canContinue(input.tasks)}>
          <Button size="sm" variant={variant()} disabled={disabled()} onClick={() => void run(input.tasks, "resume")}>
            {label()}
          </Button>
        </Show>
        <Show when={available().length || props.onCancel}>
          <DropdownMenu.Root placement="top-end">
            <DropdownMenu.Trigger
              disabled={disabled()}
              class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              aria-label={menuLabel()}
            >
              <Ellipsis aria-hidden="true" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content>
                <Show when={available().length}>
                  <div class="ui-menu-label">{reassignLabel()}</div>
                  <For each={available()}>
                    {(member) => (
                      <DropdownMenu.Item onSelect={() => void run(input.tasks, "resume", member.agentId)}>
                        <AgentAvatar
                          class="channel-task-face"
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
                  <DropdownMenu.Item class="ui-action-menu-danger" onSelect={() => setCancel([...input.tasks])}>
                    {cancelLabel(input.tasks)}…
                  </DropdownMenu.Item>
                </Show>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </Show>
      </div>
    );
  }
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
      <span class="channel-task-subject">
        <AgentAvatar
          class="channel-task-face"
          agent={props.agents.find((agent) => agent.id === input.task.ownerAgentId)}
        />
        <span class="channel-task-grow">
          <strong class="channel-task-title">{subject(input.task)}</strong>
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
      </span>
    );
  }
  return (
    <>
      <section class="channel-paused-tasks">
        <Show when={detail()}>
          <div class="channel-task-list">
            <Show
              when={!activity()}
              fallback={
                <For each={history()}>
                  {(task) => (
                    <div class="channel-task-row">
                      <Subject task={task} />
                    </div>
                  )}
                </For>
              }
            >
              <For each={props.scheduled}>
                {(task) => (
                  <div class="channel-task-row">
                    <Subject task={task} />
                    <div class="channel-task-actions">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={disabled()}
                        onClick={() => void run([task], "retry-now")}
                      >
                        {t("channel.retry.now")}
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        disabled={disabled()}
                        aria-label={`${t("channel.retry.pause")} · ${subject(task)}`}
                        title={t("channel.retry.pause")}
                        onClick={() => void run([task], "pause-retry")}
                      >
                        <Pause aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}
              </For>
              <For each={props.tasks}>
                {(task) => (
                  <section
                    class="channel-task-row"
                    aria-label={t("channel.stoppedTask.label", { name: props.name(task.ownerAgentId) })}
                    data-selected={selected().some((item) => item.id === task.id) ? "" : undefined}
                  >
                    <Show when={props.tasks.length > 1} fallback={<Subject task={task} />}>
                      <label class="channel-task-select" for={`channel-task-${task.id}`}>
                        <Checkbox
                          id={`channel-task-${task.id}`}
                          disabled={disabled()}
                          checked={selected().some((item) => item.id === task.id)}
                          aria-label={subject(task)}
                          onChange={(checked) =>
                            setSelection(
                              checked ? [...selected(), task] : selected().filter((item) => item.id !== task.id),
                            )
                          }
                        />
                        <Subject task={task} />
                      </label>
                    </Show>
                    <Show when={!selected().length}>
                      <Actions tasks={[task]} />
                    </Show>
                  </section>
                )}
              </For>
            </Show>
          </div>
        </Show>
        <div class="channel-task-bar">
          <Button
            variant="ghost"
            size="sm"
            class="channel-task-open"
            title={summary()}
            aria-expanded={detail() ? "true" : "false"}
            onClick={() => show(detail() ? null : "review")}
          >
            <Show when={props.tasks.length} fallback={<RefreshCw aria-hidden="true" />}>
              <CirclePause aria-hidden="true" />
            </Show>
            <span>{summary()}</span>
            <Show when={detail()} fallback={<ChevronRight aria-hidden="true" />}>
              <ChevronDown aria-hidden="true" />
            </Show>
          </Button>
          <Show when={!detail() && props.tasks.length && canContinue(props.tasks)}>
            <Button size="xs" disabled={disabled()} onClick={() => void run(props.tasks, "resume")}>
              {props.tasks.length === 1 ? t("common.continue") : t("channel.retry.all")}
            </Button>
          </Show>
          <Show when={detail() && history().length}>
            <Button
              variant="ghost"
              size="xs"
              aria-expanded={activity() ? "true" : "false"}
              onClick={() => show(activity() ? "review" : "activity")}
            >
              <History aria-hidden="true" />
              {t("channel.retry.activity")}
            </Button>
          </Show>
          <Show when={detail() && !activity()}>
            <Show when={props.scheduled.length > 1}>
              <Button
                variant="secondary"
                size="sm"
                disabled={disabled()}
                onClick={() => void run(props.scheduled, "pause-retry")}
              >
                {t("channel.retry.pauseAll")}
              </Button>
            </Show>
            <Show when={props.tasks.length > 1}>
              <Actions primary tasks={selected().length ? selected() : props.tasks} />
            </Show>
          </Show>
        </div>
      </section>
      <ConfirmDialog
        open={cancel().length > 0}
        title={cancelLabel(cancel())}
        confirmLabel={cancelLabel(cancel())}
        description={cancelDescription()}
        cancelLabel={t("common.back")}
        initialFocus="cancel"
        icon={<CirclePause />}
        onCancel={() => setCancel([])}
        onConfirm={() => void run(cancel(), "cancel")}
      />
    </>
  );
}
