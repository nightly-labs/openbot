import type { FollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import type {
  AssistanceChange,
  AssistanceOffer,
  AssistanceSettings,
  AssistanceSnapshot,
} from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import {
  type AssistanceDraft,
  alertHours,
  assistanceCosts,
  assistanceDraft,
  assistanceLimit,
  assistanceReport,
  assistanceStatus,
  assistanceUpdate,
  editedAssistance,
  type FollowUpGroup,
  followUpDateFormat,
  formatAlertHour,
  offerLabel,
  primarySelection,
  unavailableReason,
} from "@openbot/team-client/follow-ups";
import {
  ArrowUpRight,
  Button,
  buttonVariants,
  CalendarClock,
  Checkbox,
  ChevronDown,
  ChevronRight,
  CopyButton,
  DropdownMenu,
  Ellipsis,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
  Mail,
  SearchSelect,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SlidersHorizontal,
  Sparkles,
  SwitchField,
  Textarea,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Dynamic } from "@solidjs/web";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show, untrack } from "solid-js";
import type { FollowUpSettingsAction } from "./FollowUpsPanel";
import { CheckDetails, reveal } from "./PersonalFollowUpSettings";

const reserves = Array.from({ length: 101 }, (_, value) => value);
const startHours = alertHours.map((end) => alertHours.slice(0, end));
const endHours = alertHours.map((start) => alertHours.slice(start + 1));

function PreferenceSelect<Value extends string | number>(props: {
  label: string;
  description?: string | undefined;
  options: Value[];
  value: Value;
  format: (value: Value) => string;
  onChange: (value: Value) => void;
  disabled: boolean;
  mount: HTMLElement | undefined;
}) {
  const descriptionId = createUniqueId();
  const describedBy = () => (props.description ? descriptionId : undefined);
  return (
    <Item class="settings-modal-row">
      <ItemContent>
        <ItemTitle>{props.label}</ItemTitle>
        <Show when={props.description}>
          <ItemDescription id={descriptionId}>
            <bdi>{props.description}</bdi>
          </ItemDescription>
        </Show>
      </ItemContent>
      <ItemActions>
        <Select<Value>
          class="settings-modal-select"
          options={props.options}
          value={props.value}
          disabled={props.disabled}
          placement="bottom-end"
          optionTextValue={props.format}
          onChange={(value) => {
            if (value !== null && value !== props.value) props.onChange(value);
          }}
          itemComponent={(item) => <SelectItem item={item.item}>{props.format(item.item.rawValue)}</SelectItem>}
        >
          <SelectTrigger size="sm" aria-label={props.label} aria-describedby={describedBy()}>
            <SelectValue<Value>>{() => props.format(props.value)}</SelectValue>
          </SelectTrigger>
          <SelectContent mount={props.mount} />
        </Select>
      </ItemActions>
    </Item>
  );
}

type AlertProps = {
  pending: boolean;
  preferences: FollowUpPreferences;
  selectMount: HTMLElement | undefined;
  save: (value: FollowUpPreferences) => void;
};

export function AlertSettings(props: AlertProps) {
  const { t, format } = useText();
  const preferences = () => props.preferences;
  const timezone = () => (preferences().alerts ? preferences().timezone : undefined);
  const hourLabel = (hour: number) => formatAlertHour(hour, format);
  return (
    <div class="follow-up-settings-rows follow-up-alerts">
      <SwitchField
        label={t("agentSettings.notificationLevel.title")}
        description={timezone()}
        checked={preferences().alerts}
        disabled={props.pending}
        onChange={(alerts) => props.save({ ...preferences(), alerts })}
      />
      <Show when={preferences().alerts}>
        <For each={["startHour", "endHour"] as const}>
          {(field) => {
            const label = () => t(field === "startHour" ? "followUps.contactFrom" : "followUps.contactTo");
            const options = () =>
              (field === "startHour" ? startHours[preferences().endHour] : endHours[preferences().startHour]) ?? [];
            return (
              <PreferenceSelect
                label={label()}
                options={options()}
                value={preferences()[field]}
                disabled={props.pending}
                format={hourLabel}
                mount={props.selectMount}
                onChange={(hour) => props.save({ ...preferences(), [field]: hour })}
              />
            );
          }}
        </For>
      </Show>
    </div>
  );
}

