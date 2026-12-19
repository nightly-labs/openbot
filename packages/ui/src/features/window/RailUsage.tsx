import { ProviderLogo } from "@openbot/brand";
import { agentProviderName, poolsProviderAccounts } from "@openbot/contracts/ipc";
import { planLimitWindowKind, usagePaceRemainingPercent } from "@openbot/team-client/plan-limits";
import { Button, ChartArea, Layers, RefreshCw, toast } from "@openbot/ui";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { useText } from "../../text";
import { AccountUsageBar, AccountUsagePaceToggle, AccountUsageWindowList } from "../account/AccountUsageDetails";
import {
  type AccountUsagePaceChoice,
  type AccountUsageProviderRow,
  type AccountUsageWindowRow,
  accountUsageRowKey,
  accountUsageRowLabel,
  accountUsageWindowSpoken,
  formatUsageResetIn,
} from "../account/account-usage-view";
import { createRailHoverCard, RailHoverCardPopover } from "./rail-hover-card";

type Row = AccountUsageProviderRow;
type Pace = AccountUsagePaceChoice | undefined;

interface ProviderUsage {
  provider: Row["provider"];
  rows: Row[];
  reading: Row;
}

function order(a: Row, b: Row) {
  return (
    Number(b.pool === "active") - Number(a.pool === "active") ||
    Number(a.pool === "excluded") - Number(b.pool === "excluded") ||
    (a.remainingPercent ?? 101) - (b.remainingPercent ?? 101)
  );
}

export function usageRingLayout(rows: readonly Row[], slots: number) {
  const providers = new Set(
    rows.filter((row) => row.reportsUsage && (row.windows.length || row.readFailed)).map((row) => row.provider),
  );
  const reported = rows.filter(
    (row) => providers.has(row.provider) && (row.windows.length || row.readFailed || row.accountName),
  );
  const groups = new Map<Row["provider"], Row[]>();
  for (const row of reported) {
    const owner =
      row.sharedQuotaWith &&
      reported.find((other) => other.provider === row.sharedQuotaWith && other.accountId === null);
    const provider = owner?.provider ?? row.provider;
    const group = groups.get(provider);
    if (group) group.push(row);
    else groups.set(provider, [row]);
  }
  const rings: ProviderUsage[] = [];
  for (const [provider, accounts] of groups) {
    accounts.sort(order);
    const first = accounts.find((row) => row.provider === provider);
    if (!first) continue;
    const eligible = accounts.filter(
      (row) => row.provider === provider && row.pool !== "excluded" && row.remainingPercent !== null,
    );
    const selected = first.pool === "active" ? first : (eligible.at(-1) ?? first);
    const reading = accounts.reduce(
      (lowest, row) =>
        row.provider !== provider && (row.remainingPercent ?? 101) < (lowest.remainingPercent ?? 101) ? row : lowest,
      selected,
    );
    rings.push({ provider, rows: accounts, reading });
  }
  if (rings.length <= slots) return { shown: rings, more: [] };
  const kept = new Set(
    [...rings]
      .sort((a, b) => (a.reading.remainingPercent ?? 100) - (b.reading.remainingPercent ?? 100))
      .slice(0, slots - 1),
  );
  return { shown: rings.filter((ring) => kept.has(ring)), more: rings.filter((ring) => !kept.has(ring)) };
}

const RING = { center: 17, radius: 15, stroke: 2.25, spacing: 4.5, tick: 2 };

