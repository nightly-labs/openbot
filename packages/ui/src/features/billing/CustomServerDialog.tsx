import type { BillingCurrency } from "@openbot/contracts/billing";
import {
  disks,
  type ExtraStorage,
  type Location,
  locations,
  type Machine,
  machines,
  monthlyPrice,
  parseConfiguredServer,
  serverConfiguration,
} from "@openbot/contracts/configured-server";
import type { PricingOrder } from "@openbot/contracts/license";
import { Badge } from "@openbot/ui/badge";
import { Button, IconButton } from "@openbot/ui/button";
import { Dialog, RadioGroup } from "@openbot/ui/complex";
import { Clock3, Cpu, HardDrive, MemoryStick, RefreshCw, SlidersHorizontal, X } from "@openbot/ui/icons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui/select";
import type { JSX } from "@solidjs/web";
import { type Accessor, createEffect, createMemo, createSignal, createStore, For, Show, untrack } from "solid-js";
import { useText } from "../../text";
import { measureRegionalLatency } from "./custom-server";
import { formatMinorMoney } from "./money";
import "./custom-server.css";

const machineOptions = [...machines];
const diskOptions = [...disks];

export interface CustomServerOptions {
  initialConfiguration?: string | undefined;
  completed?: boolean | undefined;
  error?: string | undefined;
  measureLatency?: ((code: string) => Promise<number | null>) | undefined;
  disabled?: boolean | undefined;
}

function createLatency(open: Accessor<boolean>, options: Accessor<CustomServerOptions>) {
  const { t, format } = useText();
  const [results, setResults] = createSignal<Partial<Record<Location["code"], number | null>>>({});
  const [attempt, setAttempt] = createSignal(0);
  createEffect(
    () => (open() ? { attempt: attempt(), measure: options().measureLatency } : null),
    (run) => {
      if (run === null) return;
      const controller = new AbortController();
      setResults({});
      for (const location of locations) {
        const measurement = run.measure?.(location.code) ?? measureRegionalLatency(location.code, controller.signal);
        void measurement
          .catch(() => null)
          .then((ms) => {
            if (!controller.signal.aborted) setResults((current) => ({ ...current, [location.code]: ms }));
          });
      }
      return () => controller.abort();
    },
  );
  const measuring = () => Object.keys(results()).length < locations.length;
  const ordered = createMemo<Location[]>((previous) => {
    if (measuring()) return previous ?? [...locations];
    const time = (location: Location) => results()[location.code] ?? Infinity;
    return [...locations].sort((a, b) => time(a) - time(b));
  });
  const preferred = createMemo(() => {
    const first = ordered()[0];
    return !measuring() && first && results()[first.code] != null ? first : undefined;
  });
  function quality(location: Location) {
    const ms = results()[location.code];
    if (ms == null) return undefined;
    if (ms <= 80) return "low";
    return ms <= 150 ? "medium" : "high";
  }
  function latency(location: Location) {
    const ms = results()[location.code];
    if (ms === undefined) return t("server.join.checking");
    return ms === null
      ? t("server.settings.signalHomeNoAnswer")
      : t("server.settings.signalHomeLatency", { latency: format.number(ms) });
  }
  return { ordered, preferred, quality, latency, measuring, recheck: () => setAttempt((n) => n + 1) };
}

function createQuote(
  open: Accessor<boolean>,
  currency: Accessor<BillingCurrency>,
  options: Accessor<CustomServerOptions>,
) {
  const { t, format, locale } = useText();
  const countries = createMemo(() => new Intl.DisplayNames([locale()], { type: "region" }));
  const country = (location: Location) => countries().of(location.country) ?? location.country;
  const gb = (size: number) => t("billing.order.server.specs.size", { size: format.number(size) });
  const processor = (machine: Machine) => `${machine.cpu} ${t("billing.order.server.specs.vcpu")}`;
  const memory = (machine: Machine) => `${gb(machine.ram)} ${t("billing.order.server.specs.memory")}`;
  const [menuMount, setMenuMount] = createSignal<HTMLElement>();
  const latency = createLatency(open, options);
  const initial = untrack(() => parseConfiguredServer(options().initialConfiguration));
  const [selected, selectLocation] = createSignal<Location | undefined>(initial?.location);
  const location = () => selected() ?? latency.ordered()[0] ?? locations[0];
  const [choice, set] = createStore<{ machine: Machine; disk: ExtraStorage }>({
    machine: initial?.machine ?? machines[0],
    disk: initial?.disk ?? 200,
  });
  const price = (location: Location, base: number, disk = 0) =>
    formatMinorMoney(format, monthlyPrice(location, currency(), base, disk), currency());
  const base = (machine: Machine) => price(location(), location().base[machine.cpu]);
  const extra = (gb: ExtraStorage) => price(location(), 0, location().disk[gb]);
  const total = (location: Location) => price(location, location.base[choice.machine.cpu], location.disk[choice.disk]);
  const storage = () => choice.machine.disk + choice.disk;
  return {
    ...latency,
    location,
    selectLocation,
    choice,
    set,
    base,
    extra,
    total,
    storage,
    menuMount,
    setMenuMount,
    currency,
    gb,
    processor,
    memory,
    country,
    t,
  };
}

