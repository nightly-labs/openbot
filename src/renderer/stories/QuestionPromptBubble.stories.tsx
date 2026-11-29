import type { AgentPromptQuestion } from "@openbot/contracts/ipc";
import { QuestionPromptBubble } from "@openbot/ui/components/QuestionPromptBubble";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { StoryConversation } from "./conversation-story-support";

const singleQuestion: AgentPromptQuestion[] = [
  {
    id: "reply",
    header: "Message",
    question: "Want me to send that reply?",
    isSecret: false,
    options: [
      { label: "Send that reply", description: "Send the prepared message now." },
      { label: "Hold off", description: "Keep the draft without sending it." },
      { label: "Also message the second seller", description: "Send the same offer to both listings." },
    ],
  },
];

const multipleQuestions: AgentPromptQuestion[] = [
  {
    id: "approach",
    header: "Approach",
    question: "Which auth approach should we use?",
    detail: "Sign-in for the desktop app and the web client.",
    isSecret: false,
    options: [
      { label: "Session cookies", description: "Best fit for the desktop session." },
      { label: "JWT bearer", description: "Useful for clients that manage their own token." },
      { label: "OAuth only", description: "Require an external identity provider." },
    ],
  },
  {
    id: "secrets",
    header: "Secrets",
    question: "Where should local development secrets live?",
    isSecret: false,
    options: [
      { label: "Environment file", description: "Keep secrets in an ignored local file." },
      { label: "Secrets manager", description: "Read secrets from a managed vault." },
      { label: "CI only", description: "Do not provide secrets to local runs." },
    ],
  },
  {
    id: "rollout",
    header: "Rollout",
    question: "How should we release the change?",
    isSecret: false,
    options: [
      { label: "Gradual rollout", description: "Start with a small group and expand." },
      { label: "Full release", description: "Enable the change for everyone at once." },
    ],
  },
];

const customQuestion: AgentPromptQuestion[] = [
  {
    id: "outcome",
    header: "Outcome",
    question: "What result should the agent produce?",
    isSecret: false,
    options: [
      { label: "Implementation plan", description: "Prepare a decision-complete plan." },
      { label: "Working prototype", description: "Build an interactive first version." },
    ],
  },
];

const multiSelectQuestion: AgentPromptQuestion[] = [
  {
    id: "checks",
    header: "Checks",
    question: "Which checks should run before the release?",
    isSecret: false,
    multiSelect: true,
    options: [
      { label: "Unit tests", description: "Run the test files of the changed code." },
      { label: "Type check", description: "Check the types of the changed projects." },
      { label: "Smoke test", description: "Start the app and try the new feature." },
    ],
  },
];

const secretQuestion: AgentPromptQuestion[] = [
  {
    id: "token",
    header: "Private answer",
    question: "Which temporary access token should the agent use?",
    isSecret: true,
    options: null,
  },
];

const mixedDirectionQuestions: AgentPromptQuestion[] = [
  {
    id: "matrix",
    header: "מטריצה",
    question: "האם להגדיר Quantum 225 ו-SD9 במטריצה?",
    detail: "ה-SD9 מחובר ל-Quantum 225 דרך MADI, עם 64 ערוצים.",
    isSecret: false,
    options: [
      { label: "כן, להגדיר את Quantum 225", description: "להעתיק את 32 הערוצים הראשונים ל-SD9." },
      { label: "רק SD9", description: "להשאיר את Quantum 225 בלי שינוי." },
    ],
  },
  {
    id: "outputs",
    header: "Outputs",
    question: "Which outputs should go to the SD9?",
    detail: "The SD9 has 16 outputs.\nלשלוח גם את יציאות ה-AUX ל-SD9?",
    isSecret: false,
    options: [
      { label: "Outputs 1-8", description: "The stage monitor mixes." },
      { label: "יציאות 9-16", description: "המיקסים של האוזניות." },
    ],
  },
  {
    id: "aux",
    header: "AUX",
    question: "`SD9` צריך את יציאות ה-AUX?",
    isSecret: false,
    options: null,
  },
];

