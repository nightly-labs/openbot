import {
  ArrowUpRight,
  buttonVariants,
  CalendarClock,
  DropdownMenu,
  Ellipsis,
  MessageCircle,
  Square,
} from "@openbot/ui";
import { createMemo, Show } from "solid-js";
import type { RoutineRunCardControls, RoutineRunMarkerModel } from "../../data";
import { useText } from "../../text";
import { RunGroup, type RunGroupModel, type RunRow, type RunStatus } from "./RunGroup";

const STATUS = {
  queued: "routine.runStatus.queued",
  running: "routine.runStatus.running",
  "needs-attention": "routine.runStatus.needsAttention",
  succeeded: "routine.runStatus.succeeded",
  failed: "routine.runStatus.failed",
  cancelled: "routine.runStatus.cancelled",
  interrupted: "routine.runStatus.interrupted",
} as const;

const ICON = {
  queued: "queued",
  running: "running",
  "needs-attention": "waiting",
  succeeded: "completed",
  failed: "failed",
  cancelled: "stopped",
  interrupted: "stopped",
} as const satisfies Record<RoutineRunMarkerModel["status"], RunStatus>;

const REQUEST = {
  approval: ["sidebar.state.waitingApproval", "sidebar.waiting.action.approval"],
  question: ["sidebar.state.waitingQuestion", "sidebar.waiting.action.question"],
  takeover: ["sidebar.state.waitingTakeover", "sidebar.waiting.action.takeover"],
} as const;

export interface RoutineCardProps {
  runs: readonly RoutineRunMarkerModel[];
  controls: ((run: RoutineRunMarkerModel) => RoutineRunCardControls) | undefined;
  failure?: ((runId: string) => string | undefined) | undefined;
  hasRoutine?: ((run: RoutineRunMarkerModel) => boolean) | undefined;
  onOpenRoutine?: ((routine: { routineId: string; name: string }) => void) | undefined;
}

export function runningRoutine(run: RoutineRunMarkerModel) {
  return run.status === "running" || run.status === "needs-attention" || run.status === "queued";
}

export function routineGroupModel(
  props: RoutineCardProps,
  { t, sourceText }: ReturnType<typeof useText>,
  previous?: RunGroupModel,
): RunGroupModel {
  return {
    kind: "routines",
    rows: props.runs.map((run): RunRow => {
      const controls = props.controls?.(run);
      const request = controls?.request && REQUEST[controls.request];
      const status = request ? "waiting" : ICON[run.status];
      const stateLabel = t(request?.[0] ?? STATUS[run.status]);
      const details = controls?.details?.();
      const completed =
        !details && status === "completed" && controls?.onExpand
          ? previous?.rows.find((row) => row.id === run.runId && row.status === status && row.endedAt)
          : undefined;
      const activity = (): Pick<RunRow, "text" | "glyph"> => {
        if (status === "waiting") return { text: controls?.question ?? stateLabel, glyph: "text" };
        if (status === "running") {
          const progress = controls?.progress || details?.steps.at(-1)?.text;
          if (progress) return { text: sourceText(progress), glyph: "tool" };
          if (details?.instruction) return { text: details.instruction, glyph: "text" };
        }
        if (status === "failed") {
          const failure = props.failure?.(run.runId);
          if (failure) return { text: sourceText(failure) };
        }
        if (status === "completed" && details?.answer) return { text: details.answer, glyph: "text" };
        if (completed) return { text: completed.text, glyph: completed.glyph };
        return { text: stateLabel };
      };
      return {
        id: run.runId,
        title: run.routineName,
        startedAt: run.timestamp,
        endedAt: runningRoutine(run) ? null : (details?.endedAt ?? completed?.endedAt),
        status,
        stateLabel,
        ...activity(),
        description: controls?.onOpenThread ? t("chat.marker.openRoutineThread") : undefined,
        onOpen: controls?.onOpenThread,
        onShow: !details && !completed && status !== "queued" ? controls?.onExpand : undefined,
      };
    }),
  };
}

export function RoutineRunCard(props: RoutineCardProps) {
  const text = useText();
  const group = createMemo((previous?: RunGroupModel) => routineGroupModel(props, text, previous));
  const menu = (id: string) => {
    const current = createMemo(() => props.runs.find((run) => run.runId === id));
    return (
      <Show when={current()}>
        {(run) => (
          <RoutineMenu
            run={run()}
            controls={props.controls?.(run())}
            openSettings={props.hasRoutine?.(run()) ? props.onOpenRoutine : undefined}
          />
        )}
      </Show>
    );
  };
  return <RunGroup group={group()} menu={menu} />;
}

export function RoutineMenu(props: {
  run: RoutineRunMarkerModel;
  controls: RoutineRunCardControls | undefined;
  openSettings: RoutineCardProps["onOpenRoutine"];
  showInChat?: () => void;
  close?: (() => void) | undefined;
}) {
  const { t } = useText();
  const request = () => props.controls?.request;
  const openLabel = () => {
    const kind = request();
    return t(kind ? REQUEST[kind][1] : "chat.marker.openRoutineThread");
  };
  const openSettings = () => {
    props.close?.();
    props.openSettings?.({ routineId: props.run.routineId, name: props.run.routineName });
  };
  const openThread = () => {
    props.close?.();
    props.controls?.onOpenThread?.();
  };
  return (
    <Show when={props.controls?.onStop || props.openSettings || props.showInChat}>
      <DropdownMenu.Root placement="bottom-end" gutter={4}>
        <DropdownMenu.Trigger
          class={buttonVariants({ variant: "ghost", size: "icon-xs", class: "routine-run-menu" })}
          aria-label={t("routine.card.actions", { name: props.run.routineName })}
        >
          <Ellipsis aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <Show when={props.controls?.onOpenThread}>
              <DropdownMenu.Item onSelectAfterClose={openThread}>
                <ArrowUpRight aria-hidden="true" />
                {openLabel()}
              </DropdownMenu.Item>
            </Show>
            <Show when={props.showInChat}>
              {(show) => (
                <DropdownMenu.Item
                  onSelectAfterClose={() => {
                    props.close?.();
                    show()();
                  }}
                >
                  <MessageCircle aria-hidden="true" />
                  {t("files.action.showInChat")}
                </DropdownMenu.Item>
              )}
            </Show>
            <Show when={props.openSettings}>
              <DropdownMenu.Item onSelectAfterClose={openSettings}>
                <CalendarClock aria-hidden="true" />
                {t("routine.card.settings")}
              </DropdownMenu.Item>
            </Show>
            <Show when={props.controls?.onStop}>
              <Show when={props.controls?.onOpenThread || props.openSettings || props.showInChat}>
                <DropdownMenu.Separator />
              </Show>
              <DropdownMenu.Item onSelectAfterClose={() => props.controls?.onStop?.()}>
                <Square aria-hidden="true" />
                {t("chat.awaiting.stop")}
              </DropdownMenu.Item>
            </Show>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </Show>
  );
}
