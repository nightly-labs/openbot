import type { ServerCreditBalances } from "@openbot/contracts/credits";
import {
  GOOGLE_APPS,
  GOOGLE_APPS_DEFAULT_LIMIT,
  GOOGLE_APPS_LIMIT_MAX,
  GOOGLE_APPS_SEARCH_CALLS,
  GOOGLE_APPS_TIER_CHANGE_MONTH,
  type GoogleApp,
  type GoogleAppsUsage,
  googleAppsCallTotal,
  googleAppsLimitReached,
  googleAppsMonthStart,
  googleAppsPace,
  googleAppsTierChanged,
  isGoogleAppsLimit,
} from "@openbot/contracts/google-apps-usage";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Button,
  Info,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Progress,
  SettingsSection,
  Spinner,
  Switch,
  TriangleAlert,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { useText } from "../../text";
import { PluginIcon } from "../marketplace/PluginIcon";

const DAY_MS = 86_400_000;
const LIMIT_SCALE_REACH = 3;

const APP_NAMES: Record<GoogleApp, string> = {
  gmail: "Gmail",
  calendar: "Google Calendar",
  drive: "Google Drive",
};

const APP_ICONS: Record<GoogleApp, string> = {
  gmail: "https://ssl.gstatic.com/images/branding/product/2x/gmail_2020q4_48dp.png",
  calendar: "https://ssl.gstatic.com/images/branding/product/2x/calendar_2020q4_48dp.png",
  drive: "https://ssl.gstatic.com/images/branding/product/2x/drive_2020q4_48dp.png",
};

const BAR_PARTS = ["free", "credits", "expected", "over"] as const;
type BarPart = (typeof BAR_PARTS)[number];

export interface GoogleAppsUsageSectionProps {
  usage: GoogleAppsUsage | null;
  balances: ServerCreditBalances | null;
  loading: boolean;
  error: string | null;
  disabled?: boolean;
  now?: number;
  onRetry?: () => void;
  onBuy?: (() => void) | undefined;
  onSetLimit: (limitCredits: number | null) => void;
}

interface UsagePlan {
  usage: GoogleAppsUsage;
  balances: ServerCreditBalances | null;
  monthStart: number;
  lastDay: number;
  used: number;
  freeUsed: number;
  paidCalls: number;
  limitOn: boolean;
  limit: number;
  fundedCalls: number;
  pacedCalls: number;
  pacedCredits: number;
  limitTooLow: boolean;
  outOfCredits: boolean;
  limitReached: boolean;
  balanceShort: boolean;
  balanceEndDay: number;
}

function planUsage(usage: GoogleAppsUsage, balances: ServerCreditBalances | null, now: number): UsagePlan {
  const balance = balances ? Math.floor(balances.server) + Math.floor(balances.personal ?? 0) : null;
  const { monthStart, days, perDay, pacedCalls } = googleAppsPace(usage, now);
  const used = googleAppsCallTotal(usage.calls);
  const free = usage.freeCalls;
  const perCredit = usage.callsPerCredit;
  const pacedCredits = Math.ceil(Math.max(0, pacedCalls - free) / perCredit);
  const limitOn = usage.limitCredits !== null;
  const limit = usage.limitCredits ?? 0;
  const fundedCalls =
    balance === null ? Number.POSITIVE_INFINITY : free + (usage.paidCredits + Math.max(0, balance)) * perCredit;
  const limitReached = googleAppsLimitReached(usage);
  const outOfCredits = usage.stopped === "credits";
  return {
    usage,
    balances,
    monthStart,
    lastDay: days,
    used,
    freeUsed: Math.min(used, free),
    paidCalls: Math.max(0, used - free),
    limitOn,
    limit,
    fundedCalls,
    pacedCalls,
    pacedCredits,
    limitTooLow: limitOn && pacedCredits > limit,
    outOfCredits,
    limitReached,
    balanceShort:
      !limitReached && !outOfCredits && balance !== null && pacedCredits - usage.paidCredits > Math.max(0, balance),
    balanceEndDay: perDay > 0 ? Math.min(days, Math.max(1, Math.ceil(fundedCalls / perDay))) : days,
  };
}

