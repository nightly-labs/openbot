import type { FollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import {
  type AssistanceChange,
  type AssistanceOffer,
  type AssistanceSettings,
  type AssistanceSnapshot,
  CONTACT_FREQUENCIES,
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
  frequencyLabel,
  offerLabel,
  primarySelection,
} from "@openbot/team-client/follow-ups";
import {
  ArrowUpRight,
  Button,
  buttonVariants,
  CalendarClock,
  Checkbox,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CopyButton,
  DropdownMenu,
  Ellipsis,
  Input,
  Mail,
  NativeSelect,
  SlidersHorizontal,
  Sparkles,
  SwitchField,
  Textarea,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Dynamic } from "@solidjs/web";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show, untrack } from "solid-js";
import type { FollowUpSettingsAction } from "./FollowUpsPanel";

export function AlertHours(props: {
  optionsId: string;
  preferences: FollowUpPreferences;
  pending: boolean;
  save: (value: FollowUpPreferences) => void;
}) {
  const { t, format } = useText();
  const preferences = () => props.preferences;
  return (
    <details class="follow-up-options" name={props.optionsId} aria-label={t("followUps.alerts")}>
      <summary>
        <ChevronLeft class="follow-up-back" aria-hidden="true" />
        <span>{t("followUps.alerts")}</span>
        <ChevronRight class="follow-up-forward" aria-hidden="true" />
      </summary>
      <div class="follow-up-sources follow-up-hours">
        <SwitchField
          label={t("followUps.alerts")}
          checked={preferences().alerts}
          disabled={props.pending}
          onChange={(alerts) => props.save({ ...preferences(), alerts })}
        />
        <Show when={preferences().alerts}>
          <div class="follow-up-grid">
            <For each={["startHour", "endHour"] as const}>
              {(field) => (
                <label class="follow-up-field">
                  <span>{t(field === "startHour" ? "followUps.contactFrom" : "followUps.contactTo")}</span>
                  <NativeSelect
                    value={String(preferences()[field])}
                    disabled={props.pending}
                    onChange={(event) => props.save({ ...preferences(), [field]: Number(event.currentTarget.value) })}
                  >
                    <For
                      each={alertHours.filter((hour) =>
                        field === "startHour" ? hour < preferences().endHour : hour > preferences().startHour,
                      )}
                    >
                      {(hour) => <option value={String(hour)}>{formatAlertHour(hour, format)}</option>}
                    </For>
                  </NativeSelect>
                </label>
              )}
            </For>
          </div>
          <span class="follow-up-note">{preferences().timezone}</span>
        </Show>
      </div>
    </details>
  );
}

type Commands = Pick<FollowUpSettingsAction, "assistance" | "pending" | "preferences" | "openMessage">;
type ServerControls = Commands & { group: FollowUpGroup; snapshot: AssistanceSnapshot };
type PanelProps = FollowUpSettingsAction & { reveal: (element: HTMLElement) => void };

const aria = (value: boolean) => (value ? "true" : "false");

export function AssistancePanel(props: PanelProps) {
  const supported = createMemo(() => props.groups.filter((group) => group.hasAssistance));
  return (
    <Show when={supported().length}>
      <PrimaryAgents {...props} groups={supported()} multipleServers={props.groups.length > 1} />
    </Show>
  );
}

