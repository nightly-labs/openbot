import { AGENT_ACCESS_ROLE_NAME_LIMIT } from "@openbot/contracts/ipc";
import * as Crypto from "expo-crypto";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useServerRoles } from "@/features/servers/model/use-server-roles";
import { SettingsContent, SettingsNote } from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";

export function ServerRoleNameScreen() {
  const { t, errorMessage } = useText();
  const { serverId, roleId } = useLocalSearchParams<{ serverId: string; roleId?: string }>();
  const { available, roles, action, everyone, list, save, formFailure } = useServerRoles(serverId);
  const role = roleId ? list?.find((candidate) => candidate.id === roleId) : undefined;
  const [draft, setDraft] = useState<string | undefined>();
  const leaving = useRef(false);
  const name = draft ?? role?.name ?? "";
  const trimmed = name.trim();
  const dirty = trimmed !== (role?.name ?? "") && (draft !== undefined || !roleId);

  useDiscardGuard(draft !== undefined && trimmed !== (role?.name ?? ""), {
    busy: () => action.isPending,
    leaving: () => leaving.current,
  });

  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageServerRoles(serverId)} />;
  if ((!everyone || !list) && roles.isError)
    return (
      <SettingsContent>
        <ServerLoadFailedView
          title={t("mobile.server.roles.loadFailed")}
          error={roles.error}
          retrying={roles.isFetching}
          onRetry={() => void roles.refetch()}
        />
      </SettingsContent>
    );
  if (!everyone || !list || (roleId && !role))
    return (
      <SettingsContent>
        <SettingsNote>
          {!everyone || !list ? t("mobile.server.roles.loading") : t("mobile.server.roles.gone")}
        </SettingsNote>
      </SettingsContent>
    );

  const submit = () => {
    if (!dirty || trimmed.length === 0 || action.isPending) return;
    if (role) {
      void save((change) => {
        const target = change.roles.find((candidate) => candidate.id === role.id);
        if (target) target.name = trimmed;
      }, "form").then((saved) => {
        if (!saved) return;
        leaving.current = true;
        router.back();
      });
      return;
    }
    const createdId = Crypto.randomUUID();
    void save((change) => {
      change.roles.push({ id: createdId, name: trimmed, agents: {}, memberIds: [] });
    }, "form").then((created) => {
      if (!created) return;
      leaving.current = true;
      router.replace({ pathname: "/server-settings/role", params: { serverId, roleId: createdId } });
    });
  };

  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t(role ? "mobile.server.roles.rename" : "mobile.server.roles.create") }} />
      <SheetSaveAction
        dirty={dirty}
        canSave={trimmed.length > 0}
        pending={action.isPending}
        label={t(role ? "mobile.server.roles.saveName" : "mobile.server.roles.create")}
        onSave={submit}
      />
      <SheetFormField
        label={t("mobile.server.roles.name")}
        autoCapitalize="words"
        autoFocus
        maxLength={AGENT_ACCESS_ROLE_NAME_LIMIT}
        value={name}
        editable={!action.isPending}
        returnKeyType="done"
        onChangeText={setDraft}
        onSubmitEditing={submit}
      />
      <SaveError
        error={formFailure === undefined ? null : errorMessage(formFailure, t("mobile.server.roles.saveFailed"))}
        cause={formFailure}
        className="-mt-4 px-4"
      />
    </SettingsContent>
  );
}
