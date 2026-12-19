import {
  Button,
  ChevronDown,
  ChevronUp,
  IconButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, For, flush, Show, untrack } from "solid-js";
import { type TextValue, useText } from "../../text";
import { prefersReducedMotion } from "../../utils";
import { UsageProviderMark } from "./UsageProviderMark";
import { usageCost, usageProviderName, usageSeriesColor } from "./usage-format";
import {
  type UsagePlanChoices,
  type UsageProviderSavings,
  type UsageSavings,
  type UsageSavingsProvider,
  usagePlanId,
  usagePlanIds,
  usageSubscriptionPlan,
} from "./usage-savings";

type UsageText = Pick<TextValue, "t" | "format">;

const COUNT_UP_MS = 1400;

function useCountUp(target: () => number) {
  const [value, setValue] = createSignal(0);
  createEffect(
    () => target(),
    (next) => {
      const from = untrack(value);
      if (prefersReducedMotion() || from === next) {
        setValue(next);
        return;
      }
      const start = performance.now();
      let frame = 0;
      const step = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / COUNT_UP_MS));
        setValue(from + (next - from) * (1 - (1 - progress) ** 4));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      return () => cancelAnimationFrame(frame);
    },
  );
  return value;
}

function wholeDollars(value: number, text: UsageText) {
  return text.format.currencyUsd(value, { maximumFractionDigits: 0 });
}

function Money(props: { value: number; label?: (amount: string) => string }) {
  const text = useText();
  const amount = () => usageCost(props.value, text);
  return <>{props.label ? props.label(amount()) : amount()}</>;
}

function CountMoney(props: { value: number; whole?: boolean; label?: (amount: string) => string }) {
  const text = useText();
  const shown = useCountUp(() => props.value);
  const label = (amount: string) => (props.label ? props.label(amount) : amount);
  const formatted = (value: number) => (props.whole ? wholeDollars(value, text) : usageCost(value, text));
  return (
    <>
      <span aria-hidden="true">{label(formatted(shown()))}</span>
      <span class="sr-only">{label(formatted(props.value))}</span>
    </>
  );
}

