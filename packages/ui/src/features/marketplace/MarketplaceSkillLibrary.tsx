import type { LibrarySkill } from "@openbot/contracts/ipc";
import {
  Button,
  Checkbox,
  ConfirmDialog,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  SettingsSection,
  Text,
  Trash2,
} from "@openbot/ui";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, createStore, For, Show } from "solid-js";
import { SkillMark } from "./MarketplaceParts";
import type { MarketplaceAgent, MarketplaceModel } from "./marketplace-model";
import { matches } from "./marketplace-skill-state";

const NO_ICON = { iconUrl: null };

export function libraryEntry(model: MarketplaceModel, skillId: string): LibrarySkill | undefined {
  return model.librarySkills?.()?.find((skill) => skill.id === skillId);
}

function libraryHolders(model: MarketplaceModel, skill: LibrarySkill): MarketplaceAgent[] {
  return model.agents().filter((agent) => skill.agentIds.includes(agent.id));
}

function AgentsLosing(props: { agents: readonly MarketplaceAgent[] }) {
  const { t } = useText();
  return (
    <Show when={props.agents.length > 0}>
      <section class="marketplace-library-list" aria-labelledby="marketplace-library-agents-title">
        <Text as="p" variant="label-sm" tone="muted" id="marketplace-library-agents-title">
          {t("marketplace.skills.library.removedFrom", { count: props.agents.length })}
        </Text>
        <ul>
          <For each={props.agents} keyed={(agent) => agent.id}>
            {(agent) => (
              <li>
                <span class="marketplace-avatar" aria-hidden="true">
                  <AgentAvatar agent={agent()} motion="idle" />
                </span>
                <span class="marketplace-library-list-name">{agent().name}</span>
              </li>
            )}
          </For>
        </ul>
      </section>
    </Show>
  );
}

