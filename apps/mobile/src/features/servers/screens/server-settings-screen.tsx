import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { canAdministerServer } from "@openbot/contracts/ipc";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useRef, useState } from "react";
import { Keyboard, View } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { ServerStatusLabel } from "@/features/servers/components/server-status-label";
import { useOwnerHostedServerIds } from "@/features/servers/model/server-settings-access";
import { useLockedAction } from "@/features/servers/model/use-locked-action";
import { useServerUpdate } from "@/features/servers/model/use-server-update";
import {
  ServerAiSection,
  ServerConnectionSection,
  ServerDataSections,
  ServerGeneralSection,
  ServerKeyChangedRow,
  ServerKeyRow,
  ServerPeopleSection,
  useServerKeyRowShown,
  useServerListReload,
} from "@/features/servers/screens/server-settings-sections";
import { SettingsContent, SettingsNote, SettingsRow } from "@/features/settings/components/settings-content";
import { IDENTITY_PICTURE_SIZE, SettingsIdentityHeader } from "@/features/settings/components/settings-identity-header";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { useLiveServerRecovery } from "@/features/workspace/context/server-recovery-countdown";
import type { MobileServer, MobileWorkspaceContextValue } from "@/features/workspace/model/workspace-types";
import { SaveError } from "@/shared/components/save-error";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";
import { Eye, EyeOff, LogOut, Palette, Trash2 } from "@/shared/ui/icons";

export function ServerSettingsScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const server = useLiveServerRecovery(
    useMobileWorkspaceSelector((workspace) => workspace.servers.find((item) => item.id === serverId)),
  );
  if (!server)
    return (
      <SettingsContent>
        <SettingsNote>{t("mobile.server.unavailable")}</SettingsNote>
      </SettingsContent>
    );
  return <ServerSettingsHome server={server} />;
}

function ServerSettingsHome({ server }: { server: MobileServer }) {
  const hostedServerIds = useOwnerHostedServerIds(server);
  const otherVisible = useMobileWorkspaceSelector((workspace) =>
    workspace.servers.some((item) => item.id !== server.id && !item.hidden),
  );
  const localKind = useMobileWorkspaceSelector((workspace) => workspace.localServerKind(server.id));
  const exit = serverExit(server, localKind, hostedServerIds);
  const keyShown = useServerKeyRowShown(server.id);
  useServerListReload();
  return (
    <SettingsContent>
      {canAdministerServer(server.role) ? <ServerIdentityForm server={server} /> : <ServerHeader server={server} />}
      <ServerGeneralSection serverId={server.id} />
      <ServerPeopleSection server={server} />
      <ServerAiSection serverId={server.id} />
      <ServerDataSections serverId={server.id} />
      <ServerConnectionSection server={server} hostedServerIds={hostedServerIds}>
        {server.hidden === true || otherVisible ? <ServerVisibilityRow server={server} /> : null}
        {server.keyChangedAt === undefined ? null : <ServerKeyChangedRow keyChangedAt={server.keyChangedAt} />}
        {keyShown ? <ServerKeyRow server={server} /> : null}
        {exit ? <ServerExitRow server={server} exit={exit} /> : null}
      </ServerConnectionSection>
    </SettingsContent>
  );
}

function ServerStatusLine({ server }: { server: MobileServer }) {
  const { t, sourceText } = useText();
  const version = useServerUpdate(server.id, { poll: false }).query.data?.status.currentVersion;
  return (
    <View className="gap-1">
      <View className="flex-row flex-wrap items-center">
        <ServerStatusLabel server={server} />
        {version ? (
          <Typography.Paragraph className="text-grouped-secondary">
            {` · ${t("mobile.server.update.version", { version })}`}
          </Typography.Paragraph>
        ) : null}
      </View>
      {server.connectionMessage ? (
        <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
          {sourceText(server.connectionMessage)}
        </Typography.Paragraph>
      ) : null}
    </View>
  );
}

type ServerExit = "leave" | "delete" | "remove";

function serverExit(
  server: MobileServer,
  localKind: ReturnType<MobileWorkspaceContextValue["localServerKind"]>,
  hostedServerIds: ReadonlySet<string> | null,
): ServerExit | null {
  if (server.role !== "owner") return "leave";
  if (localKind === "onComputer") return "delete";
  return hostedServerIds && !hostedServerIds.has(server.id) ? "remove" : null;
}

function ServerVisibilityRow({ server }: { server: MobileServer }) {
  const { t } = useText();
  const { setServerHidden } = useMobileWorkspaceActions();
  const { busy, perform } = useLockedAction();
  const hidden = server.hidden === true;
  return (
    <SettingsRow
      leading={<RowIcon icon={hidden ? Eye : EyeOff} tone="accent" />}
      disclosure={false}
      disabled={busy}
      onPress={() =>
        void perform(
          () => setServerHidden(server.id, !hidden),
          (caught) =>
            reportServerFailure(
              caught,
              hidden ? "mobile.server.drawer.showFailed" : "mobile.server.drawer.hideFailed",
              server.name,
            ),
        )
      }
    >
      <Typography.Paragraph className="text-accent">
        {hidden ? t("mobile.server.settings.show") : t("mobile.server.settings.hide")}
      </Typography.Paragraph>
    </SettingsRow>
  );
}

const SERVER_EXIT = {
  leave: {
    icon: LogOut,
    title: "mobile.server.settings.leaveTitle",
    body: "mobile.server.settings.leaveBody",
    label: "mobile.server.settings.leave",
    failure: "mobile.server.drawer.leaveFailed",
  },
  delete: {
    icon: Trash2,
    title: "mobile.server.settings.deleteTitle",
    body: "mobile.server.settings.deleteBody",
    label: "mobile.server.settings.delete",
    failure: "mobile.server.drawer.deleteFailed",
  },
  remove: {
    icon: Trash2,
    title: "mobile.server.settings.removeTitle",
    body: "mobile.server.settings.removeBody",
    label: "mobile.server.settings.remove",
    failure: "mobile.server.drawer.removeFailed",
  },
} as const;

