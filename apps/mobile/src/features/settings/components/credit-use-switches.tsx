import { router } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { useCSSVariable, useUniwind } from "uniwind";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { HostSettingSection } from "@/features/servers/components/host-setting-section";
import { useHostSetting } from "@/features/servers/model/use-host-setting";
import { CreditRowIcon } from "@/features/settings/components/credit-row-icon";
import { CreditSwitch } from "@/features/settings/components/credit-switch";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { useText } from "@/shared/lib/text";
import { BellRing, Bot, ChevronUp, Coins, SlidersHorizontal } from "@/shared/ui/icons";

export function CreditUseSwitches() {
  const { t } = useText();
  const [expanded, setExpanded] = useState(false);
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const server = useMobileWorkspaceSelector((workspace) => workspace.activeServer);
  const administers = useMobileWorkspaceSelector((workspace) =>
    workspace.canManageMediaApprovalCredits(workspace.activeServer.id),
  );
  const chooses = useMobileWorkspaceSelector((workspace) => workspace.canChooseCreditAsks(workspace.activeServer.id));
  if (!administers && !chooses) return null;
  return (
    <>
      <SettingsSection>
        <SettingsRow
          leading={<CreditRowIcon icon={SlidersHorizontal} />}
          expanded={expanded}
          onPress={() => setExpanded((open) => !open)}
          trailing={expanded ? <ChevronUp size={18} color={muted} /> : null}
        >
          <Typography.Paragraph>{t("mobile.settings.credits.settings")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {expanded &&
        (administers ? (
          <AdminCreditUseSwitches key={server.id} serverId={server.id} serverName={server.name} />
        ) : (
          <MemberCreditAskSwitch key={server.id} serverId={server.id} serverName={server.name} />
        ))}
    </>
  );
}

interface CreditUseSwitchesProps {
  serverId: string;
  serverName: string;
}

function AdminCreditUseSwitches({ serverId, serverName }: CreditUseSwitchesProps) {
  const { t, format } = useText();
  const { theme } = useUniwind();
  const { loadMediaApprovalCredits, setMediaApprovalCredits } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.mediaApprovalCredits(useQueryScope(), serverId),
    () => loadMediaApprovalCredits(serverId),
    t("mobile.settings.credits.useLoadFailed"),
    t("mobile.server.settings.mediaApprovalAgentsSaveFailed"),
  );
  const current = setting.value;
  return (
    <HostSettingSection
      title={serverName}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow leading={<CreditRowIcon icon={Bot} />}>
        <CreditSwitch
          key={current ? "loaded" : "loading"}
          value={current?.agents ?? false}
          disabled={!current}
          label={t("mobile.server.settings.mediaApprovalAgents")}
          dark={theme === "dark"}
          onValueChange={(agents) => {
            if (current && agents !== current.agents) setting.save(() => setMediaApprovalCredits({ agents }, serverId));
          }}
        />
      </SettingsRow>
      {current?.agents ? (
        <SettingsRow
          leading={<CreditRowIcon icon={Coins} />}
          value={t("mobile.settings.credits.amount", {
            count: current.credits,
            amount: format.number(current.credits),
          })}
          onPress={() => router.push({ pathname: "/server-settings/agent-credit-limit", params: { serverId } })}
        >
          <Typography.Paragraph>{t("mobile.server.settings.mediaApprovalCredits")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      <SettingsRow leading={<CreditRowIcon icon={BellRing} />}>
        <CreditSwitch
          key={current ? "loaded" : "loading"}
          value={current?.askWhenBlocked ?? true}
          disabled={!current}
          label={t("mobile.server.settings.mediaApprovalAsk")}
          dark={theme === "dark"}
          onValueChange={(askWhenBlocked) => {
            if (current && askWhenBlocked !== current.askWhenBlocked)
              setting.save(
                () => setMediaApprovalCredits({ askWhenBlocked }, serverId),
                t("mobile.server.settings.mediaApprovalAskSaveFailed"),
              );
          }}
        />
      </SettingsRow>
    </HostSettingSection>
  );
}

function MemberCreditAskSwitch({ serverId, serverName }: CreditUseSwitchesProps) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { loadCreditAsksMuted, setCreditAsksMuted } = useMobileWorkspaceActions();
  const setting = useHostSetting(
    queryKeys.creditAsksMuted(useQueryScope(), serverId),
    () => loadCreditAsksMuted(serverId),
    t("mobile.settings.credits.useLoadFailed"),
    t("mobile.server.settings.mediaApprovalAskSaveFailed"),
  );
  const current = setting.value;
  return (
    <HostSettingSection
      title={serverName}
      failure={setting.failure}
      query={setting.query}
      loadFailed={setting.loadFailed}
    >
      <SettingsRow leading={<CreditRowIcon icon={BellRing} />}>
        <CreditSwitch
          key={current ? "loaded" : "loading"}
          value={current ? !current.muted : true}
          disabled={!current}
          label={t("mobile.server.settings.mediaApprovalAsk")}
          dark={theme === "dark"}
          onValueChange={(ask) => {
            if (current && ask === current.muted) setting.save(() => setCreditAsksMuted(!ask, serverId));
          }}
        />
      </SettingsRow>
    </HostSettingSection>
  );
}
