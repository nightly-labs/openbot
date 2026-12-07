import type { AppTextKey } from "@openbot/i18n";
import { Button } from "@openbot/ui";
import { ComposerNotice } from "@openbot/ui/features/conversation/ComposerNotice";
import { ComposerStackCard } from "@openbot/ui/features/conversation/ComposerStackCard";
import { SIDEBAR_WAIT_ACTION } from "@openbot/ui/features/sidebar/sidebar-filtering";
import type { SidebarWaitReason } from "@openbot/ui/features/sidebar/sidebar-types";
import { useText } from "@openbot/ui/text";
import { useConversationViewScope } from "./conversation-scope";

const WAITING_THREAD_TITLE = {
  question: "conversation.threads.waitingNotice.question",
  approval: "conversation.threads.waitingNotice.approval",
  takeover: "conversation.threads.waitingNotice.takeover",
} as const satisfies Record<SidebarWaitReason, AppTextKey>;

export function ConversationWaitingThreadNotice(options: { mainChatWaits: boolean }) {
  const { props, channel } = useConversationViewScope();
  const { t } = useText();
  const waiting = () => (channel || options.mainChatWaits ? undefined : props.threads?.waiting);
  return (
    <ComposerStackCard when={waiting()}>
      {(thread) => (
        <ComposerNotice
          title={t(WAITING_THREAD_TITLE[thread().reason])}
          body={thread().title}
          action={
            <Button variant="outline" size="sm" type="button" onClick={() => thread().onOpen()}>
              {t(SIDEBAR_WAIT_ACTION[thread().reason])}
            </Button>
          }
        />
      )}
    </ComposerStackCard>
  );
}
