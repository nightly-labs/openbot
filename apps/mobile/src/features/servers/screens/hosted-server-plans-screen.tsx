import type { HostedServerCatalogPlan, HostedServerList, HostedServerSummary } from "@openbot/contracts/hosted-servers";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { skipToken, useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Skeleton, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Cloud from "lucide-react-native/icons/cloud";
import Ticket from "lucide-react-native/icons/ticket";
import { type ReactNode, useEffect, useMemo } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import type { MobileSession } from "@/features/auth/api/mobile-auth";
import { useMobileSession, useQueryScope } from "@/features/auth/context/mobile-session-context";
import { hostedServerCalls } from "@/features/servers/api/hosted-servers";
import { CloudServerBackdrop } from "@/features/servers/components/cloud-server-hero";
import { LocalServerRow, useLocalServerComputers } from "@/features/servers/components/local-server-options";
import {
  hostedServerListState,
  ownedHostedServers,
  rememberHostedServer,
  useHostedServerAvailability,
} from "@/features/servers/model/hosted-server-availability";
import { hostedServerInSetup, HOSTED_PLAN_TEXT as PLAN_TEXT } from "@/features/servers/model/hosted-server-plans";
import { useServerPlush } from "@/features/servers/model/server-plush";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { hexColor } from "@/features/settings/model/credit-pack-look";
import { useStoreOffers } from "@/features/settings/model/store-offers";
import { useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { devFeatureOverride } from "@/shared/lib/dev-feature-overrides";
import { refreshMobileFeatures, useMobileFeature } from "@/shared/lib/mobile-features";
import { useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";

const DATE_FORMAT = { dateStyle: "medium" } as const satisfies Intl.DateTimeFormatOptions;

function plansEntryPoint(value: unknown): "drawer" | "onboarding" | undefined {
  return value === "drawer" || value === "onboarding" ? value : undefined;
}

interface PlansData {
  plans: HostedServerCatalogPlan[];
  list: HostedServerList;
}

export function HostedServerPlansScreen() {
  const { t, errorMessage } = useText();
  const { entryPoint } = useLocalSearchParams<{ entryPoint?: string }>();
  useEffect(() => {
    const scope = mobileAnalytics.scope();
    const entry_point = plansEntryPoint(entryPoint);
    scope.track("hosted_server_plans_action", { action: "viewed", entry_point });
    return () => scope.track("hosted_server_plans_action", { action: "closed", entry_point });
  }, [entryPoint]);
  const { session } = useMobileSession();
  const queryScope = useQueryScope();
  const { servers } = useMobileWorkspace();
  const apiUrl = session?.apiUrl ?? null;
  const cloudServersOn = useMobileFeature(apiUrl ?? "", "cloudServers");
  const listedIds = useMemo(() => new Set(servers.map((server) => server.id)), [servers]);
  const load = useQuery({
    queryKey: queryKeys.hostedServerPlans(queryScope),
    queryFn: session ? () => readPlans(session) : skipToken,
    staleTime: 0,
    gcTime: Number.POSITIVE_INFINITY,
    retry: false,
  });

  const backdrop = load.data ? plansBackdrop(load.data.list, load.data.plans, cloudServersOn) : !load.isError;

  return (
    <PlansContent>
      {backdrop ? <CloudServerBackdrop /> : null}
      {load.data ? (
        <PlansReady
          plans={load.data.plans}
          list={load.data.list}
          listedIds={listedIds}
          cloudServersOn={cloudServersOn}
        />
      ) : load.isError ? (
        <View className="items-center gap-4 px-4 pt-10">
          <Typography.Paragraph accessibilityRole="alert" align="center" className="text-danger-text">
            {errorMessage(load.error, t("mobile.server.hosted.loadFailed"))}
          </Typography.Paragraph>
          <Button size="lg" isDisabled={load.isFetching} onPress={() => void load.refetch()}>
            <Button.Label className="font-sans font-semibold">{t("common.tryAgain")}</Button.Label>
          </Button>
        </View>
      ) : (
        <PlansLoading />
      )}
    </PlansContent>
  );
}

function PlansReady({
  plans,
  list,
  listedIds,
  cloudServersOn,
}: {
  plans: HostedServerCatalogPlan[];
  list: HostedServerList;
  listedIds: ReadonlySet<string>;
  cloudServersOn: boolean;
}) {
  const { t } = useText();
  const [foreground] = useThemeColor(["foreground"]);
  const offers = useStoreOffers();
  const computers = useLocalServerComputers();
  const owned = ownedHostedServers(list);
  const showPlans = plansShown(list, plans, cloudServersOn);

  return (
    <>
      {showPlans ? (
        <PlansHeader description={t("mobile.server.hosted.intro.description")} />
      ) : owned.length === 0 ? (
        <PlansHeader description={t("mobile.server.hosted.unavailable")} />
      ) : null}

      {owned.length > 0 ? (
        <SettingsSection title={t("mobile.server.hosted.yourServers")}>
          {owned.map((server) => (
            <OwnedServerRow key={server.serverId} server={server} listed={listedIds.has(server.serverId)} />
          ))}
        </SettingsSection>
      ) : null}

      <SettingsSection footer={showPlans && !offers ? t("mobile.server.hosted.computerHint") : undefined}>
        {showPlans ? (
          <SettingsRow
            leading={
              <View className="mr-1">
                <Cloud color={foreground} size={22} strokeWidth={1.8} />
              </View>
            }
            supportingText={t("mobile.settings.billing.offers.serverHint")}
            onPress={() => router.push("/hosted-server/offers")}
          >
            <Typography.Paragraph>
              {owned.length > 0
                ? t("mobile.settings.billing.offers.anotherServer")
                : t("mobile.settings.billing.offers.server")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {computers.map((server) => (
          <LocalServerRow
            key={server.id}
            serverId={server.id}
            serverName={server.name}
            pathname="/hosted-server/local"
          />
        ))}
        <SettingsRow
          leading={
            <View className="mr-1">
              <Ticket color={foreground} size={22} strokeWidth={1.8} />
            </View>
          }
          supportingText={t("mobile.server.hosted.joinHint")}
          onPress={() => router.push("/hosted-server/join")}
        >
          <Typography.Paragraph>{t("mobile.server.hosted.join")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </>
  );
}

function plansShown(list: HostedServerList, plans: HostedServerCatalogPlan[], cloudServersOn: boolean) {
  return (devFeatureOverride("cloudServers") ?? (list.available && cloudServersOn)) && plans.length > 0;
}

function plansBackdrop(list: HostedServerList, plans: HostedServerCatalogPlan[], cloudServersOn: boolean) {
  return plansShown(list, plans, cloudServersOn) || ownedHostedServers(list).length === 0;
}

function PlansContent({ children }: { children: ReactNode }) {
  return (
    <SheetScrollView
      androidHeaderClearAtTop
      scrollEdgeEffect={false}
      contentContainerClassName="gap-6 px-4 pb-safe-offset-5 pt-5"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </SheetScrollView>
  );
}

async function readPlans(session: MobileSession): Promise<PlansData> {
  const calls = hostedServerCalls(session);
  const [catalog, list] = await Promise.all([calls.plans(), calls.list(), refreshMobileFeatures(session.apiUrl, true)]);
  useHostedServerAvailability.setState({
    userId: session.user.id,
    ...hostedServerListState(list),
    checkedAt: Date.now(),
  });
  return { plans: catalog.plans, list };
}

const LOADING_ROWS = ["first", "second", "third"] as const;

function PlansLoading() {
  const { t } = useText();
  return (
    <View accessible accessibilityLabel={t("mobile.server.hosted.loading")} className="gap-6">
      <PlansHeader />
      <View className="overflow-hidden rounded-grouped bg-grouped">
        {LOADING_ROWS.map((row, index) => (
          <View key={row}>
            {index > 0 ? <View className="ml-4 h-px bg-grouped-border" /> : null}
            <View className="min-h-12 flex-row items-center gap-3 px-4 py-3">
              <Skeleton className="mr-1 size-[22px] rounded-md" />
              <View className="min-w-0 flex-1 gap-2">
                <Skeleton className="h-4 w-2/5 rounded-full" />
                <Skeleton className="h-3 w-4/5 rounded-full" />
                <Skeleton className="h-3 w-3/5 rounded-full" />
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function PlansHeader({ description }: { description?: string }) {
  const { t } = useText();
  return (
    <View className="items-center gap-2 px-4">
      <Typography.Heading type="h4" align="center">
        {t("mobile.server.hosted.intro.title")}
      </Typography.Heading>
      {description === undefined ? (
        <View className="w-full max-w-80 items-center gap-2 pt-1">
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="h-3 w-11/12 rounded-full" />
          <Skeleton className="h-3 w-1/2 rounded-full" />
        </View>
      ) : (
        <Typography.Paragraph type="body-sm" align="center" className="max-w-80 text-text-secondary">
          {description}
        </Typography.Paragraph>
      )}
    </View>
  );
}

type OwnedServerState =
  | "payment"
  | "setup"
  | "restoring"
  | "moving"
  | "starting"
  | "running"
  | "stopped"
  | "planEnded"
  | "failed";

const OWNED_STATE_TEXT = {
  payment: "mobile.server.hosted.state.payment",
  setup: "mobile.server.hosted.state.setup",
  restoring: "mobile.server.hosted.state.restoring",
  moving: "mobile.server.hosted.state.moving",
  starting: "mobile.server.hosted.state.starting",
  running: "mobile.server.hosted.state.running",
  stopped: "mobile.server.hosted.state.stopped",
  planEnded: "mobile.server.hosted.state.planEnded",
  failed: "mobile.server.hosted.state.failed",
} as const satisfies Record<OwnedServerState, MobileTextKey>;

function ownedServerState(server: HostedServerSummary): OwnedServerState {
  if (server.error === "plan_ended") return "planEnded";
  if (server.movingTo) return "moving";
  if (server.restoring) return "restoring";
  switch (server.state) {
    case "awaiting_payment":
      return "payment";
    case "creating":
    case "starting":
      return "setup";
    case "waking":
      return "starting";
    case "running":
      return "running";
    case "stopping":
    case "stopped":
      return "stopped";
    default:
      return "failed";
  }
}

const STATE_TEXT = {
  active: "text-grouped-secondary",
  danger: "text-danger-text",
  muted: "text-grouped-secondary",
} as const;
const OWNED_PICTURE_SIZE = 36;

function OwnedServerPicture({ serverId }: { serverId: string }) {
  const blue = String(useCSSVariable("--openbot-credit-basic"));
  const plush = useServerPlush(serverId, { shape: "nuage", color: hexColor(blue) }, OWNED_PICTURE_SIZE, 1).uri;
  return (
    <View style={{ width: OWNED_PICTURE_SIZE, height: OWNED_PICTURE_SIZE }}>
      {plush ? (
        <Image source={{ uri: plush }} style={{ width: OWNED_PICTURE_SIZE, height: OWNED_PICTURE_SIZE }} />
      ) : null}
    </View>
  );
}

function OwnedServerRow({ server, listed }: { server: HostedServerSummary; listed: boolean }) {
  const { t, format } = useText();
  const [muted] = useThemeColor(["muted"]);
  const state = ownedServerState(server);
  const plan = t(PLAN_TEXT[server.plan].name);
  const interval = server.interval === "year" ? t("mobile.server.hosted.yearly") : t("mobile.server.hosted.monthly");
  const supportingText =
    state === "planEnded" && server.dataKeptUntil
      ? t("mobile.server.hosted.serverDataKept", {
          plan,
          date: format.date(server.dataKeptUntil, DATE_FORMAT),
        })
      : server.deletionScheduledAt != null
        ? t("mobile.server.hosted.serverPlanEnds", {
            plan,
            interval,
            date: format.date(server.deletionScheduledAt, DATE_FORMAT),
          })
        : t("mobile.server.hosted.serverPlan", { plan, interval });
  const inSetup = hostedServerInSetup(server, listed);
  const tone = state === "running" ? "active" : state === "failed" || state === "planEnded" ? "danger" : "muted";
  const dotColors = useCSSVariable([
    "--openbot-credit-basic",
    "--openbot-danger-text",
    "--openbot-text-grouped-secondary",
  ]);
  const dot = String(dotColors[tone === "active" ? 0 : tone === "danger" ? 1 : 2]);
  const label = (
    <View className="flex-row items-center gap-1.5">
      <View className="size-2 rounded-full" style={{ backgroundColor: dot }} />
      <Typography.Paragraph type="body-xs" weight="medium" className={STATE_TEXT[tone]}>
        {t(OWNED_STATE_TEXT[state])}
      </Typography.Paragraph>
    </View>
  );
  return (
    <SettingsRow
      leading={<OwnedServerPicture serverId={server.serverId} />}
      supportingText={supportingText}
      accessibilityLabel={`${server.name}, ${supportingText}, ${t(OWNED_STATE_TEXT[state])}`}
      trailing={
        inSetup ? (
          <View className="flex-row items-center gap-1">
            {label}
            <ChevronRight size={18} color={muted} strokeWidth={1.5} style={MIRROR_IN_RTL} />
          </View>
        ) : (
          label
        )
      }
      onPress={
        inSetup
          ? () => {
              rememberHostedServer(server);
              mobileAnalytics.track("hosted_server_plans_action", { action: "setup_opened" });
              router.push({ pathname: "/hosted-server/setup", params: { serverId: server.serverId } });
            }
          : undefined
      }
    >
      <Typography.Paragraph numberOfLines={1}>{server.name}</Typography.Paragraph>
    </SettingsRow>
  );
}
