import {
  FOLLOW_UP_LIMITS,
  type FollowUpChange,
  type FollowUpSettings,
  type FollowUpSnapshot,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import { followUpMailAgent, removesScope, removeUnusedSources, toggleChoice } from "@openbot/team-client/follow-ups";
import { Button, Checkbox, Input, NativeSelect, ShieldCheck, Textarea } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, createUniqueId, For, Show, untrack } from "solid-js";

type FollowUpAgent = { id: string; name: string };

export interface FollowUpControls {
  snapshot: FollowUpSnapshot;
  agents: readonly FollowUpAgent[];
  pending: boolean;
  change: (command: FollowUpChange) => Promise<boolean>;
}

export function FollowUpSettingsForm(props: FollowUpControls & { onSaved: () => void }) {
  const { t } = useText();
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
  const mailAgent = () => followUpMailAgent(current(), props.agents);
  const firstName = () => mailAgent()?.name;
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
        <fieldset>
          <legend>{t("followUps.agents")}</legend>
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
            <label class="follow-up-field">
              <strong>{t("followUps.email")}</strong>
              <NativeSelect
                value={current().mailboxId ?? ""}
                onChange={(event) => change({ mailboxId: event.currentTarget.value || null })}
              >
                <option value="">{t("followUps.off")}</option>
                <For each={props.snapshot.mailboxes}>{(box) => <option value={box.id}>{box.address}</option>}</For>
              </NativeSelect>
              <Show when={current().mailboxId && firstName()}>
                {(name) => <span class="follow-up-note">{t("followUps.mailDetail", { agent: name() })}</span>}
              </Show>
            </label>
            <Show when={current().mailboxId && mailAgents().length > 1}>
              <label class="follow-up-field">
                <strong>{t("followUps.mailAgent")}</strong>
                <NativeSelect
                  value={mailAgent()?.id ?? ""}
                  onChange={(event) => change({ mailAgentId: event.currentTarget.value })}
                >
                  <For each={mailAgents()} keyed={(agent) => agent.id}>
                    {(agent) => <option value={agent().id}>{agent().name}</option>}
                  </For>
                </NativeSelect>
              </label>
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
        <p class="follow-up-disclosure">
          <ShieldCheck aria-hidden="true" />
          <span>
            {t("followUps.standard")} · {t("followUps.use")}
          </span>
        </p>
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
