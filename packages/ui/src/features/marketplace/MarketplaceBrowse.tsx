import { connectedCommunityApp } from "@openbot/contracts/community-mcp";
import type { SkillCategory } from "@openbot/contracts/ipc";
import { Button, Heading, Plus, Text } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, For, Match, Show, Switch, untrack } from "solid-js";
import { AgentLibrary, agentFromSource } from "./MarketplaceAgents";
import { AppRow } from "./MarketplaceCards";
import { CommunityApps, CommunityLibrary } from "./MarketplaceCommunity";
import { MarketplaceNoMatchPlush } from "./MarketplaceNoMatchPlush";
import { MissingNotice } from "./MarketplaceParts";
import { GroupHead, MarketplaceSearch, SkillLibrary, SourceSwitch } from "./MarketplaceSkills";
import { SubmitButton } from "./MarketplaceSubmitDialog";
import { CATEGORY_LABELS } from "./marketplace-listing";
import type { MarketplaceApp } from "./marketplace-model";
import {
  appCategories,
  COMMUNITY_TAB,
  MARKETPLACE_TABS,
  type MarketplaceScope,
  type MarketplaceTab,
  matchesApp,
} from "./marketplace-view";

const APP_GROUP_LIMIT = 6;

const NO_MATCH = {
  agents: "marketplace.noMatch.agents",
  apps: "marketplace.noMatch.apps",
  skills: "marketplace.noMatch.skills",
  dashboards: "marketplace.noMatch.dashboards",
  themes: "marketplace.noMatch.themes",
} as const;

const EMPTY = {
  agents: "marketplace.empty.agents",
  apps: "marketplace.empty.apps",
  skills: "marketplace.empty.skills",
  dashboards: "marketplace.empty.dashboards",
  themes: "marketplace.empty.themes",
} as const;

const SHOW_TAB = {
  agents: "marketplace.noMatch.showAgents",
  apps: "marketplace.noMatch.showApps",
  skills: "marketplace.noMatch.showSkills",
  dashboards: "marketplace.noMatch.showDashboards",
  themes: "marketplace.noMatch.showThemes",
} as const;

function NoMatch(props: {
  scope: MarketplaceScope;
  tab: MarketplaceTab;
  counts: () => Record<MarketplaceTab, number>;
  filtered: boolean;
  onClearFilters: () => void;
}) {
  const { t } = useText();
  const nav = () => props.scope.nav;
  const searching = () => nav().state.query.trim() !== "";
  const others = () => MARKETPLACE_TABS.filter((tab) => tab !== props.tab && props.counts()[tab] > 0);
  return (
    <div class="marketplace-empty">
      <MarketplaceNoMatchPlush />
      <Text as="p" variant="body-sm" tone="muted">
        {props.filtered ? t("marketplace.noMatch.filters") : searching() ? t(NO_MATCH[props.tab]) : t(EMPTY[props.tab])}
      </Text>
      <Show when={props.filtered || (searching() && others().length > 0)}>
        <div class="marketplace-empty-actions">
          <Show
            when={props.filtered}
            fallback={
              <For each={others()}>
                {(tab) => (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-cuelume-tap="select"
                    onClick={() =>
                      nav().set((draft) => {
                        draft.tab = tab;
                      })
                    }
                  >
                    {t(SHOW_TAB[tab], { count: props.counts()[tab] })}
                  </Button>
                )}
              </For>
            }
          >
            <Button type="button" variant="outline" size="sm" onClick={props.onClearFilters}>
              {t("marketplace.filter.clear")}
            </Button>
          </Show>
        </div>
      </Show>
    </div>
  );
}

