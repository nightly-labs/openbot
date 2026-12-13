import { type AgentDockAgent, type ScreenAskReplies, withOpenBotSource } from "@openbot/contracts/ipc";
import { Bubble, BubbleContent, Button, CopyButton } from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import { TypingDots } from "@openbot/ui/components/TypingDots";
import { MarkdownMessageText } from "@openbot/ui/features/conversation/MarkdownMessageText";
import { scrollToLatestMessage } from "@openbot/ui/features/conversation/MessageNavigation";
import { SIDEBAR_WAIT_ACTION, SIDEBAR_WAIT_TITLE } from "@openbot/ui/features/sidebar/sidebar-filtering";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, For, onCleanup, Show } from "solid-js";
import { screenAskPort } from "./screen-ask-port";

export function ScreenAskConversation(props: {
  replies: ScreenAskReplies;
  agents: AgentDockAgent[];
  pending: readonly { id: string; text: string }[];
  thumbnail: string;
  onOpenChat: (agentId?: string) => void;
}) {
  const { t } = useText();
  const fades = createScrollFades();
  let log!: HTMLDivElement;
  let follow = true;
  let lastTop = 0;
  const sizes = new ResizeObserver(() => {
    if (follow && log.scrollHeight - log.clientHeight - log.scrollTop > 1) scrollToLatestMessage(log);
    fades.measure();
  });
  onCleanup(() => {
    sizes.disconnect();
    fades.stop();
  });
  const messages = createMemo(() => [
    ...props.replies.messages,
    ...props.pending.map(({ id, text }) => ({
      id,
      body: text,
      author: "you" as const,
      senderMember: null,
      kind: "text" as const,
      attachments: [],
    })),
  ]);
  createEffect(
    () => messages().findLast((message) => message.author === "you" && !message.senderMember)?.id,
    (question, previous) => {
      if (question && question !== previous) follow = true;
    },
  );
  const working = () => props.replies.state === "working";
  return (
    <>
      <div
        class={["screen-ask-log", fades.classes()]}
        ref={(element) => {
          log = element;
          fades.adopt(element);
          sizes.observe(element);
        }}
        role="log"
        aria-live="polite"
        onWheel={(event) => {
          if (!follow || event.deltaY >= 0 || event.ctrlKey) return;
          follow = false;
          log.scrollTo({ top: log.scrollTop, behavior: "instant" });
        }}
        onScroll={() => {
          if (log.scrollHeight - log.clientHeight - log.scrollTop < 16) follow = true;
          else if (log.scrollTop < lastTop) follow = false;
          lastTop = log.scrollTop;
          fades.measure();
        }}
      >
        <div class="agent-dock-messages-content" ref={(element) => sizes.observe(element)}>
          <For each={messages()} keyed={(message) => message.id}>
            {(message) => {
              const own = () => message().author === "you" && !message().senderMember;
              const alignment = () => (own() ? ("end" as const) : ("start" as const));
              const variant = () => (own() ? ("secondary" as const) : ("muted" as const));
              const streaming = () =>
                message().author === "agent" && working() && messages().at(-1)?.id === message().id;
              return (
                <Bubble
                  align={alignment()}
                  variant={variant()}
                  class="agent-dock-bubble"
                  data-error={message().kind === "error" ? "" : undefined}
                >
                  <BubbleContent>
                    <Show when={message().senderMember?.name}>
                      {(name) => <span class="agent-dock-author">{name()}</span>}
                    </Show>
                    <Show when={message().id === props.replies.messageId}>
                      <img class="agent-dock-screen-preview" alt={t("agent.screenAsk.preview")} src={props.thumbnail} />
                    </Show>
                    <div class="agent-dock-markdown message-markdown">
                      <MarkdownMessageText
                        body={message().body}
                        agents={props.agents}
                        attachments={message().attachments}
                        streaming={streaming()}
                        imagesAsLinks
                        remoteContent={false}
                        onSelectAgent={props.onOpenChat}
                        onOpenAttachment={() => props.onOpenChat()}
                        onOpenLink={(url) => void screenAskPort().openUrl(withOpenBotSource(url))}
                      />
                    </div>
                    <Show when={!own() && message().attachments.length > 0}>
                      <Button variant="secondary" size="sm" onClick={() => props.onOpenChat()}>
                        {t("conversation.header.mainChat")}
                      </Button>
                    </Show>
                    <Show when={!own() && !streaming() && message().body}>
                      <CopyButton
                        iconOnly
                        size="icon-sm"
                        variant="ghost"
                        label={t("common.copy")}
                        value={message().body}
                      />
                    </Show>
                  </BubbleContent>
                </Bubble>
              );
            }}
          </For>
          <Show when={working() && !props.replies.wait && messages().at(-1)?.author !== "agent"}>
            <span class="agent-dock-typing" role="status">
              <TypingDots class="agent-dock-typing-dots" />
              <span class="agent-dock-sr">{t("agent.dock.working")}</span>
            </span>
          </Show>
        </div>
      </div>
      <Show when={props.replies.wait}>
        {(reason) => (
          <div class="agent-dock-wait" role="status">
            <span class="agent-dock-wait-title">{t(SIDEBAR_WAIT_TITLE[reason()])}</span>
            <Button variant="secondary" size="sm" onClick={() => props.onOpenChat()}>
              {t(SIDEBAR_WAIT_ACTION[reason()])}
            </Button>
          </div>
        )}
      </Show>
    </>
  );
}