function limitOf(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const limit = Number(trimmed);
  return isGoogleAppsLimit(limit) ? limit : null;
}

function useUsageText() {
  const { t, format } = useText();
  const calls = (value: number) => t("settings.googleApps.calls", { count: value, amount: format.number(value) });
  const credits = (value: number) =>
    t("settings.googleApps.credits", {
      count: value,
      amount: format.number(value, { maximumFractionDigits: 1 }),
    });
  const month = (plan: UsagePlan) => format.date(plan.monthStart, { month: "long", timeZone: "UTC" });
  const day = (plan: UsagePlan, dayOfMonth: number) =>
    format.date(plan.monthStart + (dayOfMonth - 1) * DAY_MS, { month: "long", day: "numeric", timeZone: "UTC" });
  const reset = (plan: UsagePlan) =>
    format.date(plan.usage.resetsAt, { month: "long", day: "numeric", timeZone: "UTC" });
  return { t, format, calls, credits, month, day, reset };
}

function MonthBar(props: { plan: UsagePlan; disabled: boolean; onSetLimit: (limit: number) => void }) {
  const text = useUsageText();
  const [active, setActive] = createSignal<BarPart | null>(null);
  const free = () => props.plan.usage.freeCalls;
  const limitCalls = () => free() + props.plan.limit * props.plan.usage.callsPerCredit;
  const limitBinds = () => props.plan.limitOn && limitCalls() <= props.plan.fundedCalls;
  const ceiling = () => Math.min(props.plan.limitOn ? limitCalls() : Number.POSITIVE_INFINITY, props.plan.fundedCalls);
  const base = () => Math.max(props.plan.pacedCalls, props.plan.used, free());
  const limitShown = () => props.plan.limitOn && limitCalls() <= base() * LIMIT_SCALE_REACH;
  const scale = () => Math.max(base(), limitShown() ? limitCalls() : 0);
  const sizes = (): Record<BarPart, number> => ({
    free: props.plan.freeUsed,
    credits: props.plan.paidCalls,
    expected: Math.max(0, Math.min(props.plan.pacedCalls, ceiling()) - props.plan.used),
    over: Math.max(0, props.plan.pacedCalls - Math.max(ceiling(), props.plan.used)),
  });
  const room = () => Math.max(0, scale() - Math.max(props.plan.pacedCalls, props.plan.used));
  const percent = (value: number) => `${(value / scale()) * 100}%`;
  const parts = () => BAR_PARTS.filter((part) => sizes()[part] > 0);
  const label = (part: BarPart) => {
    if (part === "free") return text.t("settings.googleApps.bar.free");
    if (part === "credits") return text.t("settings.googleApps.bar.credits");
    if (part === "expected") return text.t("settings.googleApps.bar.expected");
    return limitBinds() ? text.t("settings.googleApps.bar.overLimit") : text.t("settings.googleApps.bar.noCredits");
  };
  const value = (part: BarPart) => {
    if (part === "free")
      return text.t("settings.googleApps.bar.of", {
        used: text.format.number(props.plan.freeUsed),
        total: text.format.number(free()),
      });
    if (part !== "credits") return "";
    const spent = text.format.number(props.plan.usage.paidCredits);
    return props.plan.limitOn
      ? text.t("settings.googleApps.bar.of", { used: spent, total: text.format.number(props.plan.limit) })
      : spent;
  };
  const lastDate = () => text.day(props.plan, props.plan.lastDay);
  const summary = () =>
    text.t("settings.googleApps.bar.summary", {
      used: text.calls(props.plan.used),
      paced: text.calls(props.plan.pacedCalls),
      date: lastDate(),
    });
  const need = () =>
    props.plan.pacedCredits > 0
      ? text.t("settings.googleApps.bar.need", {
          credits: text.credits(props.plan.pacedCredits),
          month: text.month(props.plan),
        })
      : text.t("settings.googleApps.bar.freeEnough", { month: text.month(props.plan) });
  const suggestedLimit = () => Math.min(GOOGLE_APPS_LIMIT_MAX, props.plan.pacedCredits);
  return (
    <div class="google-apps-bar" data-hovering={active() ? "true" : "false"}>
      <div class="google-apps-bar-head">
        <span class="google-apps-bar-value">
          {text.calls(props.plan.used)}{" "}
          <span class="google-apps-bar-pace">
            {text.t("settings.googleApps.bar.pace", {
              amount: text.format.number(props.plan.pacedCalls),
              date: lastDate(),
            })}
          </span>
        </span>
        <span class="google-apps-bar-need">{need()}</span>
      </div>
      <div class="google-apps-bar-plot">
        <div class="google-apps-bar-track" role="img" aria-label={summary()} onPointerLeave={() => setActive(null)}>
          <For each={parts()}>
            {(part) => (
              <span
                class="google-apps-bar-segment"
                data-part={part}
                data-active={active() === part ? "" : undefined}
                style={{ "flex-grow": String(sizes()[part]) }}
                onPointerEnter={() => setActive(part)}
              />
            )}
          </For>
          <Show when={room() > 0}>
            <span class="google-apps-bar-segment" data-part="room" style={{ "flex-grow": String(room()) }} />
          </Show>
        </div>
        <span class="google-apps-bar-marker" style={{ "inset-inline-start": percent(free()) }}>
          <span class="google-apps-bar-marker-label">{text.t("settings.googleApps.bar.free")}</span>
        </span>
        <Show when={limitShown()}>
          <span class="google-apps-bar-marker" style={{ "inset-inline-start": percent(limitCalls()) }}>
            <span class="google-apps-bar-marker-label">{text.t("settings.googleApps.bar.limit")}</span>
          </span>
        </Show>
      </div>
      <div class="google-apps-bar-foot">
        <ul class="google-apps-bar-legend">
          <For each={parts()}>
            {(part) => (
              <li
                class="google-apps-bar-legend-row"
                data-part={part}
                data-active={active() === part ? "" : undefined}
                onPointerEnter={() => setActive(part)}
                onPointerLeave={() => setActive(null)}
              >
                <span class="google-apps-bar-swatch" />
                <span class="google-apps-bar-legend-label">{label(part)}</span>
                <Show when={value(part)}>{(shown) => <span class="google-apps-bar-legend-value">{shown()}</span>}</Show>
              </li>
            )}
          </For>
        </ul>
        <Show when={props.plan.limitTooLow && limitBinds() && !props.disabled}>
          <Button type="button" variant="outline" size="sm" onClick={() => props.onSetLimit(suggestedLimit())}>
            {text.t("settings.googleApps.bar.setLimit", { amount: text.format.number(suggestedLimit()) })}
          </Button>
        </Show>
      </div>
    </div>
  );
}

