import {
  MESSAGING_STATUS_KEYS,
  MESSAGING_STATUS_LIMIT,
  type MessagingConnection,
  type MessagingStatusInput,
  type MessagingStatusSettings,
  type MessagingStatusTexts,
  messagingStatusChanges,
} from "@openbot/contracts/ipc";
import { MESSAGING_STATUS_LABELS } from "@openbot/i18n";
import { Button, Field, Input, Item, ItemActions, ItemContent, ItemDescription, ItemTitle, Text } from "@openbot/ui";
import { createEffect, createSignal, For, Show } from "solid-js";
import { useText } from "../../text";

export interface MessagingStatusProps {
  statusMessages?: ((input: MessagingStatusInput) => Promise<MessagingStatusSettings | null>) | undefined;
  statusServer?: string | undefined;
}

export function MessagingStatusRow(props: MessagingStatusProps & { connection: MessagingConnection; busy: boolean }) {
  const { t } = useText();
  const [settings, setSettings] = createSignal<MessagingStatusSettings | null>(null);
  const [draft, setDraft] = createSignal<MessagingStatusTexts | null>(null);
  const [saving, setSaving] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  let request = 0;
  async function load(texts?: MessagingStatusTexts) {
    const current = ++request;
    setFailed(false);
    setSaving(!!texts);
    if (!texts) {
      setDraft(null);
      setSettings(null);
    }
    const { platform, workspaceId } = props.connection;
    if (!props.statusMessages) return;
    try {
      const saved = settings();
      const result = await props.statusMessages({
        platform,
        workspaceId,
        ...(texts && saved ? { texts: messagingStatusChanges(saved.texts, texts) } : {}),
      });
      if (current !== request) return;
      setSettings(result);
      setDraft(null);
    } catch {
      if (current === request) setFailed(true);
    } finally {
      if (current === request) setSaving(false);
    }
  }
  createEffect(
    () => props.statusServer,
    () => {
      void load();
    },
  );
  const keys = () =>
    props.connection.platform === "whatsapp-agent" ? (["busy", "failed"] as const) : MESSAGING_STATUS_KEYS;
  const disabled = () => props.busy || saving();
  const edit = () => setDraft(settings()?.texts ?? null);
  return (
    <Show when={settings() || failed()}>
      <Item class="settings-modal-row">
        <ItemContent>
          <ItemTitle>{t("common.statusMessages.title")}</ItemTitle>
          <Show when={draft()}>
            <ItemDescription>{t("common.statusMessages.hint")}</ItemDescription>
          </Show>
        </ItemContent>
        <Show when={!draft()}>
          <ItemActions>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled()}
              onClick={() => (failed() ? void load() : edit())}
            >
              {failed() ? t("common.retry") : t("common.edit")}
            </Button>
          </ItemActions>
        </Show>
      </Item>
      <Show when={draft()}>
        {(values) => (
          <div class="messaging-status-fields">
            <For each={keys()}>
              {(key) => (
                <Field label={t(MESSAGING_STATUS_LABELS[key])}>
                  <Input
                    value={values()[key]}
                    placeholder={settings()?.defaults[key]}
                    maxlength={MESSAGING_STATUS_LIMIT}
                    disabled={disabled()}
                    onValueChange={(text) => setDraft((previous) => previous && { ...previous, [key]: text })}
                  />
                </Field>
              )}
            </For>
            <div class="messaging-status-actions">
              <Show when={failed()}>
                <Text variant="body-sm" tone="danger">
                  {t("common.tryAgain")}
                </Text>
              </Show>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving()}
                onClick={() => {
                  setFailed(false);
                  setDraft(null);
                }}
              >
                {t("common.cancel")}
              </Button>
              <Button type="button" size="sm" disabled={disabled()} onClick={() => void load(values())}>
                {t("common.save")}
              </Button>
            </div>
          </div>
        )}
      </Show>
    </Show>
  );
}