const meta = {
  title: "Conversation/QuestionPromptBubble",
  component: QuestionPromptBubble,
  args: {
    questions: singleQuestion,
    onSubmit: fn(async () => false),
    onOpenLink: fn(),
  },
  decorators: [
    (Story, context) =>
      context.parameters.stage === false ? (
        <Story />
      ) : (
        <main class="question-prompt-story-stage">
          <Story />
        </main>
      ),
  ],
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta<typeof QuestionPromptBubble>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InChat: Story = {
  name: "In chat",
  args: { questions: multipleQuestions, onSubmit: fn(async () => true) },
  parameters: { stage: false },
  render: (args) => (
    <StoryConversation
      messages={[
        {
          id: "question-chat-user",
          author: "you",
          body: "Help me choose the safest auth setup for the launch.",
          time: "10:00",
          kind: "text",
        },
        {
          id: "question-chat-agent",
          author: "agent",
          body: "I need a few decisions before I finish the setup.",
          time: "10:01",
          kind: "text",
        },
      ]}
      prompt={{
        type: "prompt",
        requestId: "question-chat",
        agentId: "chief",
        threadId: "thread-chief",
        turnId: "turn-question-chat",
        questions: args.questions,
      }}
      onAnswerPrompt={args.onSubmit}
    />
  ),
};

export const SingleQuestion: Story = {};

export const MultipleQuestions: Story = {
  args: { questions: multipleQuestions },
};

export const AnswersSent: Story = {
  args: { questions: multipleQuestions, onSubmit: fn(async () => true) },
};

export const CustomAnswer: Story = {
  args: { questions: customQuestion },
};

export const MultiSelect: Story = {
  args: { questions: multiSelectQuestion },
};

export const SecretAnswer: Story = {
  args: { questions: secretQuestion },
};

export const Sending: Story = {
  args: { pending: true },
};

export const Empty: Story = {
  args: { questions: [] },
};

export const Narrow: Story = {
  args: { questions: multipleQuestions },
  decorators: [
    (Story) => (
      <div class="question-prompt-story-narrow">
        <Story />
      </div>
    ),
  ],
};

export const PersistedAnswered: Story = {
  args: {
    questions: multipleQuestions,
    resolution: {
      status: "answered",
      responses: {
        approach: { status: "answered", answers: ["Session cookies"] },
        secrets: { status: "answered", answers: ["Environment file"] },
        rollout: { status: "skipped" },
      },
    },
  },
};

export const PersistedMultiSelect: Story = {
  args: {
    questions: multiSelectQuestion,
    resolution: {
      status: "answered",
      responses: { checks: { status: "answered", answers: ["Unit tests", "Smoke test", "Lint the changed files"] } },
    },
  },
};

export const PersistedCancelled: Story = {
  args: { questions: multipleQuestions, resolution: { status: "cancelled" } },
};

export const PersistedExpired: Story = {
  args: { questions: multipleQuestions, resolution: { status: "expired" } },
};

export const PersistedSingleAnswer: Story = {
  args: {
    questions: singleQuestion,
    resolution: {
      status: "answered",
      responses: { reply: { status: "answered", answers: ["Send that reply"] } },
    },
  },
};

export const PersistedPrivateAnswer: Story = {
  args: {
    questions: secretQuestion,
    resolution: {
      status: "answered",
      responses: { token: { status: "answered" } },
    },
  },
};

export const PersistedLongAnswer: Story = {
  args: {
    questions: [
      {
        id: "outcome",
        header: "Outcome",
        question:
          "What should the implementation plan include so that the team can review the authentication setup and release it safely?",
        isSecret: false,
        options: null,
      },
    ],
    resolution: {
      status: "answered",
      responses: {
        outcome: {
          status: "answered",
          answers: [
            "Prepare a technical brief with the proposed approach, risks, owners, and steps to reverse the release. Include this reference: authentication-session-cookie-configuration-and-release-verification-checklist.",
          ],
        },
      },
    },
  },
};

export const PersistedLongAnswerNarrow: Story = {
  ...PersistedLongAnswer,
  decorators: [
    (Story) => (
      <div class="question-prompt-story-narrow">
        <Story />
      </div>
    ),
  ],
};

export const MixedDirection: Story = {
  args: { questions: mixedDirectionQuestions, onSubmit: fn(async () => true) },
};

export const PersistedMixedDirection: Story = {
  args: {
    questions: mixedDirectionQuestions,
    resolution: {
      status: "answered",
      responses: {
        matrix: { status: "answered", answers: ["כן, להגדיר את Quantum 225"] },
        outputs: { status: "answered", answers: ["יציאות 1-8 ל-SD9, ו-17 לחדר הבקרה."] },
        aux: { status: "skipped" },
      },
    },
  },
};

export const PreviewOnly: Story = {
  args: { readOnly: true },
};
