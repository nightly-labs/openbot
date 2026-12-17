import {
  BILLING_INTERVALS,
  type BillingCurrency,
  type BillingInterval,
  type BillingPlanId,
} from "@openbot/contracts/billing";
import {
  catalogCurrencies,
  HOSTED_PLAN_MACHINE,
  type HostedServerCatalogPlan,
} from "@openbot/contracts/hosted-servers";
import {
  LICENSE_BUNDLE_DISCOUNT_PERCENT,
  LICENSE_INCLUDED_USERS,
  LICENSE_MAX_USERS,
  LICENSE_TRIAL_DATE_FORMAT,
  LICENSE_YEAR_DISCOUNT_PERCENT,
  type LicensePlan,
  type LicenseTier,
  licenseListMonthly,
  licenseMonthlyCredits,
  licenseMonthlyPrice,
  licenseOrderMonthly,
  type PricingOrder,
} from "@openbot/contracts/license";
import type { AppTextKey } from "@openbot/i18n";
import { Button } from "@openbot/ui/button";
import { RadioGroup, Tooltip } from "@openbot/ui/complex";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui/select";
import { type JSX, Portal } from "@solidjs/web";
import { type Accessor, createEffect, createMemo, createSignal, createUniqueId, For, Show, untrack } from "solid-js";
import { RollingPrice } from "../../rolling-price";
import { useText } from "../../text";
import { cx } from "../../utils";
import { CustomServerDialog, type CustomServerOptions } from "./CustomServerDialog";
import { formatMinorMoney } from "./money";
import "./order-form.css";

export type OrderFormOrder = PricingOrder;

type LicenseChoice = LicenseTier | "none";
type ServerChoice = BillingPlanId | "none";

export interface OrderFormProps {
  plans: readonly HostedServerCatalogPlan[];
  customServer?: CustomServerOptions | undefined;
  currency?: BillingCurrency | undefined;
  currencyLocked?: boolean | undefined;
  ownedServer?: boolean | undefined;
  used?: number | undefined;
  inEu?: boolean | undefined;
  licenseTrialEnd?: number | undefined;
  initialServer?: BillingPlanId | null | undefined;
  initialLicense?: LicenseTier | null | undefined;
  initialInterval?: BillingInterval | undefined;
  initialUsers?: number | undefined;
  noServerTitle?: string | undefined;
  heading?: (() => JSX.Element) | undefined;
  controlsMount?: HTMLElement | undefined;
  action: (order: Accessor<OrderFormOrder>) => JSX.Element;
  contact?: (() => JSX.Element) | undefined;
  onOrderChange?: ((order: OrderFormOrder) => void) | undefined;
  class?: string | undefined;
}

const BEST_FOR = {
  starter: "billing.order.server.bestFor.starter",
  standard: "billing.order.server.bestFor.standard",
  pro: "billing.order.server.bestFor.pro",
} as const satisfies Record<BillingPlanId, AppTextKey>;

const PLAN_NAME = {
  starter: "settings.hostedServers.plan.starter.name",
  standard: "settings.hostedServers.plan.standard.name",
  pro: "settings.hostedServers.plan.pro.name",
} as const satisfies Record<BillingPlanId, AppTextKey>;

export function planMonthlyPrice(
  plan: HostedServerCatalogPlan,
  interval: BillingInterval,
  currency: BillingCurrency,
): number {
  const prices = plan.prices[currency];
  if (!prices) return 0;
  return interval === "month" ? prices.month : Math.round(prices.year / 12);
}

