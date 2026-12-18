import {
  MESSAGING_STATUS_KEYS,
  MESSAGING_STATUS_LIMIT,
  type MessagingConnection,
  type MessagingStatusSettings,
  type MessagingStatusTexts,
  messagingStatusChanges,
} from "@openbot/contracts/ipc";
import { type AppLanguage, MESSAGING_STATUS_LABELS, messagingNoticeDefaults } from "@openbot/i18n/mobile";
import { Input, Typography } from "heroui-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { SettingsGroupRow, SettingsRow } from "@/features/settings/components/settings-content";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

export function MessagingStatusRows({
  serverId,
  connection,
  noticeLanguage,
  disabled,
}: {
  serverId: string;
  connection: MessagingConnection;
  noticeLanguage?: AppLanguage | undefined;
  disabled: boolean;
}) {
  const { t } = useText();
  const { statusMessages } = useMobileWorkspaceActions();
  const { platform, workspaceId } = connection;
  const [settings, setSettings] = useState<MessagingStatusSettings | null>(null);
  const [draft, setDraft] = useState<MessagingStatusTexts | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const load = useCallback(
    async (texts?: Partial<MessagingStatusTexts>) => {
      const current = ++request.current;
      setSaving(!!texts);
      setFailed(false);
      if (!texts) {
        setSettings(null);
        setDraft(null);
      }
      try {
        const next = await statusMessages({ platform, workspaceId, ...(texts ? { texts } : {}) }, serverId);
        if (current !== request.current) return;
        setSettings(next);
        setDraft(null);
      } catch {
        if (current === request.current) setFailed(true);
      } finally {
        if (current === request.current) setSaving(false);
      }
    },
    [platform, workspaceId, serverId, statusMessages],
  );
  useEffect(() => {
    void load();
    return () => {
      request.current++;
    };
  }, [load]);
  if (!settings && !failed) return null;
  const noticeDefaults = messagingNoticeDefaults(noticeLanguage);
  return (
    <>
      <SettingsGroupRow>
        <SettingsRow
          expanded={!!draft}
          disclosure={false}
          disabled={disabled || saving}
          supportingText={draft ? t("common.statusMessages.hint") : undefined}
          value={!settings ? t("common.retry") : draft ? t("common.cancel") : t("common.edit")}
          onPress={() => {
            if (!settings) void load();
            else {
              setFailed(false);
              setDraft(draft ? null : settings.texts);
            }
          }}
        >
          <Typography.Paragraph>{t("common.statusMessages.title")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsGroupRow>
      {draft && settings ? (
        <>
          {MESSAGING_STATUS_KEYS.map((key) => (
            <SettingsGroupRow key={key}>
              <SettingsRow>
                <View className="gap-1">
                  <Typography.Paragraph>{t(MESSAGING_STATUS_LABELS[key])}</Typography.Paragraph>
                  <Input
                    accessibilityLabel={t(MESSAGING_STATUS_LABELS[key])}
                    maxLength={MESSAGING_STATUS_LIMIT}
                    value={draft[key]}
                    placeholder={noticeDefaults[key] ?? settings.defaults[key]}
                    editable={!disabled && !saving}
                    onChangeText={(value) => setDraft((previous) => previous && { ...previous, [key]: value })}
                  />
                </View>
              </SettingsRow>
            </SettingsGroupRow>
          ))}
          <SettingsGroupRow>
            <SettingsRow
              disclosure={false}
              disabled={disabled || saving}
              onPress={() => void load(messagingStatusChanges(settings.texts, draft))}
            >
              <Typography.Paragraph className="text-accent">
                {failed ? t("common.retry") : t("common.save")}
              </Typography.Paragraph>
            </SettingsRow>
          </SettingsGroupRow>
        </>
      ) : null}
    </>
  );
}
