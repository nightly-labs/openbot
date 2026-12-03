import { a2uiReply, parseA2uiMessages } from "@openbot/contracts/a2ui";
import { CHAT_VISUAL_CONTEXT_LIMIT } from "@openbot/contracts/chat-visual";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import type { AgentMessage } from "@openbot/ui/data";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Loading, lazy, Show, untrack } from "solid-js";
import { attachmentFilePreview } from "./attachment-preview";
import { conversationRuntime } from "./conversation-runtime";
import { useConversationViewScope } from "./conversation-scope";

const A2uiSurface = lazy(() =>
  import("@openbot/ui/features/conversation/a2ui/A2uiSurface").then((module) => ({ default: module.A2uiSurface })),
);

export function A2uiReply(props: { message: AgentMessage; onMessage: (text: string) => void }) {
  const { t } = useText();
  const { props: view } = useConversationViewScope();
  const [card, setCard] = createSignal<{ messages?: DynamicRecord[]; failed?: boolean }>({});
  const read = async (attachment: AttachmentSummary) => {
    const preview = await (untrack(() => conversationRuntime(view)).previewAttachment?.(attachment) ??
      attachmentFilePreview(attachment));
    return preview.bytes ? parseA2uiMessages(new TextDecoder().decode(preview.bytes)) : null;
  };
  createEffect(
    () => a2uiReply(props.message),
    (attachment, previous) => {
      if (!attachment || attachment.id === previous?.id) return;
      const isCurrent = () => untrack(() => a2uiReply(props.message)?.id) === attachment.id;
      void read(attachment).then(
        (messages) => {
          if (isCurrent()) setCard((shown) => (messages ? { messages } : shown.messages ? shown : { failed: true }));
        },
        () => {
          if (isCurrent()) setCard((shown) => (shown.messages ? shown : { failed: true }));
        },
      );
    },
  );
  return (
    <Show when={!card().failed} fallback={<p class="a2ui-text">{t("attachment.previewUnavailable")}</p>}>
      <Show when={card().messages}>
        {(messages) => (
          <Loading>
            <A2uiSurface
              messages={messages()}
              onAction={({ name, context }) =>
                props.onMessage(
                  `${props.message.body}: ${name} ${JSON.stringify(context ?? {})}`.slice(0, CHAT_VISUAL_CONTEXT_LIMIT),
                )
              }
              onError={() => setCard({ failed: true })}
            />
          </Loading>
        )}
      </Show>
    </Show>
  );
}
