import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_DOCK_LIMITS,
  type ScreenAskReplies,
  type ScreenAskTarget,
  type ScreenAskWorkspace,
} from "@openbot/contracts/ipc";
import type { AgentMessage } from "@openbot/ui/data";
import { isDockMessage } from "@openbot/ui/features/agent-dock/AgentDockChat";
import { MAIN_THREAD_ID } from "@openbot/ui/features/conversation/threads/thread-types";
import { createEffect, createMemo, createSignal, onSettled } from "solid-js";
import { toAgentMessages } from "../../app-message-projection";
import { usePlatform } from "../../platform";
import { useTurns } from "../../turns";
import { dockAgent, dockMessage } from "../agent-dock/agent-dock-presentation";
import { useAgentThreads } from "../agent-threads/agent-threads-context";
import { attentionKey, sameData } from "../agents/agent-runtime-snapshot";
import { useAgents } from "../agents/agents-context";
import { useConversation } from "../conversation/conversation-context";
import { conversationPort } from "../conversation/conversation-port";
import { useServers } from "../servers/servers-context";
import { screenAskPort } from "./screen-ask-port";
import { configuredScreenShortcut, pendingScreenShortcut, screenAskShortcut } from "./screen-ask-preference";

function fromQuestion(messages: readonly AgentMessage[], id: string) {
  const start = messages.findIndex((message) => message.id === id);
  return start < 0 ? null : messages.slice(start).filter(isDockMessage);
}

export function ScreenAskHost() {
  if (!window.openbot?.screenAsk) return null;
  const platform = usePlatform();
  const { activeServer } = useServers();
  const { activeAgent, agentList, userHiddenAgentIds } = useAgents();
  const { conversations } = useConversation();
  const threads = useAgentThreads();
  const { activeTurns, approvals, pendingPrompts, queues, failedTurns } = useTurns();
  const [watch, setWatch] = createSignal<ScreenAskTarget | null>(null);
  const [page, setPage] = createSignal<{ target: ScreenAskTarget; rows: AgentMessage[] | null } | null>(null);
  const workspace = createMemo(
    (): ScreenAskWorkspace | null => {
      const server = activeServer();
      if (!server || (server.kind === "remote" && server.state !== "online")) return null;
      const agents = agentList()
        .filter((agent) => !userHiddenAgentIds().has(agent.id))
        .slice(0, INPUT_LIMITS.hostAgents)
        .map((agent) => ({ ...dockAgent(agent), mainChat: threads.activeId(agent.id) === MAIN_THREAD_ID }));
      const selected = agents.find((agent) => agent.id === activeAgent()?.id) ?? agents[0];
      if (!selected) return null;
      return {
        serverId: server.id,
        serverName: server.name.slice(0, AGENT_DOCK_LIMITS.displayLabel),
        agentId: selected.id,
        agents,
        shortcut: screenAskShortcut(),
      };
    },
    { equals: sameData },
  );

  let generation = 0;
  createEffect(
    () =>
      platform.appInfo() && platform.appInfoLoadedFromHost()
        ? { workspace: workspace(), change: pendingScreenShortcut() }
        : undefined,
    (next) => {
      if (next === undefined) return;
      const request = ++generation;
      void screenAskPort()
        .screenAsk.configure(next.workspace)
        .then((status) => {
          if (generation === request) configuredScreenShortcut(next.workspace ? status : "unavailable", next.change);
        })
        .catch(() => {
          if (generation === request) configuredScreenShortcut("unavailable", next.change);
        });
    },
  );

  onSettled(() => {
    const port = screenAskPort().screenAsk;
    const unsubscribe = port.onWatch((target) => {
      if (target && target.serverId !== activeServer()?.id) return;
      setWatch(target);
    });
    return () => {
      generation++;
      unsubscribe();
      void port.configure(null).catch(() => undefined);
    };
  });

  const liveRows = createMemo(() => {
    const target = watch();
    if (!target || target.serverId !== activeServer()?.id) return null;
    return fromQuestion(conversations[target.agentId]?.messages ?? [], target.messageId);
  });
  const missingPage = createMemo(
    () => {
      const target = watch();
      if (!target || target.serverId !== activeServer()?.id || liveRows()) return null;
      const turn = activeTurns()[target.agentId];
      return { target, turn, revision: turn ? null : conversations[target.agentId]?.revision };
    },
    { equals: sameData },
  );
  createEffect(missingPage, (request) => {
    if (!request) {
      setPage(null);
      return;
    }
    const { target } = request;
    const { agentId, serverId, messageId } = target;
    let active = true;
    void conversationPort()
      .agent.readConversationPage({ agentId, limit: AGENT_DOCK_LIMITS.messages }, serverId)
      .then((result) => {
        if (active) setPage({ target, rows: fromQuestion(toAgentMessages(result.messages, agentId), messageId) });
      })
      .catch(() => {
        if (active) setPage({ target, rows: null });
      });
    return () => {
      active = false;
    };
  });

  const replies = createMemo(
    (): ScreenAskReplies | null => {
      const target = watch();
      if (!target || target.serverId !== activeServer()?.id) return null;
      const { agentId } = target;
      const threadId = agentList().find((agent) => agent.id === agentId)?.threadId ?? null;
      const prompt = pendingPrompts()[attentionKey(agentId, threadId)];
      const approval = approvals().some((item) => item.agentId === agentId && item.threadId === threadId);
      const fallback = page();
      const rows = liveRows() ?? (fallback?.target === target ? fallback.rows : undefined);
      const last = rows?.at(-1);
      const delivery =
        last?.author === "you" ? queues()[agentId]?.deliveries.find((item) => item.id === last.id) : undefined;
      const state = (): ScreenAskReplies["state"] => {
        if (rows === null) return "unavailable";
        if (delivery?.status === "queued") return "queued";
        if (delivery?.status === "failed") return "failed";
        if (!rows || activeTurns()[agentId] || delivery?.status === "starting" || delivery?.status === "running")
          return "working";
        if (last?.author === "you" && failedTurns()[agentId]) return "failed";
        return "idle";
      };
      return {
        ...target,
        messages: rows?.slice(-AGENT_DOCK_LIMITS.messages).map(dockMessage) ?? [],
        state: state(),
        wait: approval ? "approval" : prompt?.type === "prompt" ? "question" : prompt ? "takeover" : null,
      };
    },
    { equals: sameData },
  );

  createEffect(replies, (next) => {
    if (next)
      void screenAskPort()
        .screenAsk.publishReplies(next)
        .catch(() => undefined);
  });

  return null;
}
