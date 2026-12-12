import type { ClientAgentSummary, SkillmdSkillSummary } from "@openbot/contracts/ipc";
import {
  Badge,
  Button,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Search,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  Text,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, For, Show } from "solid-js";

const PAGE_SIZE = 30;

export function SettingsMarketplaceV2(props: {
  serverId: string;
  disabled?: boolean;
  selectMount?: HTMLElement | undefined;
}) {
  const { t, errorMessage } = useText();
  const [agents, setAgents] = createSignal<readonly ClientAgentSummary[]>([]);
  const [agentId, setAgentId] = createSignal<string | null>(null);
  const [query, setQuery] = createSignal("");
  const [skills, setSkills] = createSignal<SkillmdSkillSummary[]>([]);
  const [nextOffset, setNextOffset] = createSignal<number | null>(null);
  const [loading, setLoading] = createSignal(false);
  const [loadingMore, setLoadingMore] = createSignal(false);
  const [installing, setInstalling] = createSignal<string | null>(null);
  const [installed, setInstalled] = createSignal<ReadonlySet<string>>(new Set());
  const [error, setError] = createSignal<string | null>(null);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setAgents([]);
      setAgentId(null);
      setSkills([]);
      setNextOffset(null);
      setError(null);
      setInstalled(new Set<string>());
      void window.openbot.agent.listAgents(serverId).then(
        (loaded) => {
          if (current !== generation) return;
          setAgents(loaded);
          setAgentId(loaded[0]?.id ?? null);
          void search(true);
        },
        (cause: unknown) => {
          if (current === generation)
            setError(errorMessage(cause, t("settings.experimental.marketplaceV2.loadFailed")));
        },
      );
    },
  );

  async function search(reset: boolean): Promise<void> {
    const current = ++generation;
    if (reset) {
      setLoading(true);
      setNextOffset(null);
    } else setLoadingMore(true);
    setError(null);
    try {
      const page = await window.openbot.skills.skillmdSearch({
        query: query(),
        offset: reset ? 0 : (nextOffset() ?? 0),
        limit: PAGE_SIZE,
      });
      if (current !== generation) return;
      setSkills(reset ? page.skills : [...skills(), ...page.skills]);
      setNextOffset(page.nextOffset);
    } catch (cause) {
      if (current === generation) setError(errorMessage(cause, t("settings.experimental.marketplaceV2.searchFailed")));
    } finally {
      if (current === generation) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }

  async function install(slug: string): Promise<void> {
    const chosen = agentId();
    if (!chosen) return;
    setInstalling(slug);
    setError(null);
    try {
      await window.openbot.skills.skillmdInstall({ agentId: chosen, slug });
      setInstalled((previous) => new Set([...previous, slug]));
    } catch (cause) {
      setError(errorMessage(cause, t("settings.experimental.marketplaceV2.installFailed")));
    } finally {
      setInstalling(null);
    }
  }

  const agentName = (id: string | undefined): string => agents().find((agent) => agent.id === id)?.name ?? "";
  const isInstalled = (skill: SkillmdSkillSummary): boolean => installed().has(skill.slug);

  return (
    <SettingsSection title={t("settings.experimental.marketplaceV2.title")}>
      <ItemGroup class="settings-modal-card">
        <Item class="settings-modal-row">
          <ItemContent>
            <ItemDescription>{t("settings.experimental.marketplaceV2.description")}</ItemDescription>
          </ItemContent>
        </Item>
        <Item class="settings-modal-row">
          <ItemContent>
            <ItemTitle>{t("settings.experimental.marketplaceV2.agent")}</ItemTitle>
          </ItemContent>
          <ItemActions>
            <Show
              when={agents().length > 0}
              fallback={
                <Text variant="caption" tone="secondary">
                  {t("settings.experimental.marketplaceV2.noAgent")}
                </Text>
              }
            >
              <Select<string>
                class="settings-modal-select"
                options={agents().map((agent) => agent.id)}
                value={agentId() ?? undefined}
                disabled={props.disabled || installing() !== null}
                onChange={setAgentId}
                itemComponent={(item) => <SelectItem item={item.item}>{agentName(item.item.rawValue)}</SelectItem>}
              >
                <SelectTrigger size="sm" aria-label={t("settings.experimental.marketplaceV2.agent")}>
                  <SelectValue<string>>{(state) => agentName(state.selectedOption())}</SelectValue>
                </SelectTrigger>
                <SelectContent mount={props.selectMount} />
              </Select>
            </Show>
          </ItemActions>
        </Item>
        <Item class="settings-modal-row">
          <ItemContent>
            <div class="marketplace-v2-search">
              <Search aria-hidden="true" />
              <Input
                type="search"
                size="sm"
                value={query()}
                placeholder={t("settings.experimental.marketplaceV2.searchPlaceholder")}
                aria-label={t("settings.experimental.marketplaceV2.searchPlaceholder")}
                autocomplete="off"
                spellcheck={false}
                disabled={props.disabled || loading()}
                onValueChange={setQuery}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void search(true);
                }}
              />
            </div>
          </ItemContent>
          <ItemActions>
            <Button size="sm" disabled={props.disabled || loading()} onClick={() => void search(true)}>
              {t("settings.experimental.marketplaceV2.search")}
            </Button>
          </ItemActions>
        </Item>
      </ItemGroup>
      <Show when={error()}>
        <ItemGroup class="settings-modal-card">
          <Item class="settings-modal-row">
            <ItemContent>
              <ItemDescription>{error()}</ItemDescription>
            </ItemContent>
          </Item>
        </ItemGroup>
      </Show>
      <Show when={loading()}>
        <ItemGroup class="settings-modal-card">
          <Item class="settings-modal-row">
            <ItemContent>
              <ItemDescription>{t("settings.experimental.marketplaceV2.loading")}</ItemDescription>
            </ItemContent>
          </Item>
        </ItemGroup>
      </Show>
      <Show when={!loading() && skills().length === 0}>
        <ItemGroup class="settings-modal-card">
          <Item class="settings-modal-row">
            <ItemContent>
              <ItemDescription>{t("settings.experimental.marketplaceV2.empty")}</ItemDescription>
            </ItemContent>
          </Item>
        </ItemGroup>
      </Show>
      <Show when={skills().length > 0}>
        <ItemGroup class="settings-modal-card">
          <For each={skills()}>
            {(skill) => (
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{skill.name}</ItemTitle>
                  <ItemDescription>{skill.description}</ItemDescription>
                  <Text variant="caption" tone="secondary">
                    {skill.category}
                  </Text>
                </ItemContent>
                <ItemActions>
                  <Badge variant="success-outline">{t("settings.experimental.marketplaceV2.verified")}</Badge>
                  <Button
                    size="sm"
                    variant={isInstalled(skill) ? "ghost" : "default"}
                    disabled={props.disabled || agentId() === null || isInstalled(skill) || installing() !== null}
                    onClick={() => void install(skill.slug)}
                  >
                    {isInstalled(skill)
                      ? t("settings.experimental.marketplaceV2.installed")
                      : installing() === skill.slug
                        ? t("settings.experimental.marketplaceV2.installing")
                        : t("settings.experimental.marketplaceV2.install")}
                  </Button>
                </ItemActions>
              </Item>
            )}
          </For>
        </ItemGroup>
      </Show>
      <Show when={nextOffset() !== null}>
        <ItemGroup class="settings-modal-card">
          <Item class="settings-modal-row">
            <ItemActions>
              <Button size="sm" variant="ghost" disabled={loadingMore()} onClick={() => void search(false)}>
                {loadingMore()
                  ? t("settings.experimental.marketplaceV2.loading")
                  : t("settings.experimental.marketplaceV2.loadMore")}
              </Button>
            </ItemActions>
          </Item>
        </ItemGroup>
      </Show>
    </SettingsSection>
  );
}