type Commands = Pick<FollowUpSettingsAction, "assistance" | "pending" | "preferences" | "openMessage">;
type ServerControls = Commands & { group: FollowUpGroup; snapshot: AssistanceSnapshot };
type PanelProps = FollowUpSettingsAction & {
  selectMount: HTMLElement | undefined;
};

const aria = (value: boolean) => (value ? "true" : "false");

export function AssistancePanel(props: PanelProps) {
  const supported = createMemo(() => props.groups.filter((group) => group.hasAssistance));
  return (
    <Show when={supported().length}>
      <PrimaryAgents {...props} groups={supported()} multipleServers={props.groups.length > 1} />
    </Show>
  );
}

function ServerStatus(props: { server: FollowUpGroup; multiple: boolean; retry: (id: string) => void }) {
  const { t } = useText();
  return (
    <div class="follow-up-actions">
      <Show when={props.multiple}>
        <bdi>{props.server.name}</bdi>
      </Show>
      <span class="follow-up-note">
        {t(
          !props.server.online
            ? unavailableReason(props.server)
            : props.server.failed || props.server.snapshot
              ? "error.agent.followUpsRead"
              : "common.loading",
        )}
      </span>
      <Show when={props.server.online && (props.server.failed || props.server.snapshot)}>
        <Button variant="outline" size="sm" onClick={() => props.retry(props.server.id)}>
          {t("common.retry")}
        </Button>
      </Show>
    </div>
  );
}

function PrimaryAgents(props: PanelProps & { multipleServers: boolean }) {
  const { t } = useText();
  const [open, setOpen] = createSignal(false);
  createEffect(
    () => (open() ? props.viewDetails : null),
    (view) => {
      return view?.("settings");
    },
  );
  return (
    <details
      class="follow-up-data"
      aria-label={t("followUps.primary")}
      onToggle={(event) => {
        const panel = event.currentTarget;
        setOpen(panel.open);
        if (panel.open) reveal(panel);
      }}
    >
      <summary data-settings-row="followUps.primary">
        <span>{t("followUps.primary")}</span>
        <ChevronRight aria-hidden="true" />
      </summary>
      <Show when={open()}>
        <div class="follow-up-assistance">
          <For each={props.groups} keyed={(entry) => entry.id}>
            {(server) => (
              <section class="follow-up-settings-rows" aria-label={server().name}>
                <Show
                  when={server().online && !server().failed && server().assistance}
                  fallback={
                    <ServerStatus server={server()} multiple={props.multipleServers} retry={props.retryServer} />
                  }
                >
                  {(snapshot) => <PrimaryForm {...props} group={server()} snapshot={snapshot()} />}
                </Show>
              </section>
            )}
          </For>
        </div>
      </Show>
    </details>
  );
}

type AccountDraft = { revision: number; accountRevision: number; value: string };

