import { type AgentProviderId, agentProviderName, isAgentProvider } from "@openbot/contracts/ipc";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import KeyRound from "lucide-react-native/icons/key-round";
import Trash2 from "lucide-react-native/icons/trash";
import { useRef, useState } from "react";
import { View } from "react-native";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { PasteButton } from "@/features/servers/components/paste-button";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import {
  apiKeyAccountsOffered,
  type ProviderAdmin,
  providerAccountsAreKeys,
} from "@/features/servers/model/provider-admin";
import {
  useProviderKeyState,
  useRefreshProviderAccounts,
  useServerProviders,
} from "@/features/servers/model/use-server-providers";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

export function ServerProviderKeyScreen() {
  const { t, errorMessage } = useText();
  const params = useLocalSearchParams<{ serverId: string; provider: string; account?: string; add?: string }>();
  const serverId = params.serverId;
  const accountId = params.account ? params.account : params.add === "1" ? null : undefined;
  const provider = isAgentProvider(params.provider) ? params.provider : null;
  const { available, admin, rows, applyStatus } = useServerProviders(serverId);
  const row = rows.find((candidate) => candidate.id === provider);
  const keyState = useProviderKeyState(serverId, row?.apiKey ? admin : null, provider);
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const refreshAccounts = useRefreshProviderAccounts(serverId);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(null);
  const locked = useRef(false);

  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageProviders(serverId)} />;

  if (accountId !== undefined) {
    const connectKey = admin?.accounts?.connectKey;
    if (
      !provider ||
      !connectKey ||
      !(providerAccountsAreKeys(provider) || apiKeyAccountsOffered(provider, admin?.accounts))
    )
      return (
        <SettingsContent>
          <SettingsNote>{t("mobile.server.providers.unavailable")}</SettingsNote>
        </SettingsContent>
      );
    return (
      <AccountKeyPage provider={provider} accountId={accountId} connectKey={connectKey} onChanged={refreshAccounts} />
    );
  }

  if (!admin || !provider || !row?.apiKey)
    return (
      <SettingsContent>
        <SettingsNote>{t("mobile.server.providers.unavailable")}</SettingsNote>
      </SettingsContent>
    );

  const target = provider;
  const keyAdmin: ProviderAdmin = admin;
  async function change(operation: () => ReturnType<ProviderAdmin["setKey"]>) {
    if (locked.current) return;
    locked.current = true;
    setSaving(true);
    setError(null);
    try {
      await applyStatus(await operation());
      setDraft("");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.providerKey(queryScope, serverId, target),
        exact: true,
      });
      void refreshAccounts();
      void haptics.notification("success");
      router.back();
    } catch (cause) {
      setError({ text: errorMessage(cause, t("mobile.server.providers.keyFailed")), cause });
      void haptics.notification("error");
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }

  const saved = keyState.data === "saved" || keyState.data === "unreadable";
  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={draft.trim().length > 0}
        canSave
        pending={saving}
        label={t("mobile.server.providers.saveKey")}
        onSave={() => void change(() => keyAdmin.setKey(target, draft.trim()))}
      />
      <View className="gap-2">
        <SettingsSection
          title={agentProviderName(provider)}
          footer={
            keyState.data === "unreadable"
              ? t("mobile.server.providers.keyUnreadable")
              : t("mobile.server.providers.keyHint")
          }
        >
          <SettingsRow
            disclosure={false}
            leading={<RowIcon icon={KeyRound} />}
            trailing={
              keyState.data ? (
                <Typography.Paragraph className="text-grouped-secondary">
                  {t(saved ? "mobile.server.providers.keySaved" : "mobile.server.providers.keyMissing")}
                </Typography.Paragraph>
              ) : null
            }
          >
            <Typography.Paragraph>{t("mobile.server.providers.keyState")}</Typography.Paragraph>
          </SettingsRow>
          {keyState.isError ? (
            <SettingsRow disclosure={false}>
              <RetryLine
                message={errorMessage(keyState.error, t("mobile.server.providers.keyLoadFailed"))}
                retrying={keyState.isFetching}
                onRetry={() => void keyState.refetch()}
              />
            </SettingsRow>
          ) : null}
          <KeyField
            replace={saved}
            saving={saving}
            value={draft}
            onChange={(value) => {
              setDraft(value);
              setError(null);
            }}
          />
        </SettingsSection>
        <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
      </View>
      {saved && provider !== "codex" ? (
        <SettingsSection>
          <SettingsRow
            disclosure={false}
            disabled={saving}
            leading={<RowIcon icon={Trash2} tone="danger" />}
            onPress={() =>
              showConfirmSheet(currentText().t("mobile.server.providers.removeKeyTitle"), undefined, [
                { text: currentText().t("common.cancel"), style: "cancel" },
                {
                  text: currentText().t("mobile.server.providers.removeKey"),
                  style: "destructive",
                  onPress: () => void change(() => keyAdmin.clearKey(target)),
                },
              ])
            }
          >
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.server.providers.removeKey")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

function apiKeyAccountHint(provider: AgentProviderId) {
  if (provider === "claude") return "mobile.server.providers.claudeAccountKeyHint";
  if (provider === "antigravity") return "mobile.server.providers.geminiAccountKeyHint";
  return "mobile.server.providers.codexAccountKeyHint";
}

function AccountKeyPage({
  provider,
  accountId,
  connectKey,
  onChanged,
}: {
  provider: AgentProviderId;
  accountId: string | null;
  connectKey: NonNullable<NonNullable<ProviderAdmin["accounts"]>["connectKey"]>;
  onChanged: () => Promise<void>;
}) {
  const { t, errorMessage } = useText();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(null);
  const locked = useRef(false);
  const adding = accountId === null;
  const name = agentProviderName(provider);

  async function save() {
    if (locked.current) return;
    locked.current = true;
    setSaving(true);
    setError(null);
    try {
      await connectKey(provider, accountId, draft.trim());
      void onChanged();
      void haptics.notification("success");
      router.back();
    } catch (cause) {
      setError({
        text: errorMessage(
          cause,
          t(adding ? "mobile.server.providers.accountKeyAddFailed" : "mobile.server.providers.keyFailed"),
        ),
        cause,
      });
      void haptics.notification("error");
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }

  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={draft.trim().length > 0}
        canSave
        pending={saving}
        label={t(adding ? "mobile.server.providers.addAccount" : "mobile.server.providers.saveKey")}
        pendingLabel={t("mobile.server.providers.accountKeyChecking")}
        onSave={() => void save()}
      />
      <View className="gap-2">
        <SettingsSection
          title={name}
          footer={
            saving
              ? t("mobile.server.providers.accountKeyChecking")
              : providerAccountsAreKeys(provider)
                ? t("mobile.server.providers.accountKeyHint", { provider: name })
                : t(apiKeyAccountHint(provider))
          }
        >
          <KeyField
            replace={!adding}
            saving={saving}
            value={draft}
            onChange={(value) => {
              setDraft(value);
              setError(null);
            }}
          />
        </SettingsSection>
        <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
      </View>
    </SettingsContent>
  );
}

function KeyField({
  replace,
  saving,
  value,
  onChange,
}: {
  replace: boolean;
  saving: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useText();
  return (
    <SheetFormField
      hideLabel
      appearance="soft"
      label={t(replace ? "mobile.server.providers.replaceKey" : "mobile.server.providers.newKey")}
      placeholder={t(
        replace ? "mobile.server.providers.replaceKeyPlaceholder" : "mobile.server.providers.keyPlaceholder",
      )}
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry
      editable={!saving}
      trailing={<PasteButton disabled={saving} onPaste={onChange} />}
      maxLength={512}
      value={value}
      onChangeText={onChange}
    />
  );
}
