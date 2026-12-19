import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentPromptQuestion,
  type AgentPromptResolution,
  MCP_ELICITATION_DECISION_QUESTION_ID,
} from "@openbot/contracts/ipc";
import { Bubble, BubbleContent, Button, Kbd, Questionnaire, Spinner, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { prefersReducedMotion } from "@openbot/ui/utils";
import { createStore, For, onCleanup, onSettled, Show, untrack } from "solid-js";
import {
  MarkdownInlineText,
  MarkdownMessageText,
  markdownPlainText,
} from "../features/conversation/MarkdownMessageText";
import { isSendShortcutKey, type SendShortcut, sendShortcutAriaKey } from "../features/conversation/send-shortcut";

export interface QuestionPromptComposerAnswer {
  available: () => boolean;
  answer: (text: string) => boolean;
  step: () => { current: number; total: number };
}

export interface QuestionPromptBubbleProps {
  questions: AgentPromptQuestion[];
  pending?: boolean;
  readOnly?: boolean;
  resolution?: AgentPromptResolution | null;
  elementRef?: (element: HTMLDivElement | undefined) => void;
  sendShortcut?: SendShortcut | undefined;
  onSubmit: (answers: Record<string, string[]>) => Promise<boolean>;
  onResolutionPresented?: () => void;
  onOpenLink: (url: string) => void;
  registerComposerAnswer?: ((answer: QuestionPromptComposerAnswer) => () => void) | undefined;
  drafts?: Record<string, string> | undefined;
  onDraftsChange?: ((drafts: Record<string, string> | undefined) => void) | undefined;
  moreWaiting?: boolean | undefined;
}

const PICK_HOLD_MS = 180;

const queuedStageFits: Array<() => (() => void) | undefined> = [];

function queueStageFit(measure: () => (() => void) | undefined): void {
  if (queuedStageFits.length === 0) {
    queueMicrotask(() => {
      const writes = queuedStageFits.splice(0).map((queued) => queued());
      for (const write of writes) write?.();
    });
  }
  queuedStageFits.push(measure);
}

function acceptsComposerAnswer(question: AgentPromptQuestion): boolean {
  return !question.isSecret && question.id !== MCP_ELICITATION_DECISION_QUESTION_ID;
}

const optionLetter = (index: number) => String.fromCharCode(65 + index);

const hasOptions = (question: AgentPromptQuestion) => (question.options?.length ?? 0) > 0;

function answerLetter(question: AgentPromptQuestion, answer: string): string | null {
  const options = question.options ?? [];
  if (options.length === 0) return null;
  const index = options.findIndex((option) => option.label === answer);
  return optionLetter(index === -1 ? options.length : index);
}

function motionDuration(element: HTMLElement, property: string, fallback: number): number {
  if (prefersReducedMotion()) return 0;
  const value = getComputedStyle(element).getPropertyValue(property).trim();
  if (value.endsWith("ms")) return Number.parseFloat(value) || fallback;
  if (value.endsWith("s")) return (Number.parseFloat(value) || fallback / 1_000) * 1_000;
  return fallback;
}

function summaryResolution(questions: AgentPromptQuestion[], answers: Record<string, string[]>): AgentPromptResolution {
  if (Object.keys(answers).length === 0) return { status: "cancelled" };
  return {
    status: "answered",
    responses: Object.fromEntries(
      questions.map((question) => {
        const values = answers[question.id] ?? [];
        if (values.length === 0) return [question.id, { status: "skipped" }];
        return [question.id, question.isSecret ? { status: "answered" } : { status: "answered", answers: [...values] }];
      }),
    ),
  };
}

function QuestionText(props: { question: string; onOpenLink: (url: string) => void }) {
  return (
    <MarkdownInlineText body={props.question} agents={[]} onSelectAgent={() => {}} onOpenLink={props.onOpenLink} />
  );
}

function isBlockQuestion(question: string): boolean {
  return question.trim().includes("\n");
}

function QuestionBody(props: { question: string; onOpenLink: (url: string) => void }) {
  return (
    <div class="question-prompt-body">
      <MarkdownMessageText body={props.question} agents={[]} onSelectAgent={() => {}} onOpenLink={props.onOpenLink} />
    </div>
  );
}

type PagePosition = "prev" | "current" | "next";

interface PromptState {
  step: number;
  picks: Record<string, string[]>;
  drafts: Record<string, string>;
  submitting: boolean;
  announced: string;
  sent: AgentPromptResolution | null;
}

export function QuestionPromptBubble(props: QuestionPromptBubbleProps) {
  const { t } = useText();
  const total = () => props.questions.length;
  const [state, setState] = createStore<PromptState>({
    step: untrack(() => (props.resolution ? props.questions.length : 0)),
    picks: {},
    drafts: untrack(() => ({ ...props.drafts })),
    submitting: false,
    announced: "",
    sent: null,
  });
  const animateEntrance = untrack(() => !props.resolution);
  let stage: HTMLDivElement | undefined;
  let card: HTMLDivElement | undefined;
  let holdTimer: number | undefined;
  let presentTimer: number | undefined;
  let resolutionPresentationPending = false;

  const resolution = () => props.resolution ?? state.sent;
  const resolved = () => resolution() !== null;
  const index = () => Math.min(state.step, Math.max(0, total() - 1));
  const busy = () => Boolean(props.readOnly || props.pending || state.submitting || resolved());
  const position = (page: number): PagePosition => {
    const step = resolved() ? total() : state.step;
    return page < step ? "prev" : page === step ? "current" : "next";
  };

  function answerOf(question: AgentPromptQuestion): string[] {
    const typed = state.drafts[question.id]?.trim() ?? "";
    const picked = state.picks[question.id] ?? [];
    if (!question.multiSelect) return typed ? [typed] : picked.slice(0, 1);
    const labels = (question.options ?? []).map((option) => option.label).filter((label) => picked.includes(label));
    return typed ? [...labels, typed] : labels;
  }

  const currentQuestion = () => props.questions[index()];
  const canGoOn = () => {
    const question = currentQuestion();
    return Boolean(question && answerOf(question).length > 0);
  };

  onCleanup(() => {
    window.clearTimeout(holdTimer);
    window.clearTimeout(presentTimer);
    if (resolutionPresentationPending) presentResolution();
    props.elementRef?.(undefined);
  });

  function measureStage(step = resolved() ? total() : state.step): (() => void) | undefined {
    const target = stage;
    const page = target?.children[step];
    if (!target?.isConnected || !(page instanceof HTMLElement)) return undefined;
    const height = `${page.offsetHeight}px`;
    return () => {
      target.style.height = height;
    };
  }

  function fitStage(step?: number) {
    measureStage(step)?.();
  }

  onSettled(() => {
    if (!stage) return;
    const observer = new ResizeObserver(() => fitStage());
    for (const page of Array.from(stage.children)) observer.observe(page);
    queueStageFit(() => measureStage());
    return () => observer.disconnect();
  });

  function goTo(step: number): void {
    window.clearTimeout(holdTimer);
    const next = Math.max(0, Math.min(total(), step));
    const keepFocus = stage?.closest(".question-prompt-bubble")?.contains(document.activeElement) ?? false;
    const toOption = keepFocus && document.activeElement?.matches(":focus-visible") === true;
    const question = props.questions[next];
    setState((draft) => {
      draft.step = next;
      draft.announced = keepFocus || !question ? "" : markdownPlainText(question.question);
    });
    fitStage(next);
    if (keepFocus) {
      queueMicrotask(() => {
        const page = stage?.children[next];
        const target =
          next < total() && toOption
            ? (page?.querySelector<HTMLElement>("input:checked") ?? page?.querySelector<HTMLElement>("input"))
            : null;
        (target ?? stage)?.focus({ preventScroll: true });
      });
    }
    if (next < total()) queueMicrotask(revealCardTop);
  }

  function revealCardTop(): void {
    const scroller = card && scrollingAncestor(card);
    if (card && scroller && card.getBoundingClientRect().top < scroller.getBoundingClientRect().top) {
      card.scrollIntoView({ block: "start" });
    }
  }

  function presentResolution(): void {
    if (!resolutionPresentationPending) return;
    resolutionPresentationPending = false;
    props.onResolutionPresented?.();
  }

  function reportDrafts(changed: Record<string, string>): void {
    const drafts = { ...state.drafts, ...changed };
    const typed = props.questions.flatMap((question) => {
      const text = drafts[question.id] ?? "";
      return !question.isSecret && text.trim() ? [[question.id, text] as const] : [];
    });
    props.onDraftsChange?.(typed.length > 0 ? Object.fromEntries(typed) : undefined);
  }

  async function submit(result: Record<string, string[]>): Promise<void> {
    if (busy()) return;
    window.clearTimeout(holdTimer);
    setState((draft) => {
      draft.submitting = true;
    });
    let completed = false;
    try {
      completed = await props.onSubmit(result);
    } catch {
      completed = false;
    }
    setState((draft) => {
      draft.submitting = false;
      if (completed) draft.sent = summaryResolution(props.questions, result);
    });
    if (!completed) return;
    props.onDraftsChange?.(undefined);
    resolutionPresentationPending = true;
    goTo(total());
    const duration = stage ? motionDuration(stage, "--page-slide-dur", 250) : 0;
    presentTimer = window.setTimeout(presentResolution, duration);
  }

  function goOn(page: number, values?: string[]): void {
    window.clearTimeout(holdTimer);
    if (busy()) return;
    if (page < total() - 1) {
      goTo(page + 1);
      return;
    }
    void submit(
      Object.fromEntries(
        props.questions.map((question, questionIndex) => [
          question.id,
          questionIndex === page && values ? values : answerOf(question),
        ]),
      ),
    );
  }

  function choose(question: AgentPromptQuestion, page: number, label: string): void {
    if (busy()) return;
    if (question.multiSelect) {
      setState((draft) => {
        const picked = draft.picks[question.id];
        if (!picked) {
          draft.picks[question.id] = [label];
          return;
        }
        const at = picked.indexOf(label);
        if (at === -1) picked.push(label);
        else picked.splice(at, 1);
      });
      return;
    }
    setState((draft) => {
      draft.picks[question.id] = [label];
      draft.drafts[question.id] = "";
    });
    reportDrafts({ [question.id]: "" });
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => goOn(page, [label]), PICK_HOLD_MS);
  }

  function type(question: AgentPromptQuestion, value: string): void {
    window.clearTimeout(holdTimer);
    setState((draft) => {
      draft.drafts[question.id] = value;
      if (!question.multiSelect && value.trim()) draft.picks[question.id] = [];
    });
    reportDrafts({ [question.id]: value });
  }

  function skip(page: number): void {
    const question = props.questions[page];
    if (!question || busy()) return;
    setState((draft) => {
      draft.picks[question.id] = [];
      draft.drafts[question.id] = "";
    });
    reportDrafts({ [question.id]: "" });
    goOn(page, []);
  }

  function composerAnswerAvailable(): boolean {
    const question = currentQuestion();
    return Boolean(question && state.step < total() && acceptsComposerAnswer(question) && !busy());
  }

  function answerFromComposer(text: string): boolean {
    const page = index();
    const question = props.questions[page];
    const value = text.trim();
    if (!question || !value || value.length > INPUT_LIMITS.promptAnswerText || !composerAnswerAvailable()) return false;
    const picked = question.multiSelect
      ? (question.options ?? []).map((option) => option.label).filter((label) => answerOf(question).includes(label))
      : [];
    type(question, value);
    goOn(page, [...picked, value]);
    return true;
  }

  onSettled(() =>
    props.registerComposerAnswer?.({
      available: composerAnswerAvailable,
      answer: answerFromComposer,
      step: () => ({ current: index() + 1, total: total() }),
    }),
  );

  function handleShortcut(event: KeyboardEvent, question: AgentPromptQuestion, page: number): void {
    if (busy() || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target instanceof HTMLTextAreaElement) return;
    if (target instanceof HTMLInputElement && target.type !== "radio" && target.type !== "checkbox") return;
    if (target instanceof Element && target.closest("a, button")) return;
    const options = question.options ?? [];
    if (event.key === "Enter") {
      event.preventDefault();
      if (answerOf(question).length > 0) goOn(page);
      return;
    }
    if (moveChoiceFocus(event)) return;
    if (event.key.length !== 1) return;
    const optionIndex = event.key.toUpperCase().charCodeAt(0) - 65;
    const option = options[optionIndex];
    if (option) {
      event.preventDefault();
      choose(question, page, option.label);
    } else if (options.length > 0 && optionIndex === options.length) {
      event.preventDefault();
      event.currentTarget instanceof HTMLElement &&
        event.currentTarget.querySelector<HTMLInputElement>(".question-prompt-custom-input")?.focus();
    }
  }

  function handleCustomKey(event: KeyboardEvent, question: AgentPromptQuestion, page: number): void {
    if (event.isComposing || event.keyCode === 229) return;
    const sendShortcut = props.sendShortcut ?? "enter";
    if (sendShortcut === "enter") {
      if (event.key !== "Enter") return;
    } else if (!isSendShortcutKey(event, sendShortcut)) return;
    event.preventDefault();
    if (answerOf(question).length > 0) goOn(page);
  }

  function isPicked(question: AgentPromptQuestion, label: string): boolean {
    if (!question.multiSelect && state.drafts[question.id]?.trim()) return false;
    return state.picks[question.id]?.includes(label) ?? false;
  }

  const detail = (question: AgentPromptQuestion) =>
    question.detail ?? (question.multiSelect ? t("prompt.question.chooseAll") : undefined);

  function givenAnswer(question: AgentPromptQuestion): string {
    const values = answerOf(question);
    if (values.length === 0) return t("prompt.question.skipped");
    return question.isSecret ? t("prompt.question.privateAnswer") : values.join(", ");
  }

  function QuestionPage(pageProps: { question: AgentPromptQuestion; page: number }) {
    const question = () => pageProps.question;
    const choices = () => hasOptions(question());
    const placeholder = () => {
      if (question().isSecret) return t("prompt.question.privatePlaceholder");
      return choices() ? t("prompt.question.somethingElse") : t("prompt.question.typeAnswer");
    };
    return (
      <section
        class="question-prompt-page"
        data-pos={position(pageProps.page)}
        inert={position(pageProps.page) !== "current"}
        aria-hidden={position(pageProps.page) !== "current" ? "true" : undefined}
        aria-label={markdownPlainText(question().question)}
        onKeyDown={(event) => handleShortcut(event, question(), pageProps.page)}
      >
        <Show when={pageProps.page > 0}>
          <ul class="question-prompt-given">
            <For each={props.questions.slice(0, pageProps.page)}>
              {(earlier) => (
                <li class="question-prompt-given-answer">
                  <span>{markdownPlainText(earlier.question)}</span>
                  <span class="question-prompt-given-value">{givenAnswer(earlier)}</span>
                </li>
              )}
            </For>
          </ul>
        </Show>
        <header class="question-prompt-header">
          <Show
            when={!isBlockQuestion(question().question)}
            fallback={<QuestionBody question={question().question} onOpenLink={props.onOpenLink} />}
          >
            <Questionnaire.Title class="question-prompt-title">
              <QuestionText question={question().question} onOpenLink={props.onOpenLink} />
            </Questionnaire.Title>
          </Show>
          <Show when={detail(question())}>
            {(text) => <Questionnaire.Description class="question-prompt-detail">{text()}</Questionnaire.Description>}
          </Show>
        </header>
        <Questionnaire.Choices
          class="question-prompt-options"
          role={choices() ? (question().multiSelect ? "group" : "radiogroup") : undefined}
          aria-label={choices() ? markdownPlainText(question().question) : undefined}
        >
          <For each={question().options ?? []}>
            {(option, optionIndex) => (
              <Questionnaire.Choice
                class="question-prompt-option"
                name={question().id}
                value={option.label}
                multiple={question().multiSelect === true}
                checked={isPicked(question(), option.label)}
                disabled={busy()}
                onChange={(value) => choose(question(), pageProps.page, value)}
              >
                <Kbd class="question-prompt-letter" aria-hidden="true">
                  {optionLetter(optionIndex())}
                </Kbd>
                <span class="question-prompt-option-text">
                  <span class="question-prompt-option-label">{option.label}</span>
                  <Show when={option.description}>
                    <span class="question-prompt-option-description">{option.description}</span>
                  </Show>
                </span>
              </Questionnaire.Choice>
            )}
          </For>
          <label
            class={choices() ? "question-prompt-option question-prompt-custom" : "question-prompt-open"}
            data-checked={choices() && state.drafts[question().id]?.trim() ? "" : undefined}
          >
            <Show when={choices()}>
              <Kbd class="question-prompt-letter" aria-hidden="true">
                {optionLetter(question().options?.length ?? 0)}
              </Kbd>
            </Show>
            <Questionnaire.Input
              class={choices() ? "question-prompt-custom-input" : undefined}
              type={question().isSecret ? "password" : "text"}
              value={state.drafts[question().id] ?? ""}
              placeholder={placeholder()}
              aria-label={t("prompt.question.customAnswerFor", { question: markdownPlainText(question().question) })}
              aria-keyshortcuts={sendShortcutAriaKey(props.sendShortcut ?? "enter")}
              maxlength={INPUT_LIMITS.promptAnswerText}
              disabled={busy()}
              onValueChange={(value) => type(question(), value)}
              onKeyDown={(event) => handleCustomKey(event, question(), pageProps.page)}
            />
          </label>
        </Questionnaire.Choices>
      </section>
    );
  }

  function summaryRows(question: AgentPromptQuestion): Array<{ letter: string | null; text: string }> | null {
    const current = resolution();
    if (current?.status !== "answered") return null;
    const response = current.responses[question.id];
    if (!response || response.status === "skipped") return null;
    const custom = hasOptions(question) ? optionLetter(question.options?.length ?? 0) : null;
    if (question.isSecret || !response.answers) return [{ letter: custom, text: t("prompt.question.privateAnswer") }];
    if (response.answers.length === 0) return null;
    return response.answers.map((answer) => ({ letter: answerLetter(question, answer), text: answer }));
  }

  const statusTitle = () => {
    const status = resolution()?.status;
    if (status === "cancelled") return t("prompt.question.cancelled");
    if (status === "expired") return t("prompt.question.expired");
    return t("prompt.question.answersSent");
  };

  function ClosedOptions(optionsProps: { question: AgentPromptQuestion }) {
    return (
      <Show when={optionsProps.question.options?.length}>
        <ul class="question-prompt-answers">
          <For each={optionsProps.question.options}>
            {(option, optionIndex) => (
              <li class="question-prompt-answer question-prompt-answer-closed">
                <Kbd class="question-prompt-letter" aria-hidden="true">
                  {optionLetter(optionIndex())}
                </Kbd>
                {option.label}
              </li>
            )}
          </For>
        </ul>
      </Show>
    );
  }

  function Summary() {
    return (
      <section
        class="question-prompt-page question-prompt-summary"
        data-pos={position(total())}
        inert={!resolved()}
        aria-label={resolved() ? statusTitle() : undefined}
      >
        <Show when={resolved()}>
          <Show
            when={resolution()?.status === "answered"}
            fallback={
              <p class="question-prompt-closed" role="status">
                <X aria-hidden="true" />
                {statusTitle()}
              </p>
            }
          >
            <p class="sr-only" role="status">
              {statusTitle()}
            </p>
          </Show>
          <For each={props.questions}>
            {(question) => (
              <section class="question-prompt-section" aria-label={markdownPlainText(question.question)}>
                <Show
                  when={!isBlockQuestion(question.question)}
                  fallback={<QuestionBody question={question.question} onOpenLink={props.onOpenLink} />}
                >
                  <h2 class="question-prompt-title">
                    <QuestionText question={question.question} onOpenLink={props.onOpenLink} />
                  </h2>
                </Show>
                <Show when={resolution()?.status === "answered"} fallback={<ClosedOptions question={question} />}>
                  <Show
                    when={summaryRows(question)}
                    fallback={
                      <p class="question-prompt-answer question-prompt-answer-skipped">
                        <Kbd class="question-prompt-letter" aria-hidden="true">
                          –
                        </Kbd>
                        {t("prompt.question.skipped")}
                      </p>
                    }
                  >
                    {(rows) => (
                      <ul class="question-prompt-answers">
                        <For each={rows()}>
                          {(row) => (
                            <li class="question-prompt-answer" data-plain={row.letter ? undefined : ""}>
                              <Show when={row.letter}>
                                {(letter) => (
                                  <Kbd class="question-prompt-letter" data-answered="" aria-hidden="true">
                                    {letter()}
                                  </Kbd>
                                )}
                              </Show>
                              {row.text}
                            </li>
                          )}
                        </For>
                      </ul>
                    )}
                  </Show>
                </Show>
              </section>
            )}
          </For>
        </Show>
      </section>
    );
  }

  return (
    <Bubble
      ref={(element) => {
        card = element;
        props.elementRef?.(element);
      }}
      variant="muted"
      class="question-prompt-bubble"
      data-state={resolved() ? "done" : busy() ? "pending" : "idle"}
      data-entrance={animateEntrance ? "" : undefined}
    >
      <BubbleContent>
        <Show
          when={total() > 0}
          fallback={
            <section class="question-prompt-empty" aria-label={t("prompt.question.label")}>
              <strong>{t("prompt.question.emptyTitle")}</strong>
              <span>{t("prompt.question.emptyBody")}</span>
            </section>
          }
        >
          <Questionnaire.Root
            class="question-prompt-form"
            current={index() + 1}
            total={total()}
            disabled={busy()}
            aria-label={t("prompt.question.label")}
            onPrevious={() => goTo(index() - 1)}
            onSkip={() => skip(index())}
            onCancel={() => void submit({})}
            onSubmit={(event) => event.preventDefault()}
          >
            <Show when={!resolved()}>
              <Questionnaire.Cancel
                size="icon-xs"
                class="question-prompt-cancel"
                aria-label={t("prompt.question.cancel")}
                title={t("prompt.question.cancel")}
              >
                <X aria-hidden="true" />
              </Questionnaire.Cancel>
            </Show>
            <p class="sr-only" aria-live="polite">
              {resolved() ? "" : state.announced}
            </p>
            <div ref={stage} class="question-prompt-stage" tabindex="-1">
              <For each={props.questions}>{(question, page) => <QuestionPage question={question} page={page()} />}</For>
              <Summary />
            </div>
            <div
              class="question-prompt-fold"
              data-open={resolved() ? "false" : "true"}
              inert={resolved()}
              aria-hidden={resolved() ? "true" : undefined}
            >
              <div class="question-prompt-fold-inner">
                <footer class="question-prompt-footer">
                  <Show when={total() > 1}>
                    <Questionnaire.Progress class="question-prompt-progress">
                      <For each={props.questions}>
                        {(_question, dot) => (
                          <span
                            class="question-prompt-dot"
                            data-state={dot() < index() ? "done" : dot() === index() ? "current" : "next"}
                          />
                        )}
                      </For>
                      <span class="question-prompt-position" aria-hidden="true">
                        {t("app.questionnaire.step", { current: index() + 1, total: total() })}
                      </span>
                    </Questionnaire.Progress>
                  </Show>
                  <Show when={props.moreWaiting}>
                    <span class="question-prompt-more">{t("prompt.question.moreWaiting")}</span>
                  </Show>
                  <span class="question-prompt-actions">
                    <Show when={index() > 0}>
                      <Questionnaire.Previous variant="secondary" size="sm" class="question-prompt-pill">
                        {t("common.back")}
                      </Questionnaire.Previous>
                    </Show>
                    <Questionnaire.Skip variant="secondary" size="sm" class="question-prompt-pill">
                      {t("prompt.question.skip")}
                    </Questionnaire.Skip>
                    <Button
                      type="button"
                      size="sm"
                      class="question-prompt-pill"
                      disabled={busy() || !canGoOn()}
                      onClick={() => goOn(index())}
                    >
                      <Show
                        when={state.submitting || props.pending}
                        fallback={index() === total() - 1 ? t("common.done") : t("prompt.question.next")}
                      >
                        <Spinner size="sm" />
                        {t("common.sending")}
                      </Show>
                    </Button>
                  </span>
                </footer>
              </div>
            </div>
          </Questionnaire.Root>
        </Show>
      </BubbleContent>
    </Bubble>
  );
}

function scrollingAncestor(element: HTMLElement): HTMLElement | undefined {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return undefined;
}

const CHOICE_FOCUS_STEP: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

function moveChoiceFocus(event: KeyboardEvent): boolean {
  const step = CHOICE_FOCUS_STEP[event.key];
  const target = event.target;
  if (!step || !(target instanceof HTMLInputElement) || !(event.currentTarget instanceof HTMLElement)) return false;
  const choices = [...event.currentTarget.querySelectorAll<HTMLInputElement>(".question-prompt-options input")];
  const next = choices[choices.indexOf(target) + step];
  event.preventDefault();
  next?.focus();
  return true;
}
