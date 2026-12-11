import { type InstalledSkill, LOCAL_SERVER_ID, type MarketplaceSkillDetail } from "@openbot/contracts/ipc";
import { Button, ConfirmDialog, ErrorReference, Switch, Text } from "@openbot/ui";
import { SkillGlyph } from "@openbot/ui/features/conversation/SkillGlyph";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createMemo, createSignal, createStore, For, onSettled, Show } from "solid-js";
import { SkillPreview } from "../../components/SkillPreview";
import { skillsPort } from "../../skills-port";

export function LocalSkillsLibrary(props: {
  initialSkillId?: string | undefined;
  agentId: string;
  disabled?: boolean;
  installed: InstalledSkill[];
  onInstalled: () => Promise<void>;
  onTry?: ((skill: MarketplaceSkillDetail) => void) | undefined;
}) {
  const { t, errorMessage } = useText();
  const [reload, setReload] = createSignal(0);
  let active = true;
  onSettled(() => () => {
    active = false;
  });
  const [state, setState] = createStore<{
    skills: MarketplaceSkillDetail[];
    selected: MarketplaceSkillDetail | null;
    loading: boolean;
    busy: boolean;
    error: string;
    reference: string | null;
    deleteTarget: MarketplaceSkillDetail | null;
    deleteHolders: number;
  }>({
    skills: [],
    selected: null,
    loading: true,
    busy: false,
    error: "",
    reference: null,
    deleteTarget: null,
    deleteHolders: 0,
  });
  let root: HTMLDivElement | undefined;
  createEffect(
    () => [props.agentId, reload(), props.initialSkillId] as const,
    () => {
      let disposed = false;
      setState((current) => ({ ...current, loading: true, error: "", reference: null, selected: null }));
      void skillsPort()
        .skills.localList()
        .then(
          (skills) => {
            if (!disposed)
              setState((current) => ({
                ...current,
                skills,
                loading: false,
                selected: skills.find((skill) => skill.id === props.initialSkillId) ?? null,
              }));
          },
          (error) => {
            if (!disposed)
              setState((current) => ({
                ...current,
                error: t("skill.local.loadFailed"),
                reference: errorReference(error),
                loading: false,
              }));
          },
        );
      return () => {
        disposed = true;
      };
    },
  );
  const installed = () => props.installed.find((skill) => skill.skillId === state.selected?.id);
  async function toggleSkill(skill: MarketplaceSkillDetail, enabled: boolean) {
    if (state.busy || props.disabled) return;
    const agentId = props.agentId;
    const assigned = props.installed.find((item) => item.skillId === skill.id);
    setState((current) => ({ ...current, busy: true, error: "", reference: null }));
    try {
      if (!assigned && enabled) {
        await skillsPort().skills.localInstall({ agentId, skillId: skill.id, revision: skill.version });
      } else if (assigned) {
        await skillsPort().skills.setEnabled({ agentId, skillId: skill.id, enabled });
      }
      if (active && props.agentId === agentId) await props.onInstalled();
    } catch (error) {
      if (active && props.agentId === agentId)
        setState((current) => ({
          ...current,
          error: errorMessage(error, t("skill.local.toggleFailed")),
          reference: errorReference(error),
        }));
    } finally {
      if (active && props.agentId === agentId) setState((current) => ({ ...current, busy: false }));
    }
  }
  async function install(skill: MarketplaceSkillDetail) {
    const agentId = props.agentId;
    setState((current) => ({ ...current, busy: true, error: "", reference: null }));
    try {
      await skillsPort().skills.localInstall({ agentId, skillId: skill.id, revision: skill.version });
      if (!active || props.agentId !== agentId) return;
      await props.onInstalled();
    } catch (error) {
      setState((current) => ({
        ...current,
        error: errorMessage(error, t("skill.local.addFailed")),
        reference: errorReference(error),
      }));
    } finally {
      setState((current) => ({ ...current, busy: false }));
    }
  }
  async function trySkill(skill: MarketplaceSkillDetail) {
    const agentId = props.agentId;
    setState((current) => ({ ...current, busy: true, error: "", reference: null }));
    try {
      if (installed()?.enabled === false)
        await skillsPort().skills.setEnabled({ agentId, skillId: skill.id, enabled: true });
      if (!active || props.agentId !== agentId) return;
      await props.onInstalled();
      if (active && props.agentId === agentId && state.selected?.id === skill.id) props.onTry?.(skill);
    } catch (error) {
      setState((current) => ({ ...current, error: t("skill.enableFailed"), reference: errorReference(error) }));
    } finally {
      setState((current) => ({ ...current, busy: false }));
    }
  }
  async function askDelete(skill: MarketplaceSkillDetail) {
    if (state.busy || props.disabled) return;
    setState((current) => ({ ...current, deleteTarget: skill, deleteHolders: 0 }));
    const library = await skillsPort()
      .agent.listLibrarySkills(LOCAL_SERVER_ID)
      .catch(() => []);
    const holders = library.find((entry) => entry.id === skill.id)?.agentIds.length ?? 0;
    if (active)
      setState((current) => (current.deleteTarget?.id === skill.id ? { ...current, deleteHolders: holders } : current));
  }
  async function deleteSkill(skill: MarketplaceSkillDetail) {
    const agentId = props.agentId;
    setState((current) => ({ ...current, busy: true, error: "", reference: null }));
    let deleted = false;
    try {
      await skillsPort().agent.deleteLibrarySkills({ skillIds: [skill.id] }, LOCAL_SERVER_ID);
      deleted = true;
    } catch (error) {
      if (active)
        setState((current) => ({
          ...current,
          error: errorMessage(error, t("skill.local.deleteFailed")),
          reference: errorReference(error),
        }));
    }
    if (!active) return;
    setState((current) => ({
      ...current,
      busy: false,
      deleteTarget: null,
      skills: deleted ? current.skills.filter((entry) => entry.id !== skill.id) : current.skills,
      selected: deleted && current.selected?.id === skill.id ? null : current.selected,
    }));
    if (props.agentId === agentId) await props.onInstalled();
  }
  const deleteFocusTarget = () => (state.selected ? undefined : root);
  const shownDeleteTarget = createMemo(
    (previous?: MarketplaceSkillDetail | null) => state.deleteTarget ?? previous ?? null,
  );
  const deleteTitle = () => t("marketplace.skills.library.confirmTitle", { name: shownDeleteTarget()?.name ?? "" });
  return (
    <div
      ref={(element) => {
        root = element;
      }}
      tabindex={-1}
      class={["agent-local-library", state.selected && "agent-skill-detail"]}
    >
      <Show when={state.selected}>
        <div class="skill-preview-toolbar">
          <Show when={state.selected}>
            <Button
              variant="ghost"
              onClick={() => setState((current) => ({ ...current, selected: null, error: "", reference: null }))}
            >
              {t("skill.local.back")}
            </Button>
          </Show>
          <Show when={state.selected}>
            {(skill) => (
              <Button
                disabled={
                  state.busy ||
                  (installed()?.installedVersion === skill().version && installed()?.state !== "needs-repair")
                }
                onClick={() => void install(skill())}
              >
                {installed()?.state === "needs-repair"
                  ? t("skill.repair")
                  : installed()?.installedVersion === skill().version
                    ? t("skill.local.added")
                    : installed()
                      ? t("skill.update")
                      : t("skill.local.add")}
              </Button>
            )}
          </Show>
          <Show when={state.selected}>
            {(skill) => (
              <Button
                variant="destructive-ghost"
                disabled={state.busy || props.disabled === true}
                onClick={() => void askDelete(skill())}
              >
                {t("marketplace.skills.library.deleteTitle")}
              </Button>
            )}
          </Show>
        </div>
      </Show>
      <Show when={state.error}>
        <p class="agent-memory-error" role="alert">
          {state.error}
          <ErrorReference reference={state.reference} />
        </p>
        <Show when={!state.selected}>
          <Button variant="ghost" onClick={() => setReload((value) => value + 1)}>
            {t("common.retry")}
          </Button>
        </Show>
      </Show>
      <Show
        when={!state.loading}
        fallback={
          <p role="status" class="agent-memory-state">
            {t("skill.local.loading")}
          </p>
        }
      >
        <Show
          when={state.selected}
          fallback={
            <>
              <Show when={state.skills.length === 0 && !state.error}>
                <p class="agent-memory-state">{t("skill.local.empty")}</p>
              </Show>
              <For each={state.skills}>
                {(skill) => (
                  <div
                    class={[
                      "agent-skill-row agent-local-skill-row",
                      !props.installed.some((item) => item.skillId === skill.id && item.enabled !== false) &&
                        "agent-skill-row-disabled",
                    ]}
                  >
                    <Button
                      variant="ghost"
                      class="agent-skill-open"
                      onClick={() =>
                        setState((current) => ({ ...current, selected: skill, error: "", reference: null }))
                      }
                    >
                      <SkillGlyph iconUrl={skill.iconUrl} />
                      <span class="agent-skill-copy">
                        <span class="agent-skill-title">
                          <strong>{skill.name}</strong>
                        </span>
                        <small>{skill.description}</small>
                      </span>
                    </Button>
                    <Show
                      when={props.installed.some(
                        (item) =>
                          item.skillId === skill.id &&
                          item.installedVersion < skill.version &&
                          item.state !== "modified" &&
                          item.state !== "needs-repair",
                      )}
                    >
                      <Button
                        size="sm"
                        variant="ghost"
                        class="agent-skill-update"
                        aria-label={t("skill.updateName", { name: skill.name })}
                        disabled={state.busy || props.disabled}
                        onClick={() => void install(skill)}
                      >
                        {t("skill.update")}
                      </Button>
                    </Show>
                    <Switch
                      aria-label={t("skill.enableName", { name: skill.name })}
                      checked={props.installed.some((item) => item.skillId === skill.id && item.enabled !== false)}
                      disabled={state.busy || props.disabled === true}
                      onChange={(enabled) => void toggleSkill(skill, enabled)}
                    />
                  </div>
                )}
              </For>
            </>
          }
        >
          {(skill) => (
            <SkillPreview
              skill={skill()}
              onTry={
                installed()?.installedVersion === skill().version &&
                installed()?.state !== "needs-repair" &&
                !state.busy &&
                props.onTry
                  ? () => void trySkill(skill())
                  : undefined
              }
              unavailableReason={
                !installed()
                  ? t("skill.unavailable.add")
                  : installed()?.installedVersion !== skill().version
                    ? t("skill.unavailable.updateRevision")
                    : installed()?.state === "needs-repair"
                      ? t("skill.unavailable.repair")
                      : t("skill.unavailable.composer")
              }
            />
          )}
        </Show>
      </Show>
      <ConfirmDialog
        open={state.deleteTarget !== null}
        initialFocus="cancel"
        restoreFocusTarget={deleteFocusTarget()}
        title={deleteTitle()}
        description={t("skill.local.deleteDescription")}
        confirmLabel={t("marketplace.skills.library.confirm")}
        onCancel={() => setState((current) => ({ ...current, deleteTarget: null }))}
        onConfirm={() => {
          const target = state.deleteTarget;
          return target ? deleteSkill(target) : undefined;
        }}
      >
        <Show when={state.deleteHolders > 0}>
          <Text as="p" variant="label-sm" tone="muted">
            {t("marketplace.skills.library.removedFrom", { count: state.deleteHolders })}
          </Text>
        </Show>
      </ConfirmDialog>
    </div>
  );
}
