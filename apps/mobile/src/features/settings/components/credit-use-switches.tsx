import { useThemeColor } from "heroui-native/hooks";
import type { LucideIcon } from "lucide-react-native";
import BellRing from "lucide-react-native/icons/bell-ring";
import Bot from "lucide-react-native/icons/bot";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useHostSetting } from "@/features/servers/model/use-host-setting";
import { CreditSwitch } from "@/features/settings/components/credit-switch";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { useText } from "@/shared/lib/text";

function SwitchIcon({ icon: Icon }: { icon: LucideIcon }) {
  const [foreground] = useThemeColor(["foreground"]);
  return (
    <View className="mr-1">
      <Icon color={foreground} size={22} />
    </View>
  );
}

export function CreditUseSwitches() {
  const server = useMobileWorkspaceSelector((workspace) => workspace.activeServer);
  const administers = useMobileWorkspaceSelector((workspace) =>
    workspace.canManageMediaApprovalCredits(workspace.activeServer.id),
  );
  const chooses = useMobileWorkspaceSelector((workspace) => workspace.canChooseCreditAsks(workspace.activeServer.id));
  if (administers) return <AdminCreditUseSwitches key={server.id} serverId={server.id} serverName={server.name} />;
  if (chooses) return <MemberCreditAskSwitch key={server.id} serverId={server.id} serverName={server.name} />;
  return null;
}

interface CreditUseSwitchesProps {
  serverId: string;
  serverName: string;
}

function AdminCreditUseSwitches({ serverId, serverName }: CreditUseSwitchesProps) {
  const { t } = useText();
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
    <SettingsSection title={serverName} footer={setting.error}>
      <SettingsRow leading={<SwitchIcon icon={Bot} />}>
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
      <SettingsRow leading={<SwitchIcon icon={BellRing} />}>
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
    </SettingsSection>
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
    <SettingsSection title={serverName} footer={setting.error}>
      <SettingsRow leading={<SwitchIcon icon={BellRing} />}>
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
    </SettingsSection>
  );
}
