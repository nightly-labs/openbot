import type { CreditTransferDirection } from "@openbot/contracts/credits";
import { Button, ChevronRight, Dialog, IconButton, Input, X } from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { matchByName } from "../../components/name-match";
import { CreditAmount } from "./CreditIcon";
import { CREDIT_ROLE_LABEL, type CreditTarget, CreditTargetLogo, creditTargets } from "./CreditTargetSelect";
import { type CreditsRailMenu, creditMoveDirection, movablePersonalCredits } from "./credits-store";

const PREVIEW_LIMIT = 3;

interface Balance extends CreditTarget {
  current: boolean;
  action: (() => void) | undefined;
  movableOnly?: boolean;
}

export function createCreditBalances(
  wallet: () => CreditsRailMenu,
  onMove: () => ((direction: CreditTransferDirection) => void) | undefined,
) {
  const { t } = useText();
  return createMemo(() => {
    const menu = wallet();
    const direction = menu.movable && creditMoveDirection(menu.credits, menu.movable);
    const open = onMove();
    const move = direction && open ? () => open(direction) : undefined;
    const moveFrom = direction === "to_personal" ? menu.serverId : null;
    const all: Balance[] = creditTargets(menu.credits, t("billing.credits.yours")).map((target) => ({
      ...target,
      current: target.serverId === menu.serverId,
      action: target.serverId === moveFrom ? move : target.serverId ? menu.switches.get(target.serverId) : undefined,
    }));
    all.sort((a, b) => {
      if (a.serverId === b.serverId) return 0;
      if (a.serverId === null) return -1;
      if (b.serverId === null) return 1;
      return b.balance - a.balance;
    });
    const other = all.find(
      (target) => target.serverId !== menu.primary.serverId && (target.current || target.serverId === null),
    );
    const movableOnly = other?.serverId === null && Boolean(menu.welcome);
    const amount = movableOnly ? movablePersonalCredits(menu.credits) : other?.balance;
    const secondary = other && amount ? { ...other, balance: amount, movableOnly, action: move } : undefined;
    const funded = all.filter((target) => target.serverId !== null && !target.current && target.balance > 0);
    const servers = funded.slice(0, secondary ? PREVIEW_LIMIT - 1 : PREVIEW_LIMIT);
    return {
      all,
      secondary,
      servers,
      showAll: funded.length > servers.length || menu.credits.servers.length > PREVIEW_LIMIT,
      move: secondary ? undefined : move,
    };
  });
}

interface BalanceListProps {
  balances: readonly Balance[];
  onAction: (action: () => void) => void;
}

function BalanceRow(props: { balance: Balance; compact?: boolean; onAction: BalanceListProps["onAction"] }) {
  const { t } = useText();
  const transfer = () => props.balance.serverId === null || props.balance.current;
  const popup = () => (transfer() ? "dialog" : undefined);
  const detail = () => {
    if (props.balance.movableOnly) return t("app.rail.creditsMovable");
    const role = props.balance.role;
    if (props.compact || !role) return undefined;
    return props.balance.current ? t("app.rail.creditsCurrent") : t(CREDIT_ROLE_LABEL[role]);
  };
  const label = () =>
    transfer() ? t("billing.credits.moveTitle") : t("app.rail.creditsSwitchTo", { name: props.balance.name });
  return (
    <li class="credit-balances-row" data-current={props.balance.current && !props.compact ? "" : undefined}>
      <CreditTargetLogo target={props.balance} />
      <span class="credit-balances-copy">
        <span class="credit-balances-label" title={props.balance.name}>
          <bdi>{props.balance.name}</bdi>
        </span>
        <Show when={detail()}>{(text) => <span class="credit-balances-role">{text()}</span>}</Show>
      </span>
      <CreditAmount credits={props.balance.balance} />
      <Show when={props.balance.action}>
        {(action) => (
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-label={label()}
            aria-haspopup={popup()}
            onClick={() => props.onAction(action())}
          >
            {transfer() ? t("billing.credits.moveTitle") : t("app.rail.creditsSwitch")}
          </Button>
        )}
      </Show>
    </li>
  );
}

export function CreditBalancePreview(
  props: BalanceListProps & { secondary: Balance | undefined; showAll: boolean; onShowAll: () => void },
) {
  const { t } = useText();
  return (
    <div class="credit-balances-panel">
      <Show when={props.secondary}>
        {(balance) => (
          <ul class="credit-balances-list" aria-label={t("app.rail.creditsBalances")}>
            <BalanceRow balance={balance()} compact onAction={props.onAction} />
          </ul>
        )}
      </Show>
      <Show when={props.balances.length > 0}>
        <div class="credit-balances-heading" aria-hidden="true">
          {t("billing.otherServers")}
        </div>
        <ul class="credit-balances-list" aria-label={t("billing.otherServers")}>
          <For each={props.balances} keyed={(target) => target.serverId}>
            {(target) => <BalanceRow balance={target()} compact onAction={props.onAction} />}
          </For>
        </ul>
      </Show>
      <Show when={props.showAll}>
        <Button
          type="button"
          variant="ghost"
          class="credits-rail-row credit-balances-all"
          aria-haspopup="dialog"
          onClick={props.onShowAll}
        >
          <span class="credits-rail-row-label">{t("app.rail.creditsViewAll")}</span>
          <ChevronRight aria-hidden="true" />
        </Button>
      </Show>
    </div>
  );
}

export function CreditBalancesDialog(props: BalanceListProps & { onClose: () => void }) {
  const { t } = useText();
  const [query, setQuery] = createSignal("");
  const shown = createMemo(() => matchByName(props.balances, (target) => target.name, query()));
  const fades = createScrollFades();
  onCleanup(fades.stop);
  let search: HTMLInputElement | undefined;
  let list: HTMLUListElement | undefined;
  return (
    <Dialog.Root open onOpenChange={(open) => !open && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay>
          <Dialog.Content
            as="section"
            class="hosted-upsell-modal credit-balances-dialog"
            onOpenAutoFocus={(event) => {
              if (!search) return;
              event.preventDefault();
              search.focus({ preventScroll: true });
            }}
          >
            <header class="credit-move-header">
              <Dialog.Title as="h2" class="hosted-upsell-modal-title">
                {t("app.rail.creditsBalances")}
              </Dialog.Title>
              <IconButton label={t("common.close")} variant="ghost" onClick={props.onClose}>
                <X />
              </IconButton>
            </header>
            <Input
              ref={(element) => {
                search = element;
              }}
              type="search"
              aria-label={t("app.rail.creditsSearch")}
              placeholder={t("app.rail.creditsSearch")}
              value={query()}
              onValueChange={(next) => {
                setQuery(next);
                if (list) list.scrollTop = 0;
                fades.remeasure();
              }}
            />
            <ul
              class={["credit-balances-list", fades.classes()]}
              aria-label={t("app.rail.creditsBalances")}
              ref={(element) => {
                list = element;
                fades.bind(element);
              }}
              onScroll={fades.measure}
            >
              <For
                each={shown()}
                keyed={(target) => target.serverId}
                fallback={
                  <li class="credit-balances-no-match">
                    <span role="status">{t("billing.credits.noTarget", { query: query().trim() })}</span>
                  </li>
                }
              >
                {(target) => <BalanceRow balance={target()} onAction={props.onAction} />}
              </For>
            </ul>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