export function yearlyDiscountPercent(plans: readonly HostedServerCatalogPlan[], currency: BillingCurrency): number {
  const discounts = plans.map((plan) => {
    const prices = plan.prices[currency];
    const twelveMonths = (prices?.month ?? 0) * 12;
    return prices && twelveMonths > 0 ? Math.floor(((twelveMonths - prices.year) * 100) / twelveMonths) : 0;
  });
  return discounts.length === 0 ? 0 : Math.max(0, Math.min(...discounts));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function Price(props: { value: number; currency: BillingCurrency; unit?: string | undefined }) {
  const { format } = useText();
  return (
    <p class="order-form-price">
      <RollingPrice
        class="order-form-price-amount"
        value={props.value}
        format={(value) => formatMinorMoney(format, value, props.currency)}
      />
      <Show when={props.unit}>{(unit) => <span class="order-form-price-unit">{unit()}</span>}</Show>
    </p>
  );
}

function Segment<T extends string>(props: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  disabled?: boolean | undefined;
  onChange: (value: T) => void;
}) {
  const index = () =>
    Math.max(
      0,
      props.options.findIndex((option) => option.id === props.value),
    );
  return (
    <RadioGroup.Root
      class="order-form-segment"
      style={{ "--order-count": props.options.length, "--order-index": index() }}
      aria-label={props.label}
      value={props.value}
      disabled={props.disabled ?? false}
      onChange={(value) => {
        const option = props.options.find((entry) => entry.id === value);
        if (option) props.onChange(option.id);
      }}
    >
      <For each={props.options}>
        {(option) => (
          <RadioGroup.Item class="order-form-segment-option" value={option.id}>
            <RadioGroup.ItemInput />
            <RadioGroup.ItemLabel
              class="order-form-segment-label"
              onClick={() => {
                if (!props.disabled && option.id !== props.value) props.onChange(option.id);
              }}
            >
              {option.label}
            </RadioGroup.ItemLabel>
          </RadioGroup.Item>
        )}
      </For>
    </RadioGroup.Root>
  );
}

function CurrencySelect(props: {
  label: string;
  options: BillingCurrency[];
  value: BillingCurrency;
  disabled?: boolean | undefined;
  onChange: (value: BillingCurrency) => void;
}) {
  return (
    <Select<BillingCurrency>
      class="order-form-currency-select"
      options={props.options}
      value={props.value}
      disabled={props.disabled ?? false}
      onChange={(value) => {
        if (value && value !== props.value) props.onChange(value);
      }}
      placement="bottom-end"
      sameWidth={false}
      itemComponent={(itemProps) => (
        <SelectItem item={itemProps.item}>{itemProps.item.rawValue.toUpperCase()}</SelectItem>
      )}
    >
      <SelectTrigger size="sm" aria-label={props.label}>
        <SelectValue<BillingCurrency>>{(state) => state.selectedOption().toUpperCase()}</SelectValue>
      </SelectTrigger>
      <SelectContent />
    </Select>
  );
}

interface MemberStepperProps {
  value: number;
  label: string;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (value: number) => void;
}