export function createBrowseLists(scope: MarketplaceScope) {
  const { format } = useText();
  const model = () => scope.model;
  const state = () => scope.nav.state;
  const agents = () => scope.agents.items().filter((listing) => agentFromSource(listing, state().agentSource));
  const skills = () => scope.skills.items();
  const apps = createMemo(() => {
    if (state().communitySource.apps) return [];
    const listed = model().community?.listings() ?? [];
    return model()
      .apps()
      .filter((app) => {
        if (!matchesApp(app, state().query)) return false;
        return (
          app.kind !== "custom" ||
          !listed.some((listing) => listing.kind === "app" && connectedCommunityApp(listing, [app.server]))
        );
      });
  });
  const community = createMemo(() => {
    const query = state().query.trim().toLowerCase();
    return (model().community?.listings() ?? []).filter(
      (item) => !query || `${item.name} ${item.tagline} ${item.creator}`.toLowerCase().includes(query),
    );
  });
  const communityItems = (tab: "apps" | "dashboards" | "themes") =>
    community().filter((item) => COMMUNITY_TAB[item.kind] === tab && (!state().communitySource[tab] || item.verified));
  const counts = (): Record<MarketplaceTab, number> => ({
    agents: agents().length,
    apps: apps().length + communityItems("apps").length,
    skills: skills().length,
    dashboards: communityItems("dashboards").length,
    themes: communityItems("themes").length,
  });
  return {
    agents,
    skills,
    apps,
    communityItems,
    counts,
    searching: () => state().query.trim() !== "",
    countLabel: (tab: MarketplaceTab) => {
      const more = (tab === "agents" && scope.agents.hasMore()) || (tab === "skills" && scope.skills.hasMore());
      return `${format.number(counts()[tab])}${more ? "+" : ""}`;
    },
  };
}

export type BrowseLists = ReturnType<typeof createBrowseLists>;

function AppRows(props: { scope: MarketplaceScope; apps: readonly MarketplaceApp[] }) {
  return (
    <ul class="marketplace-app-list">
      <For each={props.apps} keyed={(app) => app.id}>
        {(app) => <AppRow scope={props.scope} app={app()} />}
      </For>
    </ul>
  );
}

function AppList(props: { scope: MarketplaceScope; lists: BrowseLists }) {
  const { t } = useText();
  return (
    <Show
      when={props.lists.counts().apps > 0 || props.scope.model.community?.hasMore?.()}
      fallback={
        <NoMatch
          scope={props.scope}
          tab="apps"
          counts={props.lists.counts}
          filtered={props.scope.nav.state.communitySource.apps !== null}
          onClearFilters={() =>
            props.scope.nav.set((draft) => {
              draft.communitySource.apps = null;
            })
          }
        />
      }
    >
      <CommunityApps scope={props.scope} items={props.lists.communityItems("apps")} limit={APP_GROUP_LIMIT} />
      <For each={appCategories(props.lists.apps())} keyed={(group) => group.category}>
        {(group) => (
          <section
            class="marketplace-app-group"
            aria-labelledby={`marketplace-apps-${group().category}`}
            data-marketplace-shared={props.scope.nav.state.appGroup === group().category ? "" : undefined}
          >
            <GroupHead
              id={`marketplace-apps-${group().category}`}
              label={t(CATEGORY_LABELS[group().category])}
              count={group().apps.length}
              more={group().apps.length > APP_GROUP_LIMIT}
              onSeeAll={() => props.scope.nav.go({ kind: "appGroup", category: group().category })}
            />
            <AppRows scope={props.scope} apps={group().apps.slice(0, APP_GROUP_LIMIT)} />
          </section>
        )}
      </For>
    </Show>
  );
}

export function AppGroupPage(props: { scope: MarketplaceScope; category: SkillCategory }) {
  const { t } = useText();
  const category = untrack(() => props.category);
  const nav = () => props.scope.nav;
  const label = () => t(CATEGORY_LABELS[category]);
  const apps = () =>
    appCategories(props.scope.model.apps().filter((app) => matchesApp(app, nav().state.query))).find(
      (group) => group.category === category,
    )?.apps ?? [];
  return (
    <div class="marketplace-view marketplace-browse marketplace-skill-group-page" data-marketplace-shared="">
      <header class="marketplace-browse-copy">
        <Heading as="h3" size="lg" class="marketplace-browse-title">
          {label()}
        </Heading>
      </header>
      <div class="marketplace-toolbar marketplace-skill-group-bar">
        <MarketplaceSearch nav={nav()} label={t("marketplace.skills.searchIn", { name: label() })} />
      </div>
      <Show
        when={apps().length > 0}
        fallback={
          <Text as="p" variant="body" tone="muted">
            {t("marketplace.noMatch.apps")}
          </Text>
        }
      >
        <section class="marketplace-skill-group-list" aria-label={label()}>
          <AppRows scope={props.scope} apps={apps()} />
        </section>
      </Show>
    </div>
  );
}

