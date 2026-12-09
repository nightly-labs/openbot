import type { ConversationMemoryChange } from "@openbot/contracts/ipc";
import { countConversationMemoryChanges } from "@openbot/contracts/ipc";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, createUniqueId, For, onSettled, Show, untrack } from "solid-js";
import { Badge } from "../../badge";
import { Button } from "../../button";
import { Brain, ChevronRight, Puzzle, Sparkles } from "../../icons";
import { type TextValue, useText } from "../../text";
import { prefersReducedMotion } from "../../utils";
import { ActivityShine } from "./ActivityShine";
import { isLongText, longTextPreview } from "./long-text";
import { useDuration } from "./Subagents";
import { type TraceKeyboard, type TraceSpan, TraceWaterfallDialog } from "./TraceWaterfall";

export type AgentStep =
  | { id: string; kind: "thinking"; text: string }
  | { id: string; kind: "progress"; text: string; error?: string | undefined }
  | { id: string; kind: "memory"; change: ConversationMemoryChange }
  | { id: string; kind: "memory-summary"; text: string };

const STEPS_MAX_HEIGHT = 220;
const THOUGHT_TEXT_CACHE_LIMIT = 500;
const thoughtTexts = new Map<string, { text: string; preview: string; full: string | undefined }>();
const expandedThoughts = new Set<string>();

function cachedThought(id: string, text: string) {
  const cached = thoughtTexts.get(id);
  if (cached?.text === text) return cached;
  const long = isLongText(text);
  const preview = markdownPreviewText(long ? longTextPreview(text) : text);
  const full = !long ? preview : preview ? undefined : markdownPreviewText(text);
  const entry = { text, preview: preview || (full ?? ""), full };
  thoughtTexts.delete(id);
  if (thoughtTexts.size >= THOUGHT_TEXT_CACHE_LIMIT) {
    const oldest = thoughtTexts.keys().next().value;
    if (oldest !== undefined) thoughtTexts.delete(oldest);
  }
  thoughtTexts.set(id, entry);
  return entry;
}

export function thoughtStepText(id: string, text: string): string {
  return cachedThought(id, text).preview;
}

function thoughtFullText(id: string, text: string): string {
  const entry = cachedThought(id, text);
  entry.full ??= markdownPreviewText(text);
  return entry.full;
}

const MEMORY_ACTION_LABEL = {
  saved: "chat.steps.saved",
  updated: "chat.steps.updated",
  forgotten: "chat.steps.forgotten",
  notChanged: "chat.steps.notChanged",
} as const;

