import type { ChannelRetryRule } from "@openbot/contracts/ipc";
import { Button } from "@openbot/ui";
import type { AgentMessage, ComposerAgent } from "@openbot/ui/data";
import type { ChannelWorker } from "@openbot/ui/features/channels/ChannelActivityIndicator";
import { ChannelAvatar } from "@openbot/ui/features/channels/ChannelAvatar";
import { type ChannelMessageWait, ChannelMessageWaitList } from "@openbot/ui/features/channels/ChannelMessageWaitList";
import { ChannelStoppedTasks } from "@openbot/ui/features/channels/ChannelStoppedTasks";
import type { AwaitingReplyItem } from "@openbot/ui/features/conversation/AwaitingReplies";
import { createSignal, Show, untrack } from "solid-js";
import { fn } from "storybook/test";
import type { ConversationChannelSource } from "../src/features/conversation/conversation-types";
import { StoryConversation } from "./conversation-story-support";
import { requireFixture, STORY_AGENTS } from "./fixtures";

export const CHANNEL_STORY_CHIEF = requireFixture(STORY_AGENTS[0], "Story agent 0");
export const CHANNEL_STORY_RESEARCH = requireFixture(STORY_AGENTS[1], "Story agent 1");
export const CHANNEL_STORY_SALES = requireFixture(STORY_AGENTS[2], "Story agent 2");

const members = [CHANNEL_STORY_CHIEF, CHANNEL_STORY_RESEARCH, CHANNEL_STORY_SALES].map((agent) => ({
  agentId: agent.id,
}));

function storyCreatedAt(time: string) {
  return `2026-09-01T${time}:00`;
}

export function channelStoryAgentMessage(
  id: string,
  agentId: string,
  body: string,
  time: string,
  streaming = false,
): AgentMessage {
  return {
    id,
    author: "agent",
    senderAgentId: agentId,
    body,
    time,
    createdAt: storyCreatedAt(time),
    streaming,
    kind: "text",
  };
}

export function channelStoryMemberMessage(
  id: string,
  body: string,
  time: string,
  memberId = "member-self",
): AgentMessage {
  return {
    id,
    author: "you",
    senderMember: { id: memberId, name: memberId === "member-self" ? "You" : "Avery" },
    body,
    time,
    createdAt: storyCreatedAt(time),
    kind: "text",
  };
}

export const CHANNEL_STORY_MESSAGES: AgentMessage[] = [
  channelStoryAgentMessage(
    "m1",
    CHANNEL_STORY_CHIEF.id,
    "I read the brief. I will split it into three tasks.",
    "11:12",
  ),
  channelStoryAgentMessage(
    "m2",
    CHANNEL_STORY_CHIEF.id,
    "Sales Outbound takes the first, I take the other two.",
    "11:13",
  ),
  channelStoryMemberMessage("m3", "Good. Start with the numbers.", "12:59"),
  channelStoryAgentMessage(
    "m4",
    CHANNEL_STORY_SALES.id,
    "Last quarter closed 12% over plan. The detail is in the sheet.",
    "13:04",
  ),
  channelStoryMemberMessage("m5", "Can you add the regional split?", "13:05", "member-avery"),
  channelStoryAgentMessage("m6", CHANNEL_STORY_RESEARCH.id, "I am checking the source of the 12%…", "13:05", true),
];

export interface ChannelStoryProps {
  name?: string;
  messages?: AgentMessage[];
  workers?: ChannelWorker[];
  awaiting?: AwaitingReplyItem[];
  stopped?: { id: string; ownerAgentId: string; instruction: string; error: string; runAgentIds?: string[] }[];
  archived?: boolean;
  scheduled?: boolean;
  activeTurnId?: string | null;
  unreadCount?: number;
  firstUnreadMessageId?: string | null;
  messageWaits?: {
    messageId: string;
    agents: readonly ComposerAgent[];
    waits: ChannelMessageWait[];
    working: string[];
  };
}