export function MarketplaceBrowse(props: { scope: MarketplaceScope; lists: BrowseLists }) {
  const { t } = useText();
  const model = () => props.scope.model;
  const nav = () => props.scope.nav;
  const state = () => props.scope.nav.state;
  const communityTab = () => {
    const tab = state().tab;
    return tab === "dashboards" || tab === "themes" ? tab : undefined;
  };

  createEffect(
    () => state().tab,
    (tab) => {
      if (tab === "skills") model().readSkills();
    },
  );

  const clearSkillSource = () =>
    nav().set((draft) => {
      draft.skillSource = null;
    });
  const clearAgentSource = () =>
    nav().set((draft) => {
      draft.agentSource = null;
    });

  return (
    <Switch>
      <Match when={communityTab()} keyed>
        {(tab) => (
          <CommunityLibrary
            scope={props.scope}
            tab={tab}
            items={props.lists.communityItems(tab)}
            noMatch={
              <NoMatch
                scope={props.scope}
                tab={tab}
                counts={props.lists.counts}
                filtered={state().communitySource[tab] !== null}
                onClearFilters={() =>
                  nav().set((draft) => {
                    draft.communitySource[tab] = null;
                  })
                }
              />
            }
          />
        )}
      </Match>
      <Match when={state().tab === "skills"}>
        <SkillLibrary
          scope={props.scope}
          noMatch={
            <NoMatch
              scope={props.scope}
              tab="skills"
              counts={props.lists.counts}
              filtered={state().skillSource !== null}
              onClearFilters={clearSkillSource}
            />
          }
        />
      </Match>
      <Match when={state().tab === "agents"}>
        <AgentLibrary
          scope={props.scope}
          noMatch={
            <NoMatch
              scope={props.scope}
              tab="agents"
              counts={props.lists.counts}
              filtered={state().agentSource !== null}
              onClearFilters={clearAgentSource}
            />
          }
        />
      </Match>
      <Match when={state().tab === "apps"}>
        <div class="marketplace-view marketplace-browse">
          <header class="marketplace-browse-head">
            <div class="marketplace-skill-head-row">
              <div class="marketplace-browse-copy">
                <Heading as="h3" size="lg" class="marketplace-browse-title">
                  {t("marketplace.tab.apps")}
                </Heading>
                <Text as="p" variant="body" tone="muted">
                  {t("marketplace.description.apps")}
                </Text>
              </div>
              <Show when={model().community}>
                <SourceSwitch
                  includePublic={false}
                  value={state().communitySource.apps}
                  onChange={(source) =>
                    nav().set((draft) => {
                      draft.communitySource.apps = source;
                    })
                  }
                />
              </Show>
            </div>
            <div class="marketplace-toolbar">
              <MarketplaceSearch nav={nav()} />
              <Show when={model().servers}>
                <Button type="button" size="sm" onClick={() => nav().go({ kind: "server", id: null })}>
                  <Plus aria-hidden="true" />
                  {t("marketplace.app.addCustom")}
                </Button>
              </Show>
              <SubmitButton scope={props.scope} kind="app" />
            </div>
          </header>
          <div class="marketplace-stack">
            <Show when={state().missingApp}>
              <MissingNotice>{t("marketplace.plugins.missing")}</MissingNotice>
            </Show>
            <AppList scope={props.scope} lists={props.lists} />
          </div>
        </div>
      </Match>
    </Switch>
  );
}
