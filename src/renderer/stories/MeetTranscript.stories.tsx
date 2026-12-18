import { sourceText } from "@openbot/i18n/source";
import type { AgentMessage, MeetTranscriptModel } from "@openbot/ui/data";
import { MeetTranscriptPanel } from "@openbot/ui/features/conversation/MeetTranscript";
import { createMemo } from "solid-js";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { groupMeetTranscripts } from "../src/features/conversation/agent-message-timeline";
import { StoryConversation } from "./conversation-story-support";

type Phase = MeetTranscriptModel["phase"];
const meetings = [
  { time: "13:36", count: 2, phase: "ended", speaker: "Sam", last: "Let's switch to the new link." },
  {
    time: "13:38",
    count: 76,
    phase: "failed",
    speaker: "Jules",
    last: "I'll send the revised schedule after this call.",
  },
  { time: "14:03", count: 97, phase: "ended", speaker: "Maya", last: "We agreed to launch on Friday." },
  { time: "14:21", count: 9, phase: "live", speaker: "Alex", last: "Can we send the release notes by Thursday?" },
] as const;
type Meeting = { time: string; phase: Phase; count: number; speaker: string; last: string; thinking?: boolean };
const discussion = [
  ["Maya", "The build is ready for review."],
  ["Alex", "Is the new sign-in flow in this build?"],
  ["Jules", "Yes. It is also in the test release."],
  ["Sam", "I tried it on a second device."],
  ["Maya", "Did you get the verification code?"],
  ["Sam", "Yes, within a few seconds."],
  ["Chief", "Sam received the code within a few seconds."],
  ["Maya", "Let's confirm the release date today."],
] as const;
function callMessages(meeting: Meeting): AgentMessage[] {
  const { time, phase, count } = meeting;
  const id = `call-${time.replace(":", "")}`;
  const start = new Date(`2026-12-15T${time}:00`);
  const lines = Array.from({ length: count }, (_, index): AgentMessage => {
    const [speaker, text] =
      index === count - 1 ? [meeting.speaker, meeting.last] : (discussion[index % discussion.length] ?? discussion[0]);
    return {
      id: `${id}-${index}`,
      time,
      author: "agent",
      itemType: index === 6 ? "call-status" : "call-transcript-speaker",
      body: index === 6 ? sourceText("status.agent.meetPosted", { text }) : `${speaker}\n${text}`,
      createdAt: new Date(start.getTime() + index * 8200).toISOString(),
    };
  });
  const status = (key: string, body: string): AgentMessage => ({
    id: key,
    author: "agent",
    time,
    createdAt: start.toISOString(),
    body,
    itemType: "call-status",
  });
  const messages = [status(id, sourceText("status.agent.meetJoining", { guest }))];
  if (phase === "joining") {
    messages.push(
      status(`${id}-camera`, sourceText("status.agent.meetStepCamera")),
      status(`${id}-open`, sourceText("status.agent.meetStepOpen")),
      status(`${id}-admit`, sourceText("status.agent.meetStepAdmit", { guest })),
    );
    return messages;
  }
  if (phase !== "failed" || count) messages.push(status(`${id}-live`, sourceText("status.agent.meetJoined")));
  messages.push(...lines);
  if (meeting.thinking) messages.push(status(`${id}-thinking`, sourceText("status.agent.meetThinking")));
  if (phase === "failed")
    messages.push(status(`${id}-failed`, sourceText(count ? "status.agent.meetFailed" : "status.agent.meetDeclined")));
  if (phase === "ended") messages.push(status(`${id}-ended`, sourceText("status.agent.meetEnded")));
  if (phase === "leaving") messages.push(status(`${id}-leaving`, sourceText("status.agent.meetLeaving")));
  return messages;
}

const guest = "Chief";
const states = {
  Live: { phase: "live", count: 9 },
  Thinking: { phase: "live", count: 9, thinking: true },
  Joining: { phase: "joining", count: 0 },
  Leaving: { phase: "leaving", count: 9 },
  Empty: { phase: "ended", count: 0 },
  Ended: { phase: "ended", count: 9 },
  Interrupted: { phase: "failed", count: 9 },
  "Not admitted": { phase: "failed", count: 0 },
} as const;

interface Options {
  state: keyof typeof states;
  narrow: boolean;
}

function MeetConversation(props: Options) {
  const messages = createMemo(() =>
    [...meetings.slice(0, 3), { ...meetings[3], ...states[props.state] }].flatMap(callMessages),
  );
  return (
    <div style={{ height: "100vh", width: props.narrow ? "380px" : "100%" }}>
      <StoryConversation meetEnabled messages={messages()} firstUnreadMessageId="call-1421" unreadCount={1} />
    </div>
  );
}

const meta = {
  title: "Conversation/Meet transcript",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
  args: { state: "Live", narrow: false },
  argTypes: {
    state: { control: "select", options: Object.keys(states) },
    narrow: { control: "boolean" },
  },
  render: (args) => <MeetConversation {...args} />,
} satisfies Meta<Options>;
export default meta;
type Story = StoryObj<Options>;

export const Live: Story = {};
export const Thinking: Story = { args: { state: "Thinking" } };
export const Joining: Story = { args: { state: "Joining" } };
export const NarrowChat: Story = { args: { narrow: true } };
export const Controls: Story = {
  render: () => (
    <div style={{ display: "flex", height: "100vh" }}>
      {[states.Joining, states.Thinking, states.Ended].map((state) => {
        const messages = callMessages({ ...meetings[3], ...state });
        const call = groupMeetTranscripts(messages)[0]?.meetTranscript;
        return (
          <div style={{ position: "relative", flex: "1", "--browser-panel-width": "100%" }}>
            <MeetTranscriptPanel
              call={call}
              loading={false}
              failed={false}
              retry={fn()}
              onControl={fn()}
              resizer={null}
            />
          </div>
        );
      })}
    </div>
  ),
};

export const WorkThread: Story = {
  render: () => {
    const messages = callMessages({ ...meetings[3], ...states.Live });
    const call = groupMeetTranscripts(messages)[0]?.meetTranscript;
    if (!call) return null;
    return (
      <div style={{ position: "relative", height: "100vh", "--browser-panel-width": "100%" }}>
        <MeetTranscriptPanel
          call={{
            ...call,
            taskId: "meeting-work",
            interrupted: [{ id: "interrupted", text: "Check the latest launch plan." }],
            progress: sourceText("status.agent.meetResearching"),
          }}
          loading={false}
          failed={false}
          retry={fn()}
          onControl={fn()}
          canRetry
          onOpenThread={fn()}
          resizer={null}
        />
      </div>
    );
  },
};
