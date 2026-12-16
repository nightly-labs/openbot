import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useUniwind } from "uniwind";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useServerMembers } from "@/features/servers/model/use-server-members";
import { setRoleMember, useServerRoles } from "@/features/servers/model/use-server-roles";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export function ServerMemberRolesScreen() {
  const { t } = useText();
  const { theme } = useUniwind();
  const { serverId, membershipId } = useLocalSearchParams<{ serverId: string; membershipId: string }>();
  const { members } = useServerMembers(serverId);
  const { available, roles, action, list, save } = useServerRoles(serverId);
  const member = members.data?.find(
    (candidate) => candidate.membershipId === membershipId && candidate.status === "active",
  );
  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageServerRoles(serverId)} />;
  const rolesFailed = !list && roles.isError;
  const failed = rolesFailed ? roles : !member && members.isError ? members : null;
  if (failed)
    return (
      <SettingsContent>
        <ServerLoadFailedView
          title={t(rolesFailed ? "mobile.server.roles.loadFailed" : "mobile.server.members.loadFailedTitle")}
          error={failed.error}
          retrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      </SettingsContent>
    );
  if (member?.role !== "member" || !list)
    return (
      <SettingsContent>
        <SettingsNote>
          {!list || members.isPending
            ? t("mobile.server.roles.loading")
            : !member
              ? t("mobile.server.members.gone")
              : t("mobile.server.roles.memberAdmin")}
        </SettingsNote>
      </SettingsContent>
    );
  const name = member.name || member.email;
  return (
    <SettingsContent>
      <SettingsSection
        title={t("mobile.server.roles.memberTitle", { name })}
        footer={t("mobile.server.roles.memberHint")}
      >
        {list.length === 0 ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.roles.memberEmpty")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {list.map((role) => (
          <SettingsRow key={role.id}>
            <SettingsSwitch
              value={role.memberIds.includes(member.membershipId)}
              disabled={action.isPending}
              label={role.name}
              dark={theme === "dark"}
              onValueChange={(on) => {
                void haptics.selection();
                void save((change) => setRoleMember(change, role.id, member.membershipId, on));
              }}
            />
          </SettingsRow>
        ))}
      </SettingsSection>
    </SettingsContent>
  );
}
