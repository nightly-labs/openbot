import type { CreditMediaModel } from "@openbot/contracts/credit-media";
import type { CreditTransferDirection } from "@openbot/contracts/credits";
import { mediaApprovalCreditsOfText } from "@openbot/contracts/ipc";
import {
  ArrowLeftRight,
  Button,
  ChevronDown,
  ChevronRight,
  CircleQuestionMark,
  Gift,
  Input,
  Switch,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, createUniqueId, onSettled, Show, untrack } from "solid-js";
import { createRailHoverCard, RailHoverCardPopover } from "../window/rail-hover-card";
import { CreditBalancePreview, CreditBalancesDialog, createCreditBalances } from "./CreditBalances";
import { CreditIcon } from "./CreditIcon";
import { CreditsExplainerDialog } from "./CreditsExplainerDialog";
import type { CreditsRailMenu } from "./credits-store";
import "./credits-rail.css";

const FRACTIONAL_CREDITS_LIMIT = 1_000;
const COMPACT_CREDITS_LIMIT = 10_000;

export interface CreditsRailChipProps {
  wallet: CreditsRailMenu;
  current: boolean;
  agents?: boolean | undefined;
  onAgentsChange?: ((agents: boolean) => void) | undefined;
  limit?: number | undefined;
  onLimitChange?: ((credits: number) => void) | undefined;
  ask?: boolean | undefined;
  onAskChange?: ((ask: boolean) => void) | undefined;
  onMove?: ((direction: CreditTransferDirection) => void) | undefined;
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

function RailLimit(props: { credits: number; onChange: (credits: number) => void }) {
  const { t } = useText();
  const labelId = `credits-rail-limit-${createUniqueId()}`;
  const [draft, setDraft] = createSignal<string | null>(null);
  const shown = () => draft() ?? String(props.credits);
  const invalid = () => mediaApprovalCreditsOfText(shown()) === null;
  const commit = () => {
    const credits = mediaApprovalCreditsOfText(shown());
    setDraft(null);
    if (credits !== null && credits !== props.credits) props.onChange(credits);
  };
  return (
    <div class="credits-rail-row credits-rail-limit-row">
      <span id={labelId} class="credits-rail-row-label">
        {t("server.settings.mediaApprovalCredits")}
      </span>
      <Input
        size="sm"
        type="text"
        inputmode="numeric"
        class="credits-rail-limit"
        aria-labelledby={labelId}
        invalid={invalid()}
        value={shown()}
        onValueChange={setDraft}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Escape") setDraft(null);
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      <span class="credits-rail-limit-unit">{t("server.settings.mediaApprovalCreditsUnit")}</span>
    </div>
  );
}

export function CreditsRailChip(props: CreditsRailChipProps) {
  const { t, format } = useText();
  const card = createRailHoverCard();
  const balances = createCreditBalances(
    () => props.wallet,
    () => props.onMove,
  );
  const [showAll, setShowAll] = createSignal(false);
  const [settingsOpen, setSettingsOpen] = createSignal(false);
  const expanded = () => (card.open() ? "true" : "false");
  const settingsExpanded = () => (settingsOpen() ? "true" : "false");
  const primary = () => props.wallet.primary;
  const scope = () => (primary().serverId === null ? t("billing.credits.yours") : t("app.rail.creditsCurrent"));
  const name = () => (primary().name ? [scope(), primary().name].join(" · ") : scope());
  const hasOthers = () => Boolean(balances().secondary) || balances().servers.length > 0;
  const showBalances = () => hasOthers() || (balances().showAll && primary().balance > 0);
  const singleBalance = () => primary().serverId === null && !hasOthers();
  const hasSettings = () =>
    (props.agents !== undefined && props.onAgentsChange) ||
    (props.limit !== undefined && props.onLimitChange) ||
    (props.ask !== undefined && props.onAskChange) ||
    (singleBalance() && balances().move);
  const zeroHere = () => primary().balance === 0 && hasOthers();
  createEffect(card.open, (open) => {
    if (open) untrack(() => props.wallet.onRefresh());
    else setSettingsOpen(false);
  });
  const exact = (credits: number) => format.number(credits, { maximumFractionDigits: 2 });
  const short = () => {
    const credits = primary().balance;
    if (zeroHere()) return t("app.rail.creditsHere", { amount: exact(credits) });
    if (credits < FRACTIONAL_CREDITS_LIMIT) return exact(credits);
    if (credits < COMPACT_CREDITS_LIMIT)
      return format.number(credits, { maximumFractionDigits: 0, roundingMode: "trunc" });
    return format.number(credits, { notation: "compact", maximumFractionDigits: 1, roundingMode: "trunc" });
  };
  const agentsOff = () => props.agents === false;
  const limit = () => props.limit ?? 0;
  const label = () => {
    if (zeroHere() && !agentsOff()) return [t("app.rail.credits"), short()].join(" · ");
    const values = { count: primary().balance, amount: exact(primary().balance) };
    if (!agentsOff()) return t("app.rail.creditsBalance", values);
    const disabled = t("app.rail.creditsBalanceAgentsOff", values);
    return zeroHere() ? [short(), disabled].join(" · ") : disabled;
  };
  const description = () => {
    const first = balances().secondary ?? balances().servers[0];
    if (!zeroHere() || !first) return name();
    const amount = t("billing.credits.amount", { count: first.balance, amount: exact(first.balance) });
    return [name(), first.name, amount].join(" · ");
  };
  const run = (action: () => void) => {
    card.close();
    setShowAll(false);
    action();
  };
  const closeBalances = () => {
    setShowAll(false);
    onSettled(() => {
      card.anchor()?.focus({ preventScroll: true });
    });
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
        aria-description={description()}
        aria-haspopup="dialog"
        aria-expanded={expanded()}
        aria-current={props.current ? "page" : undefined}
        data-agents={agentsOff() ? "off" : "on"}
        data-empty={primary().balance <= 0 ? "" : undefined}
        data-open={card.open() ? "" : undefined}
        onPointerEnter={card.enter}
        onPointerLeave={card.leave}
        onClick={card.press}
      >
        <span class="credits-rail-tile">
          <CreditIcon class="credits-rail-star" />
        </span>
        <span
          class="credits-rail-count"
          data-elsewhere={zeroHere() ? "" : undefined}
          data-compact={short().length > 4 ? "" : undefined}
          aria-hidden="true"
        >
          {short()}
        </span>
      </Button>
      <RailHoverCardPopover card={card} class="credits-rail-card" title={name()}>
        <div class="credits-rail-body" data-agents={agentsOff() ? "off" : "on"}>
          <Show when={!singleBalance()}>
            <div class="credits-rail-wallet" title={name()} aria-hidden="true">
              <span>{scope()}</span>
              <Show when={primary().name}>{(server) => <bdi>{server()}</bdi>}</Show>
            </div>
          </Show>
          <div class="credits-rail-head">
            <span class="credits-rail-head-icon" aria-hidden="true">
              <CreditIcon class="credits-rail-head-star" />
            </span>
            <span class="credits-rail-amount">
              <span class="credits-rail-number">{exact(primary().balance)}</span>
              <span class="credits-rail-unit">{t("billing.credits.unit")}</span>
            </span>
            <CreditsBuyButton label={t("app.rail.creditsBuy")} onBuy={() => run(props.onBuy)} />
          </div>
          <Show when={props.wallet.welcome}>
            {(welcome) => (
              <p class="credits-rail-welcome">
                <Gift aria-hidden="true" />
                {t("billing.credits.welcomeIncluded", { amount: exact(welcome()) })}
              </p>
            )}
          </Show>
          <Show when={showBalances()}>
            <CreditBalancePreview
              secondary={balances().secondary}
              balances={balances().servers}
              showAll={balances().showAll}
              onAction={run}
              onShowAll={() => {
                card.close();
                setShowAll(true);
              }}
            />
          </Show>
          <div class="credits-rail-rows">
            <Show when={hasSettings()}>
              <Button
                type="button"
                variant="ghost"
                class="credits-rail-row credits-rail-move"
                aria-expanded={settingsExpanded()}
                onClick={() => setSettingsOpen((open) => !open)}
              >
                <span class="credits-rail-row-label">{t("app.rail.creditsSettings")}</span>
                <Show
                  when={settingsOpen()}
                  fallback={<ChevronRight class="credits-rail-move-icon" aria-hidden="true" />}
                >
                  <ChevronDown class="credits-rail-move-icon" aria-hidden="true" />
                </Show>
              </Button>
              <Show when={settingsOpen()}>
                <Show when={props.agents !== undefined && props.onAgentsChange}>
                  {(onAgentsChange) => (
                    <RailSwitch
                      label={t("app.rail.creditsAgents")}
                      checked={!agentsOff()}
                      onChange={(agents) => onAgentsChange()(agents)}
                    />
                  )}
                </Show>
                <Show when={!agentsOff() && props.limit !== undefined && props.onLimitChange}>
                  {(onLimitChange) => <RailLimit credits={limit()} onChange={(credits) => onLimitChange()(credits)} />}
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
              </Show>
            </Show>
            <Show when={(!singleBalance() || settingsOpen()) && balances().move}>
              {(onMove) => (
                <Button
                  type="button"
                  variant="ghost"
                  class="credits-rail-row credits-rail-move"
                  aria-haspopup="dialog"
                  onClick={() => run(onMove())}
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
      <Show when={showAll()}>
        <CreditBalancesDialog balances={balances().all} onAction={run} onClose={closeBalances} />
      </Show>
      <CreditsExplainerDialog
        open={explaining()}
        onOpenChange={setExplaining}
        onOpenPrices={props.onOpenPrices}
        models={props.creditModels}
      />
    </>
  );
}
