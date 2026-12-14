import {
  type AgentModelId,
  type AgentProviderRef,
  type AgentReasoningEffort,
  type AgentStepActivity,
  agentStepActivity,
} from "@openbot/contracts/ipc";
import { markdownPreviewSource, markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import { sourceText } from "@openbot/i18n/source";
import type { AgentMessage, AgentProfile } from "@openbot/ui/data";
import { type AgentActivityLabel, nextAgentActivityLabel } from "@openbot/ui/features/conversation/AgentActivity";
import {
  agentActivityExitDelay,
  agentActivityExitDuration,
  agentActivityShowDelay,
} from "@openbot/ui/features/conversation/activity-timing";
import { currentText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, onCleanup, untrack } from "solid-js";
import { agentConversationKey } from "../conversation-keys";
import type { ConversationProps } from "../conversation-types";

const UNNAMED_STEP_PROGRESS = sourceText("status.agent.toolStepWorking");
const STEP_RESULT_PROGRESS = sourceText("status.agent.toolResultReviewing");
const PROVIDER_SILENT_AFTER_MS = 60_000;
const OFFLINE_SILENT_AFTER_MS = 30_000;

export interface RenderedAgentActivity {
  activityId: string;
  agent: AgentProfile | undefined;
  detail: string | null;
  since: number;
  phase: "active" | "exiting";
  label: AgentActivityLabel;
}

export interface TurnRuntime {
  turnId: string;
  provider: AgentProviderRef;
  model: AgentModelId;
  reasoningEffort: AgentReasoningEffort;
  providerAccountId?: string | undefined;
}

export interface ActivityStoreDeps {
  props: ConversationProps;
  activeDeliveries: () => Array<{ id: string; turnId?: string | null }>;
  shownMessages: () => readonly AgentMessage[];
  agentActivityLabels: Map<string, { activityId: string; label: AgentActivityLabel }>;
  turnRuntimes: Map<string, TurnRuntime>;
}

export function createActivityStore(deps: ActivityStoreDeps) {
  const [renderedAgentActivity, setRenderedAgentActivity] = createSignal<RenderedAgentActivity | null>(null);
  const [agentActivitySpaceReserved, setAgentActivitySpaceReserved] = createSignal(false);
  const streamingAgentMessage = createMemo(() => {
    for (let index = deps.props.messages.length - 1; index >= 0; index -= 1) {
      const message = deps.props.messages[index];
      if (message?.author === "agent" && message.streaming && message.kind !== "plan" && message.kind !== "subagents")
        return message;
    }
    return null;
  });
  const heldByOwnChannelWork = createMemo(() => {
    const hold = deps.props.queue?.hold;
    if (hold?.reason !== "channel-task" || hold.agentId !== deps.props.agent?.id) return null;
    return deps.props.activeTurnId ? null : hold;
  });
  const activeActivityId = createMemo(() => {
    const agentId = deps.props.agent?.id;
    if (!agentId) return null;
    const delivery = deps.activeDeliveries()[0];
    if (delivery) return `${agentId}:delivery:${delivery.id}`;
    if (deps.props.activeTurnId) return `${agentId}:turn:${deps.props.activeTurnId}`;
    const queue = deps.props.queue;
    if (queue?.welcome && queue.agentId === agentId) return `${agentId}:welcome`;
    const hold = heldByOwnChannelWork();
    if (hold) return `${agentId}:hold:${hold.channelId}`;
    const streamingMessage = streamingAgentMessage();
    if (!streamingMessage) return null;
    const current = untrack(renderedAgentActivity);
    if (current?.agent?.id === agentId) return current.activityId;
    return `${agentId}:message:${streamingMessage.id}`;
  });
  const turnOutputShown = () => {
    if (deps.props.activityDetail?.trim()) return true;
    const turnId = deps.activeDeliveries()[0]?.turnId ?? deps.props.activeTurnId;
    if (!turnId) return false;
    const rows = deps.shownMessages();
    for (let index = rows.length - 1; index >= 0; index -= 1) {
      const row = rows[index];
      if (row?.turnId === turnId && row.author === "agent" && row.kind !== "thinking") return true;
    }
    return false;
  };
  const activityOutput = createMemo<{ activityId: string | null; shown: boolean }>(
    (previous) => {
      const activityId = activeActivityId();
      if (!activityId) return previous ?? { activityId: null, shown: false };
      if (previous?.activityId === activityId && previous.shown) return previous;
      return { activityId, shown: turnOutputShown() };
    },
    { lazy: true },
  );
  const activeTurnOutputShown = () => activityOutput().shown;
  const latestActiveCommentary = createMemo(() => {
    const activeTurnId = deps.props.activeTurnId;
    if (!activeTurnId) return null;
    const streamingMessage = streamingAgentMessage();
    if (streamingMessage && streamingMessage.itemType !== "commentary" && streamingMessage.body.trim()) return null;
    if (!deps.props.channel && deps.props.responseStyle === "natural") return null;
    for (let index = deps.props.messages.length - 1; index >= 0; index -= 1) {
      const message = deps.props.messages[index];
      if (message?.turnId !== activeTurnId || message.itemType !== "commentary") continue;
      const items = message.items ?? [message.body];
      for (let itemIndex = items.length - 1; itemIndex >= 0; itemIndex -= 1) {
        const detail = markdownPreviewText(markdownPreviewSource(items[itemIndex] ?? ""));
        if (detail) return detail;
      }
    }
    return null;
  });
  const naturalStyle = () => !deps.props.channel && deps.props.responseStyle === "natural";
  const reviewingStep = () => agentStepActivity(deps.props.activityKind) === "reviewing";
  const lastStepProgress = createMemo<{ turn: string; detail: string | null } | null>((previous) => {
    const turn = `${deps.props.agent?.id ?? ""}:${deps.props.activeTurnId ?? ""}`;
    if (!reviewingStep()) return { turn, detail: deps.props.activityDetail?.trim() ?? null };
    return previous?.turn === turn ? previous : null;
  });
  const reviewingUnnamedStep = createMemo(
    () =>
      naturalStyle() &&
      reviewingStep() &&
      !deps.props.activityRunning &&
      deps.props.activityDetail?.trim() === STEP_RESULT_PROGRESS &&
      lastStepProgress()?.detail === UNNAMED_STEP_PROGRESS,
  );
  const turnAnswerShown = createMemo(() => {
    const turnId = deps.props.activeTurnId;
    if (!turnId) return false;
    const messages = deps.props.messages;
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (message?.turnId !== turnId || message.author !== "agent") continue;
      if (message.kind === "plan" || message.kind === "subagents" || message.kind === "thinking") continue;
      return message.itemType !== "commentary" && message.body.trim().length > 0;
    }
    return false;
  });
  const thinkingAfterStep = createMemo(() => reviewingUnnamedStep() && !turnAnswerShown());
  const activeActivityDetail = createMemo(() => {
    if (deps.props.prompt) return currentText().t("chat.activity.waitingForAnswer");
    if (deps.props.approval) return currentText().t("chat.activity.waitingForApproval");
    if (deps.props.browserTakeover) return currentText().t("chat.activity.waitingForBrowser");
    const hold = heldByOwnChannelWork();
    if (hold) return currentText().t("chat.activity.workingIn", { channel: hold.channelName });
    if (reviewingUnnamedStep()) return null;
    const progress = deps.props.activityDetail?.trim();
    const commentary = latestActiveCommentary();
    return (
      (commentary ? currentText().sourceText(commentary) : null) ??
      (progress ? currentText().sourceText(progress) : null)
    );
  });
  const activeStepActivity = createMemo((): AgentStepActivity | null => {
    if (deps.props.prompt || deps.props.approval || deps.props.browserTakeover || heldByOwnChannelWork()) return null;
    return agentStepActivity(deps.props.activityKind);
  });
  const agentActivity = createMemo<"Working" | null>(() => (activeActivityId() ? "Working" : null));
  const runningTurnRuntime = createMemo<TurnRuntime | null>(() => {
    const agent = deps.props.agent;
    if (!agent) return null;
    const key = agentConversationKey(deps.props.server?.id ?? "local", agent.id);
    const turnId = deps.props.activeTurnId;
    if (!turnId) {
      deps.turnRuntimes.delete(key);
      return null;
    }
    const known = deps.turnRuntimes.get(key);
    if (known?.turnId === turnId) return known;
    const runtime = untrack(() => ({
      turnId,
      provider: agent.provider,
      model: agent.model,
      reasoningEffort: agent.reasoningEffort,
      providerAccountId: agent.providerAccountId,
    }));
    deps.turnRuntimes.set(key, runtime);
    return runtime;
  });
  const activityLabel = createMemo<AgentActivityLabel | null>(() => {
    const agentId = deps.props.agent?.id;
    const activityId = activeActivityId();
    if (!agentId || !activityId) return null;
    const previous = deps.agentActivityLabels.get(agentId);
    if (previous?.activityId === activityId) return previous.label;
    const label: AgentActivityLabel =
      !deps.props.channel && deps.props.responseStyle === "natural"
        ? "Thinking it through…"
        : nextAgentActivityLabel(previous?.label);
    deps.agentActivityLabels.set(agentId, { activityId, label });
    return label;
  });
  let agentActivityShowTimer: number | undefined;
  let agentActivityExitDelayTimer: number | undefined;
  let agentActivityExitTimer: number | undefined;
  const clearAgentActivityShowTimer = () => {
    if (agentActivityShowTimer === undefined) return;
    window.clearTimeout(agentActivityShowTimer);
    agentActivityShowTimer = undefined;
  };
  const clearAgentActivityExitTimer = () => {
    if (agentActivityExitTimer === undefined) return;
    window.clearTimeout(agentActivityExitTimer);
    agentActivityExitTimer = undefined;
  };
  const clearAgentActivityExitDelayTimer = () => {
    if (agentActivityExitDelayTimer === undefined) return;
    window.clearTimeout(agentActivityExitDelayTimer);
    agentActivityExitDelayTimer = undefined;
  };
  const chat = createMemo(() => agentConversationKey(deps.props.server?.id ?? "local", deps.props.agent?.id ?? ""));
  const waitsForUser = createMemo(() =>
    Boolean(deps.props.prompt || deps.props.approval || deps.props.browserTakeover),
  );
  let openChat: string | undefined;
  createEffect(
    () => ({
      activityId: activeActivityId(),
      agent: deps.props.agent,
      chat: chat(),
      label: activityLabel(),
      waitsForUser: waitsForUser(),
    }),
    ({ activityId, agent, chat, label, waitsForUser }) => {
      clearAgentActivityShowTimer();
      clearAgentActivityExitDelayTimer();
      clearAgentActivityExitTimer();
      const opened = chat !== openChat;
      openChat = chat;
      if (opened) setAgentActivitySpaceReserved(Boolean(activityId && label));
      if (activityId && label) {
        const current = untrack(renderedAgentActivity);
        const nextActivity = {
          activityId,
          agent,
          detail: untrack(activeActivityDetail),
          since: current?.activityId === activityId ? current.since : Date.now(),
          phase: "active" as const,
          label,
        };
        if (current?.agent?.id === agent?.id || opened || waitsForUser) {
          setAgentActivitySpaceReserved(true);
          setRenderedAgentActivity(nextActivity);
          return;
        }
        const showDelay = agentActivityShowDelay();
        agentActivityShowTimer = window.setTimeout(() => {
          agentActivityShowTimer = undefined;
          if (untrack(activeActivityId) === activityId) {
            setAgentActivitySpaceReserved(true);
            setRenderedAgentActivity({ ...nextActivity, detail: untrack(activeActivityDetail) });
          }
        }, showDelay);
        return;
      }

      const current = untrack(renderedAgentActivity);
      if (!current) return;
      if (current.agent?.id !== agent?.id) {
        setRenderedAgentActivity(null);
        return;
      }

      const exitActivityId = current.activityId;
      const beginExit = () => {
        agentActivityExitDelayTimer = undefined;
        if (untrack(activeActivityId)) return;
        setRenderedAgentActivity((latest) =>
          latest?.activityId === exitActivityId ? { ...latest, phase: "exiting" } : latest,
        );
        const exitDuration = agentActivityExitDuration();
        agentActivityExitTimer = window.setTimeout(() => {
          agentActivityExitTimer = undefined;
          setRenderedAgentActivity((latest) =>
            latest?.activityId === exitActivityId && latest.phase === "exiting" ? null : latest,
          );
        }, exitDuration);
      };
      const exitDelay = agentActivityExitDelay();
      if (exitDelay === 0) beginExit();
      else agentActivityExitDelayTimer = window.setTimeout(beginExit, exitDelay);
    },
  );

  createEffect(
    () => ({ activityId: activeActivityId(), detail: activeActivityDetail() }),
    ({ activityId, detail }) => {
      if (!activityId) return;
      setRenderedAgentActivity((current) =>
        current?.activityId === activityId && current.detail !== detail
          ? { ...current, detail, since: Date.now() }
          : current,
      );
    },
  );
  const waitsForProvider = createMemo(
    () =>
      Boolean(deps.props.agent && deps.props.activeTurnId) &&
      !deps.props.prompt &&
      !deps.props.approval &&
      !deps.props.browserTakeover,
  );
  const compactionRunning = () => {
    const state = deps.props.contextState;
    const agent = deps.props.agent;
    return state?.compaction?.status === "running" && state.agentId === agent?.id && state.threadId === agent?.threadId;
  };
  const turnUpdate = () => {
    const turnId = deps.props.activeTurnId;
    if (!turnId) return null;
    const parts: unknown[] = [
      turnId,
      deps.props.activityDetail,
      deps.props.turnStepLines?.[turnId]?.at(-1)?.id,
      compactionRunning(),
    ];
    for (let index = deps.props.messages.length - 1; index >= 0; index -= 1) {
      const message = deps.props.messages[index];
      if (message?.author !== "agent") continue;
      if (message.turnId !== turnId) break;
      parts.push(message.id, message.body.length, message.items?.length, message.items?.at(-1)?.length);
      if (message.plan) parts.push(JSON.stringify(message.plan));
      for (const subagent of message.subagents ?? [])
        parts.push(subagent.id, subagent.status, subagent.steps.at(-1)?.id, subagent.steps.at(-1)?.text.length);
    }
    return parts.join("\u0000");
  };
  const [lastTurnUpdateAt, setLastTurnUpdateAt] = createSignal(Date.now());
  createEffect(turnUpdate, () => {
    setLastTurnUpdateAt(Date.now());
  });
  const [clock, setClock] = createSignal(Date.now());
  createEffect(waitsForProvider, (waiting) => {
    if (!waiting) return;
    setLastTurnUpdateAt(Date.now());
    setClock(Date.now());
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  });
  const [offlineSince, setOfflineSince] = createSignal<number | null>(navigator.onLine ? null : Date.now());
  const updateOnline = () => setOfflineSince((since) => (navigator.onLine ? null : (since ?? Date.now())));
  window.addEventListener("online", updateOnline);
  window.addEventListener("offline", updateOnline);
  const providerSilentMinutes = createMemo(() => {
    if (!waitsForProvider() || deps.props.activityRunning || compactionRunning()) return null;
    const minutes = Math.floor((clock() - lastTurnUpdateAt()) / PROVIDER_SILENT_AFTER_MS);
    return minutes >= 1 ? minutes : null;
  });
  const providerOffline = createMemo(() => {
    const since = offlineSince();
    if (!waitsForProvider() || since === null) return false;
    return clock() - Math.max(since, lastTurnUpdateAt()) >= OFFLINE_SILENT_AFTER_MS;
  });
  onCleanup(() => {
    clearAgentActivityShowTimer();
    clearAgentActivityExitDelayTimer();
    clearAgentActivityExitTimer();
    window.removeEventListener("online", updateOnline);
    window.removeEventListener("offline", updateOnline);
  });

  return {
    renderedAgentActivity,
    setRenderedAgentActivity,
    agentActivitySpaceReserved,
    setAgentActivitySpaceReserved,
    streamingAgentMessage,
    activeActivityId,
    activeActivityDetail,
    activeStepActivity,
    thinkingAfterStep,
    activeTurnOutputShown,
    agentActivity,
    activityLabel,
    runningTurnRuntime,
    providerSilentMinutes,
    providerOffline,
  };
}