function UsageRing(props: { group: ProviderUsage; pace: Pace; now: number }) {
  const row = () => props.group.reading;
  const rings = () => [...row().ringWindows].reverse().slice(0, 2);
  const paceShown = () => props.pace?.shown.includes(accountUsageRowKey(row())) === true;
  return (
    <>
      <svg class="window-rail-usage-ring" viewBox="0 0 34 34" fill="none" aria-hidden="true">
        <Show
          when={rings().length}
          fallback={
            <circle
              class="window-rail-usage-track"
              cx={RING.center}
              cy={RING.center}
              r={RING.radius}
              stroke-width={RING.stroke}
              pathLength="100"
              stroke-dasharray="4 6"
            />
          }
        >
          <For each={rings()} keyed={false}>
            {(reading, index) => {
              const radius = () => RING.radius - index * RING.spacing;
              const pace = () =>
                paceShown() ? usagePaceRemainingPercent(reading().durationMins, reading().resetsAt, props.now) : null;
              return (
                <g>
                  <circle
                    class="window-rail-usage-track"
                    cx={RING.center}
                    cy={RING.center}
                    r={radius()}
                    stroke-width={RING.stroke}
                  />
                  <Show when={reading().remainingPercent > 0}>
                    <circle
                      class="window-rail-usage-arc"
                      data-usage-tone={reading().tone}
                      cx={RING.center}
                      cy={RING.center}
                      r={radius()}
                      stroke-width={RING.stroke}
                      stroke-linecap="round"
                      pathLength="100"
                      stroke-dasharray={`${reading().remainingPercent} 100`}
                    />
                  </Show>
                  <Show when={pace()}>
                    {(value) => (
                      <line
                        class="window-rail-usage-pace"
                        x1={RING.center + radius() - RING.tick}
                        x2={RING.center + radius() + RING.tick}
                        y1={RING.center}
                        y2={RING.center}
                        stroke-width="1.5"
                        stroke-linecap="round"
                        transform={`rotate(${value() * 3.6} ${RING.center} ${RING.center})`}
                      />
                    )}
                  </Show>
                </g>
              );
            }}
          </For>
        </Show>
      </svg>
      <ProviderLogo
        provider={props.group.provider}
        class={rings().length > 1 ? "window-rail-usage-logo window-rail-usage-logo-inner" : "window-rail-usage-logo"}
      />
    </>
  );
}

function windowLabel(reading: AccountUsageWindowRow, session: string) {
  return planLimitWindowKind(reading.durationMins).kind === "fiveHour" && !reading.group ? session : reading.label;
}

function UsageMeters(props: { row: Row; now: number; pace: Pace }) {
  const text = useText();
  const { t } = text;
  return (
    <div class="usage-rail-meters">
      <For each={props.row.windows}>
        {(reading) => (
          <div class="usage-rail-meter" data-usage-tone={reading.tone}>
            <div class="usage-rail-figure">
              <Show
                when={reading.limitReached}
                fallback={
                  <>
                    <strong>{text.format.percent(reading.remainingPercent / 100)}</strong>
                    <span>
                      {t("account.usage.windowLeft", { window: windowLabel(reading, t("account.usage.session")) })}
                    </span>
                  </>
                }
              >
                <strong>{t("account.usage.limitReached")}</strong>
                <span>{reading.label}</span>
              </Show>
              <Show when={formatUsageResetIn(reading.resetsAt, props.now, text)}>
                {(time) => (
                  <span class="usage-rail-reset" title={reading.resetsAtLabel ?? undefined}>
                    {t("account.usage.resetsIn")} {time()}
                  </span>
                )}
              </Show>
            </div>
            <AccountUsageBar
              reading={reading}
              now={props.now}
              paceShown={props.pace?.shown.includes(accountUsageRowKey(props.row))}
            />
          </div>
        )}
      </For>
    </div>
  );
}

function UsageUnavailable(props: { row: Row }) {
  const { t } = useText();
  return (
    <span class="usage-rail-unavailable">
      {props.row.verifyAccount
        ? t("account.usage.verifyAccount")
        : props.row.readFailed
          ? t("account.usage.readFailed")
          : t("account.usage.notReported")}
    </span>
  );
}

