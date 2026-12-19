import { serializeChatTagReference } from "@openbot/contracts/chat-tag-references";
import { communityAppConfig, connectedCommunityApp } from "@openbot/contracts/community-mcp";
import { canAdministerServer, type MarketplaceAgentDetail, type MarketplaceSkillDetail } from "@openbot/contracts/ipc";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Button, Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { ChatMarkdown } from "@/features/chat/components/chat-markdown";
import { useServerMcp } from "@/features/servers/model/use-server-mcp";
import { SettingsNote, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";
import { SaveError } from "@/shared/components/save-error";
import { SheetCloseAction } from "@/shared/components/sheet-close-action";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import {
  LoadFailedView,
  RetryLine,
  type UnavailableCause,
  UnavailableView,
} from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useSaveFailure } from "@/shared/lib/save-failure";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";
import { ArrowRight, CalendarClock } from "@/shared/ui/icons";
import { loadMarketplaceAgent, loadMarketplaceSkill } from "../api/marketplace-catalog";
import {
  HeroChips,
  HeroRequest,
  ListingBlock,
  ListingFacts,
  ListingHeader,
  ListingHeaderAction,
  TryPressable,
} from "../components/listing-sheet-parts";
import {
  agentListing,
  appListings,
  CATEGORY_LABELS,
  type MarketplaceListing,
  skillListing,
} from "../model/marketplace-listings";
import type { MobilePlugin } from "../model/plugin-catalog.generated";
import { pluginConnectMethod, pluginServerId } from "../model/plugin-connect";
import { useCommunityApps, useMarketplaceInstalled } from "../model/use-marketplace";
import { useMobilePlugins } from "../model/use-mobile-plugins";
import { usePluginConnect } from "../model/use-plugin-connect";
import { useTryInChat } from "../model/use-try-in-chat";

export function MarketplaceListingScreen() {
  const { t, errorMessage } = useText();
  const { serverId, kind, id, name, version, verified } = useLocalSearchParams<{
    serverId: string;
    kind: string;
    id: string;
    name?: string;
    version?: string;
    verified?: string;
  }>();
  const { session } = useMobileSession();
  const apiUrl = session?.apiUrl ?? null;
  const agent = useQuery({
    queryKey: queryKeys.marketplace(apiUrl, "agent", id),
    enabled: apiUrl !== null && kind === "agent",
    retry: false,
    queryFn: ({ signal }) => loadMarketplaceAgent(apiUrl ?? "", id, signal),
  });
  const skill = useQuery({
    queryKey: queryKeys.marketplace(apiUrl, "skill", id),
    enabled: apiUrl !== null && kind === "skill",
    retry: false,
    queryFn: ({ signal }) => loadMarketplaceSkill(apiUrl ?? "", id, signal),
  });
  const plugins = useMobilePlugins(serverId);
  const queryClient = useQueryClient();
  const selected = kind === "agent" ? agent.data : kind === "skill" ? skill.data : undefined;
  const changed =
    selected !== undefined &&
    (selected.id !== id ||
      (version !== undefined && String(selected.version) !== version) ||
      (verified !== undefined && String(selected.verified === true) !== verified));
  useEffect(() => {
    if (changed)
      void queryClient.invalidateQueries({
        queryKey: queryKeys.marketplace(apiUrl, kind === "agent" ? "agents" : "skills"),
      });
  }, [apiUrl, changed, kind, queryClient]);
  const isCommunityApp = kind === "app" && id?.startsWith("community:");
  const community = useCommunityApps(apiUrl, isCommunityApp);
  const app = apiUrl && kind === "app" ? appListings(apiUrl, plugins).find((item) => item.id === id) : undefined;
  const [busy, setBusy] = useState(false);
  usePreventRemove(busy, () => undefined);
  const close = () => {
    if (router.canGoBack()) router.back();
  };

  const query = kind === "agent" ? agent : kind === "skill" ? skill : isCommunityApp ? community.query : null;
  let body: ReactNode;
  if (kind === "app" && !isCommunityApp)
    body =
      app?.kind === "app" && app.source === "plugin" ? (
        <AppPage serverId={serverId} listing={app} plugin={app.plugin} onBusy={setBusy} />
      ) : (
        <SettingsNote>{t("mobile.marketplace.listing.notFound")}</SettingsNote>
      );
  else if (!apiUrl || !query) body = <SettingsNote>{t("mobile.marketplace.listing.notFound")}</SettingsNote>;
  else if (query.isPending) body = <Spinner className="mt-10 self-center" />;
  else if (query.isError) {
    const title = t("mobile.marketplace.listing.loadFailed");
    const reason = errorMessage(query.error, title);
    body = (
      <LoadFailedView
        title={title}
        message={reason === title ? null : reason}
        error={query.error}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    );
  } else if (changed) {
    body = (
      <SettingsNote>
        {t(kind === "agent" ? "error.marketplace.changedSinceOpened" : "error.skill.metadataMismatch")}
      </SettingsNote>
    );
  } else if (isCommunityApp) {
    const listing = community.apps.find((item) => item.id === id);
    body = listing ? (
      <CommunityAppPage serverId={serverId} listing={listing} onBusy={setBusy} />
    ) : (
      <SettingsNote>{t("mobile.marketplace.listing.notFound")}</SettingsNote>
    );
  } else if (agent.data)
    body = (
      <AgentPage serverId={serverId} listing={agentListing(apiUrl, agent.data)} detail={agent.data} onBusy={setBusy} />
    );
  else if (skill.data)
    body = <SkillPage serverId={serverId} listing={skillListing(apiUrl, skill.data)} detail={skill.data} />;

  return (
    <SheetScrollView
      className="bg-sheet"
      contentContainerClassName="gap-6 px-5 pb-safe-offset-5 pt-5"
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: name ?? "" }} />
      <SheetCloseAction disabled={busy} onPress={close} />
      {body}
    </SheetScrollView>
  );
}

