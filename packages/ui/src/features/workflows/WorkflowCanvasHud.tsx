import type { WorkflowRunStatus } from "@openbot/contracts/ipc";
import type { AppFormat, AppTranslate } from "@openbot/i18n";
import { Button, CirclePause, History, Hourglass, LabelTooltipTrigger, LoaderCircle, Play, X } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show, untrack } from "solid-js";
import { useText } from "../../text";
import { Hint } from "./workflow-board";
import { type CanvasColor, colorVar } from "./workflow-node-parts";

export const hudBarRect = (anchor?: HTMLElement) => anchor?.closest(".wfn-hud")?.getBoundingClientRect();

export function HudButton(props: {
  label: string;
  keys?: readonly string[] | undefined;
  pressed?: boolean | undefined;
  disabled?: boolean | undefined;
  art?: "draw" | "note" | "shape" | undefined;
  onClick: () => void;
  children: JSX.Element;
}) {
  return (
    <Hint label={props.label} keys={props.keys ?? []}>
      <LabelTooltipTrigger
        as={Button}
        variant="ghost"
        size="icon-sm"
        class="wfn-hud-tool"
        data-art={props.art}
        aria-label={props.label}
        aria-pressed={props.pressed === undefined ? undefined : props.pressed ? "true" : "false"}
        disabled={props.disabled ?? false}
        onClick={props.onClick}
      >
        {props.children}
      </LabelTooltipTrigger>
    </Hint>
  );
}

export function ColorButtons<T extends CanvasColor>(props: {
  options: readonly { value: T; label: string }[];
  value: T;
  name: (label: string) => string;
  onPick: (value: T) => void;
}) {
  return (
    <For each={props.options}>
      {(option) => (
        <Hint label={option.label}>
          <LabelTooltipTrigger
            as={Button}
            variant="ghost"
            size="icon-sm"
            class="wfn-hud-tool wfn-ink-swatch"
            aria-label={props.name(option.label)}
            aria-pressed={props.value === option.value ? "true" : "false"}
            onClick={() => props.onPick(option.value)}
          >
            <span class="wfn-ink-dot" style={{ "--wfn-ink": colorVar(option.value) }} />
          </LabelTooltipTrigger>
        </Hint>
      )}
    </For>
  );
}

export function timeLabel(t: AppTranslate, format: AppFormat, at: string): string {
  const date = new Date(at);
  const time = format.date(date, { hour: "2-digit", minute: "2-digit" });
  return date.toDateString() === new Date().toDateString()
    ? t("workflow.canvas.time.today", { time })
    : t("workflow.canvas.time.day", { day: format.date(date, { day: "numeric", month: "short" }), time });
}

export interface HudRun {
  number: number;
  at: string;
  status: WorkflowRunStatus;
  seconds: number | null;
  item?: string | undefined;
}

export interface HudStep {
  id: string;
  status: "running" | "approval" | "failed";
  waiting: boolean;
  name: string;
  more: number;
}