function AccountList(props: {
  rows: Row[];
  now: number;
  pace: Pace;
  expanded: string | null;
  onExpand: (key: string | null) => void;
}) {
  const text = useText();
  const { t } = text;
  const members = createMemo(() => props.rows.filter((row) => row.pool !== "excluded"));
  const outside = createMemo(() => props.rows.filter((row) => row.pool === "excluded"));
  const columns = createMemo(() => {
    const windows = props.rows.find((row) => row.windows.length)?.windows ?? [];
    if (
      windows.length > 2 ||
      windows.some((w) => w.group) ||
      props.rows.some((row) => row.windows.some((w) => w.limitReached)) ||
      props.rows.some(
        (row) =>
          row.windows.length > 0 &&
          (row.windows.length !== windows.length ||
            row.windows.some((item, index) => item.label !== windows[index]?.label)),
      )
    )
      return [];
    return windows;
  });
  const rows = (items: Row[]) => (
    <For each={items} keyed={accountUsageRowKey}>
      {(row) => {
        const key = () => accountUsageRowKey(row());
        const open = () => props.expanded === key();
        const name = () => row().accountName ?? row().name;
        const summary = () => {
          const remaining = row().remainingPercent;
          if (row().ringWindows.some((w) => w.limitReached)) return t("account.usage.limitReached");
          return remaining === null
            ? t("account.usage.notReported")
            : t("account.usage.window.remaining", { percent: text.format.percent(remaining / 100) });
        };
        const paceShown = () => props.pace?.shown.includes(key());
        return (
          <div class="usage-rail-entry" data-open={open() ? "true" : "false"}>
            <Button
              variant="ghost"
              class="usage-rail-columns"
              aria-expanded={open() ? "true" : "false"}
              aria-description={accountUsageRowLabel(row(), text)}
              onClick={() => props.onExpand(open() ? null : key())}
            >
              <span class="usage-rail-row-name">
                <span class="usage-rail-name-line">
                  <span title={name()}>{name()}</span>
                  <Show when={row().pool === "active"}>
                    <span class="usage-rail-note">{t("provider.account.inUse")}</span>
                  </Show>
                </span>
                <Show
                  when={
                    open() &&
                    columns().length &&
                    row().windows.some((w) => formatUsageResetIn(w.resetsAt, props.now, text))
                  }
                >
                  <span class="usage-rail-reset">{t("account.usage.resetsIn")}</span>
                </Show>
              </span>
              <Show when={row().windows.length} fallback={<UsageUnavailable row={row()} />}>
                <Show when={columns().length} fallback={<span class="usage-rail-summary">{summary()}</span>}>
                  <For each={row().windows}>
                    {(reading) => (
                      <span class="usage-rail-cell" data-usage-tone={reading.tone}>
                        <AccountUsageBar reading={reading} now={props.now} paceShown={paceShown()} />
                        <span>{text.format.percent(reading.remainingPercent / 100)}</span>
                        <Show when={open()}>
                          <span class="usage-rail-reset" title={reading.resetsAtLabel ?? undefined}>
                            {formatUsageResetIn(reading.resetsAt, props.now, text)}
                          </span>
                        </Show>
                      </span>
                    )}
                  </For>
                </Show>
              </Show>
            </Button>
            <Show when={open() && !columns().length && row().windows.length}>
              <AccountUsageWindowList windows={row().windows} now={props.now} paceShown={paceShown()} />
            </Show>
          </div>
        );
      }}
    </For>
  );
  return (
    <div class="usage-rail-comparison" data-columns={columns().length}>
      <div class="usage-rail-columns usage-rail-labels">
        <span>
          {props.rows.some((row) => row.pool)
            ? t("provider.account.poolCount", { accounts: t("provider.account.count", { count: members().length }) })
            : t("provider.account.count", { count: members().length })}
        </span>
        <For each={columns()}>
          {(reading) => (
            <span>{t("account.usage.windowLeft", { window: windowLabel(reading, t("account.usage.session")) })}</span>
          )}
        </For>
      </div>
      {rows(members())}
      <Show when={outside().length}>
        <div class="usage-rail-outside">{t("provider.account.notInPool")}</div>
        {rows(outside())}
      </Show>
    </div>
  );
}

interface UsageActions {
  pace: Pace;
  onRefresh: (() => Promise<void>) | undefined;
  onOpen: (button: HTMLElement) => void;
}