function ServerExitRow({ server, exit }: { server: MobileServer; exit: ServerExit }) {
  const { t } = useText();
  const { leaveServer, removeServer, deleteLocalServer } = useMobileWorkspaceActions();
  const { busy, perform } = useLockedAction();
  const text = SERVER_EXIT[exit];
  const run = { leave: leaveServer, delete: deleteLocalServer, remove: removeServer }[exit];
  return (
    <SettingsRow
      leading={<RowIcon icon={text.icon} tone="danger" />}
      disclosure={false}
      disabled={busy}
      onPress={() =>
        showConfirmSheet(t(text.title, { name: server.name }), t(text.body), [
          { text: t("common.cancel"), style: "cancel" },
          {
            text: t(text.label),
            style: "destructive",
            onPress: () =>
              void perform(
                async () => {
                  await run(server.id);
                  router.dismiss();
                },
                (caught) => reportServerFailure(caught, text.failure, server.name),
              ),
          },
        ])
      }
    >
      <Typography.Paragraph className="text-danger-text">{t(text.label)}</Typography.Paragraph>
    </SettingsRow>
  );
}

function reportServerFailure(
  caught: unknown,
  title:
    | "mobile.server.drawer.showFailed"
    | "mobile.server.drawer.hideFailed"
    | "mobile.server.drawer.leaveFailed"
    | "mobile.server.drawer.removeFailed"
    | "mobile.server.drawer.deleteFailed",
  name: string,
): null {
  const text = currentText();
  showFailureAlert(
    caught,
    "team",
    text.t(title, { name }),
    text.errorMessage(caught, text.t("mobile.server.drawer.actionFailed")),
  );
  return null;
}

function ServerHeader({ server }: { server: MobileServer }) {
  const { t } = useText();
  return (
    <SettingsIdentityHeader
      picture={<ServerAvatar server={server} size={IDENTITY_PICTURE_SIZE} showStatus={false} />}
      name={server.name}
      nameLabel={t("mobile.server.settings.name")}
      subtitle={<ServerStatusLine server={server} />}
    />
  );
}

function ServerIdentityForm({ server }: { server: MobileServer }) {
  const { t, errorMessage } = useText();
  const { updateServerIdentity } = useMobileWorkspaceActions();
  const available = useMobileWorkspaceSelector((workspace) => workspace.canEditServerIdentity(server.id));
  const canEditAppearance = useMobileWorkspaceSelector((workspace) => workspace.canEditServerAppearance(server.id));
  const canEditPicture = available || canEditAppearance;
  const [draftName, setDraftName] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCause, setErrorCause] = useState<unknown>();
  const name = draftName ?? server.name;
  const trimmed = name.trim();
  const nameChanged = draftName !== undefined && trimmed !== server.name;
  const dirty = nameChanged;
  const nameValid =
    !nameChanged || (trimmed.length >= INPUT_LIMITS.serverNameMin && trimmed.length <= INPUT_LIMITS.serverName);

  useDiscardGuard(dirty || saving, { busy: () => pending.current });

  function editPicture(): void {
    Keyboard.dismiss();
    void haptics.impact("soft");
    router.push({ pathname: "/server-settings/logo", params: { serverId: server.id } });
  }

  async function save(): Promise<void> {
    if (!dirty || !nameValid || !available || pending.current) return;
    pending.current = true;
    setSaving(true);
    setError(null);
    Keyboard.dismiss();
    try {
      await updateServerIdentity(server.id, { serverName: trimmed });
      setDraftName(undefined);
      void haptics.notification("success");
    } catch (cause) {
      void haptics.notification("error");
      setError(errorMessage(cause, t("mobile.server.settings.identitySaveFailed")));
      setErrorCause(cause);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const locked = !available || saving;
  return (
    <View className="gap-3">
      <SettingsIdentityHeader
        picture={
          <ServerAvatar
            server={{ ...server, name: trimmed || server.name }}
            size={IDENTITY_PICTURE_SIZE}
            showStatus={false}
          />
        }
        pictureLabel={t("mobile.server.settings.editLogo")}
        pictureIcon={Palette}
        onPicturePress={canEditPicture ? editPicture : undefined}
        pictureDisabled={saving}
        name={name}
        nameLabel={t("mobile.server.settings.name")}
        nameMaxLength={INPUT_LIMITS.serverName}
        disabled={locked}
        onNameChange={
          available
            ? (value) => {
                setDraftName(value);
                setError(null);
              }
            : undefined
        }
        onNameSubmit={() => void save()}
        subtitle={<ServerStatusLine server={server} />}
      />
      {!nameValid ? (
        <Typography.Paragraph type="body-xs" accessibilityRole="alert" className="px-1 text-danger-text">
          {t("mobile.server.settings.nameLength", { min: INPUT_LIMITS.serverNameMin, max: INPUT_LIMITS.serverName })}
        </Typography.Paragraph>
      ) : null}
      {!available ? (
        <SettingsNote>
          {t(
            server.state === "online"
              ? "mobile.server.settings.identityUnsupported"
              : "mobile.server.settings.identityOffline",
          )}
        </SettingsNote>
      ) : null}
      <SaveError error={error} cause={errorCause} className="px-1" />
      <SheetSaveAction dirty={dirty} canSave={nameValid && available} pending={saving} onSave={() => void save()} />
    </View>
  );
}
