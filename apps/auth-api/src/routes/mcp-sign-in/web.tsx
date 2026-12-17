import { AppLogo } from "@openbot/brand";
import {
  decodeWebMcpSignInReceipt,
  mcpSignInReturnQuery,
  WEB_MCP_SIGN_IN_CHANNEL,
  webMcpSignInReturn,
} from "@openbot/contracts/mcp-sign-in-return";
import { createFileRoute } from "@tanstack/solid-router";
import { createSignal, Match, onCleanup, onSettled, Switch } from "solid-js";
import { type McpSignInReturnText, mcpSignInReturnText } from "../../components/transactional/page-text";
import { TransactionalPage } from "../../components/transactional/TransactionalPage";
import { loadPageText } from "../../lib/page-text";

const RECEIPT_TIMEOUT_MS = 3_000;
const COPIED_FOR_MS = 2_000;
const TITLE_ID = "mcp-sign-in-return-title";

type ReturnPhase = { kind: "sending" } | { kind: "sent" } | { kind: "paste"; address: string } | { kind: "invalid" };

export const Route = createFileRoute("/mcp-sign-in/web")({
  loader: ({ context }) => loadPageText(context.locale, mcpSignInReturnText),
  head: ({ loaderData }) => ({
    meta: [
      ...(loaderData ? [{ title: loaderData.text.title }] : []),
      { name: "robots", content: "noindex, nofollow, noarchive" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  headers: () => ({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
  }),
  component: McpSignInWebReturn,
});

function handOffToWebClient(query: string): Promise<boolean> {
  const message = webMcpSignInReturn(query);
  if (!message || typeof BroadcastChannel === "undefined") return Promise.resolve(false);
  const channel = new BroadcastChannel(WEB_MCP_SIGN_IN_CHANNEL);
  return new Promise<boolean>((resolve) => {
    const done = (received: boolean) => {
      clearTimeout(timer);
      channel.close();
      resolve(received);
    };
    const timer = setTimeout(() => done(false), RECEIPT_TIMEOUT_MS);
    channel.onmessage = (event) => {
      if (decodeWebMcpSignInReceipt(event.data) === message.state) done(true);
    };
    channel.postMessage(message);
  });
}

function McpSignInWebReturn() {
  const page = Route.useLoaderData();
  const [phase, setPhase] = createSignal<ReturnPhase>({ kind: "sending" });
  onSettled(() => {
    const address = window.location.href;
    const query = mcpSignInReturnQuery(address);
    window.history.replaceState(null, "", window.location.pathname);
    if (!query) {
      setPhase({ kind: "invalid" });
      return;
    }
    void handOffToWebClient(query).then((received) =>
      setPhase(received ? { kind: "sent" } : { kind: "paste", address }),
    );
  });
  return (
    <TransactionalPage titleId={TITLE_ID} lang={page().lang}>
      <AppLogo variant="production" animation="blink" class="join-card-logo" />
      <McpSignInReturnView phase={phase()} text={page().text} />
    </TransactionalPage>
  );
}

function McpSignInReturnView(props: { phase: ReturnPhase; text: McpSignInReturnText }) {
  return (
    <Switch>
      <Match when={props.phase.kind === "sending"}>
        <h1 id={TITLE_ID}>{props.text.title}</h1>
        <p class="join-card-copy" aria-live="polite">
          {props.text.sending}
        </p>
      </Match>
      <Match when={props.phase.kind === "sent"}>
        <h1 id={TITLE_ID}>{props.text.title}</h1>
        <p class="join-card-copy" aria-live="polite">
          {props.text.sent}
        </p>
      </Match>
      <Match when={props.phase.kind === "paste" && props.phase}>
        {(paste) => (
          <>
            <h1 id={TITLE_ID}>{props.text.pasteTitle}</h1>
            <p class="join-card-copy">{props.text.pasteBody}</p>
            <p class="mcp-return-address">{paste().address}</p>
            <div class="join-card-actions join-card-actions-single">
              <CopyAddressButton address={paste().address} text={props.text} />
            </div>
          </>
        )}
      </Match>
      <Match when={props.phase.kind === "invalid"}>
        <h1 id={TITLE_ID}>{props.text.failedTitle}</h1>
        <p class="join-card-error" role="alert">
          {props.text.invalid}
        </p>
      </Match>
    </Switch>
  );
}

function CopyAddressButton(props: { address: string; text: McpSignInReturnText }) {
  const [copied, setCopied] = createSignal(false);
  let reset: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(reset));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.address);
    } catch {
      return;
    }
    setCopied(true);
    clearTimeout(reset);
    reset = setTimeout(() => setCopied(false), COPIED_FOR_MS);
  };
  return (
    <button type="button" class="landing-button landing-button-primary landing-button-lg" onClick={copy}>
      <span aria-live="polite">{copied() ? props.text.copied : props.text.copy}</span>
    </button>
  );
}