export function WorkflowCanvasHeader(props: {
  frame: "window" | undefined;
  title: JSX.Element;
  previewing: boolean;
  viewing: number | null;
  onView: (run: number | null) => void;
  pastRuns: readonly HudRun[];
  openRuns: readonly HudRun[];
  waiting: number;
  runsOpen: boolean;
  onToggleRuns: () => void;
  showRunsButton: boolean;
  step: HudStep | undefined;
  paused: boolean;
  onResume?: (() => void) | undefined;
  updating: boolean;
  people?: JSX.Element;
}) {
  const { t, format } = useText();
  const viewedRun = () =>
    props.openRuns.find((run) => run.number === props.viewing) ??
    props.pastRuns.find((run) => run.number === props.viewing);
  const statusVerb = (step: HudStep) =>
    step.status === "approval"
      ? t("workflow.canvas.status.approval")
      : step.status === "failed"
        ? t("workflow.canvas.status.failed")
        : step.waiting
          ? t("workflow.canvas.status.waiting")
          : t("workflow.canvas.status.running");
  const spoken = createMemo(() => {
    const step = props.previewing ? undefined : props.step;
    return step ? `${step.id}\u0000${step.status}\u0000${step.waiting}` : "";
  });
  const announcement = createMemo(() => {
    if (!spoken()) return undefined;
    return untrack(() => {
      const step = props.step;
      return step && { verb: statusVerb(step), name: step.name };
    });
  });
  return (
    <header class={props.frame === "window" ? "wfn-hud-top window-drag" : "wfn-hud-top"}>
      {props.title}
      <div class="wfn-hud-group">
        <Show when={!props.previewing && !props.runsOpen && viewedRun()}>
          {(entry) => (
            <div class="wfn-hud wfn-hud-viewing">
              <History aria-hidden="true" />
              <span class="wfn-hud-label">{t("workflow.canvas.run.number", { number: entry().number })}</span>
              <span class="wfn-hud-meta">{entry().item ?? timeLabel(t, format, entry().at)}</span>
              <Hint label={t("workflow.canvas.run.showLatest")} placement="bottom">
                <LabelTooltipTrigger
                  as={Button}
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("workflow.canvas.run.showLatest")}
                  onClick={() => props.onView(null)}
                >
                  <X />
                </LabelTooltipTrigger>
              </Hint>
            </div>
          )}
        </Show>
        <Show when={props.paused && !props.runsOpen}>
          <div class="wfn-hud wfn-hud-paused">
            <CirclePause aria-hidden="true" />
            <span class="wfn-hud-label">{t("workflow.canvas.paused")}</span>
            <Show when={props.onResume}>
              {(resume) => (
                <Hint label={t("workflow.canvas.resume")} placement="bottom">
                  <LabelTooltipTrigger
                    as={Button}
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("workflow.canvas.resume")}
                    onClick={() => resume()()}
                  >
                    <Play />
                  </LabelTooltipTrigger>
                </Hint>
              )}
            </Show>
          </div>
        </Show>
        <Show when={props.updating}>
          <div class="wfn-hud" aria-hidden="true">
            <LoaderCircle class="wfn-hud-spin" />
            <span class="wfn-hud-label">{t("workflow.canvas.updating")}</span>
          </div>
        </Show>
        <div class="sr-only" role="status">
          <Show when={props.updating}>
            <div>{t("workflow.canvas.updating")}</div>
          </Show>
          <Show when={announcement()}>
            {(said) => (
              <>
                <div>{said().verb}</div>
                <div>{said().name}</div>
              </>
            )}
          </Show>
        </div>
        {props.people}
        <Show when={!props.previewing && props.showRunsButton}>
          <div class="wfn-hud">
            <Button
              variant="ghost"
              size="sm"
              class="wfn-hud-button wfn-runs-hud-button"
              aria-expanded={props.runsOpen ? "true" : "false"}
              onClick={props.onToggleRuns}
            >
              <Show
                when={props.openRuns.length > 0}
                fallback={
                  <Show
                    when={props.waiting > 0}
                    fallback={
                      <>
                        <History aria-hidden="true" />
                        {t("workflow.canvas.run.list")}
                        <Show when={props.pastRuns.length > 0}>
                          <span class="wfn-hud-count">{format.number(props.pastRuns.length)}</span>
                        </Show>
                      </>
                    }
                  >
                    <Hourglass aria-hidden="true" />
                    <span class="wfn-runs-hud-waiting">
                      {t("workflow.runs.waitingCount", { count: format.number(props.waiting) })}
                    </span>
                  </Show>
                }
              >
                <LoaderCircle class="wfn-hud-spin" aria-hidden="true" />
                <span>{t("workflow.runs.runningCount", { count: format.number(props.openRuns.length) })}</span>
                <Show when={props.waiting > 0}>
                  <span class="wfn-runs-hud-sep" aria-hidden="true">
                    ·
                  </span>
                  <span class="wfn-runs-hud-waiting">
                    {t("workflow.runs.waitingCount", { count: format.number(props.waiting) })}
                  </span>
                </Show>
              </Show>
            </Button>
          </div>
        </Show>
      </div>
    </header>
  );
}
