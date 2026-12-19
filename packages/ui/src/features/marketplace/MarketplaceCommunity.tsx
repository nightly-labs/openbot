import type { CommunityListing } from "@openbot/contracts/community-marketplace";
import { Button, ConfirmDialog, Heading, Plus, SettingsSection, Text } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, For, Match, Show, Switch } from "solid-js";
import { AgentSearchSelect } from "../agents/AgentSearchSelect";
import { IntegrationPage, LogoTile } from "../settings/IntegrationLayout";
import { CommunityIcon, CommunityPreview } from "./MarketplaceCommunityPreview";
import { Done, MissingNotice } from "./MarketplaceParts";
import { GroupHead, MarketplaceSearch, SourceSwitch, VerifiedMark } from "./MarketplaceSkills";
import { SubmitButton } from "./MarketplaceSubmitDialog";
import type { MarketplaceCommunity } from "./marketplace-model";
import { MARKETPLACE_TAB_LABEL, type MarketplaceScope } from "./marketplace-view";

interface ListingProps {
  scope: MarketplaceScope;
  listing: CommunityListing;
}

function dashboardAgent(scope: MarketplaceScope, selection?: string) {
  const agents = scope.model.agents();
  const preferred = selection || scope.model.activeAgentId();
  return agents.find((agent) => agent.id === preferred)?.id ?? agents[0]?.id;
}

function CommunityAction(props: ListingProps & { agentId?: string | undefined; detail?: boolean }) {
  const { t } = useText();
  const [confirming, setConfirming] = createSignal<string | null>(null);
  const community = () => props.scope.model.community;
  const state = () => community()?.state(props.listing, props.agentId);
  const dashboard = () => props.listing.kind === "dashboard";
  const theme = () => props.listing.kind === "theme";
  const endpoint = () => props.listing.kind === "app" && props.listing.payload.url;
  const installed = () => state() === "installed";
  const open = () => props.scope.nav.go({ kind: "community", id: props.listing.id });
  const action = () => {
    if (endpoint() && !installed()) {
      setConfirming(props.listing.revision);
    } else if (dashboard() && !props.detail) {
      open();
    } else {
      void community()?.install(props.listing, props.agentId);
    }
  };
  const button = () => {
    if (state() === "update") return t("marketplace.agent.update");
    if (installed()) return t("common.open");
    if (theme()) return t("marketplace.community.use");
    return t(dashboard() ? "marketplace.agent.add" : "marketplace.app.connect");
  };
  const label = () => {
    const name = props.listing.name;
    if (state() === "update") return undefined;
    if (installed()) return t("marketplace.open", { name });
    if (theme()) return t("marketplace.community.useNamed", { name });
    return t(dashboard() ? "marketplace.agent.addNamed" : "marketplace.app.connectNamed", { name });
  };
  return (
    <Show when={state()}>
      <Show when={!theme() || !installed()} fallback={<Done>{t("marketplace.community.inUse")}</Done>}>
        <Button
          type="button"
          variant={props.detail ? "default" : "outline"}
          size="sm"
          aria-label={label()}
          loading={state() === "busy"}
          disabled={state() === "busy" || (dashboard() && props.detail && !props.agentId)}
          onClick={action}
        >
          <Show when={!theme() && state() === "available"}>
            <Plus aria-hidden="true" />
          </Show>
          {button()}
        </Button>
        <Show when={endpoint() && confirming() === props.listing.revision}>
          <ConfirmDialog
            open
            initialFocus="cancel"
            tone="default"
            title={t("marketplace.community.connect", { name: props.listing.name })}
            description={t("marketplace.community.connectNotice")}
            confirmLabel={t("marketplace.app.connect")}
            onCancel={() => setConfirming(null)}
            onConfirm={() => {
              if (confirming() !== props.listing.revision) return;
              setConfirming(null);
              void community()?.install(props.listing);
            }}
          >
            <bdi dir="ltr" class="marketplace-command">
              {endpoint()}
            </bdi>
          </ConfirmDialog>
        </Show>
      </Show>
    </Show>
  );
}

function OpenListing(props: ListingProps & { row?: boolean }) {
  const { t } = useText();
  return (
    <Button
      type="button"
      variant="ghost"
      class={props.row ? "marketplace-app-row-hit" : "marketplace-hitarea"}
      data-cuelume-tap="navigate"
      aria-label={t("marketplace.open", { name: props.listing.name })}
      onClick={() => props.scope.nav.go({ kind: "community", id: props.listing.id })}
    />
  );
}

