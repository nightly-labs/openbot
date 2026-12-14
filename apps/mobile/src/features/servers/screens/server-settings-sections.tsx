import { DEFAULT_TEAM_MEMBER_LIMIT } from "@openbot/contracts/input-limits";
import { WAKE_RECONNECT_STATES } from "@openbot/team-client/hosted-server-wake";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import AppWindow from "lucide-react-native/icons/app-window";
import ArrowLeftRight from "lucide-react-native/icons/arrow-left-right";
import Bot from "lucide-react-native/icons/bot";
import Clock from "lucide-react-native/icons/clock";
import Download from "lucide-react-native/icons/download";
import Earth from "lucide-react-native/icons/earth";
import Fingerprint from "lucide-react-native/icons/fingerprint-pattern";
import HardDrive from "lucide-react-native/icons/hard-drive";
import KeyRound from "lucide-react-native/icons/key-round";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import RadioTower from "lucide-react-native/icons/radio-tower";
import RefreshCcw from "lucide-react-native/icons/refresh-ccw";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import RotateCcw from "lucide-react-native/icons/rotate-ccw";
import RotateCcwClock from "lucide-react-native/icons/rotate-ccw-clock";
import RotateCcwKey from "lucide-react-native/icons/rotate-ccw-key";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import Sparkles from "lucide-react-native/icons/sparkles";
import UserRound from "lucide-react-native/icons/user-round";
import UserRoundCog from "lucide-react-native/icons/user-round-cog";
import UsersRound from "lucide-react-native/icons/users-round";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { confirmOwner } from "@/features/app-lock/model/app-lock";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { hostedServerCalls } from "@/features/servers/api/hosted-servers";
import { ServerAgentDefaultsSections } from "@/features/servers/components/server-agent-defaults-sections";
import {
  ServerBrowsingMemoryRow,
  ServerMediaApprovalCreditsRow,
  ServerMemoryLimitRow,
  ServerMemoryReviewRow,
  ServerPersonalityRow,
  ServerRemoteChatContentRow,
  ServerSkillLearningRow,
} from "@/features/servers/components/server-learning-rows";
import { ServerSharedInstructionsRow } from "@/features/servers/components/server-shared-instructions";
import {
  ServerAgentLimitRow,
  ServerAgentTaskLimitRow,
  ServerTurnLimitRow,
} from "@/features/servers/components/server-turn-limits-rows";
import { ServerVoiceModelRow } from "@/features/servers/components/server-voice-model-row";
import { TrailingValue } from "@/features/servers/components/trailing-value";
import { SERVER_ROLE_LABEL_KEYS } from "@/features/servers/model/server-role";
import { canRestartServer, useOwnerHostedServerIds } from "@/features/servers/model/server-settings-access";
import { timeZoneLabel } from "@/features/servers/model/time-zones";
import { googleAppsMonthView, useGoogleAppsUsage } from "@/features/servers/model/use-google-apps-usage";
import { useLockedAction } from "@/features/servers/model/use-locked-action";
import { useServerBrowserProfiles } from "@/features/servers/model/use-server-browser-profiles";
import { useServerProviders } from "@/features/servers/model/use-server-providers";
import { signalLatencyTone, useServerSignalHome } from "@/features/servers/model/use-server-signal-home";
import { useServerSites } from "@/features/servers/model/use-server-sites";
import { useServerTimezone } from "@/features/servers/model/use-server-timezone";
import { updateAvailable, useServerUpdate } from "@/features/servers/model/use-server-update";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { serverRowState } from "@/features/workspace/model/server-row-state";
import type { MobileServer, ServerChecks } from "@/features/workspace/model/workspace-types";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

type ServerFlag = {
  [Key in keyof ServerChecks]: ServerChecks[Key] extends (serverId: string) => boolean ? Key : never;
}[keyof ServerChecks];

function useServerFlag(serverId: string, flag: ServerFlag): boolean {
  return useMobileWorkspaceSelector((workspace) => workspace[flag](serverId));
}

function LinkRow({ label, icon, pathname, serverId, trailing }: LinkRowProps) {
  return (
    <SettingsRow
      leading={<RowIcon icon={icon} />}
      trailing={trailing}
      onPress={() => router.push({ pathname, params: { serverId } })}
    >
      <Typography.Paragraph>{label}</Typography.Paragraph>
    </SettingsRow>
  );
}

