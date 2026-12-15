import {
  CHANNEL_ASSIGNMENT_LIMIT_ERROR,
  type ChannelMember,
  type ChannelRetryRule,
  type ChannelTask,
  isChannelRetryRule,
} from "@openbot/contracts/ipc";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import {
  Button,
  buttonVariants,
  Check,
  Checkbox,
  ChevronDown,
  ChevronRight,
  CirclePause,
  ConfirmDialog,
  DropdownMenu,
  Ellipsis,
  History,
  RefreshCw,
  SlidersHorizontal,
} from "@openbot/ui";
import { createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import type { ComposerAgent } from "../../data";
import { useText } from "../../text";
import { AgentAvatar } from "../agents/AgentAvatar";

type Task = Pick<ChannelTask, "id" | "ownerAgentId" | "error" | "instruction" | "revision" | "retry"> & {
  runAgentIds?: readonly string[];
  state?: ChannelTask["state"];
};
type RetrySettings = {
  rule: ChannelRetryRule;
  hasLead: boolean;
  onRule: (rule: ChannelRetryRule) => Promise<boolean>;
};

export function ChannelRetryMenu(props: RetrySettings & { compact?: boolean; disabled: boolean }) {
  const { t } = useText();
  const labels = () => ({
    wait: t("channel.retry.wait"),
    backup: t("channel.retry.backup"),
    lead: t("channel.retry.lead"),
  });
  const label = () =>
    props.compact
      ? props.rule === "wait"
        ? t("channel.retry.off")
        : t("channel.retry.settings")
      : labels()[props.rule];
  return (
    <DropdownMenu.Root placement="top-end">
      <DropdownMenu.Trigger
        disabled={props.disabled}
        class={buttonVariants({ variant: props.compact ? "ghost" : "secondary", size: props.compact ? "xs" : "sm" })}
      >
        <SlidersHorizontal aria-hidden="true" />
        {label()}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <div class="ui-menu-label">{t("channel.retry.when")}</div>
          <DropdownMenu.RadioGroup
            value={props.rule}
            aria-label={t("channel.retry.when")}
            onChange={(value) => {
              if (isChannelRetryRule(value) && value !== props.rule) void props.onRule(value);
            }}
          >
            <For each={["wait", "backup", "lead"] as const}>
              {(rule) => (
                <DropdownMenu.RadioItem value={rule} disabled={rule === "lead" && !props.hasLead} closeOnSelect>
                  {labels()[rule]}
                  <Show when={props.rule === rule}>
                    <Check class="ui-menu-trailing" aria-hidden="true" />
                  </Show>
                </DropdownMenu.RadioItem>
              )}
            </For>
          </DropdownMenu.RadioGroup>
          <div class="ui-menu-label">{t("channel.retry.cost")}</div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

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
  settings?: RetrySettings | undefined;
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
  const [detail, setDetail] = createSignal<"review" | "retries" | "activity" | null>(null);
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
  const selected = createMemo(() => props.tasks.filter((task) => selection().some((item) => matches(item, task))));
  const review = () => detail() === "review" && props.tasks.length > 0;
  const group = () => (review() && selected().length ? selected() : props.tasks);
  const subject = (task: Task) => markdownPreviewText(task.instruction) || props.name(task.ownerAgentId);
  const reason = (task: Task) => {
    if (task.error !== CHANNEL_ASSIGNMENT_LIMIT_ERROR) return task.error ? sourceText(task.error) : null;
    const names = (task.runAgentIds ?? []).map((agentId) => props.name(agentId));
    return names.length > 1
      ? t("channel.stoppedTask.assignmentLoop", { names: format.list(names) })
      : t("channel.stoppedTask.assignmentLoopMembers");
  };
  function toggle(view: NonNullable<ReturnType<typeof detail>>) {
    setSelection([]);
    setDetail(detail() === view ? null : view);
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
  function Actions(input: { tasks: Task[]; primary?: boolean }) {
    const single = () => (input.tasks.length === 1 ? input.tasks[0] : undefined);
    const available = () => props.members.filter((member) => member.agentId !== single()?.ownerAgentId);
    const canContinue = () =>
      input.tasks.every(
        (task) => !task.ownerAgentId || props.members.some((member) => member.agentId === task.ownerAgentId),
      );
    const label = () =>
      !input.primary || props.tasks.length === 1
        ? t("common.continue")
        : `${review() && selected().length ? t("channel.retry.selected") : t("channel.retry.all")} (${format.number(input.tasks.length)})`;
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
    const size = () => (input.primary ? "sm" : "xs");
    const variant = () => (input.primary ? "default" : "ghost");
    return (
      <div class="channel-task-actions">
        <Show when={canContinue()}>
          <Button
            size={size()}
            variant={variant()}
            disabled={disabled()}
            onClick={() => void run(input.tasks, "resume")}
          >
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
    return reason(task);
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
            <Show when={input.task.retry}>
              {(retry) => (
                <>
                  {status(input.task) ? " · " : ""}
                  {t("common.retry")} {format.number(retry().attempt)}/{format.number(retry().limit)}{" "}
                  <Show when={retry().fallback}>
                    {(fallback) => (
                      <> · {fallback() === "lead" ? t("channel.members.lead") : t("channel.retry.backupModel")}</>
                    )}
                  </Show>
                  <Show when={retry().at}>{(at) => <Countdown at={at()} />}</Show>
                </>
              )}
            </Show>
          </span>
        </span>
      </span>
    );
  }
  const next = () => props.scheduled.reduce((min, task) => Math.min(min, task.retry?.at ?? Infinity), Infinity);
  return (
    <>
      <section class="channel-paused-tasks">
        <Show when={review()}>
          <div class="channel-task-list">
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
                  <Show when={props.tasks.length > 1 && !selected().length}>
                    <Actions tasks={[task]} />
                  </Show>
                </section>
              )}
            </For>
          </div>
        </Show>
        <Show when={detail() === "retries" && props.scheduled.length}>
          <div class="channel-task-list">
            <For each={props.scheduled}>
              {(task) => (
                <div class="channel-task-row">
                  <Subject task={task} />
                  <Button
                    size="xs"
                    variant="secondary"
                    disabled={disabled()}
                    onClick={() => void run([task], "retry-now")}
                  >
                    {t("channel.retry.now")}
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={disabled()}
                    onClick={() => void run([task], "pause-retry")}
                  >
                    {t("channel.retry.pause")}
                  </Button>
                </div>
              )}
            </For>
          </div>
        </Show>
        <Show when={detail() === "activity"}>
          <div class="channel-task-list">
            <For each={props.activity}>
              {(task) => (
                <div class="channel-task-row">
                  <Subject task={task} />
                </div>
              )}
            </For>
          </div>
        </Show>
        <div class="channel-task-bar">
          <Show when={props.tasks.length}>
            <Button
              variant="ghost"
              size="sm"
              class="channel-task-open"
              aria-expanded={review() ? "true" : "false"}
              onClick={() => toggle("review")}
            >
              <CirclePause aria-hidden="true" />
              {t("channel.retry.stopped")} ({format.number(props.tasks.length)})
              <Show when={review()} fallback={<ChevronRight aria-hidden="true" />}>
                <ChevronDown aria-hidden="true" />
              </Show>
            </Button>
          </Show>
          <Show when={props.scheduled.length}>
            <Button
              variant="ghost"
              size="xs"
              aria-expanded={detail() === "retries" ? "true" : "false"}
              onClick={() => toggle("retries")}
            >
              <RefreshCw aria-hidden="true" />
              {t("channel.retry.scheduled")} ({format.number(props.scheduled.length)}) · <Countdown at={next()} />
            </Button>
          </Show>
          <span class="channel-task-grow" />
          <Show when={props.activity.length}>
            <Button
              variant="ghost"
              size="xs"
              aria-expanded={detail() === "activity" ? "true" : "false"}
              onClick={() => toggle("activity")}
            >
              <History aria-hidden="true" />
              {t("channel.retry.activity")}
            </Button>
          </Show>
          <Show when={props.settings}>
            {(settings) => <ChannelRetryMenu {...settings()} compact disabled={disabled()} />}
          </Show>
          <Show
            when={detail() === "retries" && props.scheduled.length}
            fallback={
              <Show when={props.tasks.length}>
                <Actions primary tasks={group()} />
              </Show>
            }
          >
            <Button
              variant="secondary"
              size="sm"
              disabled={disabled()}
              onClick={() => void run(props.scheduled, "pause-retry")}
            >
              {t("channel.retry.pauseAll")}
            </Button>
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

function Countdown(props: { at: number }) {
  const { format } = useText();
  const [now, setNow] = createSignal(Date.now());
  const timer = setInterval(() => setNow(Date.now()), 1000);
  onCleanup(() => clearInterval(timer));
  return (
    <span>
      {format.number(Math.max(0, Math.ceil((props.at - now()) / 1000)), {
        style: "unit",
        unit: "second",
        unitDisplay: "narrow",
      })}
    </span>
  );
}