function ChoiceRow(props: {
  value: string;
  title: string;
  badge?: string | undefined;
  saving?: string | undefined;
  detail: string;
  disabled?: boolean | undefined;
  price: number;
  fullPrice?: number | undefined;
  currency: BillingCurrency;
  unit?: string | undefined;
  custom?: string | undefined;
  stepper?: MemberStepperProps | undefined;
  onSelect: (value: string) => void;
}) {
  const { format } = useText();
  return (
    <RadioGroup.Item class="order-form-choice" value={props.value} disabled={props.disabled ?? false}>
      <RadioGroup.ItemInput />
      <RadioGroup.ItemLabel
        class="order-form-choice-label"
        onClick={() => {
          if (!props.disabled) props.onSelect(props.value);
        }}
      >
        <span class="order-form-choice-dot" aria-hidden="true" />
        <span class="order-form-row-name">
          <strong>{props.title}</strong>
          <Show when={props.badge}>{(badge) => <span class="order-form-badge">{badge()}</span>}</Show>
          <Show when={props.saving}>
            {(saving) => (
              <span class="order-form-yearly order-form-saving" data-active="">
                {saving()}
              </span>
            )}
          </Show>
          <span>{props.detail}</span>
        </span>
        <Show when={props.custom}>
          {(custom) => (
            <span class="order-form-choice-price">
              <span class="order-form-choice-amount">{custom()}</span>
            </span>
          )}
        </Show>
        <Show when={!props.custom}>
          <span class="order-form-choice-price">
            <span class="order-form-choice-amount">
              <Show when={props.fullPrice}>
                {(full) => (
                  <span class="order-form-was" data-shown={full() > props.price ? "" : undefined} aria-hidden="true">
                    <span>
                      <s>{formatMinorMoney(format, full(), props.currency)}</s>
                    </span>
                  </span>
                )}
              </Show>
              <RollingPrice
                class="order-form-digits"
                value={props.price}
                format={(value) => formatMinorMoney(format, value, props.currency)}
              />
            </span>
            <Show when={props.unit}>{(unit) => <span class="order-form-price-unit">{unit()}</span>}</Show>
          </span>
        </Show>
      </RadioGroup.ItemLabel>
      <Show when={props.stepper}>
        {(stepper) => (
          <MemberStepper
            value={stepper().value}
            label={stepper().label}
            min={stepper().min}
            max={stepper().max}
            disabled={stepper().disabled}
            onChange={stepper().onChange}
          />
        )}
      </Show>
    </RadioGroup.Item>
  );
}

