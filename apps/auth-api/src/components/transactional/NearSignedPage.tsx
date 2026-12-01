import { AppLogo } from "@openbot/brand";
import { createSignal, Match, onSettled, Switch } from "solid-js";
import { handOffNearSignature } from "../landing/web-near-signature-handoff";
import type { NearSignedText } from "./page-text";
import { TransactionalPage } from "./TransactionalPage";

export type NearSignedState = "sending" | "received" | "unknown";

const TITLE_ID = "near-signed-title";

export function NearSignedPage(props: { lang: string; text: NearSignedText }) {
  const [state, setState] = createSignal<NearSignedState>("sending");
  onSettled(() => {
    const page = new URL(window.location.href);
    const fragment = new URLSearchParams(page.hash.slice(1));
    window.history.replaceState(null, "", page.pathname);
    void handOffNearSignature(fragment).then((received) => setState(received ? "received" : "unknown"));
  });
  return <NearSignedView lang={props.lang} text={props.text} state={state()} />;
}

export function NearSignedView(props: { lang: string; text: NearSignedText; state: NearSignedState }) {
  return (
    <TransactionalPage titleId={TITLE_ID} lang={props.lang} bare>
      <AppLogo variant="production" animation="blink" class="join-card-logo" />
      <p class="join-card-eyebrow">{props.text.eyebrow}</p>
      <Switch>
        <Match when={props.state === "sending"}>
          <h1 id={TITLE_ID}>{props.text.pageTitle}</h1>
          <p class="join-card-copy" aria-live="polite">
            {props.text.sending}
          </p>
        </Match>
        <Match when={props.state === "received"}>
          <h1 id={TITLE_ID}>{props.text.receivedTitle}</h1>
          <p class="join-card-copy">{props.text.receivedBody}</p>
        </Match>
        <Match when={props.state === "unknown"}>
          <h1 id={TITLE_ID}>{props.text.unknownTitle}</h1>
          <p class="join-card-error" role="alert">
            {props.text.unknownBody}
          </p>
        </Match>
      </Switch>
    </TransactionalPage>
  );
}