function PrimaryAgents(props: PanelProps & { multipleServers: boolean }) {
  const { t } = useText();
  const [open, setOpen] = createSignal(false);
  createEffect(
    () => (open() ? props.viewDetails : null),
    (view) => {
      return view?.();
    },
  );
  return (
    <details
      class="follow-up-data"
      aria-label={t("followUps.primary")}
      onToggle={(event) => {
        const panel = event.currentTarget;
        setOpen(panel.open);
        if (panel.open) props.reveal(panel);
      }}
    >
      <summary data-settings-row="followUps.primary">
        <span>{t("followUps.primary")}</span>
        <ChevronRight aria-hidden="true" />
      </summary>
      <Show when={open()}>
        <div class="follow-up-fields follow-up-assistance">
          <For each={props.groups} keyed={(entry) => entry.id}>
            {(server) => (
              <section class="follow-up-sources" aria-label={server().name}>
                <Show when={props.multipleServers}>
                  <h3 dir="auto">{server().name}</h3>
                </Show>
                <Show
                  when={server().online && !server().failed && server().assistance}
                  fallback={
                    <div class="follow-up-actions">
                      <span class="follow-up-note">
                        {t(
                          !server().online
                            ? "followUps.offline"
                            : server().failed || server().snapshot
                              ? "error.agent.followUpsRead"
                              : "common.loading",
                        )}
                      </span>
                      <Show when={server().online && (server().failed || server().snapshot)}>
                        <Button variant="outline" size="sm" onClick={() => props.retryServer(server().id)}>
                          {t("common.retry")}
                        </Button>
                      </Show>
                    </div>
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

function PrimaryForm(props: ServerControls) {
  const { t, format } = useText();
  const prefix = createUniqueId();
  const [details, setDetails] = createSignal(false);
  const [draft, setEdit] = createSignal<AssistanceDraft | null>(null);
  const setDraft = (value: AssistanceDraft | null) => setEdit(value && editedAssistance(props.snapshot, value));
  const current = () => draft() ?? assistanceDraft(props.snapshot);
  const settings = () => current().settings;
  const stale = () => current().revision !== props.snapshot.revision;
  const choice = createMemo(() => props.snapshot.choices.find((entry) => entry.selection === settings().selection));
  const quota = () => choice()?.remainingPercent;
  const name = (id: string) => props.group.snapshot?.agents.find((agent) => agent.id === id)?.name;
  const update = (patch: Partial<AssistanceSettings>) =>
    setDraft({ ...current(), settings: { ...settings(), ...patch } });
  const command = () => assistanceUpdate(props.snapshot, current());
  const locked = () => props.pending || stale();
  const busy = () => props.pending || !!draft();
  const saveDisabled = () => props.pending || !command();
  const selection = () => settings().selection ?? "";
  const status = createMemo(() =>
    assistanceStatus(props.snapshot, props.preferences.timezone, t, format, settings(), details()),
  );
  const report = createMemo(() => assistanceReport(props.snapshot, props.preferences.timezone, t, format));
  const date = (time: string) => format.date(new Date(time), followUpDateFormat(time, props.preferences.timezone));
  const change = (value: AssistanceChange) => props.assistance(props.group.id, value);
  async function save() {
    const next = command();
    if (next && (await change(next))) setDraft(null);
  }
  return (
    <>
      <div class="follow-up-primary-controls">
        <NativeSelect
          class="follow-up-agent-choice"
          disabled={locked()}
          aria-label={t("followUps.primary")}
          aria-describedby={`${prefix}-help`}
          value={selection()}
          onChange={(event) => update(primarySelection(props.snapshot, event.currentTarget.value))}
        >
          <option value="">{t("followUps.off")}</option>
          <For each={props.snapshot.choices} keyed={(entry) => entry.selection}>
            {(entry) => (
              <option value={entry().selection}>
                {name(entry().agentId)} · {entry().provider} / {entry().model}
              </option>
            )}
          </For>
        </NativeSelect>
        <Show when={choice()}>
          <SwitchField
            label={t("followUps.contact")}
            checked={settings().contact}
            disabled={locked()}
            onChange={(contact) => update({ contact })}
          />
          <Show when={settings().contact}>
            <NativeSelect
              class="follow-up-pace"
              disabled={locked()}
              aria-label={t("followUps.frequency")}
              aria-describedby={`${prefix}-pace`}
              value={settings().frequency}
              onChange={(event) => {
                const frequency = CONTACT_FREQUENCIES.find((value) => value === event.currentTarget.value);
                if (frequency) update({ frequency });
              }}
            >
              <For each={CONTACT_FREQUENCIES}>
                {(frequency) => <option value={frequency}>{t(frequencyLabel[frequency])}</option>}
              </For>
            </NativeSelect>
          </Show>
        </Show>
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={aria(details())}
          aria-controls={`${prefix}-details`}
          onClick={() => setDetails((open) => !open)}
        >
          <SlidersHorizontal aria-hidden="true" />
          {t("followUps.details")}
        </Button>
      </div>
      <span id={`${prefix}-help`} class={props.snapshot.choices.length ? "sr-only" : "follow-up-note"}>
        {t(props.snapshot.choices.length ? "followUps.selectModel" : "followUps.noAgents")}
      </span>
      <Show when={settings().agentId && settings().selection !== props.snapshot.settings.selection}>
        <p class="follow-up-note">{t("followUps.smart")}</p>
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
      <Show when={choice() && settings().contact}>
        <p
          id={`${prefix}-pace`}
          class={details() || !props.preferences.alerts || draft() ? "follow-up-note" : "sr-only"}
        >
          {t(props.preferences.alerts ? "followUps.adaptive" : "followUps.silent")}
        </p>
      </Show>
      <Show when={status().length}>
        <div class="follow-up-field" aria-live="polite">
          <For each={status()}>{(line) => <span class="follow-up-note">{line}</span>}</For>
        </div>
      </Show>
      <div id={`${prefix}-details`} hidden={!details()}>
        <fieldset class="follow-up-fields" disabled={locked()}>
          <div class="follow-up-grid">
            <LimitInput value={current().limit} onChange={(limit) => setDraft({ ...current(), limit })} />
            <label class="follow-up-field">
              {t("followUps.reserve")}
              <NativeSelect
                value={String(settings().reservePercent)}
                onChange={(event) => update({ reservePercent: Number(event.currentTarget.value) })}
              >
                <For each={Array.from({ length: 101 }, (_, value) => value)}>
                  {(value) => <option value={String(value)}>{format.percent(value / 100)}</option>}
                </For>
              </NativeSelect>
            </label>
          </div>
          <div class="follow-up-field">
            <p class="follow-up-note">{t("followUps.estimate")}</p>
            <Show when={quota() != null}>
              <span class="follow-up-note">
                {t("followUps.remaining", { value: format.percent((quota() ?? 0) / 100) })}
              </span>
            </Show>
            <For each={report()}>{(line) => <span class="follow-up-note">{line}</span>}</For>
          </div>
        </fieldset>
        <Show when={settings().selection === props.snapshot.settings.selection && props.snapshot.account}>
          {(account) => (
            <AccountLimit account={account()} snapshot={props.snapshot} disabled={busy()} change={change} />
          )}
        </Show>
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
          <Button class="follow-up-save" disabled={saveDisabled()} onClick={() => void save()}>
            {t("common.save")}
          </Button>
        </div>
      </Show>
      <AssistanceOffers {...props} pending={busy()} />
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
            disabled={busy()}
            onClick={() => void change({ kind: "reset", revision: props.snapshot.revision })}
          >
            {t("followUps.restore")}
          </Button>
        </div>
      </Show>
    </>
  );
}

function LimitInput(props: { account?: boolean; value: string; onChange: (value: string) => void }) {
  const { t } = useText();
  const id = createUniqueId();
  const invalid = () => assistanceLimit(props.value) === undefined;
  const describedBy = () => (invalid() ? id : undefined);
  const invalidAttribute = (): "true" | "false" => (invalid() ? "true" : "false");
  return (
    <div class="follow-up-field">
      <label class="follow-up-field">
        {t(props.account ? "followUps.accountLimit" : "followUps.limit")}
        <Input
          inputmode="numeric"
          aria-invalid={invalidAttribute()}
          aria-describedby={describedBy()}
          value={props.value}
          onInput={(event) => props.onChange(event.currentTarget.value)}
        />
      </label>
      <Show when={invalid()}>
        <span role="alert" id={id}>
          {t("followUps.invalidLimit")}
        </span>
      </Show>
    </div>
  );
}

function AccountLimit(props: {
  account: NonNullable<AssistanceSnapshot["account"]>;
  snapshot: AssistanceSnapshot;
  disabled: boolean;
  change: (command: AssistanceChange) => Promise<boolean>;
}) {
  const { t, format } = useText();
  const [draft, setDraft] = createSignal<{ revision: number; accountRevision: number; value: string } | null>(null);
  const current = () =>
    draft() ?? {
      revision: props.snapshot.revision,
      accountRevision: props.account.revision,
      value: String(props.account.dailyLimitCents ?? ""),
    };
  const stale = () =>
    current().revision !== props.snapshot.revision || current().accountRevision !== props.account.revision;
  const report = createMemo(() => assistanceCosts(props.account, t, format));
  const saveDisabled = () => stale() || assistanceLimit(current().value) === undefined;
  async function save() {
    const { revision, accountRevision, value } = current();
    const dailyLimitCents = assistanceLimit(value);
    if (
      !stale() &&
      dailyLimitCents !== undefined &&
      (await props.change({ kind: "account", revision, accountRevision, dailyLimitCents }))
    )
      setDraft(null);
  }
  return (
    <fieldset class="follow-up-fields follow-up-account-limit" disabled={props.disabled}>
      <LimitInput
        account
        value={current().value}
        onChange={(value) =>
          setDraft(value === String(props.account.dailyLimitCents ?? "") ? null : { ...current(), value })
        }
      />
      <For each={report()}>{(line) => <span class="follow-up-note">{line}</span>}</For>
      <Show when={draft()}>
        <div class="follow-up-actions">
          <Show when={stale()}>
            <p role="alert">{t("error.agent.followUpsStale")}</p>
          </Show>
          <Button size="sm" variant="outline" onClick={() => setDraft(null)}>
            {t("common.cancel")}
          </Button>
          <Button disabled={saveDisabled()} onClick={() => void save()}>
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
      <Textarea
        dir="auto"
        aria-label={t("followUps.viewDraft")}
        rows={2}
        value={text()}
        onInput={(event) => setText(event.currentTarget.value)}
      />
      <div class="follow-up-actions follow-up-suggestion-actions">
        <Button
          size="sm"
          variant="ghost"
          aria-controls={sourcesId}
          aria-expanded={aria(sources())}
          onClick={() => setSources((open) => !open)}
        >
          {t("followUps.sources")}
          <ChevronDown aria-hidden="true" />
        </Button>
        <div class="follow-up-actions follow-up-primary">
          <Button
            size="sm"
            variant="ghost"
            disabled={props.pending}
            onClick={() => change(later() ? "resume" : "later")}
          >
            {t(later() ? "followUps.unsnooze" : "followUps.later")}
          </Button>
          <CopyButton size="sm" variant="default" value={text()} />
        </div>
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
