import type { AgentMessage, AgentMessageMarkerModel, AgentProfile, RoutineRunMarkerModel } from "@openbot/ui/data";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { StoryConversation } from "./conversation-story-support";
import { requireFixture, STORY_AGENTS } from "./fixtures";

const meta = {
  title: "Conversation/Activity group",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const CHIEF = requireFixture(STORY_AGENTS[0], "Chief agent");
const RESEARCH = requireFixture(STORY_AGENTS[1], "Research agent");
const SALES = requireFixture(STORY_AGENTS[2], "Sales agent");

function extraAgent(id: string, name: string, hue: AgentProfile["avatarHue"]): AgentProfile {
  return { ...RESEARCH, id, name, title: name, avatarSeed: id, avatarHue: hue, threadId: `thread-${id}` };
}

const ACTIVITY_AGENTS: AgentProfile[] = [
  CHIEF,
  RESEARCH,
  SALES,
  extraAgent("support", "Support Desk", 30),
  extraAgent("finance", "Finance", 150),
  extraAgent("design", "Design Review", 320),
];

const ROUTINES = {
  inbox: { id: "routine-inbox", name: "Inbox sweep" },
  invoice: { id: "routine-invoice", name: "Invoice watch" },
  midday: { id: "routine-midday", name: "Midday scan" },
} as const;

type RoutineKey = keyof typeof ROUTINES;

function at(time: string): string {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

function runMessage(routine: RoutineKey, time: string, status: RoutineRunMarkerModel["status"]): AgentMessage {
  const { id, name } = ROUTINES[routine];
  const runId = `${routine}-${time}`;
  return {
    id: `run-${runId}`,
    author: "agent",
    body: "",
    time,
    kind: "action-marker",
    actionMarker: {
      kind: "routine-run",
      sourceAgentId: CHIEF.id,
      routineId: id,
      runId,
      routineName: name,
      status,
      timestamp: at(time),
    },
  };
}

function exchangeMessage(direction: "outgoing" | "incoming", agentId: string, time: string): AgentMessage {
  const messageId = `exchange-${direction}-${agentId}-${time}`;
  const marker: AgentMessageMarkerModel = {
    kind: "agent-message",
    direction,
    sourceAgentId: direction === "outgoing" ? CHIEF.id : agentId,
    targetDeliveries: [{ agentId: direction === "outgoing" ? agentId : CHIEF.id, status: "completed" }],
    status: "completed",
    timestamp: at(time),
    messageId,
    replyToMessageId: null,
    expectsReply: direction === "outgoing",
  };
  return {
    id: messageId,
    author: "agent",
    body: "",
    time,
    kind: "exchange",
    exchange: {
      direction,
      messageId,
      senderAgentId: marker.sourceAgentId,
      recipientAgentIds: marker.targetDeliveries.map((delivery) => delivery.agentId),
      replyToMessageId: null,
      deliveries: [],
    },
    actionMarker: marker,
  };
}

const ask = (agentId: string, sent: string, answered: string) => [
  exchangeMessage("outgoing", agentId, sent),
  exchangeMessage("incoming", agentId, answered),
];

function activityMessages(failedRun: boolean): AgentMessage[] {
  return [
    runMessage("inbox", "09:00", "succeeded"),
    runMessage("inbox", "09:30", "succeeded"),
    ...ask(RESEARCH.id, "09:41", "09:44"),
    runMessage("invoice", "10:00", "succeeded"),
    runMessage("inbox", "10:00", "succeeded"),
    ...ask(SALES.id, "10:05", "10:12"),
    ...ask("support", "10:20", "10:26"),
    runMessage("inbox", "10:30", failedRun ? "failed" : "succeeded"),
    runMessage("invoice", "11:00", "succeeded"),
    ...ask("finance", "11:02", "11:09"),
    ...ask("finance", "11:15", "11:21"),
    runMessage("inbox", "11:30", "succeeded"),
    ...ask("design", "11:40", "11:52"),
    runMessage("invoice", "12:00", "succeeded"),
    ...ask(RESEARCH.id, "12:04", "12:08"),
    runMessage("midday", "12:15", "succeeded"),
    ...ask("support", "12:20", "12:24"),
    runMessage("inbox", "12:30", "succeeded"),
    ...ask(SALES.id, "12:41", "12:47"),
    ...ask("finance", "12:52", "12:58"),
    runMessage("invoice", "13:00", "succeeded"),
  ];
}

function conversationMessages(activity: AgentMessage[]): AgentMessage[] {
  return [
    {
      id: "user-start",
      author: "you",
      body: "Run the day as usual. Tell me only what needs me.",
      time: "08:58",
      kind: "text",
    },
    {
      id: "agent-brief",
      author: "agent",
      body: "Morning brief: 3 invoices are due this week. The largest is Northwind Freight at $70,584.50, listed as due in today's reminder.",
      time: "08:59",
      kind: "text",
    },
    ...activity,
    {
      id: "agent-midday",
      author: "agent",
      body: "Midday scan: 1 handbook gap, 0 brain updates sent for your OK.\nThe handbook still forbids asking for an order number even when every lookup fails.",
      time: "13:02",
      kind: "text",
    },
  ];
}

const AVAILABLE_ROUTINE_IDS = Object.values(ROUTINES).map((routine) => routine.id);

function ActivityConversation(props: { failedRun: boolean }) {
  return (
    <StoryConversation
      agents={ACTIVITY_AGENTS}
      messages={conversationMessages(activityMessages(props.failedRun))}
      availableRoutineIds={AVAILABLE_ROUTINE_IDS}
    />
  );
}

export const Folded: Story = { render: () => <ActivityConversation failedRun={false} /> };

export const FailedRun: Story = { render: () => <ActivityConversation failedRun /> };
