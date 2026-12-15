import type { AgentProviderRef } from "@openbot/contracts/agent-providers";
import type { ConversationMessage, QueueDelivery } from "@openbot/contracts/ipc";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useCarPlayConnected } from "@/features/car-play/car-play-native";
import { useChannel } from "@/features/channels/components/use-channels";
import { channelRecipient } from "@/features/channels/model/channel-draft";
import { useGptLiveConversation } from "@/features/chat/components/use-gpt-live-conversation";
import {
  type LiveChannel,
  type LiveConversation,
  useLiveConversation,
} from "@/features/chat/components/use-live-conversation";
import { useOutbox } from "@/features/chat/context/outbox-context";
import { type OutboxMessage, type OutboxTarget, outboxTargetKey } from "@/features/chat/model/outbox";
import {
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { useAppForeground } from "@/shared/lib/use-app-foreground";
import { replyVoiceReady } from "../model/reply-voice";
import { showReplyVoiceMissing } from "../model/reply-voice-missing";
import {
  beginVoiceCall,
  closeVoiceCall,
  markGptLiveMissing,
  publishVoiceCall,
  publishVoiceCallDisplay,
  useVoiceCall,
  type VoiceCallDisplay,
  type VoiceCallRequest,
  type VoiceCallSpeaker,
  voiceCallRunsInBackground,
} from "../model/voice-call";
import { useVoiceSettings } from "../model/voice-settings";

const START_WAIT_MS = 4_000;
const NO_MESSAGES: readonly ConversationMessage[] = [];
const NO_DELIVERIES: readonly Pick<QueueDelivery, "messageId" | "turnId">[] = [];

type CallConversation = { messages: readonly ConversationMessage[]; activeTurnId: string | null };

interface CallSource {
  conversation: CallConversation | null;
  channel: LiveChannel | null;
  deliveries: readonly Pick<QueueDelivery, "messageId" | "turnId">[];
  provider: AgentProviderRef | undefined;
  send: (text: string) => OutboxMessage | null;
  display: VoiceCallDisplay;
}

export function VoiceCallSession({ request }: { request: VoiceCallRequest }) {
  return request.target.kind === "agent" ? (
    <AgentVoiceCall request={request} />
  ) : (
    <ChannelVoiceCall request={request} />
  );
}

function speakerOf(agent: MobileAgent | undefined): VoiceCallSpeaker | null {
  if (!agent) return null;
  return {
    id: agent.id,
    serverId: agent.serverId,
    seed: agent.avatarSeed,
    hue: agent.avatarHue ?? null,
    color: agent.avatarColor ?? null,
    avatarUrl: agent.avatarUrl ?? null,
  };
}

function useServerOnline(serverId: string): boolean {
  return useMobileWorkspaceSelector((current) => showsOnline(current.servers.find((server) => server.id === serverId)));
}

function useSendToOutbox(target: (text: string) => OutboxTarget) {
  const { store } = useOutbox();
  const targetRef = useRef(target);
  targetRef.current = target;
  return useCallback(
    (text: string) => store.add(targetRef.current(text), { text, replyToMessageId: null, files: [], spoken: true }),
    [store],
  );
}

function AgentVoiceCall({ request }: { request: VoiceCallRequest }) {
  const { serverId, id: agentId } = request.target;
  const workspace = useMobileWorkspaceReader();
  const conversationStore = useMobileWorkspaceSelector((current) => current.conversationStore);
  const agent = useMobileWorkspaceSelector((current) =>
    current.agents.find((item) => item.id === agentId && item.serverId === serverId),
  );
  const online = useServerOnline(serverId);
  useEffect(
    () => workspace().syncCollections.conversationLogs.retain(serverId, agentId),
    [workspace, serverId, agentId],
  );
  useEffect(() => workspace().syncCollections.queue.retain(serverId, agentId), [workspace, serverId, agentId]);
  const subscribe = useCallback(
    (notify: () => void) => conversationStore.subscribe(agentId, notify),
    [conversationStore, agentId],
  );
  const snapshot = useCallback(() => conversationStore.get(agentId), [conversationStore, agentId]);
  const stored = useSyncExternalStore(subscribe, snapshot);
  const messages = stored?.messages ?? NO_MESSAGES;
  const activeTurnId = stored?.activeTurnId ?? null;
  const conversation = useMemo(() => ({ messages, activeTurnId }), [messages, activeTurnId]);
  const queue = useQuery({
    queryKey: queryKeys.chatQueue(serverId, agentId),
    queryFn: () => workspace().loadQueue(agentId, serverId),
    enabled: online,
    retry: false,
  });
  const send = useSendToOutbox(() => ({ kind: "agent", serverId, agentId }));
  const speaker = useMemo(() => speakerOf(agent), [agent]);
  const name = agent?.name ?? "";
  const agentIds = useMemo(() => [agentId], [agentId]);
  const threadId = stored?.threadId ?? null;
  const threadIds = useMemo(() => (threadId ? [threadId] : []), [threadId]);
  const display = useMemo(() => ({ name, speaker, agentIds, threadIds }), [name, speaker, agentIds, threadIds]);
  return (
    <VoiceCallRunner
      request={request}
      online={online}
      source={{
        conversation,
        channel: null,
        deliveries: queue.data?.deliveries ?? NO_DELIVERIES,
        provider: agent?.provider,
        send,
        display,
      }}
    />
  );
}

function ChannelVoiceCall({ request }: { request: VoiceCallRequest }) {
  const { serverId, id: channelId } = request.target;
  const state = useChannel(serverId, channelId);
  const channel = state.summary ?? state.page?.channel;
  const online = useServerOnline(serverId);
  const members = channel?.members;
  const membersRef = useRef(members);
  membersRef.current = members;
  const send = useSendToOutbox((text) => ({
    kind: "channel",
    serverId,
    channelId,
    recipientAgentId: channelRecipient(text, membersRef.current ?? []),
  }));
  const messages = state.page?.messages;
  const tasks = state.page?.tasks;
  const leadAgentId = channel?.leadAgentId ?? null;
  const liveChannel = useMemo(
    () => ({ messages: messages ?? [], tasks: tasks ?? [], leadAgentId }),
    [messages, tasks, leadAgentId],
  );
  const speakerId = useVoiceCall((current) => (current.request?.id === request.id ? current.live?.speakerId : null));
  const shownAgentId = speakerId ?? leadAgentId ?? members?.[0]?.agentId ?? null;
  const agent = useMobileWorkspaceSelector((current) =>
    shownAgentId ? current.agents.find((item) => item.id === shownAgentId && item.serverId === serverId) : undefined,
  );
  const speaker = useMemo(() => speakerOf(agent), [agent]);
  const name = channel?.name ?? "";
  const memberKey = members?.map((member) => member.agentId).join("\n") ?? "";
  const agentIds = useMemo(() => (memberKey ? memberKey.split("\n") : []), [memberKey]);
  const threadKey = state.summary?.threads?.map((thread) => thread.threadId).join("\n") ?? "";
  const threadIds = useMemo(() => (threadKey ? threadKey.split("\n") : []), [threadKey]);
  const display = useMemo(() => ({ name, speaker, agentIds, threadIds }), [name, speaker, agentIds, threadIds]);
  return (
    <VoiceCallRunner
      request={request}
      online={online}
      source={{
        conversation: null,
        channel: liveChannel,
        deliveries: NO_DELIVERIES,
        provider: undefined,
        send,
        display,
      }}
    />
  );
}

interface RunnerProps {
  request: VoiceCallRequest;
  online: boolean;
  source: CallSource;
}

function VoiceCallRunner(props: RunnerProps) {
  return props.request.mode === "gpt" && props.request.target.kind === "agent" ? (
    <GptVoiceCall {...props} />
  ) : (
    <PhoneVoiceCall {...props} />
  );
}

function useCallOutbox(key: string): readonly OutboxMessage[] {
  const { snapshot } = useOutbox();
  return useMemo(
    () =>
      snapshot.messages.filter(
        (message) => outboxTargetKey(message.target) === key && !snapshot.editing.has(message.clientMessageId),
      ),
    [snapshot.messages, snapshot.editing, key],
  );
}

function useCallForeground(): boolean {
  const car = useCarPlayConnected();
  return useAppForeground() || voiceCallRunsInBackground || car;
}

function useShownHere(key: string): boolean {
  return useVoiceCall((state) => state.shown.includes(key));
}

function GptVoiceCall({ request, online, source }: RunnerProps) {
  const workspace = useMobileWorkspaceReader();
  const foreground = useCallForeground();
  const shown = useShownHere(request.key);
  const voice = useVoiceSettings((state) => state.gptLiveVoice);
  const { serverId, id: agentId } = request.target;
  const live = useGptLiveConversation({
    active: true,
    enabled: true,
    online,
    focused: true,
    foreground,
    endsOnBack: shown,
    agentId,
    voice,
    serverId,
    startSession: (input) => workspace().startLiveVoice(input, serverId),
    stopSession: (sessionId) => workspace().stopLiveVoice(sessionId, serverId),
    onPhoneVoice: () => {
      markGptLiveMissing(serverId);
      if (replyVoiceReady()) beginVoiceCall(request.target, "phone");
      else showReplyVoiceMissing();
    },
  });
  useCallLifecycle(request, live, source.display);
  return null;
}

function PhoneVoiceCall({ request, online, source }: RunnerProps) {
  const workspace = useMobileWorkspaceReader();
  const { kind, id, serverId } = request.target;
  useEffect(() => {
    if (online && kind === "agent" && source.provider === "codex")
      void workspace()
        .prepareVoiceAgent(id, serverId)
        .catch(() => undefined);
  }, [workspace, online, kind, id, serverId, source.provider]);
  const foreground = useCallForeground();
  const car = useCarPlayConnected();
  const shown = useShownHere(request.key);
  const outboxMessages = useCallOutbox(request.key);
  const live = useLiveConversation({
    enabled: true,
    online,
    focused: true,
    foreground,
    background: voiceCallRunsInBackground || car,
    endsOnBack: shown,
    conversation: source.conversation,
    provider: source.provider,
    channel: source.channel,
    deliveries: source.deliveries,
    outboxMessages,
    send: source.send,
  });
  useCallLifecycle(request, live, source.display);
  return null;
}

function useCallLifecycle(request: VoiceCallRequest, live: LiveConversation, display: VoiceCallDisplay): void {
  const started = useRef(false);
  const opened = useRef(false);
  useEffect(() => {
    publishVoiceCall(request.id, live);
  });
  useEffect(() => {
    publishVoiceCallDisplay(request.id, display);
  }, [request.id, display]);
  const { available, start, open } = live;
  useEffect(() => {
    if (started.current || !available) return;
    started.current = true;
    start();
  }, [available, start]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!opened.current) closeVoiceCall(request.id);
    }, START_WAIT_MS);
    return () => clearTimeout(timer);
  }, [request.id]);
  useEffect(() => {
    if (open) opened.current = true;
    else if (opened.current) closeVoiceCall(request.id);
  }, [open, request.id]);
}