function SkillsToDelete(props: { skills: readonly LibrarySkill[] }) {
  const { t } = useText();
  return (
    <section class="marketplace-library-list" aria-label={t("marketplace.skills.library.toDelete")}>
      <ul>
        <For each={props.skills} keyed={(skill) => skill.id}>
          {(skill) => (
            <li>
              <SkillMark skill={NO_ICON} size="sm" />
              <span class="marketplace-library-list-name">{skill().name}</span>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

export function LibraryDangerZone(props: { model: MarketplaceModel; skill: LibrarySkill; onDeleted: () => void }) {
  const { t } = useText();
  const [asking, setAsking] = createSignal(false);
  async function remove(deleteSkills: (skillIds: readonly string[]) => Promise<boolean>) {
    const deleted = await deleteSkills([props.skill.id]);
    setAsking(false);
    if (deleted) props.onDeleted();
  }
  return (
    <Show when={props.model.deleteLibrarySkills} keyed>
      {(deleteSkills) => (
        <>
          <SettingsSection title={t("connector.dangerZone")}>
            <ItemGroup class="settings-modal-card">
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("marketplace.skills.library.deleteTitle")}</ItemTitle>
                  <ItemDescription>{t("marketplace.skills.library.deleteDescription")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button type="button" size="sm" variant="destructive-ghost" onClick={() => setAsking(true)}>
                    {t("common.delete")}
                  </Button>
                </ItemActions>
              </Item>
            </ItemGroup>
          </SettingsSection>
          <ConfirmDialog
            open={asking()}
            initialFocus="cancel"
            title={t("marketplace.skills.library.confirmTitle", { name: props.skill.name })}
            description={t("marketplace.skills.library.confirmDescription")}
            confirmLabel={t("marketplace.skills.library.confirm")}
            onCancel={() => setAsking(false)}
            onConfirm={() => remove(deleteSkills)}
          >
            <AgentsLosing agents={libraryHolders(props.model, props.skill)} />
          </ConfirmDialog>
        </>
      )}
    </Show>
  );
}

export function UnusedLibrarySkills(props: {
  model: MarketplaceModel;
  query: string;
  onOpen: (skillId: string) => void;
}) {
  const { t, format } = useText();
  const [state, setState] = createStore<{ picked: string[]; asking: boolean }>({ picked: [], asking: false });
  const unused = createMemo(() =>
    (props.model.librarySkills?.() ?? []).filter(
      (skill) => skill.agentIds.length === 0 && matches(props.query, `${skill.name} ${skill.description}`),
    ),
  );
  const picked = () => unused().filter((skill) => state.picked.includes(skill.id));
  const allPicked = () => unused().length > 0 && picked().length === unused().length;
  const toggle = (id: string, on: boolean) =>
    setState((draft) => {
      draft.picked = on ? [...draft.picked, id] : draft.picked.filter((one) => one !== id);
    });
  const setAsking = (asking: boolean) =>
    setState((draft) => {
      draft.asking = asking;
    });
  async function remove(deleteSkills: (skillIds: readonly string[]) => Promise<boolean>) {
    const ids = picked().map((skill) => skill.id);
    const deleted = await deleteSkills(ids);
    setState((draft) => {
      draft.asking = false;
      if (deleted) draft.picked = draft.picked.filter((id) => !ids.includes(id));
    });
  }
  const single = () => (picked().length === 1 ? picked()[0] : undefined);
  const confirmTitle = () => {
    const one = single();
    return one
      ? t("marketplace.skills.library.confirmTitle", { name: one.name })
      : t("marketplace.skills.library.confirmManyTitle", { count: picked().length });
  };
  const confirmDescription = () =>
    single()
      ? t("marketplace.skills.library.confirmDescription")
      : t("marketplace.skills.library.confirmManyDescription");
  const confirmLabel = () =>
    single()
      ? t("marketplace.skills.library.confirm")
      : t("marketplace.skills.library.confirmMany", { count: picked().length });
  const deleteLabel = () =>
    picked().length > 0 ? t("marketplace.skills.library.deleteCount", { count: picked().length }) : t("common.delete");
  return (
    <Show when={props.model.deleteLibrarySkills} keyed>
      {(deleteSkills) => (
        <Show when={unused().length > 0}>
          <section class="marketplace-app-group" aria-labelledby="marketplace-skills-unused">
            <div class="marketplace-skill-group-head marketplace-library-head">
              <h4 class="marketplace-app-group-title" id="marketplace-skills-unused">
                {t("marketplace.skills.library.unused")}
                <span class="marketplace-app-group-count">{format.number(unused().length)}</span>
              </h4>
              <span class="marketplace-library-all">
                <Checkbox
                  id="marketplace-skills-unused-all"
                  checked={allPicked()}
                  onChange={(event) =>
                    setState((draft) => {
                      draft.picked = event.currentTarget.checked ? unused().map((skill) => skill.id) : [];
                    })
                  }
                />
                <label for="marketplace-skills-unused-all">{t("marketplace.skills.library.selectAll")}</label>
              </span>
              <Button
                type="button"
                size="sm"
                variant="destructive-ghost"
                disabled={picked().length === 0}
                onClick={() => setAsking(true)}
              >
                <Trash2 aria-hidden="true" />
                {deleteLabel()}
              </Button>
            </div>
            <ul class="marketplace-app-list marketplace-skill-list">
              <For each={unused()} keyed={(skill) => skill.id}>
                {(skill) => (
                  <li class="marketplace-app-row marketplace-skill-row">
                    <Button
                      type="button"
                      variant="ghost"
                      class="marketplace-app-row-hit"
                      aria-label={t("marketplace.open", { name: skill().name })}
                      onClick={() => props.onOpen(skill().id)}
                    />
                    <SkillMark skill={NO_ICON} size="md" />
                    <span class="marketplace-app-row-copy">
                      <span class="marketplace-skill-name">
                        <span class="marketplace-app-row-name">{skill().name}</span>
                      </span>
                      <Show when={skill().description}>
                        <span class="marketplace-app-row-tagline">{skill().description}</span>
                      </Show>
                    </span>
                    <span class="marketplace-app-row-status marketplace-skill-row-actions">
                      <Checkbox
                        aria-label={t("marketplace.skills.library.select", { name: skill().name })}
                        checked={state.picked.includes(skill().id)}
                        onChange={(event) => toggle(skill().id, event.currentTarget.checked)}
                      />
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </section>
          <ConfirmDialog
            open={state.asking}
            initialFocus="cancel"
            title={confirmTitle()}
            description={confirmDescription()}
            confirmLabel={confirmLabel()}
            onCancel={() => setAsking(false)}
            onConfirm={() => remove(deleteSkills)}
          >
            <Show when={picked().length > 1}>
              <SkillsToDelete skills={picked()} />
            </Show>
          </ConfirmDialog>
        </Show>
      )}
    </Show>
  );
}