function MoreCommunityItems(props: { community: MarketplaceCommunity | undefined }) {
  const { t } = useText();
  return (
    <Show when={props.community?.hasMore?.() && props.community?.loadMore}>
      <Button
        type="button"
        variant="outline"
        class="marketplace-load-more"
        data-cuelume-tap="navigate"
        loading={props.community?.loading() === true}
        disabled={props.community?.loading() === true}
        onClick={() => void props.community?.loadMore?.()}
      >
        {t("marketplace.loadMore")}
      </Button>
    </Show>
  );
}

export function CommunityApps(props: { scope: MarketplaceScope; items: readonly CommunityListing[]; limit: number }) {
  const { t } = useText();
  const [expanded, setExpanded] = createSignal(false);
  const shown = () => (expanded() ? props.items : props.items.slice(0, props.limit));
  const host = (listing: CommunityListing) => listing.kind === "app" && new URL(listing.payload.url).hostname;
  return (
    <Show when={props.items.length > 0 || props.scope.model.community?.hasMore?.()}>
      <section class="marketplace-app-group" aria-labelledby="marketplace-community-apps">
        <GroupHead
          id="marketplace-community-apps"
          label={t("marketplace.community.title")}
          count={props.scope.model.community?.hasMore?.() ? undefined : props.items.length}
          more={props.items.length > shown().length}
          onSeeAll={() => setExpanded(true)}
        />
        <ul class="marketplace-app-list">
          <For each={shown()} keyed={(listing) => listing.id}>
            {(listing) => (
              <li class="marketplace-app-row marketplace-agent-row">
                <OpenListing scope={props.scope} listing={listing()} row />
                <LogoTile>
                  <CommunityIcon kind="app" />
                </LogoTile>
                <span class="marketplace-app-row-copy">
                  <span class="marketplace-skill-name">
                    <span class="marketplace-app-row-name">{listing().name}</span>
                    <VerifiedMark on={listing().verified} />
                    <span class="marketplace-agent-by">{t("marketplace.agents.by", { name: listing().creator })}</span>
                  </span>
                  <bdi dir="ltr" class="marketplace-app-row-tagline">
                    {host(listing())}
                  </bdi>
                </span>
                <span class="marketplace-app-row-status">
                  <CommunityAction scope={props.scope} listing={listing()} />
                </span>
              </li>
            )}
          </For>
        </ul>
        <Show when={shown().length === props.items.length}>
          <MoreCommunityItems community={props.scope.model.community} />
        </Show>
      </section>
    </Show>
  );
}

function CommunityCard(props: ListingProps) {
  const { t } = useText();
  const id = () => `marketplace-listing-${props.listing.id}`;
  return (
    <article class="marketplace-card marketplace-community-card" aria-labelledby={id()}>
      <OpenListing scope={props.scope} listing={props.listing} />
      <CommunityPreview listing={props.listing} />
      <div class="marketplace-card-head">
        <div class="marketplace-agent-feature-copy">
          <Heading as="h4" size="sm" class="marketplace-card-name" id={id()}>
            {props.listing.name}
            <VerifiedMark on={props.listing.verified} />
          </Heading>
          <Text as="span" variant="caption" tone="muted">
            {t("marketplace.agents.by", { name: props.listing.creator })}
          </Text>
        </div>
        <div class="marketplace-card-action">
          <CommunityAction
            scope={props.scope}
            listing={props.listing}
            agentId={props.listing.kind === "dashboard" ? dashboardAgent(props.scope) : undefined}
          />
        </div>
      </div>
      <Text as="p" variant="body-sm" class="marketplace-card-body">
        {props.listing.tagline}
      </Text>
    </article>
  );
}

