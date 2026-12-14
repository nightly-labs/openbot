import { runTeamEffect } from "@openbot/team-client";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { SERVER_ROLE_LABEL_KEYS } from "@/features/servers/model/server-role";
import { useOwnerHostedServerIds } from "@/features/servers/model/server-settings-access";
import { useServerMembers } from "@/features/servers/model/use-server-members";
import { memberRoleNames, useServerRoles } from "@/features/servers/model/use-server-roles";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker } from "@/features/settings/components/settings-controls";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { ProfileAvatar } from "@/shared/components/profile-avatar";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

const DATE_FORMAT = { year: "numeric", month: "short", day: "numeric" } as const;
const EXPIRY_FORMAT = { month: "short", day: "numeric", hour: "numeric", minute: "numeric" } as const;

export function ServerMemberScreen() {
  const { t, format, errorMessage } = useText();
  const { theme } = useUniwind();
  const { serverId, membershipId, inviteId } = useLocalSearchParams<{
    serverId: string;
    membershipId?: string;
    inviteId?: string;
  }>();
  const { server, teamDirectory, canManage, members, invites, action, perform } = useServerMembers(serverId);
  const roles = useServerRoles(serverId);
  const hostedServerIds = useOwnerHostedServerIds(server);
  const canTransferOwnership = useMobileWorkspaceSelector((workspace) => workspace.canTransferOwnership(serverId));
  const [roleFailure, setRoleFailure] = useState<unknown>();
  const member = membershipId
    ? members.data?.find((candidate) => candidate.membershipId === membershipId && candidate.status === "active")
    : undefined;
  const invite = inviteId ? invites.data?.find((candidate) => candidate.inviteId === inviteId) : undefined;
  const listQuery = membershipId ? members : invites;
  if (server && !(member || invite) && listQuery.isError)
    return (
      <SettingsContent>
        <ServerLoadFailedView
          title={t(
            membershipId ? "mobile.server.members.loadFailedTitle" : "mobile.server.members.invitesLoadFailedTitle",
          )}
          error={listQuery.error}
          retrying={listQuery.isFetching}
          onRetry={() => void listQuery.refetch()}
        />
      </SettingsContent>
    );
  if (!server || !(member || invite))
    return (
      <SettingsContent>
        <SettingsNote>
          {!server
            ? t("mobile.server.unavailable")
            : listQuery.isPending
              ? t("mobile.server.members.loading")
              : t(membershipId ? "mobile.server.members.gone" : "mobile.server.members.inviteGone")}
        </SettingsNote>
      </SettingsContent>
    );
  const reportFailure = (operation: () => Promise<void>, title: string) => {
    let failure: unknown;
    return perform(
      () =>
        operation().catch((cause: unknown) => {
          failure = cause;
          throw cause;
        }),
      { failureSheet: true },
    ).then((done) => {
      if (!done && failure !== undefined) {
        const text = currentText();
        showFailureAlert(
          failure,
          "team",
          title,
          text.errorMessage(failure, text.t("mobile.server.members.updateFailed")),
        );
      }
      return done;
    });
  };

  if (member) {
    const name = member.name || member.email;
    const self = member.membershipId === server.membershipId;
    const manageable = canManage && member.role !== "owner" && !self;
    const memberRole = member.role;
    const memberRoles = memberRoleNames(roles.list, member.membershipId);
    const transfersOwnership =
      self && member.role === "owner" && canTransferOwnership && !hostedServerIds?.has(server.id);
    return (
      <SettingsContent>
        <Identity
          name={name}
          label={self ? t("mobile.server.members.you", { name }) : name}
          detail={member.name && member.name !== member.email ? member.email : null}
        />
        <SettingsSection
          footer={
            manageable
              ? t("mobile.server.members.roleHint")
              : member.role === "owner" && !transfersOwnership
                ? t("mobile.server.members.ownerHint")
                : undefined
          }
        >
          <SettingsRow
            disclosure={false}
            trailing={
              manageable && memberRole !== "owner" ? (
                <SettingsPicker
                  value={memberRole}
                  options={[
                    { value: "member", label: t(SERVER_ROLE_LABEL_KEYS.member) },
                    { value: "admin", label: t(SERVER_ROLE_LABEL_KEYS.admin) },
                  ]}
                  enabled={!action.isPending}
                  dark={theme === "dark"}
                  label={t("mobile.server.members.role")}
                  onChange={(value) => {
                    if (value === memberRole) return;
                    void haptics.selection();
                    setRoleFailure(undefined);
                    void perform(() =>
                      runTeamEffect(teamDirectory.updateMember(serverId, member.membershipId, value)).catch(
                        (cause: unknown) => {
                          setRoleFailure(cause);
                          throw cause;
                        },
                      ),
                    );
                  }}
                />
              ) : (
                <Typography.Paragraph className="text-grouped-secondary">
                  {t(SERVER_ROLE_LABEL_KEYS[member.role])}
                </Typography.Paragraph>
              )
            }
          >
            <Typography.Paragraph>{t("mobile.server.members.role")}</Typography.Paragraph>
          </SettingsRow>
          {member.createdAt ? (
            <SettingsRow
              disclosure={false}
              trailing={
                <Typography.Paragraph className="text-grouped-secondary">
                  {format.date(member.createdAt, DATE_FORMAT)}
                </Typography.Paragraph>
              }
            >
              <Typography.Paragraph>{t("mobile.server.members.joined")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
        </SettingsSection>
        <SaveError
          error={roleFailure === undefined ? null : errorMessage(roleFailure, t("mobile.server.members.updateFailed"))}
          cause={roleFailure}
          className="-mt-4 px-4"
        />
        {manageable && memberRole === "member" && roles.available ? (
          <SettingsSection footer={t("mobile.server.roles.memberHint")}>
            <SettingsRow
              supportingText={
                roles.roles.isError
                  ? errorMessage(roles.roles.error, t("mobile.server.roles.loadFailed"))
                  : !roles.list
                    ? t("mobile.server.roles.loading")
                    : memberRoles.length
                      ? format.list(memberRoles)
                      : t("mobile.server.roles.memberNone")
              }
              onPress={() =>
                router.push({
                  pathname: "/server-settings/member-roles",
                  params: { serverId, membershipId: member.membershipId },
                })
              }
            >
              <Typography.Paragraph>{t("mobile.server.roles.title")}</Typography.Paragraph>
            </SettingsRow>
          </SettingsSection>
        ) : null}
        {transfersOwnership ? (
          <SettingsSection footer={t("mobile.server.ownerTransfer.lede")}>
            <SettingsRow
              onPress={() => router.push({ pathname: "/server-settings/owner-transfer", params: { serverId } })}
            >
              <Typography.Paragraph>{t("mobile.server.route.ownerTransfer")}</Typography.Paragraph>
            </SettingsRow>
          </SettingsSection>
        ) : null}
        {manageable ? (
          <SettingsSection>
            <SettingsRow
              disclosure={false}
              disabled={action.isPending}
              onPress={() =>
                showConfirmSheet(
                  t("mobile.server.members.removeTitle", { name }),
                  t("mobile.server.members.removeBody", { server: server.name }),
                  [
                    { text: t("common.cancel"), style: "cancel" },
                    {
                      text: t("mobile.server.members.remove"),
                      style: "destructive",
                      onPress: () =>
                        void reportFailure(
                          () => runTeamEffect(teamDirectory.leaveHost(serverId, member.membershipId)),
                          currentText().t("mobile.server.members.removeFailedTitle", { name }),
                        ).then((removed) => {
                          if (removed) router.back();
                        }),
                    },
                  ],
                )
              }
            >
              <Typography.Paragraph className="text-danger-text">
                {t("mobile.server.members.remove")}
              </Typography.Paragraph>
            </SettingsRow>
          </SettingsSection>
        ) : null}
      </SettingsContent>
    );
  }

  if (!invite) return null;
  const email = invite.email ?? "";
  return (
    <SettingsContent>
      <Identity name={email} label={email} detail={t("mobile.server.members.invited")} />
      <SettingsSection>
        <SettingsRow
          disclosure={false}
          trailing={
            <Typography.Paragraph className="text-grouped-secondary">
              {t(SERVER_ROLE_LABEL_KEYS[invite.role])}
            </Typography.Paragraph>
          }
        >
          <Typography.Paragraph>{t("mobile.server.members.role")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow
          disclosure={false}
          trailing={
            <Typography.Paragraph className="text-grouped-secondary">
              {format.date(invite.expiresAt, EXPIRY_FORMAT)}
            </Typography.Paragraph>
          }
        >
          <Typography.Paragraph>{t("mobile.server.members.expires")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {canManage ? (
        <SettingsSection>
          <SettingsRow
            disclosure={false}
            disabled={action.isPending}
            onPress={() =>
              showConfirmSheet(t("mobile.server.members.revokeTitle"), t("mobile.server.members.revokeBody"), [
                { text: t("common.cancel"), style: "cancel" },
                {
                  text: t("mobile.server.members.revoke"),
                  style: "destructive",
                  onPress: () =>
                    void reportFailure(
                      () => runTeamEffect(teamDirectory.revokeInvite(invite.inviteId)),
                      currentText().t("mobile.server.members.revokeFailedTitle"),
                    ).then((revoked) => {
                      if (revoked) router.back();
                    }),
                },
              ])
            }
          >
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.server.members.revokeInvitation")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

function Identity({ name, label, detail }: { name: string; label: string; detail: string | null }) {
  return (
    <View className="items-center gap-3">
      <ProfileAvatar neutral name={name} size={88} />
      <View className="items-center gap-1 self-stretch px-4">
        <Typography.Heading type="h4" align="center" numberOfLines={2}>
          {label}
        </Typography.Heading>
        {detail ? (
          <Typography.Paragraph selectable align="center" type="body-sm" className="text-grouped-secondary">
            {detail}
          </Typography.Paragraph>
        ) : null}
      </View>
    </View>
  );
}