function useInstallBlock(serverId: string, allowed: boolean): UnavailableCause | null {
  const server = useMobileWorkspaceSelector((workspace) => workspace.servers.find((item) => item.id === serverId));
  if (allowed) return null;
  if (!canAdministerServer(server?.role)) return "permission";
  return showsOnline(server) ? "update" : "offline";
}

function InstallBlock({ cause }: { cause: UnavailableCause }) {
  const { t } = useText();
  return (
    <UnavailableView
      cause={cause}
      message={cause === "permission" ? t("mobile.marketplace.permission.admin") : undefined}
    />
  );
}

function useCatalogFacts(listing: MarketplaceListing, version: number, updatedAt: string, installs: number) {
  const { t, format } = useText();
  return [
    { label: t("mobile.marketplace.facts.installs"), value: format.compact(installs) },
    ...(listing.category
      ? [{ label: t("mobile.marketplace.facts.category"), value: t(CATEGORY_LABELS[listing.category]) }]
      : []),
    { label: t("mobile.marketplace.facts.version"), value: format.number(version) },
    { label: t("mobile.marketplace.facts.updated"), value: format.date(new Date(updatedAt), { dateStyle: "medium" }) },
    { label: t("mobile.marketplace.facts.creator"), value: listing.creatorName },
  ];
}