export function StoryChannelConversation(props: ChannelStoryProps) {
  const name = () => props.name ?? "Project room";
  const agentName = (id: string | null) => STORY_AGENTS.find((agent) => agent.id === id)?.name ?? "Unassigned";
  const source: ConversationChannelSource = {
    id: "story-channel",
    name,
    readOnly: () => props.archived === true,
    author: (message) => {
      const agent = STORY_AGENTS.find((candidate) => candidate.id === message.senderAgentId);
      return { kind: "agent", name: agent?.name ?? "Former member", agent, avatarSeed: message.senderAgentId };
    },
    ownMessage: (message) => message.author === "you",
    workers: () => props.workers ?? [],
    memberThreadIds: () => new Set(),
    memberAgentIds: () => new Set(),
    browserOwner: () => null,
    workingTurns: () => [],
    interactionAgentName: () => undefined,
    awaitingReplies: () => props.awaiting ?? [],
    replyView: () => ({ messages: [], tasks: [] }),
    voiceAgent: () => CHANNEL_STORY_CHIEF,
    HeaderTitle: () => (
      <Button variant="ghost" size="sm" class="conversation-title channel-title no-drag" aria-label="Channel settings">
        <ChannelAvatar members={members} agents={STORY_AGENTS} />
        <span class="channel-header-copy">
          <h1 class="conversation-title-heading">{name()}</h1>
          <span class="channel-header-title">Quarterly launch</span>
        </span>
      </Button>
    ),
    SettingsPane: () => null,
    MessageStatus: (status) => (
      <Show when={props.messageWaits?.messageId === status.messageId ? props.messageWaits : undefined}>
        {(shown) => (
          <ChannelMessageWaitList
            waits={shown().waits}
            agents={shown().agents}
            working={shown().working}
            onReassign={fn()}
          />
        )}
      </Show>
    ),
    AboveComposer: () => {
      const [rule, setRule] = createSignal<ChannelRetryRule>(untrack(() => props.scheduled) ? "backup" : "wait");
      const [resolved, setResolved] = createSignal<string[]>([]);
      const [paused, setPaused] = createSignal(false);
      const resolve = async (id: string) => {
        setResolved((ids) => [...ids, id]);
        return true;
      };
      const pending = {
        id: "retrying",
        ownerAgentId: CHANNEL_STORY_RESEARCH.id,
        instruction: "Check the images for the launch post",
        revision: 1,
        error: null,
        retry: { attempt: 1, limit: 3, at: Date.now() + 60000 },
      };
      const scheduled = () => (props.scheduled && !paused() && !resolved().includes(pending.id) ? [pending] : []);
      const tasks = () =>
        [
          ...(props.stopped ?? []),
          ...(paused() ? [{ ...pending, error: "The channel task stopped.", retry: undefined }] : []),
        ]
          .filter((task) => !resolved().includes(task.id))
          .map((task) => ({ ...task, revision: 1 }));
      return (
        <ChannelStoppedTasks
          tasks={tasks()}
          agents={STORY_AGENTS}
          scheduled={scheduled()}
          activity={[...tasks(), ...scheduled()]}
          settings={{
            rule: rule(),
            hasLead: true,
            onRule: async (value) => {
              setRule(value);
              if (value === "wait" && scheduled().length) setPaused(true);
              return true;
            },
          }}
          pending={false}
          members={members}
          name={agentName}
          onResume={resolve}
          onCancel={resolve}
          onRetry={async (id, _revision, type) => {
            if (type === "retry-now") return resolve(id);
            setPaused(true);
            return true;
          }}
        />
      );
    },
    EmptyState: () => (
      <div class="channel-empty">
        <ChannelAvatar members={members} agents={STORY_AGENTS} />
        <h2>{name()}</h2>
        <p class="channel-empty-title">Quarterly launch</p>
        <p>Plan the launch post and check every number before it goes out.</p>
      </div>
    ),
  };
  return (
    <StoryConversation
      channel={source}
      agent={undefined}
      modelOptions={[]}
      mentionAgents={STORY_AGENTS.slice(0, 3)}
      messages={props.messages ?? CHANNEL_STORY_MESSAGES}
      activeTurnId={props.activeTurnId ?? null}
      unreadCount={props.unreadCount ?? 0}
      firstUnreadMessageId={props.firstUnreadMessageId ?? null}
    />
  );
}
