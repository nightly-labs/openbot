import { Button, ChevronDown } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, createUniqueId, Show, untrack } from "solid-js";
import { useText } from "../../../text";

const FOCUS_ORDER = [
  ".question-prompt-options input[type='radio']:checked:not(:disabled)",
  ".question-prompt-options input:not(:disabled)",
  "[aria-keyshortcuts~='1']:not(:disabled)",
  "button:not(:disabled), input:not(:disabled), textarea:not(:disabled)",
];

export type RequestsInboxExit = "answered" | "left";

export interface RequestsInboxProps {
  agentName?: string | undefined;
  focusRequest?: number | undefined;
  arrivalFocusRequest?: number | undefined;
  onLeave?: ((exit: RequestsInboxExit) => void) | undefined;
  onType?: ((text: string) => void) | undefined;
  onCountChange?: ((count: number) => void) | undefined;
  bodyRef?: ((element: HTMLDivElement, attached: boolean) => void) | undefined;
  children?: JSX.Element;
}

function typingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && target.type !== "radio" && target.type !== "checkbox";
}

function answerKey(event: KeyboardEvent): boolean {
  return event.key.length !== 1 || /^[0-9 ]$/u.test(event.key);
}

export function countOpenRequests(body: HTMLElement) {
  return Array.from(body.children).filter((child) => child.childElementCount > 0).length;
}

export function RequestsInbox(props: RequestsInboxProps) {
  const { t } = useText();
  const bodyId = createUniqueId();
  const [body, setBody] = createSignal<HTMLDivElement>();
  const [section, setSection] = createSignal<HTMLElement>();
  const [count, setCount] = createSignal(0);
  const [collapsed, setCollapsed] = createSignal(false);
  const [focused, setFocused] = createSignal(false);
  let shownCount = 0;
  let holdsFocus = false;
  let typingLeaves = false;
  let usedPointer = false;
  let handledFocusRequest = untrack(() => props.focusRequest ?? 0);
  let handledArrivalFocusRequest = untrack(() => props.arrivalFocusRequest ?? 0);
  const open = () => count() > 0;

  function focusFirstRequest(): boolean {
    const element = body();
    if (!element) return false;
    for (const selector of FOCUS_ORDER) {
      const target = element.querySelector<HTMLElement>(selector);
      if (!target) continue;
      target.focus();
      return true;
    }
    return false;
  }

  function leave(exit: RequestsInboxExit): void {
    holdsFocus = false;
    typingLeaves = false;
    setFocused(false);
    props.onLeave?.(exit);
  }

  function sync(element: HTMLDivElement): void {
    const next = countOpenRequests(element);
    if (next > shownCount) setCollapsed(false);
    shownCount = next;
    setCount(next);
    props.onCountChange?.(next);
    const root = element.closest(".requests-inbox");
    if (!holdsFocus || root?.contains(document.activeElement)) return;
    if (next > 0 && focusFirstRequest()) return;
    leave(usedPointer ? "left" : "answered");
  }

  createEffect(body, (element) => {
    if (!element) return;
    const observer = new MutationObserver(() => sync(element));
    observer.observe(element, { childList: true, subtree: true });
    props.bodyRef?.(element, true);
    sync(element);
    return () => {
      observer.disconnect();
      props.bodyRef?.(element, false);
    };
  });

  function enter(): void {
    holdsFocus = true;
    setFocused(true);
  }

  function exit(event: FocusEvent): void {
    const next = event.relatedTarget;
    const element = section();
    if (next === null || (next instanceof Node && element?.contains(next))) return;
    holdsFocus = false;
    typingLeaves = false;
    setFocused(false);
  }

  function leaveOnEscape(event: KeyboardEvent): void {
    usedPointer = false;
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    leave("left");
  }

  function sendTypingToComposer(event: KeyboardEvent): void {
    if (!typingLeaves || !props.onType || event.isComposing) return;
    if (event.metaKey || event.ctrlKey || event.altKey || answerKey(event) || typingTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    const onType = props.onType;
    holdsFocus = false;
    typingLeaves = false;
    setFocused(false);
    onType(event.key);
  }

  function notePointer(): void {
    usedPointer = true;
    typingLeaves = false;
  }

  createEffect(section, (element) => {
    if (!element) return;
    element.addEventListener("focusin", enter);
    element.addEventListener("focusout", exit);
    element.addEventListener("keydown", leaveOnEscape);
    element.addEventListener("keydown", sendTypingToComposer, true);
    element.addEventListener("pointerdown", notePointer);
    return () => {
      element.removeEventListener("focusin", enter);
      element.removeEventListener("focusout", exit);
      element.removeEventListener("keydown", leaveOnEscape);
      element.removeEventListener("keydown", sendTypingToComposer, true);
      element.removeEventListener("pointerdown", notePointer);
    };
  });

  function takeFocus(leavesOnTyping: boolean): void {
    setCollapsed(false);
    requestAnimationFrame(() => {
      usedPointer = false;
      if (!focusFirstRequest()) {
        props.onLeave?.("left");
        return;
      }
      typingLeaves = leavesOnTyping;
    });
  }

  createEffect(
    () => props.focusRequest ?? 0,
    (request) => {
      if (request <= handledFocusRequest) return;
      handledFocusRequest = request;
      takeFocus(false);
    },
  );

  createEffect(
    () => props.arrivalFocusRequest ?? 0,
    (request) => {
      if (request <= handledArrivalFocusRequest) return;
      handledArrivalFocusRequest = request;
      takeFocus(true);
    },
  );

  const title = () =>
    props.agentName ? t("prompt.inbox.title", { agent: props.agentName }) : t("prompt.inbox.needsYou");

  return (
    <div
      class="composer-stack-card requests-inbox"
      data-open={open() ? "true" : "false"}
      aria-hidden={open() ? undefined : "true"}
      inert={open() ? undefined : true}
    >
      <section
        class="composer-stack-card-inner requests-inbox-inner"
        aria-label={t("prompt.inbox.label")}
        ref={setSection}
      >
        <Button
          variant="ghost"
          type="button"
          class="requests-inbox-header"
          aria-expanded={collapsed() ? "false" : "true"}
          aria-controls={bodyId}
          data-cuelume-tap={collapsed() ? "open" : "close"}
          onClick={() => setCollapsed((current) => !current)}
        >
          <span class="requests-inbox-mark" aria-hidden="true" />
          <span class="requests-inbox-title">{title()}</span>
          <Show when={count() > 1}>
            <span class="requests-inbox-count">{t("prompt.inbox.count", { count: count() })}</span>
          </Show>
          <ChevronDown class="requests-inbox-chevron" aria-hidden="true" />
        </Button>
        <div id={bodyId} class="requests-inbox-body" ref={setBody} hidden={collapsed()}>
          {props.children}
        </div>
        <Show when={!collapsed()}>
          <p class="requests-inbox-hint">{focused() ? t("prompt.inbox.hint.keys") : t("prompt.inbox.hint.enter")}</p>
        </Show>
      </section>
    </div>
  );
}
