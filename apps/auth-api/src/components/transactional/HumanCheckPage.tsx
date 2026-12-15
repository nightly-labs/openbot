import { AppLogo } from "@openbot/brand";
import { createEffect, createSignal, Match, onCleanup, onSettled, Show, Switch, untrack } from "solid-js";
import {
  humanCheckSiteKey,
  humanCheckTokenFromFragment,
  renderTurnstile,
  reportEmbeddedStep,
  sendHumanCheck,
  type TurnstileWidget,
} from "../../lib/human-check-client";
import type { HumanCheckText } from "./page-text";
import { TransactionalPage } from "./TransactionalPage";

export type HumanCheckStep = "loading" | "ready" | "working" | "failed" | "done" | "expired" | "limit" | "unavailable";

const TITLE_ID = "human-check-title";

export function HumanCheckPage(props: { lang: string; text: HumanCheckText; embed: boolean }) {
  const [step, setStep] = createSignal<HumanCheckStep>("loading");
  const embed = untrack(() => props.embed);
  let container: HTMLDivElement | undefined;
  let embedRoot: HTMLElement | undefined;
  let widget: TurnstileWidget | null = null;

  onCleanup(() => widget?.remove());

  const finish = (outcome: HumanCheckStep) => {
    setStep(outcome);
    if (outcome === "failed") widget?.reset();
    else if (outcome !== "working") {
      widget?.remove();
      widget = null;
    }
  };

  const send = (token: string, response: string) => {
    setStep("working");
    sendHumanCheck(token, response).then(finish, () => finish("unavailable"));
  };

  const start = async (token: string) => {
    const siteKey = await humanCheckSiteKey();
    if (!siteKey || !container) return finish("unavailable");
    setStep("ready");
    widget = await renderTurnstile(container, siteKey, {
      onResponse: (response) => send(token, response),
      onError: () => setStep("failed"),
    });
  };

  onSettled(() => {
    const page = new URL(window.location.href);
    const token = humanCheckTokenFromFragment(page.hash.slice(1));
    window.history.replaceState(null, "", `${page.pathname}${page.search}`);
    if (token) start(token).catch(() => finish("unavailable"));
    else setStep("expired");
    if (!embed || !embedRoot) return;
    const root = embedRoot;
    const observer = new ResizeObserver(() => reportEmbeddedStep(untrack(step), root));
    observer.observe(root);
    return () => observer.disconnect();
  });

  createEffect(step, (current) => {
    if (embed && embedRoot) reportEmbeddedStep(current, embedRoot);
  });

  const widgetRef = (element: HTMLDivElement) => {
    container = element;
  };

  if (embed)
    return (
      <HumanCheckEmbedView
        lang={props.lang}
        text={props.text}
        step={step()}
        widgetRef={widgetRef}
        rootRef={(element) => {
          embedRoot = element;
        }}
      />
    );

  return <HumanCheckView lang={props.lang} text={props.text} step={step()} widgetRef={widgetRef} />;
}

const CHALLENGE_STEPS: ReadonlySet<HumanCheckStep> = new Set(["ready", "working", "failed"]);

export function HumanCheckView(props: {
  lang: string;
  text: HumanCheckText;
  step: HumanCheckStep;
  widgetRef?: (element: HTMLDivElement) => void;
}) {
  const challenge = () => CHALLENGE_STEPS.has(props.step);

  return (
    <TransactionalPage titleId={TITLE_ID} lang={props.lang} bare>
      <AppLogo variant="production" animation="blink" class="join-card-logo" />
      <p class="join-card-eyebrow">{props.text.eyebrow}</p>
      <Switch>
        <Match when={props.step === "loading"}>
          <h1 id={TITLE_ID}>{props.text.pageTitle}</h1>
          <p class="join-card-copy" aria-live="polite">
            {props.text.loading}
          </p>
        </Match>
        <Match when={props.step === "done"}>
          <h1 id={TITLE_ID}>{props.text.doneTitle}</h1>
          <p class="join-card-copy">{props.text.doneBody}</p>
        </Match>
        <Match when={props.step === "expired"}>
          <h1 id={TITLE_ID}>{props.text.expiredTitle}</h1>
          <p class="join-card-error" role="alert">
            {props.text.expiredBody}
          </p>
        </Match>
        <Match when={props.step === "limit"}>
          <h1 id={TITLE_ID}>{props.text.limitTitle}</h1>
          <p class="join-card-error" role="alert">
            {props.text.limitBody}
          </p>
        </Match>
        <Match when={props.step === "unavailable"}>
          <h1 id={TITLE_ID}>{props.text.unavailableTitle}</h1>
          <p class="join-card-error" role="alert">
            {props.text.unavailableBody}
          </p>
        </Match>
        <Match when={challenge()}>
          <h1 id={TITLE_ID}>{props.text.pageTitle}</h1>
          <p class="join-card-copy">{props.text.intro}</p>
        </Match>
      </Switch>
      <div class="human-check-widget" ref={props.widgetRef} hidden={!challenge()} />
      <Show when={props.step === "failed"}>
        <p class="join-card-error" role="alert">
          {props.text.failed}
        </p>
      </Show>
      <Show when={props.step === "working"}>
        <p class="join-card-copy" aria-live="polite">
          {props.text.working}
        </p>
      </Show>
    </TransactionalPage>
  );
}

function embedStatus(text: HumanCheckText, step: HumanCheckStep): { message: string; alert: boolean } | null {
  if (step === "loading") return { message: text.loading, alert: false };
  if (step === "working") return { message: text.working, alert: false };
  if (step === "done") return { message: text.doneTitle, alert: false };
  if (step === "failed") return { message: text.failed, alert: true };
  if (step === "expired") return { message: text.expiredTitle, alert: true };
  if (step === "limit") return { message: text.limitBody, alert: true };
  if (step === "unavailable") return { message: `${text.unavailableTitle}. ${text.unavailableBody}`, alert: true };
  return null;
}

export function HumanCheckEmbedView(props: {
  lang: string;
  text: HumanCheckText;
  step: HumanCheckStep;
  widgetRef?: (element: HTMLDivElement) => void;
  rootRef?: (element: HTMLElement) => void;
}) {
  const status = () => embedStatus(props.text, props.step);

  return (
    <main class="human-check-embed" lang={props.lang} ref={props.rootRef}>
      <h1 class="sr-only">{props.text.pageTitle}</h1>
      <div class="human-check-widget" ref={props.widgetRef} hidden={!CHALLENGE_STEPS.has(props.step)} />
      <Show when={status()}>
        {(current) => (
          <p
            class={current().alert ? "human-check-embed-status is-alert" : "human-check-embed-status"}
            role={current().alert ? "alert" : "status"}
          >
            {current().message}
          </p>
        )}
      </Show>
    </main>
  );
}