interface LinkRowProps {
  label: string;
  icon: LucideIcon;
  pathname:
    | "/server-settings/members"
    | "/server-settings/owner-transfer"
    | "/server-settings/roles"
    | "/server-settings/audit"
    | "/server-settings/vault"
    | "/server-settings/storage"
    | "/server-settings/import"
    | "/server-settings/transfer";
  serverId: string;
  trailing?: ReactNode;
}

export function ServerPeopleSection({ server }: { server: MobileServer }) {
  const { t } = useText();
  const memberCount = useMobileWorkspaceSelector((workspace) => workspace.memberCountByServer[server.id]);
  const hostedServerIds = useOwnerHostedServerIds(server);
  return (
    <SettingsSection title={t("mobile.server.settings.peopleSection")}>
      <SettingsRow
        disclosure={false}
        leading={<RowIcon icon={UserRound} />}
        trailing={
          <Typography.Paragraph className="text-grouped-secondary">
            {t(SERVER_ROLE_LABEL_KEYS[server.role])}
          </Typography.Paragraph>
        }
      >
        <Typography.Paragraph>{t("mobile.server.settings.yourRole")}</Typography.Paragraph>
      </SettingsRow>
      <LinkRow
        label={t("mobile.server.settings.members")}
        icon={UsersRound}
        pathname="/server-settings/members"
        serverId={server.id}
        trailing={
          memberCount === undefined ? undefined : (
            <TrailingValue
              value={t("mobile.server.settings.memberCount", {
                count: memberCount,
                limit: server.memberLimit ?? DEFAULT_TEAM_MEMBER_LIMIT,
              })}
            />
          )
        }
      />
      <LinkRow
        label={t("mobile.server.route.roles")}
        icon={ShieldCheck}
        pathname="/server-settings/roles"
        serverId={server.id}
      />
      <LinkRow
        label={t("mobile.server.route.audit")}
        icon={RotateCcwClock}
        pathname="/server-settings/audit"
        serverId={server.id}
      />
      {server.hosted === true || hostedServerIds?.has(server.id) ? null : (
        <LinkRow
          label={t("mobile.server.route.ownerTransfer")}
          icon={UserRoundCog}
          pathname="/server-settings/owner-transfer"
          serverId={server.id}
        />
      )}
    </SettingsSection>
  );
}

export function ServerAiSection({ serverId }: { serverId: string }) {
  const { t } = useText();
  return (
    <SettingsSection title={t("mobile.server.settings.aiSection")}>
      <ServerProvidersRow serverId={serverId} />
      <ServerGoogleAppsRow serverId={serverId} />
    </SettingsSection>
  );
}

export function ServerDataSections({ serverId }: { serverId: string }) {
  const { t } = useText();
  return (
    <>
      <SettingsSection title={t("mobile.server.settings.dataSection")}>
        <LinkRow
          label={t("mobile.server.settings.vault")}
          icon={KeyRound}
          pathname="/server-settings/vault"
          serverId={serverId}
        />
        <ServerBrowserProfilesRow serverId={serverId} />
        <ServerSitesRow serverId={serverId} />
        <LinkRow
          label={t("mobile.server.settings.storage")}
          icon={HardDrive}
          pathname="/server-settings/storage"
          serverId={serverId}
        />
      </SettingsSection>
      <SettingsSection title={t("mobile.server.settings.moveSection")}>
        <LinkRow
          label={t("mobile.server.settings.importAgents")}
          icon={Download}
          pathname="/server-settings/import"
          serverId={serverId}
        />
        <LinkRow
          label={t("mobile.server.settings.transfer")}
          icon={ArrowLeftRight}
          pathname="/server-settings/transfer"
          serverId={serverId}
        />
      </SettingsSection>
    </>
  );
}

