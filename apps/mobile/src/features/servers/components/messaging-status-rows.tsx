import {
  MESSAGING_STATUS_KEYS,
  MESSAGING_STATUS_LIMIT,
  type MessagingConnection,
  type MessagingStatusSettings,
  type MessagingStatusTexts,
  messagingStatusChanges,
} from "@openbot/contracts/ipc";
import { MESSAGING_STATUS_LABELS } from "@openbot/i18n/mobile";
import { Input, Typography } from "heroui-native";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { SettingsRow } from "@/features/settings/components/settings-content";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

export function MessagingStatusRows({
  serverId,
  connection,
  disabled,
}: {
  serverId: string;
  connection: MessagingConnection;
  disabled: boolean;
}) {
  const { t } = useText();
  const { statusMessages } = useMobileWorkspaceActions();
  const { platform, workspaceId } = connection;
  const [settings, setSettings] = useState<MessagingStatusSettings | null>(null);
  const [draft, setDraft] = useState<MessagingStatusTexts | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    void statusMessages({ platform, workspaceId }, serverId).then(setSettings, () => setFailed(true));
  }, [platform, workspaceId, serverId, statusMessages]);
  useEffect(load, [load]);
  async function save() {
    if (!draft || !settings || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      const next = await statusMessages(
        { platform, workspaceId, texts: messagingStatusChanges(settings.texts, draft) },
        serverId,
      );
      setSettings(next);
      setDraft(null);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  if (!settings && !failed) return null;
  return (
    <>
      <SettingsRow
        expanded={!!draft}
        disclosure={false}
        disabled={disabled || saving}
        supportingText={draft ? t("common.statusMessages.hint") : undefined}
        value={!settings ? t("common.retry") : draft ? t("common.cancel") : t("common.edit")}
        onPress={() => {
          if (!settings) load();
          else {
            setFailed(false);
            setDraft(draft ? null : settings.texts);
          }
        }}
      >
        <Typography.Paragraph>{t("common.statusMessages.title")}</Typography.Paragraph>
      </SettingsRow>
      {draft && settings ? (
        <>
          {MESSAGING_STATUS_KEYS.map((key) => (
            <SettingsRow key={key}>
              <View className="gap-1">
                <Typography.Paragraph>{t(MESSAGING_STATUS_LABELS[key])}</Typography.Paragraph>
                <Input
                  accessibilityLabel={t(MESSAGING_STATUS_LABELS[key])}
                  maxLength={MESSAGING_STATUS_LIMIT}
                  value={draft[key]}
                  placeholder={settings.defaults[key]}
                  editable={!disabled && !saving}
                  onChangeText={(value) => setDraft((previous) => previous && { ...previous, [key]: value })}
                />
              </View>
            </SettingsRow>
          ))}
          <SettingsRow disclosure={false} disabled={disabled || saving} onPress={() => void save()}>
            <Typography.Paragraph className="text-accent">
              {failed ? t("common.retry") : t("common.save")}
            </Typography.Paragraph>
          </SettingsRow>
        </>
      ) : null}
    </>
  );
}