function BalanceRow(props: { plan: UsagePlan; balances: ServerCreditBalances; onBuy?: (() => void) | undefined }) {
  const text = useUsageText();
  const low = () => props.plan.outOfCredits || props.plan.balanceShort;
  const personal = () => props.balances.personal !== null;
  const title = () => (personal() ? text.t("billing.credits.yours") : text.t("settings.googleApps.balance.title"));
  const description = () => {
    if (props.plan.outOfCredits) return text.t("settings.googleApps.balance.empty");
    if (!props.plan.balanceShort)
      return text.t("settings.googleApps.balance.enough", { month: text.month(props.plan) });
    return text.t("settings.googleApps.balance.runsOut", {
      date: text.day(props.plan, props.plan.balanceEndDay),
    });
  };
  return (
    <>
      <Show when={personal() && props.balances.server > 0}>
        <Item class="settings-modal-row">
          <ItemContent>
            <ItemTitle>{text.t("settings.googleApps.balance.title")}</ItemTitle>
          </ItemContent>
          <ItemActions class="google-apps-balance">
            <span class="google-apps-balance-value">{text.credits(props.balances.server)}</span>
          </ItemActions>
        </Item>
      </Show>
      <Item class="settings-modal-row">
        <ItemContent>
          <ItemTitle>{title()}</ItemTitle>
          <ItemDescription>{description()}</ItemDescription>
        </ItemContent>
        <ItemActions class="google-apps-balance">
          <span class="google-apps-balance-value" data-tone={low() ? "low" : undefined}>
            {text.credits(props.balances.personal ?? props.balances.server)}
          </span>
          <Show when={props.onBuy}>
            {(buy) => (
              <Button type="button" size="sm" variant={low() ? "default" : "outline"} onClick={() => buy()()}>
                {text.t("billing.credits.buy")}
              </Button>
            )}
          </Show>
        </ItemActions>
      </Item>
    </>
  );
}

