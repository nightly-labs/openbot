import { GOOGLE_APP_NAMES, type GoogleApp, type GoogleAppsStop } from "@openbot/contracts/google-apps-usage";
import { Button } from "@openbot/ui";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { CreditAmount } from "@openbot/ui/features/credits/CreditIcon";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { CreditsBuyButton } from "../credits/CreditsRailChip";
import type { CreditsHoldAgent } from "./CreditsHoldCard";
import { UiBlockCard } from "./ui-blocks/UiBlockCard";

const AMOUNT_MARK = "";

export type GoogleAppsStopPhase = "stopped" | "thanks";

export interface GoogleAppsStopCardProps {
  stop: GoogleAppsStop;
  app: GoogleApp;
  agent: CreditsHoldAgent | undefined;
  admin: boolean;
  phase: GoogleAppsStopPhase;
  freeCalls: number;
  limitCredits?: number | null | undefined;
  balance?: number | null | undefined;
  onClose: () => void;
  onBuy?: (() => void) | undefined;
  onRaiseLimit?: (() => void) | undefined;
  onTryAgain?: (() => void) | undefined;
}

function WithAmount(props: { text: string; credits: number }) {
  const parts = () => props.text.split(AMOUNT_MARK);
  return (
    <For each={parts()}>
      {(part, index) => (
        <>
          <Show when={index() > 0}>
            <CreditAmount credits={props.credits} class="credits-hold-amount" />
          </Show>
          {part}
        </>
      )}
    </For>
  );
}

function StoppedText(props: GoogleAppsStopCardProps) {
  const { t } = useText();
  const limit = () => (typeof props.limitCredits === "number" ? props.limitCredits : null);
  const balance = () => (typeof props.balance === "number" ? props.balance : null);
  return (
    <Show
      when={props.stop === "limit"}
      fallback={
        <>
          {t("chat.googleAppsStop.credits", { free: props.freeCalls })}
          <Show when={balance() !== null}>
            {" "}
            <WithAmount text={t("chat.googleAppsStop.balance", { amount: AMOUNT_MARK })} credits={balance() ?? 0} />
          </Show>
          <Show when={!props.admin}> {t("chat.googleAppsStop.creditsMember")}</Show>
        </>
      }
    >
      <Show when={limit() !== null} fallback={t("chat.googleAppsStop.limit")}>
        <WithAmount text={t("chat.googleAppsStop.limitAmount", { amount: AMOUNT_MARK })} credits={limit() ?? 0} />
      </Show>
      <Show when={!props.admin}> {t("chat.googleAppsStop.limitMember")}</Show>
    </Show>
  );
}

export function GoogleAppsStopCard(props: GoogleAppsStopCardProps) {
  const { t } = useText();
  const appName = () => GOOGLE_APP_NAMES[props.app];
  const thanked = () => props.phase === "thanks";
  const title = () => {
    if (thanked()) return t("chat.googleAppsStop.thanks");
    return props.stop === "limit"
      ? t("chat.googleAppsStop.limitTitle", { app: appName() })
      : t("chat.googleAppsStop.creditsTitle");
  };
  const subtitle = (): JSX.Element =>
    thanked() ? t("chat.googleAppsStop.ready", { app: appName() }) : <StoppedText {...props} />;
  const closeLabel = () => (props.admin && !thanked() ? t("chat.googleAppsStop.skip") : t("chat.googleAppsStop.ok"));
  const buy = () => (props.admin && props.stop === "credits" && !thanked() ? props.onBuy : undefined);
  const raiseLimit = () => (props.admin && props.stop === "limit" && !thanked() ? props.onRaiseLimit : undefined);
  const tryAgain = () => (thanked() ? props.onTryAgain : undefined);

  return (
    <UiBlockCard
      class="approval-card credits-hold-card"
      status="pending"
      icon={
        <AgentAvatar
          agent={props.agent}
          mood={thanked() ? "responded" : "working"}
          workingFaces
          transition="dissolve"
          motion="always"
          class="credits-hold-avatar"
        />
      }
      title={title()}
      subtitle={subtitle()}
      actions={
        <>
          <Button variant="secondary" size="sm" type="button" onClick={() => props.onClose()}>
            {closeLabel()}
          </Button>
          <Show when={buy()}>
            {(onBuy) => <CreditsBuyButton size="sm" label={t("app.rail.creditsBuy")} onBuy={() => onBuy()()} />}
          </Show>
          <Show when={raiseLimit()}>
            {(onRaise) => (
              <Button size="sm" type="button" onClick={() => onRaise()()}>
                {t("chat.googleAppsStop.raiseLimit")}
              </Button>
            )}
          </Show>
          <Show when={tryAgain()}>
            {(onTry) => (
              <Button size="sm" type="button" onClick={() => onTry()()}>
                {t("chat.googleAppsStop.tryAgain")}
              </Button>
            )}
          </Show>
        </>
      }
    />
  );
}