export function ServerConnectionSection({
  server,
  hostedServerIds,
}: {
  server: MobileServer;
  hostedServerIds: ReadonlySet<string> | null;
}) {
  const { t } = useText();
  const serverId = server.id;
  const { reconnectServer, hostedServerStarting, restartServerItself } = useMobileWorkspaceActions();
  const restartsItself = useMobileWorkspaceSelector((workspace) => workspace.canRestartServerItself(serverId));
  const { session } = useMobileSession();
  const action = useLockedAction();
  const { busy } = action;
  const [restarting, setRestarting] = useState(false);
  const [restarted, setRestarted] = useState<string | null>(null);
  const hosted = canRestartServer(server, hostedServerIds);
  const selfHosted = !hosted && restartsItself;
  function perform(operation: () => Promise<void>, failure: (error: unknown) => null) {
    setRestarted(null);
    return action.perform(operation, failure);
  }
  return (
    <SettingsSection footer={restarted}>
      <SettingsRow
        leading={<RowIcon icon={RefreshCcw} tone="accent" />}
        disclosure={false}
        disabled={busy}
        onPress={() =>
          void perform(
            () => reconnectServer(serverId),
            (caught) => {
              const text = currentText();
              showFailureAlert(
                caught,
                "team",
                text.t("mobile.server.settings.refreshFailedTitle"),
                text.errorMessage(caught, text.t("mobile.server.settings.updateFailed")),
              );
              return null;
            },
          )
        }
      >
        <Typography.Paragraph className="text-accent">
          {busy && !restarting ? t("mobile.server.settings.refreshing") : t("mobile.server.settings.refresh")}
        </Typography.Paragraph>
      </SettingsRow>
      {hosted || selfHosted ? (
        <SettingsRow
          leading={<RowIcon icon={RotateCcw} tone="accent" />}
          disclosure={false}
          disabled={busy}
          onPress={() =>
            showConfirmSheet(
              t("mobile.server.settings.restartTitle", { name: server.name }),
              t("mobile.server.settings.restartBody"),
              [
                { text: t("common.cancel"), style: "cancel" },
                {
                  text: t("mobile.server.settings.restartConfirm"),
                  onPress: () =>
                    void perform(
                      async () => {
                        setRestarting(true);
                        try {
                          if (selfHosted) await restartServerItself(serverId);
                          else {
                            if (!session) throw new Error(currentText().t("mobile.server.hosted.restartFailed"));
                            const restart = await hostedServerCalls(session).restart(serverId);
                            if (WAKE_RECONNECT_STATES.has(restart.state)) hostedServerStarting(serverId);
                          }
                        } finally {
                          setRestarting(false);
                        }
                        setRestarted(currentText().t("mobile.server.settings.restarted", { name: server.name }));
                      },
                      (caught) => {
                        const text = currentText();
                        showFailureAlert(
                          caught,
                          "maintenance",
                          text.t("mobile.server.settings.restartFailedTitle", { name: server.name }),
                          text.errorMessage(caught, text.t("mobile.server.hosted.restartFailed")),
                        );
                        return null;
                      },
                    ),
                },
              ],
            )
          }
        >
          <Typography.Paragraph className="text-accent">
            {restarting ? t("mobile.server.settings.restarting") : t("mobile.server.settings.restart")}
          </Typography.Paragraph>
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}

export function permitsAgentSettings(checks: ServerChecks, serverId: string): boolean {
  return (
    checks.canManageServerTurnLimits(serverId) ||
    checks.canManageServerAgentLimit(serverId) ||
    checks.canManageServerPersonality(serverId) ||
    checks.canManageServerSharedInstructions(serverId) ||
    checks.canManageAgentMemoryLimit(serverId) ||
    checks.canManageMemoryReview(serverId) ||
    checks.canManageSkillLearning(serverId) ||
    checks.canManageBrowsingMemory(serverId) ||
    checks.canManageRemoteChatContent(serverId) ||
    checks.canManageMediaApprovalCredits(serverId) ||
    checks.canManageServerVoiceModel(serverId) ||
    checks.canManageAgentDefaults(serverId)
  );
}

export function useAgentSettingsAvailable(serverId: string): boolean {
  return useMobileWorkspaceSelector((workspace) => permitsAgentSettings(workspace, serverId));
}

export function useRemoteAgentBridgeAvailable(serverId: string): boolean {
  return useMobileWorkspaceSelector((workspace) => workspace.canManageRemoteAgentBridge(serverId));
}

export function ServerGeneralSection({ serverId }: { serverId: string }) {
  const { t, errorMessage, format } = useText();
  const timezone = useServerTimezone(serverId);
  const signalHome = useServerSignalHome(serverId);
  const update = useServerUpdate(serverId, { poll: false });
  const signalHomes = signalHome.query.data;
  const signalHomePending = signalHome.served && !signalHome.query.isError && signalHomes === undefined;
  const signalHomeShown = signalHome.served || signalHome.query.isError || (signalHomes?.homes.length ?? 0) > 1;
  const signalHomeInUse = signalHome.served
    ? signalHomes?.homes.find((home) => home.id === signalHomes.current)
    : undefined;
  const remoteAgentsShown = useRemoteAgentBridgeAvailable(serverId);
  const zone = timezone.query.data;
  return (
    <View className="gap-2">
      <SettingsSection title={t("mobile.server.settings.serverSection")}>
        <ServerUpdatesRow serverId={serverId} update={update} />
        <SettingsRow
          leading={<RowIcon icon={Clock} />}
          trailing={
            zone ? (
              <TrailingValue
                value={zone.timezone ? timeZoneLabel(zone.timezone) : t("mobile.server.settings.timezoneAutomatic")}
              />
            ) : undefined
          }
          onPress={() => router.push({ pathname: "/server-settings/timezone", params: { serverId } })}
        >
          <Typography.Paragraph>{t("mobile.server.settings.timezone")}</Typography.Paragraph>
        </SettingsRow>
        {signalHomeShown ? (
          <SettingsRow
            leading={<RowIcon icon={RadioTower} />}
            disabled={signalHomePending}
            trailing={
              signalHomePending ? (
                <TrailingValue value={t("mobile.server.settings.signalHomeLatency", { latency: format.number(0) })} />
              ) : signalHomeInUse ? (
                <TrailingValue
                  tone={signalLatencyTone(signalHomeInUse.latencyMs)}
                  value={
                    signalHomeInUse.latencyMs === null
                      ? t("mobile.server.settings.signalHomeNoAnswer")
                      : t("mobile.server.settings.signalHomeLatency", {
                          latency: format.number(signalHomeInUse.latencyMs),
                        })
                  }
                />
              ) : undefined
            }
            onPress={() => router.push({ pathname: "/server-settings/signal-home", params: { serverId } })}
          >
            <Typography.Paragraph>{t("mobile.server.route.signalHome")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        <SettingsRow
          leading={<RowIcon icon={Bot} />}
          onPress={() => router.push({ pathname: "/server-settings/agents", params: { serverId } })}
        >
          <Typography.Paragraph>{t("mobile.server.route.agents")}</Typography.Paragraph>
        </SettingsRow>
        {remoteAgentsShown ? (
          <SettingsRow
            leading={<RowIcon icon={Bot} />}
            onPress={() => router.push({ pathname: "/server-settings/remote-agents", params: { serverId } })}
          >
            <Typography.Paragraph>{t("mobile.server.settings.remoteAgents")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
      {timezone.query.isError ? (
        <View className="px-4">
          <RetryLine
            message={errorMessage(timezone.query.error, t("mobile.server.settings.timezoneLoadFailed"))}
            retrying={timezone.query.isFetching}
            onRetry={() => void timezone.query.refetch()}
          />
        </View>
      ) : null}
    </View>
  );
}

export function ServerAgentsSection({ serverId }: { serverId: string }) {
  const turnLimits = useServerFlag(serverId, "canManageServerTurnLimits");
  const agentLimit = useServerFlag(serverId, "canManageServerAgentLimit");
  const personality = useServerFlag(serverId, "canManageServerPersonality");
  const sharedInstructions = useServerFlag(serverId, "canManageServerSharedInstructions");
  const memoryLimit = useServerFlag(serverId, "canManageAgentMemoryLimit");
  const memoryReview = useServerFlag(serverId, "canManageMemoryReview");
  const skillLearning = useServerFlag(serverId, "canManageSkillLearning");
  const browsingMemory = useServerFlag(serverId, "canManageBrowsingMemory");
  const remoteChatContent = useServerFlag(serverId, "canManageRemoteChatContent");
  const mediaApprovalCredits = useServerFlag(serverId, "canManageMediaApprovalCredits");
  const voiceModel = useServerFlag(serverId, "canManageServerVoiceModel");
  const groups = [
    [
      turnLimits ? <ServerTurnLimitRow key="turnLimit" serverId={serverId} /> : null,
      turnLimits ? <ServerAgentTaskLimitRow key="agentTaskLimit" serverId={serverId} /> : null,
      agentLimit ? <ServerAgentLimitRow key="agentLimit" serverId={serverId} /> : null,
    ],
    [
      personality ? <ServerPersonalityRow key="personality" serverId={serverId} /> : null,
      sharedInstructions ? <ServerSharedInstructionsRow key="sharedInstructions" serverId={serverId} /> : null,
      voiceModel ? <ServerVoiceModelRow key="voiceModel" serverId={serverId} /> : null,
    ],
    [
      memoryLimit ? <ServerMemoryLimitRow key="memoryLimit" serverId={serverId} /> : null,
      memoryReview ? <ServerMemoryReviewRow key="memoryReview" serverId={serverId} /> : null,
      skillLearning ? <ServerSkillLearningRow key="skillLearning" serverId={serverId} /> : null,
      browsingMemory ? <ServerBrowsingMemoryRow key="browsingMemory" serverId={serverId} /> : null,
    ],
    [
      remoteChatContent ? <ServerRemoteChatContentRow key="remoteChatContent" serverId={serverId} /> : null,
      mediaApprovalCredits ? <ServerMediaApprovalCreditsRow key="credits" serverId={serverId} /> : null,
    ],
  ];
  return (
    <>
      {groups.map((rows) => {
        const shown = rows.filter((row) => row !== null);
        const [first] = shown;
        return first ? <SettingsSection key={first.key}>{shown}</SettingsSection> : null;
      })}
      <ServerAgentDefaultsSections serverId={serverId} />
    </>
  );
}

export function ServerKeySettings({ server }: { server: MobileServer }) {
  const { t, format } = useText();
  const keyRow = useMobileWorkspaceSelector((workspace) =>
    serverRowState(workspace, server.id, (checks) => checks.canRotateServerKey(server.id)),
  );
  const { rotateServerKey, reloadServerList } = useMobileWorkspaceActions();
  const locked = useRef(false);
  const [changing, setChanging] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const canRotate = keyRow !== "hidden";
  const reload = useRef(reloadServerList);
  useEffect(() => {
    void reload.current().catch(() => undefined);
  }, []);
  if (!canRotate && server.keyChangedAt === undefined && newKey === null) return null;

  async function change() {
    if (locked.current) return;
    locked.current = true;
    try {
      if (!(await confirmOwner())) return;
      setChanging(true);
      setNewKey(null);
      const rotated = await rotateServerKey(server.id);
      setNewKey(rotated.publicKey);
      void haptics.notification("success");
    } catch (caught) {
      const text = currentText();
      showFailureAlert(
        caught,
        "settings",
        text.t("mobile.server.settings.keyChangeFailedTitle"),
        text.errorMessage(caught, text.t("mobile.server.settings.keyChangeFailed")),
      );
    } finally {
      locked.current = false;
      setChanging(false);
    }
  }

  const footer = changing
    ? undefined
    : newKey !== null
      ? newKey === server.publicKey
        ? t("mobile.server.settings.keyChangedNow")
        : t("mobile.server.settings.keyFollowing")
      : canRotate
        ? t("mobile.server.settings.keyDescription")
        : t("mobile.server.settings.keySigned");
  return (
    <SettingsSection title={t("mobile.server.settings.keySection")} footer={footer}>
      {server.keyChangedAt === undefined ? null : (
        <SettingsRow
          leading={<RowIcon icon={Fingerprint} />}
          trailing={
            <Typography.Paragraph className="text-grouped-secondary">
              {format.date(new Date(server.keyChangedAt), { dateStyle: "medium", timeStyle: "short" })}
            </Typography.Paragraph>
          }
        >
          <Typography.Paragraph>{t("mobile.server.settings.keyChanged")}</Typography.Paragraph>
        </SettingsRow>
      )}
      {canRotate ? (
        <SettingsRow
          leading={<RowIcon icon={RotateCcwKey} tone="accent" />}
          disclosure={false}
          disabled={changing || keyRow === "disabled"}
          onPress={() =>
            showConfirmSheet(
              t("mobile.server.settings.keyConfirmTitle", { name: server.name }),
              t("mobile.server.settings.keyConfirmBody"),
              [
                { text: t("common.cancel"), style: "cancel" },
                {
                  text: t("mobile.server.settings.keyConfirm"),
                  style: "destructive",
                  onPress: () => void change(),
                },
              ],
            )
          }
        >
          <Typography.Paragraph className="text-accent">
            {changing ? t("mobile.server.settings.keyChanging") : t("mobile.server.settings.keyChange")}
          </Typography.Paragraph>
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}

function ServerUpdatesRow({ serverId, update }: { serverId: string; update: ReturnType<typeof useServerUpdate> }) {
  const { t } = useText();
  const status = update.query.data?.status;
  return (
    <SettingsRow
      leading={<RowIcon icon={RefreshCw} />}
      trailing={
        status ? (
          <TrailingValue
            value={
              updateAvailable(status)
                ? t("mobile.server.settings.updateAvailable")
                : t("mobile.server.update.version", { version: status.currentVersion })
            }
          />
        ) : undefined
      }
      onPress={() => router.push({ pathname: "/server-settings/updates", params: { serverId } })}
    >
      <Typography.Paragraph>{t("mobile.server.settings.updates")}</Typography.Paragraph>
    </SettingsRow>
  );
}

function ServerProvidersRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { status, rows } = useServerProviders(serverId);
  const connected = rows.filter((row) => row.status?.state === "available").length;
  return (
    <SettingsRow
      leading={<RowIcon icon={Sparkles} />}
      trailing={
        status.data ? (
          <TrailingValue value={t("mobile.server.settings.providersConnected", { count: connected })} />
        ) : undefined
      }
      onPress={() => router.push({ pathname: "/server-settings/providers", params: { serverId } })}
    >
      <Typography.Paragraph>{t("mobile.server.settings.providers")}</Typography.Paragraph>
    </SettingsRow>
  );
}

function ServerGoogleAppsRow({ serverId }: { serverId: string }) {
  const available = useServerFlag(serverId, "canManageGoogleAppsUsage");
  return available ? <GoogleAppsLinkRow serverId={serverId} /> : null;
}

function GoogleAppsLinkRow({ serverId }: { serverId: string }) {
  const { t, format } = useText();
  const usage = useGoogleAppsUsage(serverId).value;
  const total = usage ? googleAppsMonthView(usage, Date.now()).total : null;
  return (
    <SettingsRow
      leading={<RowIcon icon={LayoutGrid} />}
      trailing={
        total === null ? undefined : (
          <TrailingValue value={t("mobile.server.googleApps.calls", { count: total, amount: format.number(total) })} />
        )
      }
      onPress={() => router.push({ pathname: "/server-settings/google-apps", params: { serverId } })}
    >
      <Typography.Paragraph>{t("mobile.server.route.googleApps")}</Typography.Paragraph>
    </SettingsRow>
  );
}

function ServerBrowserProfilesRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { profiles } = useServerBrowserProfiles(serverId);
  return (
    <SettingsRow
      leading={<RowIcon icon={AppWindow} />}
      trailing={profiles ? <TrailingValue value={String(profiles.length)} /> : undefined}
      onPress={() => router.push({ pathname: "/server-settings/browser-profiles", params: { serverId } })}
    >
      <Typography.Paragraph>{t("mobile.server.route.browserProfiles")}</Typography.Paragraph>
    </SettingsRow>
  );
}

function ServerSitesRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { query } = useServerSites(serverId);
  const list = query.data;
  return (
    <SettingsRow
      leading={<RowIcon icon={Earth} />}
      trailing={
        list ? (
          <TrailingValue value={t("mobile.server.settings.siteCount", { count: list.used, limit: list.limit })} />
        ) : undefined
      }
      onPress={() => router.push({ pathname: "/server-settings/sites", params: { serverId } })}
    >
      <Typography.Paragraph>{t("mobile.server.settings.sites")}</Typography.Paragraph>
    </SettingsRow>
  );
}