type Quote = ReturnType<typeof createQuote>;

function MachineField(q: Quote) {
  const label = (m: Machine) => `${q.processor(m)} · ${q.memory(m)}`;
  return (
    <div class="so-field">
      {q.t("billing.custom.size")}
      <Select<Machine>
        options={machineOptions}
        optionValue={q.processor}
        optionTextValue={label}
        value={q.choice.machine}
        onChange={(value) => {
          if (value)
            q.set((s) => {
              s.machine = value;
            });
        }}
        itemComponent={(p) => (
          <SelectItem item={p.item}>
            {label(p.item.rawValue)} · {q.gb(p.item.rawValue.disk)} {q.t("billing.custom.nvme")} ·{" "}
            {q.base(p.item.rawValue)}
          </SelectItem>
        )}
      >
        <SelectTrigger aria-label={q.t("billing.custom.size")}>
          <SelectValue<Machine>>
            {(s) => (
              <span class="so-pair">
                <span>{label(s.selectedOption())}</span>
                <strong>{q.base(s.selectedOption())}</strong>
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent mount={q.menuMount()} class="server-options-menu" />
      </Select>
    </div>
  );
}

function DiskField(q: Quote) {
  const size = (gb: ExtraStorage) => (gb === 0 ? q.t("billing.custom.none") : `+${q.gb(gb)}`);
  const cost = (gb: ExtraStorage) => (gb === 0 ? q.t("billing.license.credits.included") : `+${q.extra(gb)}`);
  return (
    <div class="so-field">
      {q.t("billing.custom.storage")}
      <Select<ExtraStorage>
        options={diskOptions}
        optionTextValue={size}
        value={q.choice.disk}
        onChange={(value) => {
          if (value !== null)
            q.set((s) => {
              s.disk = value;
            });
        }}
        itemComponent={(p) => (
          <SelectItem item={p.item}>
            {size(p.item.rawValue)} · {cost(p.item.rawValue)}
          </SelectItem>
        )}
      >
        <SelectTrigger aria-label={q.t("billing.custom.storage")}>
          <SelectValue<ExtraStorage>>
            {(s) => (
              <span class="so-pair">
                <span>{size(s.selectedOption())}</span>
                <strong>{cost(s.selectedOption())}</strong>
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent mount={q.menuMount()} class="server-options-menu" />
      </Select>
    </div>
  );
}

function Specs(q: Quote) {
  return (
    <div class="so-specs">
      <span>
        <Cpu aria-hidden="true" />
        <strong>{q.processor(q.choice.machine)}</strong>
      </span>
      <span>
        <MemoryStick aria-hidden="true" />
        <strong>{q.memory(q.choice.machine)}</strong>
      </span>
      <span>
        <HardDrive aria-hidden="true" />
        <strong>
          {q.gb(q.storage())} {q.t("billing.custom.nvme")}
        </strong>
      </span>
    </div>
  );
}

function LocationList(q: Quote) {
  return (
    <RadioGroup.Root
      class="so-places"
      aria-label={q.t("billing.custom.location")}
      value={q.location().code}
      onChange={(value) => {
        const location = locations.find((l) => l.code === value);
        if (location) q.selectLocation(location);
      }}
    >
      <div class="so-city-heading">
        <span>{q.t("billing.custom.location")}</span>
        <span>{q.t("billing.custom.latency")}</span>
        <span>{q.t("billing.custom.monthly")}</span>
      </div>
      <For each={q.ordered()}>
        {(location) => (
          <RadioGroup.Item class="order-form-choice" value={location.code}>
            <RadioGroup.ItemInput />
            <RadioGroup.ItemLabel class="so-city">
              <span class="so-place">
                <span class="order-form-choice-dot" aria-hidden="true" />
                <span class="so-city-name">
                  <strong>{q.t(location.city)}</strong> <span>{q.country(location)}</span>
                </span>
                <Show when={q.preferred() === location}>
                  <Badge variant="success-light">{q.t("billing.custom.preferred")}</Badge>
                </Show>
              </span>
              <span class="so-latency" data-quality={q.quality(location)}>
                <span class="sr-only">{q.t("billing.custom.device")} </span>
                {q.latency(location)}
              </span>
              <strong>
                {q.total(location)}
                <span class="sr-only"> {q.t("billing.order.unit.month")}</span>
              </strong>
            </RadioGroup.ItemLabel>
          </RadioGroup.Item>
        )}
      </For>
    </RadioGroup.Root>
  );
}

function Breakdown(q: Quote) {
  return (
    <div class="so-breakdown">
      <div class="so-pair">
        <span class="so-latency-label">
          {q.t("billing.custom.device")}
          <IconButton
            variant="ghost"
            size="icon-xs"
            label={q.t("billing.custom.retry")}
            disabled={q.measuring()}
            onClick={q.recheck}
          >
            <RefreshCw aria-hidden="true" />
          </IconButton>
        </span>
        <strong class="so-latency" data-quality={q.quality(q.location())} aria-live="polite">
          {q.latency(q.location())}
        </strong>
      </div>
      <div class="so-pair">
        <span>{q.t("billing.custom.included", { size: q.gb(q.choice.machine.disk) })}</span>
        <strong>{q.base(q.choice.machine)}</strong>
      </div>
      <div class="so-pair">
        <span>
          {q.t("billing.custom.storage")} · {q.gb(q.choice.disk)}
        </span>
        <strong>{q.extra(q.choice.disk)}</strong>
      </div>
    </div>
  );
}

export function CustomServerDialog(props: {
  currency: BillingCurrency;
  options: CustomServerOptions;
  action: (order: Accessor<PricingOrder>) => JSX.Element;
}) {
  const { t } = useText();
  const [open, setOpen] = createSignal(untrack(() => Boolean(props.options.initialConfiguration)));
  const q = createQuote(
    open,
    () => props.currency,
    () => props.options,
  );
  let title: HTMLElement | undefined;
  const order = createMemo<PricingOrder>(() => ({
    server: "pro",
    interval: "month",
    license: null,
    currency: props.currency,
    configuration: serverConfiguration(q.location(), q.choice.machine, q.choice.disk, props.currency),
  }));
  const close = () => setOpen(false);
  createEffect(
    () => props.options.completed,
    (completed) => {
      if (completed) close();
    },
  );
  return (
    <>
      <Button
        class="server-options-trigger"
        variant="outline"
        size="sm"
        disabled={props.options.disabled}
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal aria-hidden="true" />
        {t("billing.custom.action")}
      </Button>
      <Dialog.Root open={open()} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay class="server-options-overlay">
            <Dialog.Content
              ref={q.setMenuMount}
              class="server-options"
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                title?.focus();
              }}
            >
              <header class="so-pair">
                <Dialog.Title
                  ref={(el) => {
                    title = el;
                  }}
                  as="h2"
                  tabindex={-1}
                >
                  {t("billing.custom.title")}
                </Dialog.Title>
                <Button variant="ghost" size="icon-sm" aria-label={t("common.close")} onClick={close}>
                  <X aria-hidden="true" />
                </Button>
              </header>
              <div class="so-split">
                <LocationList {...q} />
                <div class="so-settings">
                  <MachineField {...q} />
                  <DiskField {...q} />
                  <Specs {...q} />
                  <Breakdown {...q} />
                  <div class="so-delivery">
                    <Clock3 aria-hidden="true" />
                    <div>
                      <strong>{t("billing.custom.delivery")}</strong>
                      <p>{t("billing.custom.billingStart")}</p>
                    </div>
                  </div>
                </div>
              </div>
              <footer class="so-pair">
                <div aria-live="polite" aria-atomic="true">
                  <div class="so-total">
                    <strong>{q.total(q.location())}</strong> {q.currency().toUpperCase()}{" "}
                    {t("billing.order.unit.month")}
                  </div>
                  <Dialog.Description>{t("billing.custom.tax")}</Dialog.Description>
                </div>
                <div class="so-actions">
                  <Show when={props.options.error}>{(error) => <div role="alert">{error()}</div>}</Show>
                  {props.action(order)}
                </div>
              </footer>
            </Dialog.Content>
          </Dialog.Overlay>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