export function CommunityLibrary(props: {
  scope: MarketplaceScope;
  tab: "dashboards" | "themes";
  items: readonly CommunityListing[];
  noMatch: JSX.Element;
}) {
  const { t } = useText();
  const nav = () => props.scope.nav;
  const community = () => props.scope.model.community;
  const dashboard = () => props.tab === "dashboards";
  return (
    <div class="marketplace-view marketplace-browse">
      <header class="marketplace-browse-head">
        <div class="marketplace-skill-head-row">
          <div class="marketplace-browse-copy">
            <Heading as="h3" size="lg" class="marketplace-browse-title">
              {t(MARKETPLACE_TAB_LABEL[props.tab])}
            </Heading>
            <Text as="p" variant="body" tone="muted">
              {t(dashboard() ? "marketplace.description.dashboards" : "marketplace.description.themes")}
            </Text>
          </div>
          <SourceSwitch
            includePublic={false}
            value={nav().state.communitySource[props.tab]}
            onChange={(source) =>
              nav().set((draft) => {
                draft.communitySource[props.tab] = source;
              })
            }
          />
        </div>
        <div class="marketplace-toolbar">
          <MarketplaceSearch nav={nav()} />
          <SubmitButton scope={props.scope} kind={dashboard() ? "dashboard" : "theme"} />
        </div>
      </header>
      <Switch fallback={!community()?.hasMore?.() && props.noMatch}>
        <Match when={props.items.length > 0}>
          <div class="marketplace-grid">
            <For each={props.items} keyed={(listing) => listing.id}>
              {(listing) => <CommunityCard scope={props.scope} listing={listing()} />}
            </For>
          </div>
        </Match>
        <Match when={community()?.loading()}>
          <Text tone="muted" role="status">
            {t("common.loading")}
          </Text>
        </Match>
        <Match when={community()?.failed() && !community()?.hasMore?.()}>
          <div class="marketplace-empty">
            <Button type="button" variant="outline" size="sm" onClick={() => void community()?.refresh()}>
              {t("common.retry")}
            </Button>
          </div>
        </Match>
      </Switch>
      <MoreCommunityItems community={community()} />
    </div>
  );
}

export function ListingContent(props: { listing: CommunityListing }) {
  const { t } = useText();
  const endpoint = () => props.listing.kind === "app" && props.listing.payload.url;
  const markdown = () => props.listing.kind === "dashboard" && props.listing.payload.markdown;
  const instructions = () =>
    (props.listing.kind === "skill" || props.listing.kind === "agent") && props.listing.payload.instructions;
  return (
    <>
      <CommunityPreview listing={props.listing} />
      <Show when={endpoint()}>
        <SettingsSection title={t("marketplace.community.endpoint")}>
          <bdi dir="ltr" class="marketplace-command">
            {endpoint()}
          </bdi>
        </SettingsSection>
      </Show>
      <Show when={markdown() || instructions()}>
        {(body) => (
          <details class="marketplace-community-content">
            <summary>{t(markdown() ? "marketplace.community.markdown" : "agentSettings.instructions")}</summary>
            <pre>{body()}</pre>
          </details>
        )}
      </Show>
    </>
  );
}

function ListingDetails(props: ListingProps) {
  const { t, format } = useText();
  const [selection, select] = createSignal("");
  const agents = () => props.scope.model.agents();
  const agentId = () => (props.listing.kind === "dashboard" ? dashboardAgent(props.scope, selection()) : undefined);
  const state = () => props.scope.model.community?.state(props.listing, agentId());
  return (
    <div class="marketplace-view">
      <IntegrationPage
        class="marketplace-community-page"
        logo={<CommunityIcon kind={props.listing.kind} />}
        name={props.listing.name}
        nameMark={<VerifiedMark on={props.listing.verified} />}
        status={state() === "installed" ? "connected" : "idle"}
        statusLabel={t("marketplace.version", { version: props.listing.version })}
        subtitle={props.listing.tagline}
        actions={
          <>
            <Show when={state() && agentId()}>
              {(id) => (
                <AgentSearchSelect
                  agents={agents()}
                  agentId={id()}
                  label={t("settings.agentSelect.placeholder")}
                  variant="outline"
                  menuClass="marketplace-menu"
                  onChange={select}
                />
              )}
            </Show>
            <CommunityAction scope={props.scope} listing={props.listing} agentId={agentId()} detail />
          </>
        }
      >
        <Text as="p" variant="body-sm" tone="muted">
          {t("marketplace.agents.by", { name: props.listing.creator })}
          {" · "}
          {format.date(new Date(props.listing.updatedAt), { dateStyle: "medium" })}
        </Text>
        <ListingContent listing={props.listing} />
        <Show when={props.listing.notes}>
          <SettingsSection title={t("marketplace.community.notes")}>
            <Text as="p" variant="body-sm" class="marketplace-community-note">
              {props.listing.notes}
            </Text>
          </SettingsSection>
        </Show>
      </IntegrationPage>
    </div>
  );
}

export function CommunityListingPage(props: { scope: MarketplaceScope; id: string }) {
  const { t } = useText();
  const listing = () => props.scope.model.community?.listings().find((item) => item.id === props.id);
  return (
    <Show when={listing()} fallback={<MissingNotice>{t("marketplace.community.missing")}</MissingNotice>}>
      {(item) => <ListingDetails scope={props.scope} listing={item()} />}
    </Show>
  );
}
