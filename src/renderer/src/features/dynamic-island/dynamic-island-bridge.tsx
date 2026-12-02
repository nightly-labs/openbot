import type { DynamicIslandAction } from "@openbot/contracts/ipc";
import { runningThreadTurn } from "@openbot/team-client/dynamic-island-coordinator";
import { classifyFailure } from "@openbot/telemetry";
import { useText } from "@openbot/ui/text";
import { createEffect, onSettled, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import { withoutAgent } from "../../app-message-projection";
import { useNavigation } from "../../navigation";
import { usePlatform } from "../../platform";
import { useTurns } from "../../turns";
import { useAgentTasks } from "../agent-tasks/agent-tasks-context";
import { attentionByAgent, attentionEventKey, attentionOfAgent } from "../agents/agent-runtime-snapshot";
import { useAgents } from "../agents/agents-context";
import { useChannels } from "../channels/channels-context";
import { useConversation } from "../conversation/conversation-context";
import { useConversationController } from "../conversation/conversation-controller-context";
import { promptRequestKey } from "../conversation/conversation-keys";
import { useServerScope } from "../servers/server-scope";
import { useServerSelection } from "../servers/server-selection";
import { useServerSwitch } from "../servers/server-switch";
import { useServers } from "../servers/servers-context";
import { useDynamicIsland } from "./dynamic-island-context";
import { dynamicIslandPort } from "./dynamic-island-port";

export function DynamicIslandBridge() {
  const { t, errorMessage } = useText();
  const platform = usePlatform();
  const { activeServerId } = useServers();
  const { dynamicIslandCoordinator, publishDynamicIslandPresentation } = useDynamicIsland();
  const { selectServer } = useServerSelection();
  const { loaded } = useServerScope();
  const { pendingIslandAction, setPendingIslandAction, setPendingThreadSelection } = useServerSwitch();
  const { agentList, appendUiError } = useAgents();
  const {
    activeTurns,
    queues,
    pendingPrompts,
    setPendingPrompts,
    setSubmittedPromptRequests,
    approvals,
    pendingApprovals,
    forgetApproval,
    failedTurns,
    setFailedTurns,
  } = useTurns();
  const { unreadReplies, conversations } = useConversation();
  const agentTasks = useAgentTasks();
  const { selectAgent, openAgentMessage } = useNavigation();
  const { setBrowserTakeoverPageRequest } = useConversationController();
  const channels = useChannels();
  let publishedAction: DynamicIslandAction | null = null;

  createEffect(
    () => {
      if (platform.landingPreview || !loaded()) return null;
      return {
        serverId: activeServerId(),
        agents: agentList(),
        activeTurns: activeTurns(),
        threadTurns: Object.fromEntries(
          agentList().map((agent) => [agent.id, runningThreadTurn(agentTasks.snapshot(agent.id))]),
        ),
        queues: queues(),
        unreadReplies: unreadReplies(),
        unreadMessageIds: Object.fromEntries(
          Object.entries(conversations).map(([agentId, conversation]) => [
            agentId,
            conversation.read?.firstUnreadMessageId ?? null,
          ]),
        ),
        liveMessages: Object.fromEntries(
          Object.entries(conversations).map(([id, conversation]) => [id, conversation.messages]),
        ),
        pendingPrompts: attentionByAgent(pendingPrompts(), agentList()),
        pendingApprovals: pendingApprovals(),
        failedTurns: failedTurns(),
      };
    },
    (input) => {
      if (!input) return;
      untrack(() => dynamicIslandCoordinator.replaceServer(input));
      publishDynamicIslandPresentation();
    },
  );

  createEffect(
    () => ({ action: pendingIslandAction(), ready: loaded() }),
    ({ action, ready }) => {
      if (!action) return;
      if (action === publishedAction) return;
      if (activeServerId() !== action.serverId) {
        setPendingIslandAction(null);
        return;
      }
      if (!ready) return;
      setPendingIslandAction(null);
      void handleDynamicIslandAction(action).catch(() => undefined);
    },
  );

  onSettled(() => {
    if (platform.landingPreview) return;
    return dynamicIslandPort().dynamicIsland.onAction((action) => {
      void handleDynamicIslandAction(action).catch((error) => {
        actionToast.error(t("island.error.openRemoteTitle"), {
          ...{
            description: errorMessage(error, t("island.error.openRemote")),
          },
          report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
        });
      });
    });
  });

  async function handleDynamicIslandAction(action: DynamicIslandAction): Promise<void> {
    if (action.type === "open-app" || action.type === "send-message" || action.type === "stop-agent") return;
    if (action.type === "answer-prompt") {
      dynamicIslandCoordinator.resolveAction(action);
      const prompt = attentionOfAgent(pendingPrompts(), action.agentId).find(
        (event) => event.type === "prompt" && String(event.requestId) === String(action.requestId),
      );
      if (prompt?.type === "prompt") {
        setPendingPrompts((current) => ({ ...current, [attentionEventKey(prompt)]: undefined }));
        setSubmittedPromptRequests((current) => ({
          ...current,
          [action.agentId]: promptRequestKey(prompt.turnId, prompt.requestId) ?? undefined,
        }));
      }
      publishDynamicIslandPresentation();
      return;
    }
    if (action.type === "respond-approval") {
      dynamicIslandCoordinator.resolveAction(action);
      forgetApproval(action.agentId, action.requestId);
      publishDynamicIslandPresentation();
      return;
    }
    if (action.type === "dismiss-failure") {
      dynamicIslandCoordinator.resolveAction(action);
      publishDynamicIslandPresentation();
      return;
    }
    if (activeServerId() !== action.serverId) {
      publishedAction = action;
      setPendingIslandAction(action);
      if (!(await selectServer(action.serverId, false)) && pendingIslandAction() === action) {
        setPendingIslandAction(null);
      }
      return;
    }
    if (!loaded()) {
      setPendingIslandAction(action);
      return;
    }
    const requestThread =
      action.type === "review-attention" ? requestThreadId(action.agentId, action.requestId) : undefined;
    const requestChannelId = requestThread ? await channelOfThread(action.agentId, requestThread) : undefined;
    if (activeServerId() !== action.serverId) return;
    if (requestChannelId) {
      void channels.open(requestChannelId);
      return;
    }
    const opened = selectAgent(action.agentId);
    if (requestThread && opened) setPendingThreadSelection({ agentId: action.agentId, threadId: requestThread });
    if (action.type === "open-browser-takeover" && opened)
      setBrowserTakeoverPageRequest({ agentId: action.agentId, tabId: action.tabId });
    if (action.type === "open-message") await openAgentMessage(action.agentId, action.messageId);
    if (action.type === "open-failure") {
      try {
        await dynamicIslandPort().agent.acknowledgeFailedTurn({ agentId: action.agentId, turnId: action.turnId });
      } catch (error) {
        appendUiError(action.agentId, error, t("app.errorStatus.acknowledge"), action.serverId);
        return;
      }
      setFailedTurns((current) =>
        current[action.agentId] === action.turnId ? withoutAgent(current, action.agentId) : current,
      );
      dynamicIslandCoordinator.resolveAction(action);
      publishDynamicIslandPresentation();
    }
  }

  async function channelOfThread(agentId: string, threadId: string): Promise<string | undefined> {
    if (!channels.supported()) return undefined;
    const listed = channels.state.listed
      ? channels.state.channels
      : await channels
          .port()
          .agent.listChannels()
          .catch(() => []);
    return listed.find(
      (channel) =>
        !channel.archived &&
        channel.threads?.some((thread) => thread.agentId === agentId && thread.threadId === threadId),
    )?.id;
  }

  function requestThreadId(agentId: string, requestId: string | number): string | undefined {
    const same = (other: string | number) => String(other) === String(requestId);
    const approval = approvals().find((item) => item.agentId === agentId && same(item.requestId));
    if (approval) return approval.threadId;
    for (const event of attentionOfAgent(pendingPrompts(), agentId)) {
      if (event.type === "prompt" && same(event.requestId)) return event.threadId;
      if (event.type === "browser-takeover-requested" && same(event.request.requestId)) return event.request.threadId;
    }
    return undefined;
  }

  return null;
}
