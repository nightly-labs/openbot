import { Button, CircleX } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { For, Show } from "solid-js";

export type AppSignInResult = "denied" | "blocked" | "expired";

export const APP_SIGN_IN_NUMBER = ".ext-app-signin-digits";

export interface OtherSignInWays {
  onWeb: () => void;
  onEmailCode: () => void;
}

const RESULT_KEYS = {
  denied: { title: "extension.signIn.deniedTitle", body: "extension.signIn.deniedBody" },
  blocked: { title: "extension.signIn.blockedTitle", body: "extension.signIn.blockedBody" },
  expired: { title: "extension.signIn.expiredTitle", body: "extension.signIn.expiredBody" },
} as const;

function EmailChip(props: { email: string }) {
  const initial = () => ([...props.email][0] ?? "").toUpperCase();
  return (
    <span class="ext-app-signin-account">
      <span class="ext-app-signin-avatar" aria-hidden="true">
        {initial()}
      </span>
      <span dir="auto">{props.email}</span>
    </span>
  );
}

function OtherWays(props: { ways: OtherSignInWays }) {
  const { t } = useText();
  return (
    <>
      <p class="ext-app-signin-text ext-app-signin-hint">{t("extension.signIn.appHint")}</p>
      <Button variant="outline" type="button" onClick={() => props.ways.onWeb()}>
        {t("extension.signIn.withWeb")}
      </Button>
      <Button variant="ghost" type="button" onClick={() => props.ways.onEmailCode()}>
        {t("extension.signIn.withCode")}
      </Button>
    </>
  );
}

export function AppSignInWaiting(props: {
  email: string;
  number: number;
  ways: OtherSignInWays;
  onCancel: () => void;
}) {
  const { t } = useText();
  return (
    <div class="ext-app-signin-card">
      <EmailChip email={props.email} />
      <h1 class="ext-app-signin-title">{t("extension.signIn.approveTitle")}</h1>
      <p class="ext-app-signin-text">{t("extension.signIn.approveBody")}</p>
      <output class="ext-app-signin-digits" aria-label={t("extension.signIn.number", { value: props.number })}>
        <For each={[...String(props.number)]}>{(digit) => <span aria-hidden="true">{digit}</span>}</For>
      </output>
      <OtherWays ways={props.ways} />
      <Button variant="ghost" type="button" onClick={() => props.onCancel()}>
        {t("common.cancel")}
      </Button>
    </div>
  );
}

export function AppSignInFailed(props: { result: AppSignInResult; ways: OtherSignInWays; onRetry: () => void }) {
  const { t } = useText();
  const keys = () => RESULT_KEYS[props.result];
  return (
    <div class="ext-app-signin-card" role="status">
      <span class="ext-app-signin-result" aria-hidden="true">
        <CircleX />
      </span>
      <h1 class="ext-app-signin-title">{t(keys().title)}</h1>
      <p class="ext-app-signin-text">{t(keys().body)}</p>
      <Button variant="outline" type="button" onClick={() => props.onRetry()}>
        {t("common.tryAgain")}
      </Button>
      <Show when={props.result === "expired"}>
        <OtherWays ways={props.ways} />
      </Show>
    </div>
  );
}