export function AgentStepList(props: {
  steps: readonly AgentStep[];
  live: boolean;
  id?: string;
  focus?: { id: string } | null | undefined;
}) {
  const { t } = useText();
  const [contentHeight, setContentHeight] = createSignal(0);
  let content: HTMLOListElement | undefined;
  onSettled(() => {
    const element = content;
    if (!element) return;
    const observer = new ResizeObserver(() => setContentHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  });
  createEffect(
    () => props.focus,
    (focus) => {
      if (!focus) return;
      const step = content?.querySelector(`[data-step-id="${CSS.escape(focus.id)}"]`);
      step?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    },
  );
  const capped = () => contentHeight() > STEPS_MAX_HEIGHT;
  const scrolls = () => !props.live && capped();
  const offset = () => (props.live && capped() ? STEPS_MAX_HEIGHT - contentHeight() : 0);
  return (
    <section
      id={props.id}
      class="agent-steps-viewport"
      aria-label={t("chat.steps.list")}
      data-capped={capped() ? "" : undefined}
      data-live={props.live ? "" : undefined}
      data-scrolls={scrolls() ? "" : undefined}
      tabindex={scrolls() ? 0 : undefined}
    >
      <ol ref={content} class="agent-steps-list" style={{ transform: `translateY(${offset()}px)` }}>
        <For each={props.steps} keyed={(step) => step.id}>
          {(step, index) => (
            <li
              class="agent-step"
              data-kind={step().kind}
              data-step-id={step().id}
              data-focused={props.focus?.id === step().id ? "" : undefined}
            >
              <StepIcon kind={step().kind} />
              <StepBody step={step()} live={props.live} newest={props.live && index() === props.steps.length - 1} />
            </li>
          )}
        </For>
      </ol>
    </section>
  );
}

function StepBody(props: { step: AgentStep; live: boolean; newest: boolean }) {
  const text = useText();
  const failure = () => (props.step.kind === "progress" && props.step.error ? props.step : undefined);
  return (
    <Show when={failure()} fallback={stepBody(props.step, props.live, props.newest, text)}>
      {(step) => <FailedStep text={text.sourceText(step().text)} error={step().error} newest={props.newest} />}
    </Show>
  );
}

function stepBody(step: AgentStep, live: boolean, newest: boolean, text: TextValue): JSX.Element {
  if (step.kind === "memory") {
    const change = step.change;
    return (
      <span class="agent-step-memory" data-action={change.action}>
        <span class="agent-step-memory-action">{text.t(MEMORY_ACTION_LABEL[change.action])}</span>
        <Show when={change.previousText}>
          {(previous) => (
            <s class="agent-step-memory-previous" dir="auto">
              {previous()}
            </s>
          )}
        </Show>
        {change.action === "forgotten" ? <s dir="auto">{change.text}</s> : <span dir="auto">{change.text}</span>}
      </span>
    );
  }
  if (step.kind === "thinking") return <ThoughtStep id={step.id} text={step.text} live={live} />;
  const label = text.sourceText(step.text);
  return (
    <span class={["agent-step-text", { "agent-activity-label": newest }]}>
      {label}
      {newest && <ActivityShine text={label} />}
    </span>
  );
}

function ThoughtStep(props: { id: string; text: string; live: boolean }) {
  const { t } = useText();
  const [expanded, setExpanded] = createSignal(untrack(() => expandedThoughts.has(props.id)));
  const foldable = () => !props.live && isLongText(props.text);
  const shown = createMemo(() =>
    isLongText(props.text) && (props.live || expanded())
      ? thoughtFullText(props.id, props.text)
      : thoughtStepText(props.id, props.text),
  );
  const expandedState = () => (expanded() ? "true" : "false");
  const label = () => t(expanded() ? "chat.message.showLess" : "chat.message.showFull");
  const toggle = () => {
    const next = !expanded();
    if (next) expandedThoughts.add(props.id);
    else expandedThoughts.delete(props.id);
    setExpanded(next);
  };
  return (
    <Show
      when={foldable()}
      fallback={
        <span class="agent-step-text" dir="auto">
          {shown()}
        </span>
      }
    >
      <div class="agent-step-thought">
        <span class="agent-step-text" dir="auto">
          {shown()}
        </span>
        <Button
          type="button"
          variant="ghost"
          class="agent-step-show-full"
          aria-expanded={expandedState()}
          onClick={toggle}
        >
          {label()}
        </Button>
      </div>
    </Show>
  );
}

function FailedStep(props: { text: string; error: string | undefined; newest: boolean }) {
  const { t } = useText();
  const outputId = createUniqueId();
  const [open, setOpen] = createSignal(false);
  const expanded = () => (open() ? "true" : "false");
  const controls = () => (open() ? outputId : undefined);
  const label = () => t(open() ? "chat.steps.hideError" : "chat.steps.showError");
  return (
    <div class="agent-step-failed">
      <span class={["agent-step-text", { "agent-activity-label": props.newest }]}>
        {props.text}
        <Show when={props.newest}>
          <ActivityShine text={props.text} />
        </Show>
      </span>
      <Button
        type="button"
        variant="ghost"
        class="agent-step-error-toggle"
        aria-expanded={expanded()}
        aria-controls={controls()}
        onClick={() => setOpen(!open())}
      >
        <ChevronRight class="agent-steps-chevron" aria-hidden="true" />
        {label()}
      </Button>
      <Show when={open()}>
        <pre id={outputId} class="agent-step-error" dir="auto">
          {props.error}
        </pre>
      </Show>
    </div>
  );
}

function StepIcon(props: { kind: AgentStep["kind"] }) {
  return (
    <>
      {props.kind === "thinking" ? (
        <Sparkles class="agent-step-icon" aria-hidden="true" />
      ) : props.kind === "progress" ? (
        <Puzzle class="agent-step-icon" aria-hidden="true" />
      ) : (
        <Brain class="agent-step-icon" aria-hidden="true" />
      )}
    </>
  );
}

function isThinkingOnly(steps: readonly AgentStep[]): boolean {
  return steps.length > 0 && steps.every((step) => step.kind === "thinking");
}

function stepsSummary(steps: readonly AgentStep[], text: TextValue): string {
  if (isThinkingOnly(steps)) return text.t("chat.trace.step.thinking");
  const work = steps.filter((step) => step.kind === "thinking" || step.kind === "progress").length;
  const changes = steps.flatMap((step) => (step.kind === "memory" ? [step.change] : []));
  const counts = countConversationMemoryChanges(changes);
  const memory = text.format.list(
    [
      counts.saved ? text.t("chat.steps.memorySaved", { count: counts.saved }) : null,
      counts.updated ? text.t("chat.steps.memoryUpdated", { count: counts.updated }) : null,
      counts.forgotten ? text.t("chat.steps.memoryForgotten", { count: counts.forgotten }) : null,
      counts.notChanged ? text.t("chat.steps.memoryNotChanged", { count: counts.notChanged }) : null,
    ].filter((part): part is string => part !== null),
  );
  const fallback = steps.find((step) => step.kind === "memory-summary");
  return [
    work > 0 ? text.t("chat.steps.count", { count: work }) : null,
    changes.length > 0 ? text.t("chat.steps.memory", { changes: memory }) : null,
    fallback?.kind === "memory-summary" ? text.sourceText(fallback.text) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}

export interface AgentStepsTrace {
  spans: () => readonly TraceSpan[];
  keyboard: TraceKeyboard;
  canSelectSpan?: (id: string) => boolean;
  onSelectSpan?: (id: string) => void;
}

export interface AgentStepsFacts {
  durationMs: number;
  failed: number;
}

export function AgentStepsDisclosure(props: {
  steps: readonly AgentStep[];
  defaultOpen: boolean;
  trace?: AgentStepsTrace | undefined;
  facts?: AgentStepsFacts | undefined;
  list?: boolean | undefined;
}) {
  const text = useText();
  const duration = useDuration();
  const turnTime = (ms: number) => duration(Math.round(ms / 1_000) * 1_000);
  const panelId = createUniqueId();
  const [choice, setChoice] = createSignal<boolean>();
  const [traceOpenedAt, setTraceOpenedAt] = createSignal<number | null>(null);
  const [traceUsed, setTraceUsed] = createSignal(false);
  const open = () => props.list !== false && (choice() ?? props.defaultOpen);
  const thinkingOnly = () => isThinkingOnly(props.steps);
  const [focus, setFocus] = createSignal<{ id: string } | null>(null);
  const isStep = (id: string) => props.steps.some((step) => step.id === id);
  const canSelectSpan = (id: string) =>
    (props.list !== false && isStep(id)) || (props.trace?.canSelectSpan?.(id) ?? false);
  const selectSpan = (id: string) => {
    setTraceOpenedAt(null);
    if (!isStep(id)) {
      props.trace?.onSelectSpan?.(id);
      return;
    }
    setChoice(true);
    setFocus({ id });
  };
  const openTrace = () => {
    setTraceUsed(true);
    setTraceOpenedAt(Date.now());
  };
  const headerOpensTrace = () => props.list === false && props.trace !== undefined;
  const showsTraceButton = () => props.list !== false && props.trace !== undefined;
  const expanded = () => {
    if (headerOpensTrace()) return undefined;
    return open() ? "true" : "false";
  };
  const controls = () => {
    if (!open()) return undefined;
    return panelId;
  };
  const popup = () => {
    if (headerOpensTrace()) return "dialog";
    return undefined;
  };
  const activate = () => {
    if (headerOpensTrace()) {
      openTrace();
      return;
    }
    setFocus(null);
    setChoice(!open());
  };
  return (
    <div class="agent-steps" data-open={open() ? "" : undefined}>
      <div class="agent-steps-bar">
        <Button
          type="button"
          variant="ghost"
          class="agent-steps-header"
          aria-expanded={expanded()}
          aria-controls={controls()}
          aria-haspopup={popup()}
          onClick={activate}
        >
          <Show when={thinkingOnly()}>
            <Sparkles class="agent-step-icon" aria-hidden="true" />
          </Show>
          <span class="agent-steps-summary">{stepsSummary(props.steps, text)}</span>
          <Show when={props.facts}>
            {(facts) => (
              <>
                <Show when={facts().failed > 0}>
                  <Badge class="agent-steps-failed">{text.t("chat.steps.failed", { count: facts().failed })}</Badge>
                </Show>
                <span class="agent-steps-duration">{turnTime(facts().durationMs)}</span>
              </>
            )}
          </Show>
          <ChevronRight class="agent-steps-chevron" aria-hidden="true" />
        </Button>
        <Show when={showsTraceButton()}>
          <Button type="button" variant="ghost" class="agent-steps-trace" aria-haspopup="dialog" onClick={openTrace}>
            {text.t("chat.trace.title")}
          </Button>
        </Show>
      </div>
      <Show when={traceUsed() && props.trace}>
        {(trace) => {
          const spans = createMemo(() => trace().spans());
          return (
            <TraceWaterfallDialog
              open={traceOpenedAt() !== null}
              onOpenChange={(next) => {
                if (!next) setTraceOpenedAt(null);
              }}
              spans={spans()}
              now={traceOpenedAt() ?? 0}
              keyboard={trace().keyboard}
              canSelectSpan={canSelectSpan}
              onSelectSpan={selectSpan}
            />
          );
        }}
      </Show>
      <Show when={open()}>
        <div class="agent-steps-panel">
          <AgentStepList id={panelId} steps={props.steps} live={false} focus={focus()} />
        </div>
      </Show>
    </div>
  );
}