function AgentPage({
  serverId,
  listing,
  detail,
  onBusy,
}: {
  serverId: string;
  listing: MarketplaceListing;
  detail: MarketplaceAgentDetail;
  onBusy: (busy: boolean) => void;
}) {
  const { t, errorMessage } = useText();
  const { installMarketplaceAgent, refreshServer } = useMobileWorkspaceActions();
  const canAdd = useMobileWorkspaceSelector((workspace) => workspace.canAddMarketplaceAgents(serverId));
  const installed = useMarketplaceInstalled(serverId);
  const canUpdate = useMobileWorkspaceSelector((workspace) => workspace.canUpdateMarketplaceAgents(serverId));
  const added = installed.agentFor(detail.id);
  const [finished, setFinished] = useState<string | null>(null);
  const addedId = added?.id ?? finished;
  const updatable =
    finished === null &&
    canUpdate &&
    added?.marketplaceSource !== undefined &&
    added.marketplaceSource.version < detail.version;
  const block = useInstallBlock(serverId, added ? canUpdate : canAdd);
  const facts = useCatalogFacts(listing, detail.version, detail.updatedAt, detail.installs);
  const [muted] = useThemeColor(["muted"]);
  const [pending, setPending] = useState(false);
  const { failure, fail, clear } = useSaveFailure();
  const lock = useRef(false);

  async function install() {
    if (lock.current || block !== null || (added && !updatable)) return;
    lock.current = true;
    setPending(true);
    onBusy(true);
    clear();
    try {
      const result = await mobileAnalytics.operation(
        "marketplace_action",
        { entity: "agent", action: added ? "update" : "install" },
        () =>
          installMarketplaceAgent(
            {
              listingId: detail.id,
              expectedVersionId: detail.versionId,
              expectedVerified: detail.verified === true,
              ...(added ? { agentId: added.id } : {}),
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              receiptId: Crypto.randomUUID(),
            },
            serverId,
          ),
      );
      setFinished(result.id);
      void haptics.notification("success");
      void refreshServer(serverId).catch(() => undefined);
    } catch (cause) {
      fail(cause, errorMessage(cause, t("mobile.marketplace.installFailed")));
    } finally {
      lock.current = false;
      setPending(false);
      onBusy(false);
    }
  }

  return (
    <>
      <ListingHeaderAction
        kind={updatable ? "update" : "add"}
        hidden={(addedId !== null && !updatable) || block !== null}
        pending={pending}
        label={
          pending
            ? t(updatable ? "mobile.marketplace.agent.updating" : "mobile.marketplace.agent.adding")
            : t(updatable ? "mobile.marketplace.agent.update" : "mobile.marketplace.agent.add")
        }
        onPress={() => void install()}
      />
      <ListingHeader listing={listing}>
        {detail.skills.length > 0 ? <HeroChips items={detail.skills.slice(0, 4).map((item) => item.name)} /> : null}
      </ListingHeader>
      <ListingFacts facts={facts} />
      {detail.description ? <Typography.Paragraph>{detail.description}</Typography.Paragraph> : null}
      {pending ? (
        <SettingsNote>
          {t(updatable ? "mobile.marketplace.agent.updating" : "mobile.marketplace.agent.adding")}
        </SettingsNote>
      ) : null}
      {addedId ? (
        <Button
          className="bg-action"
          feedbackVariant="scale"
          onPress={() => router.replace({ pathname: "/chat/[agentId]", params: { agentId: addedId, serverId } })}
        >
          <Button.Label className="text-action-foreground">{t("mobile.marketplace.agent.openChat")}</Button.Label>
        </Button>
      ) : null}
      {updatable ? <SettingsNote>{t("mobile.marketplace.agent.updateAvailable")}</SettingsNote> : null}
      {block && !addedId ? <InstallBlock cause={block} /> : null}
      <SaveError failure={failure} />
      {detail.skills.length > 0 ? (
        <ListingBlock title={t("mobile.marketplace.agent.skills")}>
          <SettingsSection>
            {detail.skills.map((item) => (
              <SettingsRow
                key={item.skillId}
                supportingText={t("mobile.marketplace.agent.skillVersion", { version: item.version })}
              >
                <Typography.Paragraph numberOfLines={1}>{item.name}</Typography.Paragraph>
              </SettingsRow>
            ))}
          </SettingsSection>
        </ListingBlock>
      ) : null}
      {detail.routines.length > 0 ? (
        <ListingBlock title={t("mobile.marketplace.agent.routines")}>
          <SettingsSection>
            {detail.routines.map((routine) => (
              <SettingsRow
                key={routine.name}
                leading={<CalendarClock color={String(muted)} size={20} />}
                supportingText={routine.instruction}
                trailing={
                  <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
                    {t(
                      routine.active
                        ? "mobile.marketplace.agent.routineActive"
                        : "mobile.marketplace.agent.routinePaused",
                    )}
                  </Typography.Paragraph>
                }
              >
                <Typography.Paragraph numberOfLines={1}>{routine.name}</Typography.Paragraph>
              </SettingsRow>
            ))}
          </SettingsSection>
        </ListingBlock>
      ) : null}
    </>
  );
}