function PrimaryForm(props: ServerControls & Pick<PanelProps, "selectMount"> & { multipleServers: boolean }) {
  const { t, format } = useText();
  const prefix = createUniqueId();
  let limits: HTMLDivElement | undefined;
  const [draft, setEdit] = createSignal<AssistanceDraft | null>(null);
  const setDraft = (value: AssistanceDraft | null) => setEdit(value && editedAssistance(props.snapshot, value));
  const current = () => draft() ?? assistanceDraft(props.snapshot);
  const settings = () => current().settings;
  const stale = () => current().revision !== props.snapshot.revision;
  const choice = createMemo(() => props.snapshot.choices.find((entry) => entry.selection === settings().selection));
  const quota = () => {
    const remaining = choice()?.remainingPercent;
    return remaining == null ? undefined : t("followUps.remaining", { value: format.percent(remaining / 100) });
  };
  const account = () => (settings().selection === props.snapshot.settings.selection ? props.snapshot.account : null);
  const selection = () => settings().selection ?? "";
  const hasDetails = createMemo(() =>
    Boolean(
      draft() ||
        props.snapshot.settings.agentId ||
        props.snapshot.account ||
        props.snapshot.usage.reviews ||
        props.snapshot.settings.dailyLimitCents ||
        props.snapshot.settings.reservePercent,
    ),
  );
  const [details, setDetails] = createSignal<boolean>((open) => hasDetails() && !!open);
  const off = () => ({ selection: "", name: t("followUps.off"), model: "" });
  const options = createMemo(() => {
    const names = new Map(props.group.snapshot?.agents.map((agent) => [agent.id, agent.name]));
    return [
      off(),
      ...props.snapshot.choices.map((entry) => ({
        selection: entry.selection,
        name: names.get(entry.agentId) ?? entry.agentId,
        model: `${entry.provider} · ${entry.model}`,
      })),
    ];
  });
  const selected = () => options().find((entry) => entry.selection === selection()) ?? off();
  const showModel = () => details() || settings().selection !== props.snapshot.settings.selection;
  const agentTitle = () => (props.multipleServers ? props.group.name : t("followUps.agent"));
  const paused = () => !props.preferences.enabled || props.group.snapshot?.settings.enabled === false;
  const contactHint = () => {
    if (paused()) return t("followUps.paused");
    if (!props.preferences.alerts) return t("followUps.silent");
    return t(settings().contact ? "followUps.paceHint" : "followUps.listOnlyHint");
  };
  const update = (patch: Partial<AssistanceSettings>) =>
    setDraft({ ...current(), settings: { ...settings(), ...patch } });
  const command = () => assistanceUpdate(props.snapshot, current());
  const [accountDraft, setAccountDraft] = createSignal<AccountDraft | null>(null);
  const accountEditing = () => !!account() && !!accountDraft();
  createEffect(
    () => !!draft() || accountEditing(),
    (editing) => {
      if (editing && limits) reveal(limits);
    },
  );
  const locked = () => props.pending || stale() || accountEditing();
  const busy = () => props.pending || !!draft();
  const resetDisabled = () => busy() || accountEditing();
  const contactDisabled = () => locked() || paused() || !props.preferences.alerts || (!draft() && !command());
  const saveDisabled = () => locked() || !command();
  const status = createMemo(() =>
    assistanceStatus(props.snapshot, props.preferences.timezone, t, format, settings(), false),
  );
  const date = (time: string) => format.date(new Date(time), followUpDateFormat(time, props.preferences.timezone));
  const report = createMemo(() => {
    const lines = assistanceReport(props.snapshot, props.preferences.timezone, t, format);
    const { lastCheckedAt, nextCheckAt } = props.snapshot;
    if (lastCheckedAt) lines.push(t("followUps.checked", { time: date(lastCheckedAt) }));
    if (nextCheckAt) lines.push(t("followUps.next", { time: date(nextCheckAt) }));
    const shared = account();
    if (shared) lines.push(t("followUps.sharedBudget"), ...assistanceCosts(shared, t, format));
    return lines;
  });
  const change = (value: AssistanceChange) => props.assistance(props.group.id, value);
  function setContact(contact: boolean) {
    if (draft()) return update({ contact });
    void change({ kind: "settings", revision: props.snapshot.revision, settings: { ...settings(), contact } });
  }
  async function save() {
    const next = command();
    if (next && (await change(next))) setDraft(null);
  }
  return (
    <>
      <Item class="settings-modal-row">
        <ItemContent class="follow-up-agent-heading">
          <div class="follow-up-agent-option">
            <ItemTitle>
              <bdi>{agentTitle()}</bdi>
            </ItemTitle>
            <Show when={showModel() && selected()?.model}>
              {(model) => (
                <ItemDescription>
                  <bdi>{model()}</bdi>
                </ItemDescription>
              )}
            </Show>
          </div>
          <Show when={hasDetails()}>
            <Button
              size="xs"
              variant="ghost"
              aria-expanded={aria(details())}
              aria-controls={`${prefix}-details`}
              onClick={() => {
                if (!details() && limits) reveal(limits);
                setDetails((open) => !open);
              }}
            >
              <SlidersHorizontal aria-hidden="true" />
              {t("followUps.budgetButton")}
            </Button>
          </Show>
        </ItemContent>
        <ItemActions>
          <SearchSelect
            class="settings-modal-select"
            size="sm"
            placement="bottom-end"
            aria-label={t("followUps.primary")}
            aria-describedby={`${prefix}-help`}
            disabled={locked()}
            options={options()}
            value={selected()}
            optionValue={(option) => (option.selection ? `agent:${option.selection}` : "off")}
            optionTextValue={(option) => `${option.name} ${option.model}`}
            label={(option) => option.name}
            itemContent={(option) => (
              <span class="follow-up-agent-option">
                <bdi>{option.name}</bdi>
                <Show when={option.model}>
                  <bdi class="follow-up-note">{option.model}</bdi>
                </Show>
              </span>
            )}
            mount={props.selectMount}
            onChange={(option) => {
              if (option.selection !== selection()) update(primarySelection(props.snapshot, option.selection));
            }}
          />
        </ItemActions>
      </Item>
      <span id={`${prefix}-help`} class={props.snapshot.choices.length ? "sr-only" : "follow-up-note"}>
        {t(props.snapshot.choices.length ? "followUps.selectModel" : "followUps.noAgents")}
      </span>
      <Show when={settings().agentId && settings().selection !== props.snapshot.settings.selection}>
        <p class="follow-up-note">{t("followUps.primaryInfo")}</p>
      </Show>
      <Show when={choice() && !choice()?.priced}>
        <label class="follow-up-choice" for={prefix}>
          <Checkbox
            id={prefix}
            disabled={locked()}
            checked={settings().allowUnpriced}
            onChange={(event) => update({ allowUnpriced: event.currentTarget.checked })}
          />
          {t("followUps.unpriced")}
        </label>
        <Show when={assistanceLimit(current().limit) !== null}>
          <p role="alert">{t("followUps.priceNeeded")}</p>
        </Show>
      </Show>
      <Show when={settings().agentId}>
        <SwitchField
          label={t("followUps.contact")}
          description={contactHint()}
          checked={settings().contact}
          disabled={contactDisabled()}
          onChange={setContact}
        />
      </Show>
      <Show when={status().length}>
        <div class="follow-up-field" aria-live="polite">
          <For each={status()}>{(line) => <span class="follow-up-note">{line}</span>}</For>
        </div>
      </Show>
      <div ref={limits} class="follow-up-settings-rows follow-up-limits">
        <div id={`${prefix}-details`} hidden={!details()}>
          <fieldset class="follow-up-settings-rows" disabled={locked()}>
            <LimitInput
              value={current().limit}
              spent={props.snapshot.usage.costMicros}
              onChange={(limit) => setDraft({ ...current(), limit })}
            />
          </fieldset>
          <Show when={account()}>
            {(shared) => (
              <AccountLimit
                account={shared()}
                snapshot={props.snapshot}
                disabled={busy()}
                change={change}
                draft={accountDraft()}
                setDraft={setAccountDraft}
              />
            )}
          </Show>
          <div class="follow-up-settings-rows">
            <PreferenceSelect
              label={t("followUps.keepAvailable")}
              description={quota()}
              options={reserves}
              value={settings().reservePercent}
              disabled={locked()}
              format={(value) => format.percent(value / 100)}
              mount={props.selectMount}
              onChange={(reservePercent) => update({ reservePercent })}
            />
            <CheckDetails notice={<span class="follow-up-note">{t("followUps.budgetEstimate")}</span>}>
              <For each={report()}>{(line) => <span>{line}</span>}</For>
            </CheckDetails>
          </div>
          <Show
            when={
              choice() && settings().selection === props.snapshot.settings.selection && props.snapshot.routines.length
            }
          >
            <p class="follow-up-note">{t("followUps.independent")}</p>
            <For each={props.snapshot.routines} keyed={(routine) => routine.id}>
              {(routine) => (
                <div class="follow-up-inset">
                  <strong dir="auto">{routine().name}</strong>
                  <bdi>{routine().id}</bdi>
                  <span class="follow-up-note">{t("followUps.next", { time: date(routine().nextRunAt) })}</span>
                  <Show when={routine().expression}>
                    {(expression) => (
                      <bdi>
                        {expression()} · {routine().timezone}
                      </bdi>
                    )}
                  </Show>
                </div>
              )}
            </For>
          </Show>
        </div>
        <Show when={draft() || props.snapshot.issue === "access" || props.snapshot.issue === "model"}>
          <div class="follow-up-actions">
            <Show when={stale()}>
              <p role="alert">{t("error.agent.followUpsStale")}</p>
            </Show>
            <Button size="sm" variant="outline" disabled={props.pending} onClick={() => setDraft(null)}>
              {t(stale() ? "common.retry" : "common.cancel")}
            </Button>
            <Button size="sm" class="follow-up-save" disabled={saveDisabled()} onClick={() => void save()}>
              {t("common.save")}
            </Button>
          </div>
        </Show>
      </div>
      <Show when={props.snapshot.stopped.length + props.snapshot.quiet.length + props.snapshot.ratings.length}>
        <div class="follow-up-field">
          <For each={props.snapshot.ratings.filter((entry) => entry.accepted)}>
            {(entry) => (
              <p>
                {t(offerLabel[entry.kind])} · {t("followUps.useful")}
              </p>
            )}
          </For>
          <For each={props.snapshot.stopped}>
            {(kind) => (
              <p>
                {t(offerLabel[kind])} · {t("followUps.off")}
              </p>
            )}
          </For>
          <For each={props.snapshot.quiet}>
            {(row) => (
              <p>
                {t(offerLabel[row.kind])} · {t("followUps.fewerAlerts", { time: date(row.until) })}
              </p>
            )}
          </For>
          <Button
            size="sm"
            variant="outline"
            disabled={resetDisabled()}
            onClick={() => void change({ kind: "reset", revision: props.snapshot.revision })}
          >
            {t("followUps.restore")}
          </Button>
        </div>
      </Show>
    </>
  );
}

