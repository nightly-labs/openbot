import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import { router, useLocalSearchParams } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ImagePlus from "lucide-react-native/icons/image-plus";
import Paperclip from "lucide-react-native/icons/paperclip";
import X from "lucide-react-native/icons/x";
import { type PropsWithChildren, useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { LoadFailedView } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";
import {
  AttachmentThumbnail,
  localAttachmentPreview,
  showsAsImage,
  useAttachmentFile,
} from "../components/attachment-preview";
import { useChatAttachments } from "../components/use-chat-attachments";
import type { ChatQueueController } from "../components/use-chat-queue";
import { useQueuedChat } from "../context/queued-messages-context";
import { useComposerDraftSetter } from "../model/composer-drafts";

export function QueuedMessageEditScreen() {
  const { t } = useText();
  const { chat, deliveryId } = useLocalSearchParams<{ chat: string; deliveryId: string }>();
  const { queue } = useQueuedChat(chat);
  const held = queue?.edit?.delivery ?? null;
  const delivery = held?.id === deliveryId ? held : queue?.queued.find((item) => item.id === deliveryId);
  const edit = queue?.edit ?? null;

  const [typed, setTyped] = useState<{ editId: string; text: string } | null>(null);
  const text = edit && typed?.editId === edit.editId ? typed.text : (edit?.text ?? "");
  const added = queue?.attachments.length ?? 0;
  const dirty = edit
    ? text !== edit.delivery.text || edit.keepAttachmentIds.length !== edit.delivery.attachments.length || added > 0
    : false;
  const setChatDraft = useComposerDraftSetter({
    kind: "agent",
    serverId: queue?.serverId ?? "",
    id: queue?.agentId ?? "",
  });
  const keptText = edit && text !== edit.delivery.text && text.trim() ? text : null;

  const [holding, setHolding] = useState(false);
  const [attachmentsPreparing, setAttachmentsPreparing] = useState(false);
  const requested = useRef(false);
  const hold = useCallback(() => {
    if (!queue || !delivery) return;
    requested.current = true;
    setHolding(true);
    void queue.begin(delivery).finally(() => setHolding(false));
  }, [queue, delivery]);
  useEffect(() => {
    if (requested.current || !queue || !delivery || queue.confirmed) return;
    hold();
  }, [queue, delivery, hold]);

  const [leaving, setLeaving] = useState(false);
  const exit = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!leaving) return;
    const go = exit.current;
    exit.current = null;
    go?.();
  }, [leaving]);
  const exitAfter = useCallback((work: Promise<unknown> | null, go: () => void) => {
    const finish = () => {
      exit.current = go;
      setLeaving(true);
    };
    if (work) void work.finally(finish);
    else finish();
  }, []);
  const releaseThenExit = useCallback(
    (go: () => void, onFailure?: () => void) => {
      const work = queue?.cancelEdit();
      if (!work) {
        exitAfter(null, go);
        return;
      }
      void work.then((released) => {
        if (released) exitAfter(null, go);
        else onFailure?.();
      });
    },
    [queue, exitAfter],
  );
  usePreventRemove(Boolean(edit) && !leaving, ({ repeat }) => {
    const go = repeat;
    const release = () =>
      releaseThenExit(go, () => {
        showFailureAlert(
          undefined,
          "queue",
          t("mobile.chat.queue.stillHoldingTitle"),
          t("mobile.chat.queue.stillHoldingMessage"),
          [
            { text: t("mobile.chat.queue.keepEditing"), style: "cancel" },
            { text: t("mobile.chat.queue.leaveAnyway"), onPress: () => exitAfter(null, go) },
          ],
        );
      });
    if (!dirty) {
      release();
      return;
    }
    showConfirmSheet(t("mobile.chat.queue.discardTitle"), t("mobile.chat.queue.discardMessage"), [
      { text: t("mobile.chat.queue.keepEditing"), style: "cancel" },
      { text: t("mobile.chat.queue.discard"), style: "destructive", onPress: release },
    ]);
  });

  if (!queue || !delivery) {
    return (
      <SettingsContent>
        <Typography.Paragraph align="center" className="text-text-secondary">
          {t("mobile.chat.queue.noLongerQueued")}
        </Typography.Paragraph>
      </SettingsContent>
    );
  }

  if (queue.editUnavailable) {
    return (
      <SettingsContent>
        <Typography.Paragraph align="center" className="text-text-secondary">
          {t(keptText ? "mobile.chat.queue.alreadyReceivedKept" : "mobile.chat.queue.alreadyReceived")}
        </Typography.Paragraph>
        <SettingsSection>
          <SettingsRow
            disclosure={false}
            disabled={queue.busy}
            onPress={() => {
              if (keptText) setChatDraft((current) => (current.trim() ? `${current}\n\n${keptText}` : keptText));
              exitAfter(queue.discardFinishedEdit(), () => router.back());
            }}
          >
            <Typography>{t("common.close")}</Typography>
          </SettingsRow>
        </SettingsSection>
      </SettingsContent>
    );
  }

  if (!edit || !queue.confirmed) {
    const pending = holding || queue.busy;
    return (
      <SettingsContent>
        {pending ? (
          <Typography.Paragraph align="center" className="text-text-secondary">
            {t("mobile.chat.queue.holding")}
          </Typography.Paragraph>
        ) : (
          <LoadFailedView
            title={t("mobile.chat.queue.holdFailed")}
            message={queue.error}
            error={queue.errorCause}
            onRetry={hold}
          />
        )}
      </SettingsContent>
    );
  }

  const kept = edit.delivery.attachments.filter((file) => edit.keepAttachmentIds.includes(file.id));

  return (
    <SettingsContent>
      <SheetFormField
        label={t("mobile.chat.queue.messageLabel")}
        appearance="soft"
        multiline
        editable={!queue.busy && !edit.pendingSave}
        maxLength={INPUT_LIMITS.messageText}
        placeholder={t("mobile.chat.queue.messagePlaceholder")}
        value={text}
        onChangeText={(value) => {
          setTyped({ editId: edit.editId, text: value });
          queue.changeText(value);
        }}
      />
      <SheetSaveAction
        dirty={dirty || Boolean(edit.pendingSave)}
        canSave={
          !queue.busy &&
          !attachmentsPreparing &&
          (Boolean(text.trim()) || edit.keepAttachmentIds.length > 0 || added > 0)
        }
        pending={queue.busy}
        label={t("mobile.chat.queue.save")}
        onSave={() => {
          void queue.save(text, queue.attachments).then((saved) => {
            void haptics.notification(saved ? "success" : "error");
            if (saved) exitAfter(null, () => router.back());
          });
        }}
      />

      <QueuedEditAttachments queue={queue} kept={kept} onPreparingChange={setAttachmentsPreparing} />

      <SettingsSection>
        <SettingsRow disclosure={false} disabled={queue.busy} onPress={() => releaseThenExit(() => router.back())}>
          <Typography className="text-danger-text">{t("mobile.chat.queue.cancelEdit")}</Typography>
        </SettingsRow>
      </SettingsSection>

      <SettingsNote>
        {queue.progress === null
          ? edit.pendingSave
            ? t("mobile.chat.queue.saveUnconfirmed")
            : t("mobile.chat.queue.agentWaits")
          : t("mobile.chat.queue.uploadingFiles", { progress: queue.progress, total: added })}
      </SettingsNote>

      <SaveError error={queue.error} cause={queue.errorCause} className="px-4" />
    </SettingsContent>
  );
}

function AttachmentRemoveButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const muted = useThemeColor("muted");
  return (
    <Button
      isIconOnly
      variant="ghost"
      isDisabled={disabled}
      accessibilityLabel={label}
      onPress={() => {
        void haptics.selection();
        onPress();
      }}
    >
      <X color={String(muted)} size={18} />
    </Button>
  );
}

function QueuedEditAttachments({
  queue,
  kept,
  onPreparingChange,
}: {
  queue: ChatQueueController;
  kept: AttachmentSummary[];
  onPreparingChange?: (preparing: boolean) => void;
}) {
  const { t } = useText();
  const muted = useThemeColor("muted");
  const attachments = useChatAttachments(queue.attachments, queue.changeAttachments, queue.attachmentSupport);
  const busy = queue.busy || attachments.preparing || Boolean(queue.edit?.pendingSave);
  useEffect(() => {
    onPreparingChange?.(attachments.preparing);
  }, [attachments.preparing, onPreparingChange]);
  return (
    <SettingsSection title={t("mobile.chat.queue.attachments")}>
      {kept.map((file) => (
        <KeptAttachmentRow
          key={file.id}
          attachment={file}
          serverId={queue.serverId}
          disabled={busy}
          onRemove={() => queue.removeAttachment(file.id)}
        />
      ))}
      {attachments.items.map((file) => (
        <SettingsRow
          key={file.id}
          leading={<AttachmentThumbnail name={file.name} uri={localAttachmentPreview(file)} />}
          supportingText={t("mobile.chat.queue.addedOnPhone")}
          trailing={
            <AttachmentRemoveButton
              label={t("mobile.chat.attachment.remove", { name: file.name })}
              disabled={busy}
              onPress={() => attachments.remove(file.id)}
            />
          }
        >
          <Typography numberOfLines={1} ellipsizeMode="middle">
            {file.name}
          </Typography>
        </SettingsRow>
      ))}
      <SettingsRow
        disclosure={false}
        disabled={busy}
        leading={<AddIcon>{<Paperclip color={String(muted)} size={22} />}</AddIcon>}
        onPress={() => void attachments.chooseFiles()}
      >
        <Typography>{t("mobile.chat.queue.addFiles")}</Typography>
      </SettingsRow>
      <SettingsRow
        disclosure={false}
        disabled={busy}
        leading={<AddIcon>{<ImagePlus color={String(muted)} size={22} />}</AddIcon>}
        onPress={() => void attachments.choosePhotos()}
      >
        <Typography>{t("mobile.chat.queue.addPhotos")}</Typography>
      </SettingsRow>
    </SettingsSection>
  );
}

function AddIcon({ children }: PropsWithChildren) {
  return <View className="size-10 items-center justify-center">{children}</View>;
}

function KeptAttachmentRow({
  attachment,
  serverId,
  disabled,
  onRemove,
}: {
  attachment: AttachmentSummary;
  serverId: string;
  disabled: boolean;
  onRemove: () => void;
}) {
  const { t } = useText();
  const image = showsAsImage(attachment);
  const file = useAttachmentFile(serverId, attachment, image);
  return (
    <SettingsRow
      leading={<AttachmentThumbnail name={attachment.name} uri={image ? file.uri : null} />}
      trailing={
        <AttachmentRemoveButton
          label={t("mobile.chat.attachment.remove", { name: attachment.name })}
          disabled={disabled}
          onPress={onRemove}
        />
      }
    >
      <Typography numberOfLines={1} ellipsizeMode="middle">
        {attachment.name}
      </Typography>
    </SettingsRow>
  );
}
