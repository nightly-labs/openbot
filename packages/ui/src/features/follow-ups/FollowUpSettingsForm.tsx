import {
  FOLLOW_UP_LIMITS,
  type FollowUpChange,
  type FollowUpSettings,
  type FollowUpSnapshot,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  followUpMailAgent,
  followUpMailboxes,
  removesScope,
  removeUnusedSources,
  toggleChoice,
} from "@openbot/team-client/follow-ups";
import {
  Button,
  Checkbox,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
  SearchSelect,
  ShieldCheck,
  Textarea,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, createUniqueId, For, Show, untrack } from "solid-js";

type FollowUpAgent = { id: string; name: string };

export interface FollowUpControls {
  snapshot: FollowUpSnapshot;
  agents: readonly FollowUpAgent[];
  pending: boolean;
  change: (command: FollowUpChange) => Promise<boolean>;
}

function MailPicker(props: {
  label: string;
  description?: string | undefined;
  options: { id: string; name: string }[];
  selected: string;
  onChange: (id: string) => void;
  mount: HTMLElement | undefined;
}) {
  const selected = () => props.options.find((item) => item.id === props.selected) ?? null;
  return (
    <Item class="settings-modal-row">
      <ItemContent>
        <ItemTitle>{props.label}</ItemTitle>
        <Show when={props.description}>{(description) => <ItemDescription>{description()}</ItemDescription>}</Show>
      </ItemContent>
      <ItemActions>
        <SearchSelect
          class="settings-modal-select settings-modal-link-select"
          size="sm"
          placement="bottom-end"
          mount={props.mount}
          aria-label={props.label}
          options={props.options}
          value={selected()}
          label={(item) => item.name}
          optionValue={(item) => `id:${item.id}`}
          onChange={(item) => props.onChange(item.id)}
        />
      </ItemActions>
    </Item>
  );
}

export function SourceNotice() {
  const { t } = useText();
  return (
    <p class="follow-up-disclosure">
      <ShieldCheck aria-hidden="true" />
      <span>{t("followUps.sourceNotice")}</span>
    </p>
  );
}