function LimitRows(props: {
  plan: UsagePlan;
  disabled: boolean;
  lastLimit: number;
  onSetLimit: (limit: number | null) => void;
}) {
  const text = useUsageText();
  const [draft, setDraft] = createSignal<string | null>(null);
  const shown = () => draft() ?? String(props.plan.limit);
  const commit = () => {
    const limit = limitOf(shown());
    setDraft(null);
    if (limit === null || limit === props.plan.limit) return;
    props.onSetLimit(limit);
  };
  return (
    <>
      <Item class="settings-modal-row">
        <ItemContent>
          <ItemTitle id="google-apps-limit-switch">{text.t("settings.googleApps.limit.title")}</ItemTitle>
          <ItemDescription>
            {text.t("settings.googleApps.limit.description", { date: text.reset(props.plan) })}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            checked={props.plan.limitOn}
            disabled={props.disabled}
            onChange={(on: boolean) => props.onSetLimit(on ? props.lastLimit : null)}
            aria-labelledby="google-apps-limit-switch"
          />
        </ItemActions>
      </Item>
      <Show when={props.plan.limitOn}>
        <Item class="settings-modal-row">
          <ItemContent>
            <ItemTitle id="google-apps-limit-value">{text.t("settings.googleApps.limit.value")}</ItemTitle>
            <ItemDescription>
              {text.t("settings.googleApps.limit.valueDescription", {
                perCredit: text.format.number(props.plan.usage.callsPerCredit),
                credits: text.credits(props.plan.limit),
                calls: text.calls(props.plan.limit * props.plan.usage.callsPerCredit),
              })}
            </ItemDescription>
          </ItemContent>
          <ItemActions class="server-settings-credits-field">
            <Input
              size="sm"
              type="text"
              inputmode="numeric"
              class="server-settings-credits-input"
              aria-labelledby="google-apps-limit-value"
              invalid={limitOf(shown()) === null}
              disabled={props.disabled}
              value={shown()}
              onValueChange={setDraft}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
            <span>{text.t("settings.googleApps.limit.unit")}</span>
          </ItemActions>
        </Item>
      </Show>
    </>
  );
}

function AppRows(props: { plan: UsagePlan }) {
  const text = useUsageText();
  const top = () => Math.max(1, ...GOOGLE_APPS.map((app) => props.plan.usage.calls[app]));
  return (
    <For each={GOOGLE_APPS}>
      {(app) => (
        <Item class="settings-modal-row">
          <ItemMedia>
            <PluginIcon iconUrl={APP_ICONS[app]} />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{APP_NAMES[app]}</ItemTitle>
            <Progress
              class="google-apps-app-bar"
              value={(props.plan.usage.calls[app] / top()) * 100}
              aria-label={text.t("settings.googleApps.apps.bar", {
                app: APP_NAMES[app],
                calls: text.calls(props.plan.usage.calls[app]),
                month: text.month(props.plan),
              })}
            />
          </ItemContent>
          <ItemActions class="google-apps-app-calls">{text.calls(props.plan.usage.calls[app])}</ItemActions>
        </Item>
      )}
    </For>
  );
}

