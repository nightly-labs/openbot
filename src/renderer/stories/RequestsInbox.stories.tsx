import type { AgentApproval, AgentPromptQuestion } from "@openbot/contracts/ipc";
import { QuestionPromptBubble } from "@openbot/ui/components/QuestionPromptBubble";
import { ApprovalCard } from "@openbot/ui/features/conversation/ConversationPrompts";
import { RequestsInbox } from "@openbot/ui/features/conversation/requests/RequestsInbox";
import type { JSX } from "@solidjs/web";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";

const question: AgentPromptQuestion[] = [
  {
    id: "region",
    header: "Launch",
    question: "Which region should we launch in first?",
    isSecret: false,
    options: [
      { label: "Europe", description: "Start with the EU store and the German site." },
      { label: "North America", description: "Start with the US and Canada." },
      { label: "Both at once", description: "Open both stores on the same day." },
    ],
  },
];

const approval: AgentApproval = {
  requestId: "approval-inbox-story",
  agentId: "agent-story",
  threadId: "thread-story",
  turnId: "turn-story",
  kind: "command",
  command: "rm -r drafts/pricing-old",
  cwd: "~/OpenBot/Agents/agent-story/project",
  reason: "Remove the old pricing drafts.",
  grantRoot: null,
  permissions: null,
};

function QuestionRequest() {
  return <QuestionPromptBubble questions={question} onSubmit={fn(async () => false)} onOpenLink={fn()} />;
}

function ApprovalRequest() {
  return <ApprovalCard approval={approval} onApprove={fn(async () => false)} onReject={fn(async () => false)} />;
}

function InboxStage(props: { agentName?: string; children?: JSX.Element }) {
  return (
    <main class="foundation-story">
      <div class="composer-wrap">
        <div class="composer-stack">
          <RequestsInbox agentName={props.agentName}>{props.children}</RequestsInbox>
        </div>
      </div>
    </main>
  );
}

const meta = {
  title: "Conversation/Requests inbox",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const OneQuestion: Story = {
  render: () => (
    <InboxStage agentName="Research">
      <div class="requests-inbox-item">
        <QuestionRequest />
      </div>
    </InboxStage>
  ),
};

export const OneApproval: Story = {
  render: () => (
    <InboxStage agentName="Research">
      <div class="requests-inbox-item">
        <ApprovalRequest />
      </div>
    </InboxStage>
  ),
};

export const QuestionAndApproval: Story = {
  render: () => (
    <InboxStage agentName="Research">
      <div class="requests-inbox-item">
        <QuestionRequest />
      </div>
      <div class="requests-inbox-item">
        <ApprovalRequest />
      </div>
    </InboxStage>
  ),
};

export const Channel: Story = {
  render: () => (
    <InboxStage>
      <div class="requests-inbox-item">
        <ApprovalRequest />
      </div>
    </InboxStage>
  ),
};

export const Empty: Story = {
  render: () => (
    <InboxStage agentName="Research">
      <div class="requests-inbox-item" />
    </InboxStage>
  ),
};
