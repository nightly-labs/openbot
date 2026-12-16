import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { HeaderAddAction } from "@/features/servers/components/header-add-action";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { SERVER_ROLE_LABEL_KEYS } from "@/features/servers/model/server-role";
import { useServerMembers } from "@/features/servers/model/use-server-members";
import { memberRoleNames, useServerRoles } from "@/features/servers/model/use-server-roles";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { ProfileAvatar } from "@/shared/components/profile-avatar";
import { RetryLine } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

export function ServerMembersScreen() {
  const { t, errorMessage } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { server, canManage, members, invites, activeMembers, pendingInvites, memberLimit, refresh } =
    useServerMembers(serverId);
  const roles = useServerRoles(serverId);
  if (!server)
    return (
      <SettingsContent>
        <SettingsNote>{t("mobile.server.unavailable")}</SettingsNote>
      </SettingsContent>
    );
  if (members.isError && !members.data)
    return (
      <SettingsContent>
        <ServerLoadFailedView
          title={t("mobile.server.members.loadFailedTitle")}
          error={members.error}
          retrying={members.isFetching}
          onRetry={refresh}
        />
      </SettingsContent>
    );
  const loadError = members.isError ? members.error : invites.isError ? invites.error : null;
  const invited = pendingInvites?.filter((invite) => invite.email) ?? [];
  const label = (role: string) => (
    <Typography.Paragraph className="text-grouped-secondary">{role}</Typography.Paragraph>
  );
  return (
    <SettingsContent>
      {canManage ? (
        <HeaderAddAction
          label={t("mobile.server.members.invitePeople")}
          onPress={() => router.push({ pathname: "/server-settings/invite", params: { serverId } })}
        />
      ) : null}
      <SettingsSection
        title={
          activeMembers
            ? t("mobile.server.members.limitCount", { count: activeMembers.length, limit: memberLimit })
            : undefined
        }
      >
        {members.isPending && !members.isError ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.members.loading")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {activeMembers?.map((member) => {
          const name = member.name || member.email;
          const self = member.membershipId === server.membershipId;
          const customRoles = member.role === "member" ? memberRoleNames(roles.list, member.membershipId) : [];
          const role = customRoles.length > 0 ? customRoles.join(" · ") : t(SERVER_ROLE_LABEL_KEYS[member.role]);
          return (
            <SettingsRow
              key={member.membershipId}
              disclosure={false}
              leading={<ProfileAvatar neutral name={name} size={36} />}
              trailing={label(role)}
              accessibilityLabel={t("mobile.server.members.rowLabel", { name, role })}
              onPress={() =>
                router.push({
                  pathname: "/server-settings/member",
                  params: { serverId, membershipId: member.membershipId },
                })
              }
            >
              <Typography.Paragraph numberOfLines={1}>
                {self ? t("mobile.server.members.you", { name }) : name}
              </Typography.Paragraph>
            </SettingsRow>
          );
        })}
        {invited.map((invite) => (
          <SettingsRow
            key={invite.inviteId}
            disclosure={false}
            leading={<ProfileAvatar neutral name={invite.email ?? ""} size={36} />}
            trailing={label(t("mobile.server.members.invited"))}
            accessibilityLabel={t("mobile.server.members.rowLabel", {
              name: invite.email ?? "",
              role: t("mobile.server.members.invited"),
            })}
            onPress={() =>
              router.push({ pathname: "/server-settings/member", params: { serverId, inviteId: invite.inviteId } })
            }
          >
            <Typography.Paragraph numberOfLines={1}>{invite.email}</Typography.Paragraph>
          </SettingsRow>
        ))}
        {members.isSuccess && activeMembers?.length === 0 && invited.length === 0 ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.members.empty")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {loadError ? (
          <SettingsRow disclosure={false}>
            <RetryLine
              message={errorMessage(
                loadError,
                t(
                  members.isError
                    ? "mobile.server.members.loadFailedTitle"
                    : "mobile.server.members.invitesLoadFailedTitle",
                ),
              )}
              retrying={members.isFetching || invites.isFetching}
              onRetry={refresh}
            />
          </SettingsRow>
        ) : null}
      </SettingsSection>
    </SettingsContent>
  );
}