function TierNotice() {
  const { t, format } = useText();
  const date = format.date(googleAppsMonthStart(GOOGLE_APPS_TIER_CHANGE_MONTH), {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <Alert tone="neutral" role="note">
      <AlertIcon>
        <Info />
      </AlertIcon>
      <AlertContent>
        <AlertDescription>{t("settings.googleApps.tierNotice", { date })}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}

function StoppedAlert(props: { title: string; children: JSX.Element }) {
  return (
    <Alert tone="warning" role="alert" report={false}>
      <AlertIcon>
        <TriangleAlert />
      </AlertIcon>
      <AlertContent>
        <AlertTitle>{props.title}</AlertTitle>
        <AlertDescription>{props.children}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}

export function GoogleAppsUsageSection(props: GoogleAppsUsageSectionProps) {
  const text = useUsageText();
  const [lastLimit, setLastLimit] = createSignal(GOOGLE_APPS_DEFAULT_LIMIT);
  createEffect(
    () => props.usage?.limitCredits ?? null,
    (limit) => {
      if (limit !== null && limit > 0) setLastLimit(limit);
    },
  );
  const plan = createMemo((previous?: UsagePlan | null) => {
    const usage = props.usage;
    return usage ? planUsage(usage, props.balances, props.now ?? Date.now()) : (previous ?? null);
  });
  const disabled = () => props.disabled === true;
  return (
    <div class="google-apps-usage" aria-busy={props.loading ? "true" : undefined}>
      <Show when={props.error}>
        {(error) => (
          <Alert tone="danger" role="alert" report={false}>
            <AlertIcon>
              <TriangleAlert />
            </AlertIcon>
            <AlertContent>
              <AlertDescription>{error()}</AlertDescription>
            </AlertContent>
            <Show when={props.onRetry}>
              {(retry) => (
                <AlertActions>
                  <Button type="button" size="sm" variant="outline" disabled={props.loading} onClick={() => retry()()}>
                    {text.t("common.tryAgain")}
                  </Button>
                </AlertActions>
              )}
            </Show>
          </Alert>
        )}
      </Show>
      <Show when={props.loading && !props.usage && !props.error}>
        <div class="google-apps-usage-loading">
          <Spinner size="sm" />
        </div>
      </Show>
      <Show when={plan()}>
        {(current) => (
          <>
            <Show when={current().limitReached}>
              <StoppedAlert title={text.t("settings.googleApps.stopped.limitTitle")}>
                {text.t("settings.googleApps.stopped.limit", {
                  credits: text.credits(current().limit),
                  date: text.reset(current()),
                })}
              </StoppedAlert>
            </Show>
            <Show when={current().outOfCredits}>
              <StoppedAlert title={text.t("settings.googleApps.stopped.creditsTitle")}>
                {text.t("settings.googleApps.stopped.credits", { date: text.reset(current()) })}
              </StoppedAlert>
            </Show>
            <Show when={!googleAppsTierChanged(current().usage.month)}>
              <TierNotice />
            </Show>
            <SettingsSection
              title={text.t("settings.googleApps.month.title")}
              description={text.t("settings.googleApps.month.description", {
                free: text.format.number(current().usage.freeCalls),
                perCredit: text.format.number(current().usage.callsPerCredit),
                search: text.format.number(GOOGLE_APPS_SEARCH_CALLS),
              })}
            >
              <ItemGroup class="settings-modal-card">
                <Item class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>{text.t("settings.googleApps.month.calls", { month: text.month(current()) })}</ItemTitle>
                    <MonthBar plan={current()} disabled={disabled()} onSetLimit={props.onSetLimit} />
                  </ItemContent>
                </Item>
                <Show when={current().balances}>
                  {(balances) => <BalanceRow plan={current()} balances={balances()} onBuy={props.onBuy} />}
                </Show>
                <LimitRows
                  plan={current()}
                  disabled={disabled()}
                  lastLimit={lastLimit()}
                  onSetLimit={props.onSetLimit}
                />
              </ItemGroup>
            </SettingsSection>
            <SettingsSection
              title={text.t("settings.googleApps.apps.title")}
              description={text.t("settings.googleApps.apps.description")}
            >
              <ItemGroup class="settings-modal-card">
                <AppRows plan={current()} />
              </ItemGroup>
            </SettingsSection>
          </>
        )}
      </Show>
    </div>
  );
}
