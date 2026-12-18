import type { BrowserTab } from "@openbot/contracts/ipc";
import { ComposerBrowserActivity } from "@openbot/ui/features/conversation/ComposerBrowserActivity";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { usePlatform } from "../../platform";
import { conversationRuntime } from "./conversation-runtime";
import { useConversationViewScope } from "./conversation-scope";
import { openBrowserTabInMainWindow } from "./open-browser-tab-in-main-window";

export function ConversationBrowserActivity() {
  const { props, channel, activeBrowserOperation, noticeBrowserTabs, openBrowserTakeoverTab } =
    useConversationViewScope();
  const { t } = useText();
  const platform = usePlatform();
  const runtime = conversationRuntime(props);
  const capturePreview = () => (props.browserVisibilitySuspended ? undefined : runtime.browser.capturePreview);
  const openPage = (tab: BrowserTab) => {
    noticeBrowserTabs();
    const chatWindow = platform.chatWindow;
    const agentId = activeBrowserOperation()?.agent?.id ?? props.agent?.id;
    if (chatWindow && agentId) openBrowserTabInMainWindow({ serverId: chatWindow.serverId, agentId, tabId: tab.id });
    else openBrowserTakeoverTab(tab);
  };
  return (
    <Show when={activeBrowserOperation()}>
      {(operation) => {
        const agentName = () => operation().agent?.name ?? props.agent?.name ?? t("chat.message.agentFallback");
        const showAgentName = () => Boolean(channel);
        return (
          <ComposerBrowserActivity
            session={operation().session}
            tab={operation().tab}
            agentName={agentName()}
            showAgentName={showAgentName()}
            reviewing={operation().reviewing}
            capturePreview={capturePreview()}
            onOpenTab={openPage}
          />
        );
      }}
    </Show>
  );
}
