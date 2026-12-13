import type { CreditMediaModel } from "@openbot/contracts/credit-media";
import { ArrowLeftRight, Button, CircleQuestionMark, Gift, Switch } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, createUniqueId, Show } from "solid-js";
import { createRailHoverCard, RailHoverCardPopover } from "../window/rail-hover-card";
import { CreditIcon } from "./CreditIcon";
import { CreditsExplainerDialog } from "./CreditsExplainerDialog";
import "./credits-rail.css";

const EXACT_CREDITS_LIMIT = 10_000;

export interface CreditsRailChipProps {
  balance: number;
  welcome?: number | null | undefined;
  current: boolean;
  agents?: boolean | undefined;
  onAgentsChange?: ((agents: boolean) => void) | undefined;
  ask?: boolean | undefined;
  onAskChange?: ((ask: boolean) => void) | undefined;
  walletName?: string | null | undefined;
  onMove?: (() => void) | undefined;
  onOpenPrices?: (() => void) | undefined;
  creditModels?: readonly CreditMediaModel[] | undefined;
  onBuy: () => void;
}

function GlowSpin() {
  return (
    <>
      <span class="credits-rail-spin credits-rail-spin-a" />
      <span class="credits-rail-spin credits-rail-spin-b" />
      <span class="credits-rail-spin credits-rail-spin-c" />
      <span class="credits-rail-spin credits-rail-spin-d" />
    </>
  );
}

export function CreditsBuyButton(props: { label: string; size?: "xs" | "sm" | undefined; onBuy: () => void }) {
  return (
    <Button type="button" size={props.size ?? "xs"} class="credits-rail-buy" onClick={props.onBuy}>
      <span class="credits-rail-buy-star" aria-hidden="true">
        <span class="credits-rail-star-haze">
          <span class="credits-rail-star-light">
            <GlowSpin />
          </span>
        </span>
        <span class="credits-rail-star-light" />
      </span>
      {props.label}
      <span class="credits-rail-glow" aria-hidden="true">
        <span class="credits-rail-glow-haze">
          <GlowSpin />
        </span>
        <span class="credits-rail-glow-ring">
          <GlowSpin />
        </span>
        <span class="credits-rail-glow-fill" />
      </span>
    </Button>
  );
}

function RailSwitch(props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const id = `credits-rail-switch-${createUniqueId()}`;
  return (
    <label for={id} class="credits-rail-row">
      <span class="credits-rail-row-label">{props.label}</span>
      <Switch id={id} class="credits-rail-switch" checked={props.checked} onChange={props.onChange} />
    </label>
  );
}

export function CreditsRailChip(props: CreditsRailChipProps) {
  const { t, format } = useText();
  const card = createRailHoverCard();
  const exact = (credits: number) => format.number(credits, { maximumFractionDigits: 2 });
  const short = (credits: number) =>
    credits < EXACT_CREDITS_LIMIT
      ? format.number(credits, { maximumFractionDigits: 0, roundingMode: "trunc" })
      : format.number(credits, { notation: "compact", maximumFractionDigits: 1, roundingMode: "trunc" });
  const agentsOff = () => props.agents === false;
  const label = () => {
    const values = { count: props.balance, amount: exact(props.balance) };
    return agentsOff() ? t("app.rail.creditsBalanceAgentsOff", values) : t("app.rail.creditsBalance", values);
  };
  const buy = () => {
    card.close();
    props.onBuy();
  };
  const move = (onMove: () => void) => {
    card.close();
    onMove();
  };
  const [explaining, setExplaining] = createSignal(false);
  const explain = () => {
    card.close();
    setExplaining(true);
  };
  return (
    <>
      <Button
        ref={card.setAnchor}
        variant="ghost"
        type="button"
        class="window-rail-button credits-rail-chip"
        aria-label={label()}
        aria-haspopup="dialog"
        aria-expanded={card.open() ? "true" : "false"}
        aria-current={props.current ? "page" : undefined}
        data-agents={agentsOff() ? "off" : "on"}
        data-empty={props.balance <= 0 ? "" : undefined}
        data-open={card.open() ? "" : undefined}
        onPointerEnter={card.enter}
        onPointerLeave={card.leave}
        onClick={card.press}
      >
        <span class="credits-rail-tile">
          <CreditIcon class="credits-rail-star" />
        </span>
        <span class="credits-rail-count" aria-hidden="true">
          {short(props.balance)}
        </span>
      </Button>
      <RailHoverCardPopover
        card={card}
        class="credits-rail-card"
        title={props.walletName ?? t("billing.credits.yours")}
      >
        <div class="credits-rail-body" data-agents={agentsOff() ? "off" : "on"}>
          <div class="credits-rail-head">
            <span class="credits-rail-head-icon" aria-hidden="true">
              <CreditIcon class="credits-rail-head-star" />
            </span>
            <span class="credits-rail-amount">
              <span class="credits-rail-number">{exact(props.balance)}</span>
              <span class="credits-rail-unit">{t("billing.credits.unit")}</span>
            </span>
            <CreditsBuyButton label={t("app.rail.creditsBuy")} onBuy={buy} />
          </div>
          <Show when={props.welcome}>
            {(welcome) => (
              <p class="credits-rail-welcome">
                <Gift aria-hidden="true" />
                {t("billing.credits.welcomeIncluded", { amount: exact(welcome()) })}
              </p>
            )}
          </Show>
          <div class="credits-rail-rows">
            <Show when={props.agents !== undefined && props.onAgentsChange}>
              {(onAgentsChange) => (
                <RailSwitch
                  label={t("app.rail.creditsAgents")}
                  checked={!agentsOff()}
                  onChange={(agents) => onAgentsChange()(agents)}
                />
              )}
            </Show>
            <Show when={props.ask !== undefined && props.onAskChange}>
              {(onAskChange) => (
                <RailSwitch
                  label={t("app.rail.creditsAsk")}
                  checked={props.ask === true}
                  onChange={(ask) => onAskChange()(ask)}
                />
              )}
            </Show>
            <Show when={props.onMove}>
              {(onMove) => (
                <Button
                  type="button"
                  variant="ghost"
                  class="credits-rail-row credits-rail-move"
                  onClick={() => move(onMove())}
                >
                  <span class="credits-rail-row-label">{t("billing.credits.moveTitle")}</span>
                  <ArrowLeftRight class="credits-rail-move-icon" aria-hidden="true" />
                </Button>
              )}
            </Show>
            <Button type="button" variant="ghost" class="credits-rail-row credits-rail-move" onClick={explain}>
              <span class="credits-rail-row-label">{t("billing.credits.explainer.title")}</span>
              <CircleQuestionMark class="credits-rail-move-icon" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </RailHoverCardPopover>
      <CreditsExplainerDialog
        open={explaining()}
        onOpenChange={setExplaining}
        onOpenPrices={props.onOpenPrices}
        models={props.creditModels}
      />
    </>
  );
}