export function FollowUpSettingsForm(
  props: FollowUpControls & { onSaved: () => void; selectMount: HTMLElement | undefined },
) {
  const { t, format } = useText();
  const prefix = createUniqueId();
  const [base, setBase] = createSignal(untrack(() => props.snapshot.revision));
  const stale = () => props.snapshot.revision !== base();
  const initial = () => ({ ...props.snapshot.settings, enabled: props.snapshot.included });
  const [current, setSettings] = createSignal<FollowUpSettings>(untrack(initial));
  const [recent, setRecent] = createSignal(false);
  const [search, setSearch] = createSignal("");
  const [confirm, setConfirm] = createSignal<"scope" | "forget" | null>(null);
  function reload() {
    setSettings(initial());
    setRecent(false);
    setSearch("");
    setConfirm(null);
    setBase(props.snapshot.revision);
  }
  const change = (patch: Partial<FollowUpSettings>) => setSettings((value) => ({ ...value, ...patch }));
  const agents = createMemo(() =>
    props.agents.filter((agent) => agent.name.toLocaleLowerCase().includes(search().trim().toLocaleLowerCase())),
  );
  const ids = () => current().agentIds ?? [];
  const selected = (id: string) => ids().includes(id);
  const mailboxes = createMemo(() => [
    { id: "", name: t("followUps.off") },
    ...followUpMailboxes(props.snapshot, t, format),
  ]);
  const mailAgent = () => followUpMailAgent(current(), props.agents);
  const firstName = () => mailAgent()?.name;
  const mailDetail = () => {
    const agent = firstName();
    return current().mailboxId && agent ? t("followUps.mailDetail", { agent }) : undefined;
  };
  const mailAgents = () => props.agents.filter((agent) => current().agentIds === null || selected(agent.id));
  const canSave = () =>
    !props.pending &&
    !stale() &&
    current().agentIds?.length !== 0 &&
    current().topics.length > 0 &&
    current().startHour < current().endHour &&
    ids().every((id) => props.agents.some((agent) => agent.id === id));
  const pendingSettings = () => removeUnusedSources(current(), props.agents);
  async function save() {
    if (props.pending || stale()) return;
    const command: FollowUpChange =
      confirm() === "forget"
        ? { kind: "forget", revision: base() }
        : { kind: "settings", revision: base(), settings: pendingSettings(), recent: recent() };
    const saved = await props.change(command);
    setConfirm(null);
    if (saved) props.onSaved();
  }
  function submit() {
    if (confirm() || !canSave()) return;
    if (removesScope(props.snapshot.settings, pendingSettings())) setConfirm("scope");
    else void save();
  }
  const confirmText = () => t(confirm() === "forget" ? "followUps.confirm" : "followUps.scope");
  const confirmLabel = () => t(confirm() === "forget" ? "common.delete" : "common.save");
  const confirmStyle = () => (confirm() === "forget" ? "destructive" : "default");
  return (
    <form
      class="follow-up-form"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <fieldset class="follow-up-fields" disabled={props.pending || stale() || confirm() !== null}>
        <fieldset>
          <legend>{t("followUps.agentChats")}</legend>
          <label class="follow-up-choice" for={`${prefix}all`}>
            <Checkbox
              id={`${prefix}all`}
              checked={current().agentIds === null}
              onChange={(event) => change({ agentIds: event.currentTarget.checked ? null : [] })}
            />
            {t("followUps.allAgents")}
          </label>
          <Show when={current().agentIds !== null}>
            <Show when={props.agents.length > 6}>
              <Input
                type="search"
                aria-label={t("common.search")}
                placeholder={t("common.search")}
                value={search()}
                onInput={(event) => setSearch(event.currentTarget.value)}
              />
            </Show>
            <div class="follow-up-grid follow-up-agents">
              <For
                each={agents()}
                keyed={(agent) => agent.id}
                fallback={<p>{t(props.agents.length ? "common.noMatches" : "followUps.noAgents")}</p>}
              >
                {(agent) => (
                  <label class="follow-up-choice" for={`${prefix}agent-${agent().id}`}>
                    <Checkbox
                      id={`${prefix}agent-${agent().id}`}
                      checked={selected(agent().id)}
                      disabled={!selected(agent().id) && ids().length >= FOLLOW_UP_LIMITS.agents}
                      onChange={() => change({ agentIds: toggleChoice(ids(), agent().id) })}
                    />
                    <span dir="auto">{agent().name}</span>
                  </label>
                )}
              </For>
            </div>
          </Show>
        </fieldset>
        <Show
          when={
            current().topics.includes("waiting") || props.snapshot.settings.mailboxId || props.snapshot.settings.github
          }
        >
          <Show when={!current().topics.includes("waiting")}>
            <p>{t("followUps.sourcesPaused")}</p>
          </Show>
          <Show
            when={
              (current().topics.includes("waiting") || props.snapshot.settings.mailboxId) &&
              props.snapshot.mailboxes.length > 0 &&
              firstName()
            }
          >
            <MailPicker
              label={t("followUps.email")}
              description={mailDetail()}
              options={mailboxes()}
              selected={current().mailboxId ?? ""}
              onChange={(id) => change({ mailboxId: id || null })}
              mount={props.selectMount}
            />
            <Show when={current().mailboxId && mailAgents().length > 1}>
              <MailPicker
                label={t("followUps.mailAgent")}
                options={mailAgents()}
                selected={mailAgent()?.id ?? ""}
                onChange={(id) => change({ mailAgentId: id })}
                mount={props.selectMount}
              />
            </Show>
          </Show>
          <Show
            when={
              (current().topics.includes("waiting") || props.snapshot.settings.github) && props.snapshot.githubAvailable
            }
          >
            <div>
              <label class="follow-up-choice" for={`${prefix}github`}>
                <Checkbox
                  id={`${prefix}github`}
                  checked={current().github}
                  onChange={(event) => change({ github: event.currentTarget.checked })}
                />
                {t("followUps.github")}
              </label>
              <p>{t("followUps.gitDetail")}</p>
            </div>
          </Show>
        </Show>
        <label class="follow-up-field">
          <strong>{t("followUps.focus")}</strong>
          <Textarea
            rows={2}
            maxlength={FOLLOW_UP_LIMITS.focus}
            placeholder={t("followUps.example")}
            value={current().focus}
            onInput={(event) => change({ focus: event.currentTarget.value })}
          />
        </label>
        <Show when={current().enabled && (props.snapshot.preferences?.enabled ?? true)}>
          <label class="follow-up-choice" for={`${prefix}recent`}>
            <Checkbox
              id={`${prefix}recent`}
              checked={recent()}
              onChange={(event) => setRecent(event.currentTarget.checked)}
            />
            {t("followUps.reviewRecent")}
          </label>
        </Show>
        <SourceNotice />
      </fieldset>
      <Show when={stale() && !props.pending}>
        <div class="follow-up-actions" role="alert">
          {t("error.agent.followUpsStale")}
          <Button type="button" size="sm" variant="outline" onClick={reload}>
            {t("common.retry")}
          </Button>
        </div>
      </Show>
      <Show when={!stale()}>
        <Show
          when={confirm() === null}
          fallback={
            <div class="follow-up-confirm" role="alert">
              <p>{confirmText()}</p>
              <div class="follow-up-actions">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={props.pending}
                  onClick={() => setConfirm(null)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={confirmStyle()}
                  disabled={props.pending}
                  onClick={() => void save()}
                >
                  {confirmLabel()}
                </Button>
              </div>
            </div>
          }
        >
          <footer class="follow-up-bar">
            <Show
              when={
                base() > 0 || props.snapshot.items.length || props.snapshot.pending || props.snapshot.watches.length
              }
            >
              <Button
                type="button"
                variant="destructive-ghost"
                size="sm"
                disabled={props.pending}
                onClick={() => setConfirm("forget")}
              >
                {t("followUps.forget")}
              </Button>
            </Show>
            <Button type="submit" class="follow-up-save" disabled={!canSave()} loading={props.pending}>
              {t("common.save")}
            </Button>
          </footer>
        </Show>
      </Show>
    </form>
  );
}