function centsText(dollars: string) {
  const text = dollars.trim().replace(/[٠-٩۰-۹]/gu, (digit) => String(digit.charCodeAt(0) % 16));
  const match = /^(\d*)(?:[.,٫](\d{0,2}))?$/.exec(text);
  if (!match || (!match[1] && !match[2])) return text;
  return `${match[1]}${(match[2] ?? "").padEnd(2, "0")}`.replace(/^0+(?=\d)/, "");
}

function LimitInput(props: { account?: boolean; spent: number; value: string; onChange: (value: string) => void }) {
  const { t, format } = useText();
  const id = createUniqueId();
  const [input, setInput] = createSignal<string | null>(null);
  const cents = () => assistanceLimit(props.value);
  const invalid = () => cents() === undefined;
  const spent = () =>
    props.spent < 10_000 ? `<${format.currencyUsd(0.01)}` : format.currencyUsd(props.spent / 1_000_000);
  const dollars = () => {
    const text = input();
    if (text !== null && centsText(text) === props.value) return text;
    const value = cents();
    if (value == null) return "";
    return format.number(value / 100, { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const describedBy = () => (invalid() ? id : undefined);
  const invalidAttribute = (): "true" | "false" => (invalid() ? "true" : "false");
  return (
    <Item class="settings-modal-row">
      <ItemContent>
        <ItemTitle>
          <label for={`${id}-input`}>{t(props.account ? "followUps.sharedBudget" : "followUps.dailyBudget")}</label>
        </ItemTitle>
        <Show when={props.spent > 0 && !invalid()}>
          <ItemDescription>{t("followUps.spentToday", { amount: spent() })}</ItemDescription>
        </Show>
        <Show when={invalid()}>
          <span role="alert" id={id}>
            {t("followUps.invalidBudget", { min: format.currencyUsd(0.01), max: format.currencyUsd(10_000) })}
          </span>
        </Show>
      </ItemContent>
      <ItemActions>
        <Input
          id={`${id}-input`}
          class="settings-modal-select"
          size="sm"
          inputmode="decimal"
          placeholder={t("followUps.noLimit")}
          aria-invalid={invalidAttribute()}
          aria-describedby={describedBy()}
          value={dollars()}
          onValueChange={(value) => {
            setInput(value);
            props.onChange(centsText(value));
          }}
          onBlur={() => {
            if (!invalid()) setInput(null);
          }}
        />
      </ItemActions>
    </Item>
  );
}

function AccountLimit(props: {
  account: NonNullable<AssistanceSnapshot["account"]>;
  snapshot: AssistanceSnapshot;
  disabled: boolean;
  draft: AccountDraft | null;
  setDraft: (value: AccountDraft | null) => void;
  change: (command: AssistanceChange) => Promise<boolean>;
}) {
  const { t } = useText();
  const current = () =>
    props.draft ?? {
      revision: props.snapshot.revision,
      accountRevision: props.account.revision,
      value: String(props.account.dailyLimitCents ?? ""),
    };
  const stale = () =>
    current().revision !== props.snapshot.revision || current().accountRevision !== props.account.revision;
  const saveDisabled = () => stale() || assistanceLimit(current().value) === undefined;
  async function save() {
    const { revision, accountRevision, value } = current();
    const dailyLimitCents = assistanceLimit(value);
    if (
      !stale() &&
      dailyLimitCents !== undefined &&
      (await props.change({ kind: "account", revision, accountRevision, dailyLimitCents }))
    )
      props.setDraft(null);
  }
  return (
    <fieldset class="follow-up-settings-rows follow-up-account-limit" disabled={props.disabled}>
      <LimitInput
        account
        spent={props.account.costMicros}
        value={current().value}
        onChange={(value) =>
          props.setDraft(value === String(props.account.dailyLimitCents ?? "") ? null : { ...current(), value })
        }
      />
      <Show when={props.draft}>
        <div class="follow-up-actions">
          <Show when={stale()}>
            <p role="alert">{t("error.agent.followUpsStale")}</p>
          </Show>
          <Button size="sm" variant="outline" onClick={() => props.setDraft(null)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" disabled={saveDisabled()} onClick={() => void save()}>
            {t("common.save")}
          </Button>
        </div>
      </Show>
    </fieldset>
  );
}

const offerIcons = { conflict: CalendarClock, nextStep: Sparkles, unblocked: Mail };

export function AssistanceOffers(props: Commands & { group: FollowUpGroup; showServer?: boolean }) {
  return (
    <Show when={props.group.online && !props.group.failed && props.group.assistance}>
      {(snapshot) => (
        <For each={snapshot().offers} keyed={(offer) => offer.id}>
          {(offer) => <Offer {...props} snapshot={snapshot()} offer={offer()} />}
        </For>
      )}
    </Show>
  );
}

function Offer(props: ServerControls & { offer: AssistanceOffer; showServer?: boolean }) {
  const { t, format } = useText();
  const [text, setText] = createSignal(untrack(() => props.offer.draft));
  const date = (time: string) => format.date(new Date(time), followUpDateFormat(time, props.preferences.timezone));
  const later = () => props.offer.laterUntil;
  function change(action: Extract<AssistanceChange, { kind: "offer" }>["action"]) {
    void props.assistance(props.group.id, {
      kind: "offer",
      action,
      id: props.offer.id,
      version: props.offer.version,
      revision: props.snapshot.revision,
    });
  }
  function open(id: string | null) {
    const agent = props.snapshot.settings.agentId;
    if (agent && id) props.openMessage(props.group.id, agent, id);
  }
  const [sources, setSources] = createSignal(false);
  const sourcesId = createUniqueId();
  const moreLabel = () => `${t("followUps.more")} · ${t(offerLabel[props.offer.kind])}`;
  return (
    <article class="follow-up-row follow-up-suggestion" aria-label={t(offerLabel[props.offer.kind])}>
      <div class="follow-up-suggestion-heading">
        <Dynamic component={offerIcons[props.offer.kind]} aria-hidden="true" />
        <div class="follow-up-suggestion-title">
          <strong>{t(offerLabel[props.offer.kind])}</strong>
          <Show when={props.showServer}>
            <bdi class="follow-up-note">{props.group.name}</bdi>
          </Show>
          <Show when={later()}>
            {(time) => (
              <time class="follow-up-note" datetime={time()}>
                {t("followUps.snoozed", { time: date(time()) })}
              </time>
            )}
          </Show>
        </div>
        <Button
          size="sm"
          variant="ghost"
          class="follow-up-evidence-button"
          aria-controls={sourcesId}
          aria-expanded={aria(sources())}
          onClick={() => setSources((open) => !open)}
        >
          {t("followUps.sources")}
          <ChevronDown aria-hidden="true" />
        </Button>
        <DropdownMenu.Root placement="bottom-end" gutter={4}>
          <DropdownMenu.Trigger
            aria-label={moreLabel()}
            class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            disabled={props.pending}
          >
            <Ellipsis aria-hidden="true" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content class="follow-up-suggestion-menu">
              <DropdownMenu.Item disabled={props.pending} onSelect={() => change(later() ? "resume" : "later")}>
                {t(later() ? "followUps.unsnooze" : "followUps.later")}
              </DropdownMenu.Item>
              <DropdownMenu.Item disabled={props.pending} onSelect={() => change("accept")}>
                {t("followUps.useful")}
              </DropdownMenu.Item>
              <DropdownMenu.Item disabled={props.pending} onSelect={() => change("dismiss")}>
                {t("followUps.skip")}
              </DropdownMenu.Item>
              <DropdownMenu.Separator />
              <DropdownMenu.Item disabled={props.pending} onSelect={() => change("stop")}>
                {t("followUps.stop")}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      <p dir="auto">{props.offer.message}</p>
      <div class="follow-up-suggestion-draft">
        <Textarea
          dir="auto"
          aria-label={t("followUps.viewDraft")}
          rows={2}
          value={text()}
          onInput={(event) => setText(event.currentTarget.value)}
        />
        <CopyButton value={text()} iconOnly title={t("common.copy")} />
      </div>
      <div id={sourcesId} hidden={!sources()}>
        <For each={props.offer.sources}>
          {(source) => {
            const evidenceId = createUniqueId();
            return (
              <div class="follow-up-evidence">
                <blockquote id={evidenceId} dir="auto">
                  {source.evidence}
                </blockquote>
                <Show
                  when={source.messageId}
                  fallback={
                    <span class="follow-up-note">
                      {t("followUps.mailbox")} · {date(source.at)}
                    </span>
                  }
                >
                  <Button
                    size="sm"
                    variant="link"
                    aria-label={`${t("followUps.openChat")} · ${date(source.at)}`}
                    aria-describedby={evidenceId}
                    disabled={props.pending}
                    onClick={() => open(source.messageId)}
                  >
                    <time datetime={source.at}>{date(source.at)}</time>
                    <ArrowUpRight aria-hidden="true" />
                  </Button>
                </Show>
              </div>
            );
          }}
        </For>
      </div>
    </article>
  );
}