function ProviderSection(props: UsageActions & { rows: Row[]; first: Row; now: number }) {
  const { t } = useText();
  const [selected, select] = createSignal<string | null>();
  const active = () => props.rows.find((row) => row.pool === "active");
  const expanded = () => {
    const current = active();
    return selected() === undefined && current ? accountUsageRowKey(current) : (selected() ?? null);
  };
  const multiple = () => props.rows.length > 1;
  const paceRow = () => (multiple() ? props.rows.find((row) => accountUsageRowKey(row) === expanded()) : props.first);
  const [refreshing, setRefreshing] = createSignal(false);
  async function refresh() {
    if (refreshing() || !props.onRefresh) return;
    setRefreshing(true);
    try {
      await props.onRefresh();
    } catch {
      toast.error(t("account.usage.readFailed"));
    } finally {
      setRefreshing(false);
    }
  }
  return (
    <section class="usage-rail-section">
      <div class="usage-rail-heading">
        <div class="usage-rail-provider">
          <ProviderLogo class="account-usage-provider-logo" provider={props.first.provider} />
          {agentProviderName(props.first.provider)}
          <Show when={!multiple() && props.first.accountName}>
            {(name) => (
              <span class="usage-rail-name" title={name()}>
                {name()}
              </span>
            )}
          </Show>
          <Show when={props.first.pool || (multiple() && poolsProviderAccounts(props.first.provider))}>
            <span class="usage-rail-status" data-enabled={props.first.pool ? "true" : "false"}>
              <Layers aria-hidden="true" />
              {t(props.first.pool ? "account.usage.poolOn" : "account.usage.poolOff")}
            </span>
          </Show>
        </div>
        <Show when={paceRow()}>
          {(row) => <AccountUsagePaceToggle row={row()} name={row().name} pace={props.pace} now={props.now} />}
        </Show>
        <Show when={props.onRefresh}>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={refreshing()}
            aria-label={t(refreshing() ? "account.usage.refreshing" : "account.usage.refreshTitle")}
            title={t("account.usage.refreshTitle")}
            onClick={() => void refresh()}
          >
            <RefreshCw class={refreshing() ? "icon-spinning" : ""} aria-hidden="true" />
          </Button>
        </Show>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("usage.summary")}
          title={t("usage.summary")}
          onClick={(event) => props.onOpen(event.currentTarget)}
        >
          <ChartArea aria-hidden="true" />
        </Button>
      </div>
      <Show when={!multiple() && props.first.pool === "excluded"}>
        <div class="usage-rail-outside">{t("provider.account.notInPool")}</div>
      </Show>
      <Show
        when={multiple()}
        fallback={
          <Show when={props.first.windows.length} fallback={<UsageUnavailable row={props.first} />}>
            <Show
              when={props.first.windows.some((w) => w.group)}
              fallback={<UsageMeters row={props.first} now={props.now} pace={props.pace} />}
            >
              <AccountUsageWindowList
                windows={props.first.windows}
                now={props.now}
                paceShown={props.pace?.shown.includes(accountUsageRowKey(props.first))}
              />
            </Show>
          </Show>
        }
      >
        <AccountList rows={props.rows} now={props.now} pace={props.pace} expanded={expanded()} onExpand={select} />
      </Show>
    </section>
  );
}

export function RailUsage(props: UsageActions & { groups: ProviderUsage[]; overflow?: boolean }) {
  const text = useText();
  const { t } = text;
  const card = createRailHoverCard();
  const [now, setNow] = createSignal(Date.now());
  onSettled(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  });
  const sections = createMemo(() => {
    const byProvider = new Map<Row["provider"], Row[]>();
    for (const group of props.groups)
      for (const row of group.rows) {
        const rows = byProvider.get(row.provider);
        if (rows) rows.push(row);
        else byProvider.set(row.provider, [row]);
      }
    return [...byProvider.values()];
  });
  const count = () => props.groups.reduce((sum, group) => sum + group.rows.length, 0);
  const label = () => {
    const row = props.groups[0]?.reading;
    if (props.overflow || !row) return t("app.rail.moreUsage", { count: count() });
    if (row.verifyAccount) return t("app.rail.usageVerifyAccount", { name: row.name });
    if (!row.windows.length) return t("app.rail.usageUnavailable", { name: row.name });
    return t("app.rail.usageRings", {
      name: row.name,
      windows: row.windows.map((w) => accountUsageWindowSpoken(w, text)).join(", "),
    });
  };
  const overview = () => sections().some((rows) => rows.length > 1);
  return (
    <>
      <Button
        ref={card.setAnchor}
        variant="ghost"
        type="button"
        class="window-rail-button window-rail-usage window-rail-provider"
        aria-label={label()}
        aria-haspopup="dialog"
        aria-expanded={card.open() ? "true" : "false"}
        data-provider={props.groups[0]?.provider}
        onPointerEnter={card.enter}
        onPointerLeave={card.leave}
        onClick={card.press}
      >
        <Show
          when={!props.overflow && props.groups[0]}
          fallback={
            <span class="window-rail-usage-count" aria-hidden="true">
              {t("app.rail.moreUsageCount", { count: count() })}
            </span>
          }
        >
          {(group) => <UsageRing group={group()} pace={props.pace} now={now()} />}
        </Show>
      </Button>
      <RailHoverCardPopover
        card={card}
        class={overview() ? "usage-rail-panel usage-rail-overview" : "usage-rail-panel"}
        title={t("account.usage.title")}
      >
        <For each={sections()} keyed={(rows) => rows[0]?.provider}>
          {(rows) => (
            <Show when={rows()[0]}>
              {(first) => (
                <ProviderSection
                  rows={rows()}
                  first={first()}
                  now={now()}
                  pace={props.pace}
                  onRefresh={props.onRefresh}
                  onOpen={(button) => {
                    card.close();
                    props.onOpen(card.anchor() ?? button);
                  }}
                />
              )}
            </Show>
          )}
        </For>
      </RailHoverCardPopover>
    </>
  );
}