function planLabel(provider: UsageSavingsProvider, planId: string, text: UsageText) {
  const plan = usageSubscriptionPlan(provider, planId);
  if (!plan) return text.t("usage.savings.apiKey");
  const price = Number.isInteger(plan.monthlyUsd)
    ? wholeDollars(plan.monthlyUsd, text)
    : text.format.currencyUsd(plan.monthlyUsd, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return text.t("usage.savings.planPrice", { plan: plan.name, price });
}

interface PlanControls {
  plans: UsagePlanChoices;
  onPlan: (provider: UsageSavingsProvider, planId: string) => void;
}

function PlanSelect(props: { provider: UsageSavingsProvider } & PlanControls) {
  const text = useText();
  const value = () => usagePlanId(props.provider, props.plans);
  return (
    <Select<string>
      options={usagePlanIds(props.provider)}
      value={value()}
      placeholder={text.t("usage.savings.planNone")}
      onChange={(next) => {
        if (next && next !== value()) props.onPlan(props.provider, next);
      }}
      itemComponent={(itemProps) => (
        <SelectItem item={itemProps.item}>{planLabel(props.provider, itemProps.item.rawValue, text)}</SelectItem>
      )}
    >
      <SelectTrigger
        size="sm"
        aria-label={text.t("usage.savings.planSelect", { provider: usageProviderName(props.provider) })}
      >
        <SelectValue<string>>{(selection) => planLabel(props.provider, selection.selectedOption(), text)}</SelectValue>
      </SelectTrigger>
      <SelectContent />
    </Select>
  );
}

function share(value: number, scale: number) {
  return `${scale > 0 ? (Math.max(0, value) / scale) * 100 : 0}%`;
}

function CompareBars(props: { savings: UsageSavings }) {
  const { t } = useText();
  const scale = () => Math.max(props.savings.coveredApiUsd, props.savings.planUsd);
  return (
    <div class="usage-savings-compare">
      <div class="usage-savings-compare-row">
        <span class="usage-savings-compare-label">{t("usage.savings.apiPrice")}</span>
        <div class="usage-savings-compare-track" aria-hidden="true">
          <For each={props.savings.covered} keyed={(row) => row.provider}>
            {(row) => (
              <span
                class="usage-savings-compare-segment"
                style={{ width: share(row().apiUsd, scale()), background: usageSeriesColor(row().provider) }}
              />
            )}
          </For>
        </div>
        <strong class="usage-savings-compare-value">
          <Money value={props.savings.coveredApiUsd} />
        </strong>
      </div>
      <div class="usage-savings-compare-row">
        <span class="usage-savings-compare-label">{t("usage.savings.yourPlans")}</span>
        <div class="usage-savings-compare-track">
          <span
            class="usage-savings-compare-segment"
            data-kind="paid"
            aria-hidden="true"
            style={{ width: share(props.savings.planUsd, scale()) }}
          />
          <span
            class="usage-savings-compare-segment"
            data-kind="saved"
            style={{ width: share(props.savings.savedUsd, scale()) }}
          >
            <span class="usage-savings-compare-gap-label">
              <Money value={props.savings.savedUsd} label={(amount) => t("usage.savings.saved", { amount })} />
            </span>
          </span>
        </div>
        <strong class="usage-savings-compare-value">
          <Money value={props.savings.planUsd} />
        </strong>
      </div>
    </div>
  );
}

function ProviderName(props: { provider: string }) {
  return (
    <span class="usage-savings-provider-name">
      <UsageProviderMark provider={props.provider} />
      {usageProviderName(props.provider)}
    </span>
  );
}

function ProviderCard(props: { row: UsageProviderSavings } & PlanControls) {
  const { t } = useText();
  const saved = () => props.row.savedUsd;
  return (
    <li class="usage-savings-card" data-tone={(saved() ?? 0) > 0 ? "saved" : "api"}>
      <div class="usage-savings-card-head">
        <ProviderName provider={props.row.provider} />
        <Show when={saved() === null}>
          <strong class="usage-savings-card-result">{t("usage.savings.notCounted")}</strong>
        </Show>
        <Show when={(saved() ?? 0) > 0}>
          <strong class="usage-savings-card-result">
            <Money value={saved() ?? 0} label={(amount) => t("usage.savings.gain", { amount })} />
          </strong>
        </Show>
      </div>
      <PlanSelect provider={props.row.provider} plans={props.plans} onPlan={props.onPlan} />
      <p class="usage-savings-card-detail">
        <span>
          <Money value={props.row.apiUsd} label={(amount) => t("usage.savings.apiAmount", { amount })} />
        </span>
        <Show when={saved() !== null}>
          <span>
            <Money value={props.row.paidUsd} label={(amount) => t("usage.savings.planAmount", { amount })} />
          </span>
        </Show>
      </p>
    </li>
  );
}

function SavingsHero(props: { savings: UsageSavings; plan?: JSX.Element }) {
  const text = useText();
  const { t } = text;
  return (
    <>
      <div class="usage-savings-top">
        <div>
          <p class="usage-savings-title">{t("usage.savings.title", { count: props.savings.days })}</p>
          <p class="usage-savings-amount">
            <CountMoney value={props.savings.savedUsd} />
          </p>
          <p class="usage-savings-projection">
            <CountMoney
              value={props.savings.yearlyUsd}
              whole
              label={(amount) => t("usage.savings.yearly", { amount })}
            />
          </p>
          {props.plan}
        </div>
        <dl class="usage-savings-stats">
          <Show when={props.savings.multiple}>
            {(multiple) => (
              <div data-size="large">
                <dt>{t("usage.savings.valuePerDollar")}</dt>
                <dd>
                  {t("usage.savings.multiple", {
                    value: text.format.number(multiple(), { maximumFractionDigits: 1 }),
                  })}
                </dd>
              </div>
            )}
          </Show>
          <Show when={props.savings.planUsd > 0}>
            <div>
              <dt>{t("usage.savings.paidOff")}</dt>
              <dd>
                <Show when={props.savings.paidOff} fallback={t("usage.savings.notYet")}>
                  {(paid) => (
                    <>
                      {t("usage.savings.paidOffDay", {
                        date: text.format.date(new Date(`${paid().date}T12:00:00Z`), {
                          month: "short",
                          day: "numeric",
                          timeZone: "UTC",
                        }),
                        day: text.format.number(paid().day),
                      })}
                    </>
                  )}
                </Show>
              </dd>
            </div>
          </Show>
          <div>
            <dt>{t("usage.savings.perDay")}</dt>
            <dd>
              <Money value={props.savings.dailyUsd} />
            </dd>
          </div>
        </dl>
      </div>
      <CompareBars savings={props.savings} />
    </>
  );
}

function CollapsedBand(props: { savings: UsageSavings; onOpen: () => void }) {
  const { t } = useText();
  const saved = () => props.savings.savedUsd > 0;
  return (
    <Button
      variant="ghost"
      type="button"
      fullWidth
      class="usage-savings-toggle"
      aria-expanded="false"
      onClick={() => props.onOpen()}
    >
      <span class="usage-savings-title">
        {saved() ? t("usage.savings.title", { count: props.savings.days }) : t("usage.savings.yourPlans")}
      </span>
      <Show when={saved()}>
        <strong class="usage-savings-toggle-amount">
          <Money value={props.savings.savedUsd} />
        </strong>
      </Show>
      <ChevronDown class="usage-savings-toggle-chevron" aria-hidden="true" />
    </Button>
  );
}

export function UsageSavingsBand(
  props: { savings: UsageSavings; collapsed: boolean; onCollapsedChange: (collapsed: boolean) => void } & PlanControls,
) {
  const { t } = useText();
  const single = () =>
    props.savings.savedUsd > 0 && props.savings.rows.length === 1 ? (props.savings.rows[0] ?? null) : null;
  let frame: HTMLDivElement | undefined;
  const setCollapsed = (collapsed: boolean) => {
    props.onCollapsedChange(collapsed);
    flush();
    frame?.querySelector<HTMLElement>(collapsed ? ".usage-savings-toggle" : ".usage-savings-hide")?.focus();
  };
  return (
    <div class="usage-savings-frame" ref={(element: HTMLDivElement) => (frame = element)}>
      <Show
        when={!props.collapsed}
        fallback={
          <section class="usage-savings" data-collapsed="" aria-label={t("usage.savings.label")}>
            <CollapsedBand savings={props.savings} onOpen={() => setCollapsed(false)} />
          </section>
        }
      >
        <ExpandedBand savings={props.savings} single={single()} plans={props.plans} onPlan={props.onPlan}>
          <IconButton
            variant="ghost"
            class="usage-savings-hide"
            label={t("usage.savings.hide")}
            aria-expanded="true"
            onClick={() => setCollapsed(true)}
          >
            <ChevronUp aria-hidden="true" />
          </IconButton>
        </ExpandedBand>
      </Show>
    </div>
  );
}

function ExpandedBand(
  props: { savings: UsageSavings; single: UsageProviderSavings | null; children: JSX.Element } & PlanControls,
) {
  const { t } = useText();
  const single = () => props.single;
  return (
    <section
      class="usage-savings"
      data-saved={props.savings.savedUsd > 0 ? "" : undefined}
      aria-label={t("usage.savings.label")}
    >
      {props.children}
      <Show
        when={props.savings.savedUsd > 0}
        fallback={<p class="usage-savings-title">{t("usage.savings.yourPlans")}</p>}
      >
        <SavingsHero
          savings={props.savings}
          plan={
            <Show when={single()}>
              {(row) => (
                <div class="usage-savings-plan">
                  <ProviderName provider={row().provider} />
                  <PlanSelect provider={row().provider} plans={props.plans} onPlan={props.onPlan} />
                </div>
              )}
            </Show>
          }
        />
      </Show>
      <Show when={!single()}>
        <ul class="usage-savings-cards" aria-label={t("usage.savings.byProvider")}>
          <For each={props.savings.rows} keyed={(row) => row.provider}>
            {(row) => <ProviderCard row={row()} plans={props.plans} onPlan={props.onPlan} />}
          </For>
        </ul>
      </Show>
    </section>
  );
}