function skillInstructions(skill: Pick<MarketplaceSkillDetail, "name" | "description" | "instructions">): string {
  const instructions = skill.instructions || skill.description;
  const [first, ...rest] = instructions.split(/\r?\n/u);
  return first?.replace(/^#\s+/u, "").trim() === skill.name ? rest.join("\n").trim() : instructions;
}

function SkillPage({
  serverId,
  listing,
  detail,
}: {
  serverId: string;
  listing: MarketplaceListing;
  detail: MarketplaceSkillDetail;
}) {
  const { t } = useText();
  const [foreground] = useThemeColor(["foreground"]);
  const canManage = useMobileWorkspaceSelector((workspace) => workspace.canManageAgentSkills(serverId));
  const block = useInstallBlock(serverId, canManage);
  const installed = useMarketplaceInstalled(serverId);
  const holders = installed.skillAgentIds(detail.id);
  const holderNames = installed.agents.filter((agent) => holders.includes(agent.id)).map((agent) => agent.name);
  const everyAgentHasIt = installed.agents.length > 0 && holders.length === installed.agents.length;
  const facts = useCatalogFacts(listing, detail.version, detail.updatedAt, detail.installs);
  const chooseAgents = () =>
    router.push({
      pathname: "/marketplace-listing/agents",
      params: { serverId, skillId: detail.id, versionId: detail.versionId, verified: String(detail.verified === true) },
    });
  const tryInChat = useTryInChat(serverId);
  const usable = installed.usableSkillAgentIds(detail.id, detail.version);
  const example = detail.examplePrompt?.trim() || t("mobile.marketplace.skill.examplePrompt");
  const request = `${serializeChatTagReference("skill", detail.name, detail.id)} ${example}`;
  const targets = {
    agents: installed.agents.filter((agent) => usable.includes(agent.id)),
    onTry: (agentId: string) => tryInChat(agentId, request),
  };
  const tryCaption =
    targets.agents.length > 0
      ? null
      : holders.length > 0
        ? t("mobile.marketplace.try.skillNotReady")
        : t("mobile.marketplace.try.skillNotAdded");

  return (
    <>
      <ListingHeaderAction
        kind="add"
        hidden={block !== null || everyAgentHasIt}
        pending={false}
        label={t("mobile.marketplace.skill.add")}
        onPress={chooseAgents}
      />
      <ListingHeader listing={listing}>
        <HeroRequest listing={listing} text={example} targets={targets} caption={tryCaption} />
      </ListingHeader>
      <ListingFacts facts={facts} />
      <Typography.Paragraph>{detail.description}</Typography.Paragraph>
      {block ? (
        <InstallBlock cause={block} />
      ) : (
        <SettingsSection>
          <SettingsRow
            supportingText={holderNames.length > 0 ? holderNames.join(", ") : t("mobile.marketplace.skill.noAgents")}
            disabled={everyAgentHasIt}
            onPress={everyAgentHasIt ? undefined : chooseAgents}
          >
            <Typography.Paragraph>{t("mobile.marketplace.skill.installedOn")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      )}
      <ListingBlock title={t("mobile.marketplace.skill.doc")}>
        <View className="rounded-grouped bg-grouped px-4 py-3" style={{ borderCurve: "continuous" }}>
          <ChatMarkdown
            body={skillInstructions(detail)}
            color={String(foreground)}
            finished
            animationEnabled={false}
            linkFavicons={false}
          />
        </View>
      </ListingBlock>
    </>
  );
}

function CommunityAppPage({
  serverId,
  listing,
  onBusy,
}: {
  serverId: string;
  listing: Extract<MarketplaceListing, { source: "community" }>;
  onBusy: (busy: boolean) => void;
}) {
  const { t, errorMessage } = useText();
  const { saveMcpServer } = useMobileWorkspaceActions();
  const mcp = useServerMcp(serverId);
  const block = useInstallBlock(serverId, mcp.canManage);
  const app = listing.app;
  const servers = mcp.list.data;
  const connected = connectedCommunityApp(app, servers ?? []);
  const busy = mcp.action.isPending;
  useEffect(() => onBusy(busy), [onBusy, busy]);
  function add() {
    if (!servers || connected || block || busy) return;
    showConfirmSheet(
      t("mobile.marketplace.app.connectTitle", { name: app.name }),
      t("mobile.marketplace.community.connect", { url: app.payload.url }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("mobile.marketplace.app.connect"),
          onPress: () =>
            void mcp.perform(async () => {
              const next = await saveMcpServer(communityAppConfig(app, servers), serverId);
              await mcp.setList(next);
            }),
        },
      ],
    );
  }
  return (
    <>
      <ListingHeaderAction
        kind="add"
        hidden={!!connected || !!block || !servers}
        pending={busy}
        label={t(busy ? "mobile.marketplace.app.connecting" : "mobile.marketplace.app.add")}
        onPress={add}
      />
      <ListingHeader listing={listing} />
      <ListingFacts
        facts={[
          { label: t("mobile.marketplace.facts.version"), value: app.version },
          { label: t("mobile.marketplace.facts.creator"), value: app.creator },
        ]}
      />
      <Typography.Paragraph>{app.tagline}</Typography.Paragraph>
      <ListingBlock title={t("mobile.marketplace.community.url")}>
        <Typography.Paragraph selectable>{app.payload.url}</Typography.Paragraph>
      </ListingBlock>
      {app.notes ? (
        <ListingBlock title={t("mobile.marketplace.community.notes")}>
          <Typography.Paragraph>{app.notes}</Typography.Paragraph>
        </ListingBlock>
      ) : null}
      {block ? (
        <InstallBlock cause={block} />
      ) : connected ? (
        <SettingsSection footer={t("mobile.marketplace.app.connectedHint")}>
          <SettingsRow
            onPress={() =>
              router.push({
                pathname: "/server-settings/mcp-server",
                params: { serverId, mcpServerId: connected.id },
              })
            }
          >
            <Typography.Paragraph>{t("mobile.marketplace.app.connected")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : mcp.list.isError ? (
        <RetryLine
          message={t("mobile.marketplace.listing.loadFailed")}
          retrying={mcp.list.isFetching}
          onRetry={() => void mcp.list.refetch()}
        />
      ) : null}
      {mcp.action.isError ? (
        <SaveError
          error={errorMessage(mcp.action.error, t("mobile.marketplace.app.connectFailed"))}
          cause={mcp.action.error}
        />
      ) : null}
    </>
  );
}

function AppPage({
  serverId,
  listing,
  plugin,
  onBusy,
}: {
  serverId: string;
  listing: MarketplaceListing;
  plugin: MobilePlugin;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useText();
  const canManage = useMobileWorkspaceSelector((workspace) => workspace.canManageMcpServers(serverId));
  const canRelay = useMobileWorkspaceSelector((workspace) => workspace.canRelayMcpSignIn(serverId));
  const macUnavailable = useMobileWorkspaceSelector((workspace) => workspace.macAppsUnavailable(serverId));
  const installed = useMarketplaceInstalled(serverId);
  const app = plugin.apps[0] ?? null;
  const needsMac = macUnavailable && plugin.apps.some((entry) => entry.needsMac);
  const block = useInstallBlock(serverId, canManage);
  const method = app ? pluginConnectMethod(app, canRelay) : null;
  const connect = usePluginConnect(serverId, app, method);
  const connected = connect.state.phase === "done" || installed.installed(listing);
  const connectedServerId = connected ? pluginServerId(plugin, installed.mcpServers ?? []) : null;
  const working = connect.state.phase === "working";
  useEffect(() => onBusy(working), [onBusy, working]);
  const installable =
    !connected &&
    block === null &&
    !needsMac &&
    (method?.kind === "none" || method?.kind === "key" || method?.kind === "link");
  const [first, ...more] = plugin.prompts;
  const [muted] = useThemeColor(["muted"]);
  const tryInChat = useTryInChat(serverId);
  const targetsFor = (text: string) => ({
    agents: connected ? installed.agents : [],
    onTry: (agentId: string) => tryInChat(agentId, text),
  });
  const openLink = (url: string) => void Linking.openURL(url).catch(() => undefined);
  const links = [
    plugin.websiteUrl ? { label: t("mobile.marketplace.app.website"), url: plugin.websiteUrl } : null,
    plugin.privacyPolicyUrl ? { label: t("mobile.marketplace.app.privacy"), url: plugin.privacyPolicyUrl } : null,
    plugin.termsUrl ? { label: t("mobile.marketplace.app.terms"), url: plugin.termsUrl } : null,
  ].filter((link) => link !== null);
  const access = needsMac
    ? t("mobile.marketplace.facts.accessMac")
    : method?.kind === "key"
      ? t("mobile.marketplace.facts.accessKey")
      : method?.kind === "link" || method?.kind === "relayUnsupported"
        ? t("mobile.marketplace.facts.accessSignIn")
        : method?.kind === "local"
          ? t("mobile.marketplace.facts.accessLocal")
          : t("mobile.marketplace.facts.accessNone");
  const facts = [
    { label: t("mobile.marketplace.facts.access"), value: access },
    ...(listing.category
      ? [{ label: t("mobile.marketplace.facts.category"), value: t(CATEGORY_LABELS[listing.category]) }]
      : []),
    { label: t("mobile.marketplace.facts.version"), value: plugin.version },
    { label: t("mobile.marketplace.facts.creator"), value: plugin.creatorName },
  ];

  function add() {
    if (method?.kind === "none") void connect.connect();
    else router.push({ pathname: "/marketplace-listing/connect", params: { serverId, slug: plugin.slug } });
  }

  return (
    <>
      <ListingHeaderAction
        kind="add"
        hidden={!installable}
        pending={working}
        label={working ? t("mobile.marketplace.app.connecting") : t("mobile.marketplace.app.add")}
        onPress={add}
      />
      <ListingHeader listing={listing}>
        {first ? (
          <HeroRequest
            listing={listing}
            text={first.text}
            targets={targetsFor(first.text)}
            caption={connected ? null : t("mobile.marketplace.try.appNotConnected")}
          />
        ) : (
          <HeroChips items={[plugin.tagline]} />
        )}
      </ListingHeader>
      <ListingFacts facts={facts} />
      <Typography.Paragraph>{plugin.description}</Typography.Paragraph>
      {working ? <SettingsNote>{t("mobile.marketplace.app.connecting")}</SettingsNote> : null}
      {connected ? (
        <SettingsSection footer={t("mobile.marketplace.app.connectedHint")}>
          <SettingsRow
            onPress={
              connectedServerId
                ? () =>
                    router.push({
                      pathname: "/server-settings/mcp-server",
                      params: { serverId, mcpServerId: connectedServerId },
                    })
                : undefined
            }
          >
            <Typography.Paragraph>{t("mobile.marketplace.app.connected")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : block ? (
        <InstallBlock cause={block} />
      ) : needsMac ? (
        <SettingsNote>{t("mobile.marketplace.app.needsMac")}</SettingsNote>
      ) : method?.kind === "local" ? (
        <SettingsNote>{t("mobile.marketplace.app.local")}</SettingsNote>
      ) : method?.kind === "relayUnsupported" ? (
        <SettingsNote>{t("mobile.marketplace.app.relayUnsupported")}</SettingsNote>
      ) : null}
      <SaveError error={connect.error} cause={connect.errorCause} />
      {more.length > 0 ? (
        <ListingBlock title={t("mobile.marketplace.app.prompts")}>
          <View className="gap-2">
            {more.map((prompt) => (
              <TryPressable key={prompt.id} targets={targetsFor(prompt.text)} label={prompt.text}>
                <View
                  className="flex-row items-center gap-3 rounded-grouped bg-grouped px-4 py-3"
                  style={{ borderCurve: "continuous" }}
                >
                  <Typography.Paragraph className="min-w-0 flex-1">{prompt.text}</Typography.Paragraph>
                  {connected ? <ArrowRight color={String(muted)} size={18} style={MIRROR_IN_RTL} /> : null}
                </View>
              </TryPressable>
            ))}
          </View>
        </ListingBlock>
      ) : null}
      {links.length > 0 ? (
        <SettingsSection>
          {links.map((link) => (
            <SettingsRow key={link.url} onPress={() => openLink(link.url)}>
              <Typography.Paragraph>{link.label}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      ) : null}
    </>
  );
}