function PlanSpecs(props: { plan: HostedServerCatalogPlan; children: JSX.Element }) {
  const { t, format } = useText();
  const machine = () => HOSTED_PLAN_MACHINE[props.plan.id];
  const specs = () => [
    { label: t("billing.order.server.specs.vcpu"), value: format.number(machine().vcpu) },
    {
      label: t("billing.order.server.specs.memory"),
      value: t("billing.order.server.specs.size", { size: format.number(machine().memoryGb) }),
    },
    {
      label: t("billing.order.server.specs.storage"),
      value: t("billing.order.server.specs.size", { size: format.number(props.plan.diskGb) }),
    },
  ];
  const [open, setOpen] = createSignal(false);
  let trigger: HTMLElement | undefined;
  const keyboardFocusInside = () => trigger?.querySelector(":focus-visible") != null;
  return (
    <Tooltip.Root
      open={open()}
      onOpenChange={(next: boolean) => setOpen(next || keyboardFocusInside())}
      placement="right"
      gutter={12}
      openDelay={150}
      closeDelay={0}
    >
      <Tooltip.Trigger
        as="div"
        ref={(element: HTMLElement) => {
          trigger = element;
        }}
        class="order-form-specs-trigger"
        onFocusIn={() => {
          if (keyboardFocusInside()) setOpen(true);
        }}
        onFocusOut={() => setOpen(false)}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === "Escape") setOpen(false);
        }}
      >
        {props.children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content class="order-form-specs">
          <dl class="order-form-specs-list">
            <For each={specs()}>
              {(spec) => (
                <div class="order-form-specs-row">
                  <dt class="order-form-specs-label">{spec.label}</dt>
                  <dd class="order-form-specs-value">{spec.value}</dd>
                </div>
              )}
            </For>
          </dl>
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function MemberStepper(props: MemberStepperProps) {
  const { t } = useText();
  return (
    <fieldset class="order-form-stepper">
      <legend class="sr-only">{t("billing.order.license.members")}</legend>
      <Button
        class="order-form-step"
        variant="outline"
        size="icon-sm"
        aria-label={t("billing.order.license.fewer")}
        disabled={props.disabled || props.value <= props.min}
        onClick={() => props.onChange(props.value - 1)}
      >
        −
      </Button>
      <span aria-live="polite">{props.label}</span>
      <Button
        class="order-form-step"
        variant="outline"
        size="icon-sm"
        aria-label={t("billing.order.license.more")}
        disabled={props.disabled || props.value >= props.max}
        onClick={() => props.onChange(props.value + 1)}
      >
        +
      </Button>
    </fieldset>
  );
}

function SummaryLine(props: {
  open: boolean;
  label: string;
  value: number;
  currency: BillingCurrency;
  minus?: boolean;
}) {
  const { format } = useText();
  let last = untrack(() => ({ label: props.label, value: props.value }));
  const shown = createMemo(() => {
    if (props.open) last = { label: props.label, value: props.value };
    return last;
  });
  return (
    <li
      class="order-form-summary-line"
      data-open={props.open ? "" : undefined}
      data-minus={props.minus ? "" : undefined}
      aria-hidden={props.open ? undefined : "true"}
    >
      <div>
        <div>
          <span>{shown().label}</span>
          <span>
            {props.minus ? "−" : ""}
            <RollingPrice
              class="order-form-digits"
              value={shown().value}
              format={(value) => formatMinorMoney(format, value, props.currency)}
            />
          </span>
        </div>
      </div>
    </li>
  );
}

export function OrderForm(props: OrderFormProps) {
  const { t, format } = useText();
  const id = createUniqueId();
  const serverTitleId = `order-form-servers-${id}`;
  const licenseTitleId = `order-form-license-${id}`;
  const [interval, setInterval] = createSignal<BillingInterval>(untrack(() => props.initialInterval) ?? "year");
  const [chosenCurrency, setCurrency] = createSignal<BillingCurrency>(untrack(() => props.currency) ?? "eur");
  const plans = () => props.plans;
  const currencies = createMemo(() => catalogCurrencies(plans()));
  const currency = (): BillingCurrency => {
    const chosen = chosenCurrency();
    return props.currencyLocked || currencies().includes(chosen) ? chosen : "eur";
  };
  const shownCurrencies = (): BillingCurrency[] =>
    currencies().includes(currency()) ? [...currencies()] : [...currencies(), currency()];
  const minTeam = () => clamp(props.used ?? 0, LICENSE_INCLUDED_USERS, LICENSE_MAX_USERS);
  const starterFits = () => (props.used ?? 0) <= 1;
  const [serverId, setServerId] = createSignal<ServerChoice>(untrack(() => props.initialServer) ?? "none");
  const [license, setLicense] = createSignal<LicenseChoice>(untrack(() => props.initialLicense) ?? "none");
  const [members, setMembers] = createSignal(
    untrack(() => clamp(props.initialUsers ?? 0, minTeam(), LICENSE_MAX_USERS)),
  );

  const server = (): HostedServerCatalogPlan | undefined => plans().find((plan) => plan.id === serverId());
  const isYearly = () => interval() === "year";
  const licensed = () => license() !== "none";
  const serverCost = () => {
    const plan = server();
    return plan ? planMonthlyPrice(plan, interval(), currency()) : 0;
  };
  const serverFull = () => {
    const plan = server();
    return plan ? planMonthlyPrice(plan, "month", currency()) : 0;
  };
  const licenseList = (choice: LicenseTier) =>
    licenseListMonthly(choice, choice === "team" ? members() : 1, currency());
  const contact = () => props.contact !== undefined && license() === "team" && members() > LICENSE_MAX_USERS;
  const priced = () => licensed() && !contact();
  const licenseFull = () => {
    const choice = license();
    return choice === "none" || contact() ? 0 : licenseList(choice);
  };
  const licenseCost = () => licenseMonthlyPrice(licenseFull(), interval());
  const bundled = () => server() !== undefined || props.ownedServer === true;
  const licensePlan = (tier: LicenseTier): LicensePlan => ({ tier, interval: interval(), bundle: bundled() });
  const licensePrice = (choice: LicenseTier) =>
    licenseOrderMonthly(licensePlan(choice), choice === "team" ? members() : 1, currency());
  const bundleSaving = () =>
    bundled() ? t("billing.order.license.bundleSaving", { percent: LICENSE_BUNDLE_DISCOUNT_PERCENT }) : undefined;
  const discount = () => {
    const choice = license();
    return choice === "none" || contact() ? 0 : licenseCost() - licensePrice(choice);
  };
  const total = () => serverCost() + licenseCost() - discount();
  const buying = () => server() !== undefined || licensed();
  const unit = () => (isYearly() ? t("billing.order.unit.monthBilledYearly") : t("billing.order.unit.month"));
  const teamMax = () => Math.min(LICENSE_MAX_USERS, server()?.memberLimit ?? LICENSE_MAX_USERS);
  const teamFits = () => teamMax() >= minTeam();
  const teamStepMax = () => (props.contact && teamMax() === LICENSE_MAX_USERS ? LICENSE_MAX_USERS + 1 : teamMax());
  const memberLabel = () =>
    members() > LICENSE_MAX_USERS
      ? t("billing.license.change.more", { count: LICENSE_MAX_USERS })
      : t("billing.order.memberCount", { count: members() });
  const teamCustom = () => (contact() ? t("billing.license.change.custom") : undefined);
  const teamSaving = () => (contact() ? undefined : bundleSaving());
  const yearlyPercent = () => yearlyDiscountPercent(plans(), currency());
  const withCredits = (detail: string, tier: LicenseTier, users: number) => {
    const credits = licenseMonthlyCredits(tier, users);
    return t("billing.order.license.withCredits", {
      detail,
      credits: t("billing.license.credits.month", { count: credits, amount: format.number(credits) }),
    });
  };
  const teamDetail = () => {
    if (contact()) return t("billing.license.change.customDescription", { count: LICENSE_MAX_USERS });
    return teamFits()
      ? withCredits(teamPrice(), "team", members())
      : t("billing.order.license.serverMembers", { count: teamMax() });
  };
  const teamPrice = () =>
    t("billing.order.license.teamDetail", {
      included: LICENSE_INCLUDED_USERS,
      price: formatMinorMoney(
        format,
        licenseOrderMonthly(licensePlan("team"), LICENSE_INCLUDED_USERS + 1, currency()) -
          licenseOrderMonthly(licensePlan("team"), LICENSE_INCLUDED_USERS, currency()),
        currency(),
      ),
    });
  const starterDetail = () =>
    starterFits()
      ? withCredits(t("billing.order.memberCount", { count: 1 }), "starter", 1)
      : t("billing.license.starter.inUse", { used: props.used ?? 0 });
  const licenseLine = () =>
    license() === "starter"
      ? t("billing.order.summary.starterLicense")
      : t("billing.order.summary.license", { count: members() });
  const serverName = (plan: HostedServerCatalogPlan) => t(PLAN_NAME[plan.id]);
  const serverDetail = (plan: HostedServerCatalogPlan) => t(BEST_FOR[plan.id]);
  const serverLine = () => {
    const plan = server();
    return plan ? t("billing.order.summary.server", { plan: serverName(plan), count: plan.memberLimit }) : "";
  };
  const totalUnit = () => {
    if (!buying()) return t("billing.order.unit.free");
    if (!props.inEu) return unit();
    return isYearly() ? t("billing.order.unit.monthBilledYearlyExclVat") : t("billing.order.unit.monthExclVat");
  };
  const planBadge = (plan: HostedServerCatalogPlan) => {
    if (plan.soldOut) return t("settings.hostedServers.plan.soldOut");
    return plan.id === "standard" ? t("billing.order.server.bestValue") : undefined;
  };
  const pickServer = (choice: ServerChoice) => {
    setServerId(choice);
    const plan = plans().find((item) => item.id === choice);
    if (!plan) return;
    const planTeamMax = Math.min(LICENSE_MAX_USERS, plan.memberLimit);
    if (planTeamMax < minTeam()) {
      if (license() === "team") setLicense(starterFits() ? "starter" : "none");
      return;
    }
    setMembers(clamp(members(), minTeam(), planTeamMax));
  };
  const pickLicense = (choice: LicenseChoice) => setLicense(choice);
  const chooseServer = (value: string) => {
    const choice = value === "none" ? "none" : plans().find((plan) => plan.id === value)?.id;
    if (choice && choice !== serverId()) pickServer(choice);
  };
  const chooseLicense = (value: string) => {
    if ((value === "none" || value === "starter" || value === "team") && value !== license()) pickLicense(value);
  };
  const hasServers = () => plans().length > 0;
  const heading = () => props.heading?.();
  const controls = () => (
    <div class="order-form-controls">
      <Segment
        label={t("billing.order.billing")}
        options={BILLING_INTERVALS.map((option) => ({
          id: option,
          label: option === "month" ? t("billing.order.monthly") : t("billing.order.yearly"),
        }))}
        value={interval()}
        onChange={setInterval}
      />
      <Show
        when={props.controlsMount}
        fallback={
          <Segment
            label={t("billing.order.currency")}
            options={shownCurrencies().map((option) => ({ id: option, label: option.toUpperCase() }))}
            value={currency()}
            disabled={props.currencyLocked}
            onChange={setCurrency}
          />
        }
      >
        <CurrencySelect
          label={t("billing.order.currency")}
          options={shownCurrencies()}
          value={currency()}
          disabled={props.currencyLocked}
          onChange={setCurrency}
        />
      </Show>
    </div>
  );

  const order = createMemo<OrderFormOrder>(() => {
    const choice = license();
    return {
      interval: interval(),
      currency: currency(),
      server: server()?.id ?? null,
      license:
        choice === "none"
          ? null
          : { tier: choice, users: choice === "team" ? Math.min(members(), LICENSE_MAX_USERS) : 1 },
    };
  });
  createEffect(order, (next) => {
    props.onOrderChange?.(next);
  });

  return (
    <div class={cx("order-form", props.class)} data-servers={hasServers() ? "" : undefined}>
      <Show
        when={props.controlsMount}
        fallback={
          <div class="order-form-top">
            {heading()}
            {controls()}
          </div>
        }
      >
        {(mount) => <Portal mount={mount()}>{controls()}</Portal>}
      </Show>

      <div class="order-form-frame">
        <Show when={hasServers()}>
          <section class="order-form-half" aria-labelledby={serverTitleId}>
            <div class="order-form-half-title">
              <h2 id={serverTitleId}>{t("billing.order.server.title")}</h2>
              <span class="order-form-yearly" data-active={isYearly() ? "" : undefined}>
                {t("billing.order.yearlySaving", { percent: yearlyPercent() })}
              </span>
              <Show when={props.customServer}>
                {(options) => <CustomServerDialog action={props.action} currency={currency()} options={options()} />}
              </Show>
            </div>
            <p class="order-form-half-summary">{t("billing.order.server.summary")}</p>
            <RadioGroup.Root
              class="order-form-choices"
              aria-labelledby={serverTitleId}
              value={serverId()}
              onChange={chooseServer}
            >
              <ChoiceRow
                value="none"
                title={props.noServerTitle ?? t("billing.order.server.none")}
                detail={t("billing.order.server.noneDetail")}
                price={0}
                currency={currency()}
                onSelect={chooseServer}
              />
              <For each={plans()}>
                {(plan) => (
                  <PlanSpecs plan={plan}>
                    <ChoiceRow
                      value={plan.id}
                      title={serverName(plan)}
                      badge={planBadge(plan)}
                      detail={serverDetail(plan)}
                      disabled={plan.soldOut === true}
                      price={planMonthlyPrice(plan, interval(), currency())}
                      fullPrice={planMonthlyPrice(plan, "month", currency())}
                      currency={currency()}
                      unit={unit()}
                      onSelect={chooseServer}
                    />
                  </PlanSpecs>
                )}
              </For>
            </RadioGroup.Root>
          </section>
        </Show>

        <section class="order-form-half" aria-labelledby={licenseTitleId}>
          <div class="order-form-half-title">
            <h2 id={licenseTitleId}>{t("billing.order.license.title")}</h2>
            <span class="order-form-yearly" data-active={isYearly() ? "" : undefined}>
              {t("billing.order.yearlySaving", { percent: LICENSE_YEAR_DISCOUNT_PERCENT })}
            </span>
            <Show when={props.licenseTrialEnd}>
              {(end) => (
                <span class="order-form-trial">
                  {t("billing.license.trial.until", { date: format.date(end(), LICENSE_TRIAL_DATE_FORMAT) })}
                </span>
              )}
            </Show>
          </div>
          <p class="order-form-half-summary">{t("billing.order.license.summary")}</p>
          <RadioGroup.Root
            class="order-form-choices"
            aria-labelledby={licenseTitleId}
            value={license()}
            onChange={chooseLicense}
          >
            <ChoiceRow
              value="none"
              title={t("billing.order.license.none")}
              detail={t("billing.order.license.noneDetail")}
              price={0}
              currency={currency()}
              onSelect={chooseLicense}
            />
            <ChoiceRow
              value="starter"
              title={t("billing.order.license.starter")}
              saving={bundleSaving()}
              detail={starterDetail()}
              disabled={!starterFits()}
              price={licensePrice("starter")}
              fullPrice={licenseList("starter")}
              currency={currency()}
              unit={unit()}
              onSelect={chooseLicense}
            />
            <ChoiceRow
              value="team"
              title={t("billing.order.license.team")}
              saving={teamSaving()}
              detail={teamDetail()}
              disabled={!teamFits()}
              price={licensePrice("team")}
              fullPrice={licenseList("team")}
              currency={currency()}
              unit={unit()}
              custom={teamCustom()}
              onSelect={chooseLicense}
              stepper={{
                value: members(),
                label: memberLabel(),
                min: minTeam(),
                max: teamStepMax(),
                disabled: !teamFits(),
                onChange: (value) => {
                  setMembers(value);
                  setLicense("team");
                },
              }}
            />
          </RadioGroup.Root>
        </section>

        <section class="order-form-summary">
          <h2 class="sr-only">{t("billing.order.summary.title")}</h2>
          <ul class="order-form-summary-lines order-form-summary-server">
            <SummaryLine
              open={server() !== undefined}
              label={serverLine()}
              value={serverFull()}
              currency={currency()}
            />
            <SummaryLine
              open={server() !== undefined && isYearly()}
              label={t("billing.order.summary.yearlyDiscount", { percent: yearlyPercent() })}
              value={serverFull() - serverCost()}
              currency={currency()}
              minus
            />
          </ul>
          <ul class="order-form-summary-lines order-form-summary-license">
            <SummaryLine open={priced()} label={licenseLine()} value={licenseFull()} currency={currency()} />
            <SummaryLine
              open={priced() && isYearly()}
              label={t("billing.order.summary.yearlyDiscount", { percent: LICENSE_YEAR_DISCOUNT_PERCENT })}
              value={licenseFull() - licenseCost()}
              currency={currency()}
              minus
            />
            <SummaryLine
              open={discount() > 0}
              label={t("billing.order.summary.bundleDiscount")}
              value={discount()}
              currency={currency()}
              minus
            />
          </ul>
          <ul class="order-form-summary-lines order-form-summary-personal">
            <SummaryLine open={!buying()} label={t("billing.order.summary.personal")} value={0} currency={currency()} />
          </ul>
          <div class="order-form-total">
            <span class="order-form-total-label">{t("billing.order.summary.total")}</span>
            <Show when={contact()}>
              <p class="order-form-price">
                <span class="order-form-price-amount">{t("billing.license.change.custom")}</span>
              </p>
              <div class="order-form-action">{props.contact?.()}</div>
            </Show>
            <Show when={!contact()}>
              <Price value={total()} currency={currency()} unit={totalUnit()} />
              <div class="order-form-action">{props.action(order)}</div>
            </Show>
          </div>
        </section>
      </div>
    </div>
  );
}
