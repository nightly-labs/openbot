import {
  MESSAGING_STATUS_KEYS,
  MESSAGING_STATUS_LIMIT,
  type MessagingConnection,
  type MessagingStatusInput,
  type MessagingStatusSettings,
  type MessagingStatusTexts,
  messagingStatusChanges,
} from "@openbot/contracts/ipc";
import {
  type AppLanguage,
  loadLocale,
  localeLoaded,
  MESSAGING_STATUS_LABELS,
  messagingNoticeDefaults,
} from "@openbot/i18n";
import { Button, Field, Input, Item, ItemActions, ItemContent, ItemDescription, ItemTitle, Text } from "@openbot/ui";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { useText } from "../../text";

export interface MessagingStatusProps {
  statusMessages?: ((input: MessagingStatusInput) => Promise<MessagingStatusSettings | null>) | undefined;
  statusServer?: string | undefined;
}

export function MessagingStatusRow(
  props: MessagingStatusProps & {
    connection: MessagingConnection;
    busy: boolean;
    noticeLanguage?: AppLanguage | undefined;
    labelFor?: (action: string) => string;
  },
) {
  const { t } = useText();
  const [settings, setSettings] = createSignal<MessagingStatusSettings | null>(null);
  const [draft, setDraft] = createSignal<MessagingStatusTexts | null>(null);
  const [saving, setSaving] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const [noticeDefaults, setNoticeDefaults] = createSignal<Partial<MessagingStatusTexts>>({});
  createEffect(
    () => props.noticeLanguage,
    (language) => {
      if (!language || language === "system" || localeLoaded(language)) {
        setNoticeDefaults(messagingNoticeDefaults(language));
        return;
      }
      setNoticeDefaults({});
      let active = true;
      void loadLocale(language).then(
        () => {
          if (active) setNoticeDefaults(messagingNoticeDefaults(language));
        },
        () => undefined,
      );
      return () => {
        active = false;
      };
    },
  );
  const platform = createMemo(() => props.connection.platform);
  const workspaceId = createMemo(() => props.connection.workspaceId);
  const target = () => ({
    server: props.statusServer,
    platform: platform(),
    workspaceId: workspaceId(),
    statusMessages: props.statusMessages,
  });
  let request = 0;
  async function load(
    { platform, workspaceId, statusMessages }: ReturnType<typeof target>,
    texts?: Partial<MessagingStatusTexts>,
  ) {
    const current = ++request;
    setFailed(false);
    setSaving(!!texts);
    if (!texts) {
      setDraft(null);
      setSettings(null);
    }
    if (!statusMessages) return;
    try {
      const result = await statusMessages({ platform, workspaceId, ...(texts ? { texts } : {}) });
      if (current !== request) return;
      setSettings(result);
      setDraft(null);
    } catch {
      if (current === request) setFailed(true);
    } finally {
      if (current === request) setSaving(false);
    }
  }
  createEffect(target, (current) => {
    void load(current);
    return () => {
      request++;
    };
  });
  function save(texts: MessagingStatusTexts) {
    const saved = settings();
    if (saved) void load(target(), messagingStatusChanges(saved.texts, texts));
  }
  const keys = () => (platform() === "whatsapp-agent" ? (["busy", "failed"] as const) : MESSAGING_STATUS_KEYS);
  const disabled = () => props.busy || saving();
  const edit = () => setDraft(settings()?.texts ?? null);
  const editLabel = () => (failed() ? t("common.retry") : t("common.edit"));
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
              aria-label={props.labelFor?.(editLabel())}
              disabled={disabled()}
              onClick={() => (failed() ? void load(target()) : edit())}
            >
              {editLabel()}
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
                    aria-label={props.labelFor?.(t(MESSAGING_STATUS_LABELS[key]))}
                    value={values()[key]}
                    placeholder={noticeDefaults()[key] ?? settings()?.defaults[key]}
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
                aria-label={props.labelFor?.(t("common.cancel"))}
                disabled={saving()}
                onClick={() => {
                  setFailed(false);
                  setDraft(null);
                }}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                size="sm"
                aria-label={props.labelFor?.(t("common.save"))}
                disabled={disabled()}
                onClick={() => save(values())}
              >
                {t("common.save")}
              </Button>
            </div>
          </div>
        )}
      </Show>
    </Show>
  );
}
