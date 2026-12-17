import type { AgentStepActivity, WorkflowStep, WorkflowStepSettings } from "@openbot/contracts/ipc";
import { Toaster } from "@openbot/ui";
import { AgentNode } from "@openbot/ui/features/workflows/WorkflowAgentNode";
import { ApprovalNode } from "@openbot/ui/features/workflows/WorkflowApprovalNode";
import { AssetNode } from "@openbot/ui/features/workflows/WorkflowAssetNode";
import { ConditionNode } from "@openbot/ui/features/workflows/WorkflowConditionNode";
import { ImageNode } from "@openbot/ui/features/workflows/WorkflowImageNode";
import { LlmNode } from "@openbot/ui/features/workflows/WorkflowLlmNode";
import { NoteNode } from "@openbot/ui/features/workflows/WorkflowNoteNode";
import { OutputNode } from "@openbot/ui/features/workflows/WorkflowOutputNode";
import { PromptNode } from "@openbot/ui/features/workflows/WorkflowPromptNode";
import { TextNode } from "@openbot/ui/features/workflows/WorkflowTextNode";
import { TriggerNode } from "@openbot/ui/features/workflows/WorkflowTriggerNode";
import type { WorkflowCatalogs } from "@openbot/ui/features/workflows/workflow-model";
import { createSignal, onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { WorkflowsCanvas } from "../src/features/workflows/WorkflowsCanvas";
import { type StoryBuilderScript, storyBuilderHost } from "./workflow-builder-story-host";
import { NodeGallery } from "./workflow-node-gallery";
import { createStoryPresence } from "./workflow-presence-story";
import {
  AGENT_RESULT,
  competitorWatch,
  githubTriage,
  higgsfieldVideo,
  LLM_RESULT,
  newCompetitorAlert,
  STORY_CATALOGS,
  STORY_GITHUB,
  STORY_IMAGES,
  STORY_SEED,
  type StoryWorkflow,
  storyWebhook,
  todayAt,
} from "./workflow-story-data";
import { STORY_ALL_FEATURES, WorkflowAppWindow, WorkflowInAppStory, WorkflowStory } from "./workflow-story-host";

const TASK = "Check competitor sites, changelogs and launch posts since yesterday";
const RESULT = AGENT_RESULT;
const AGENT = STORY_SEED.agentId;

const CHATGPT_NOT_CONNECTED: WorkflowCatalogs = {
  ...STORY_CATALOGS,
  status: {
    ...STORY_CATALOGS.status,
    providers: (STORY_CATALOGS.status.providers ?? []).map((provider) =>
      provider.id === "codex" ? { ...provider, state: "sign-in-required", version: null, email: null } : provider,
    ),
  },
};

const BUILDER_SCRIPT: StoryBuilderScript = {
  reply: "I named the research, summary, cover and post steps, so the canvas reads from left to right.",
  edits: [
    { after: 900, node: "research", fields: { stepName: "Competitor research" } },
    { after: 1400, node: "cover", fields: { stepName: "Cover image" } },
    { after: 1100, node: "publish", fields: { stepName: "Post to #market" } },
    { after: 1300, node: "summary", fields: { stepName: "Three-line summary" } },
  ],
};

function WorkflowBuilderStory() {
  const host = storyBuilderHost([competitorWatch(), newCompetitorAlert()], BUILDER_SCRIPT);
  return (
    <WorkflowAppWindow>
      <WorkflowsCanvas
        host={host}
        admin
        agents={STORY_CATALOGS.agents}
        models={STORY_CATALOGS.models}
        status={STORY_CATALOGS.status}
      />
    </WorkflowAppWindow>
  );
}

const meta = {
  title: "Workflows",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
  decorators: [
    (Story) => (
      <>
        {Story()}
        <Toaster />
      </>
    ),
  ],
} satisfies Meta;

export default meta;

const secondsAgo = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();
type Story = StoryObj<typeof meta>;

export const Example: Story = {
  render: () => <WorkflowStory workflows={[competitorWatch()]} features={STORY_ALL_FEATURES} />,
};

export const ExampleWithCollaborators: Story = {
  name: "Example with collaborators",
  render: () => {
    const presence = createStoryPresence();
    return (
      <WorkflowStory
        workflows={[competitorWatch()]}
        features={{ ...STORY_ALL_FEATURES, presence: true }}
        presence={presence}
      />
    );
  },
};

export const InApp: Story = {
  name: "In app",
  render: () => <WorkflowInAppStory workflows={[competitorWatch(), newCompetitorAlert()]} />,
};

export const InAppOpening: Story = {
  name: "In app, opening",
  render: () => <WorkflowInAppStory workflows={[competitorWatch(), newCompetitorAlert()]} opening />,
};

export const InAppWithBuilder: Story = {
  render: () => <WorkflowBuilderStory />,
};

export const HiggsfieldVideo: Story = {
  name: "Higgsfield video",
  render: () => <WorkflowStory workflows={[higgsfieldVideo()]} features={STORY_ALL_FEATURES} />,
};

const CONCURRENT_MEDIA_WORKFLOW: StoryWorkflow = {
  id: "concurrent-media",
  title: "Concurrent media generation",
  graph: {
    nodes: Array.from({ length: 4 }, (_, index) => ({
      kind: "image" as const,
      id: `image-${index + 1}`,
      at: { x: (index % 2) * 520, y: Math.floor(index / 2) * 520 },
      fields: { prompt: `Generation ${index + 1}`, aspect: "1:1" },
    })),
    edges: [],
    strokes: [],
  },
};

const concurrentMediaStartedAt = secondsAgo(30);
const concurrentMediaSteps: WorkflowStep[] = CONCURRENT_MEDIA_WORKFLOW.graph.nodes.map((node, index) => ({
  id: `concurrent-media-step-${index + 1}`,
  workflowId: CONCURRENT_MEDIA_WORKFLOW.id,
  runId: "concurrent-media-run",
  nodeId: node.id,
  attempt: 1,
  agentId: null,
  status: "running",
  output: null,
  branch: null,
  error: null,
  startedAt: concurrentMediaStartedAt,
  endedAt: null,
}));

const CONCURRENT_MEDIA_RUNNING: StoryWorkflow = {
  ...CONCURRENT_MEDIA_WORKFLOW,
  runs: {
    runs: [
      {
        run: {
          id: "concurrent-media-run",
          workflowId: CONCURRENT_MEDIA_WORKFLOW.id,
          number: 1,
          triggerNodeId: null,
          source: "manual",
          status: "running",
          error: null,
          startedAt: concurrentMediaStartedAt,
          endedAt: null,
        },
        steps: concurrentMediaSteps,
      },
    ],
    soloSteps: [],
    nextBefore: null,
  },
};

export const ConcurrentMediaGeneration: Story = {
  name: "Concurrent media generation",
  render: () => <WorkflowStory workflows={[CONCURRENT_MEDIA_RUNNING]} features={STORY_ALL_FEATURES} />,
};

export const ExampleAfterRun: Story = {
  name: "Example after run",
  render: () => <WorkflowStory workflows={[competitorWatch("done")]} features={STORY_ALL_FEATURES} />,
};

export const RunWithFailedStep: Story = {
  name: "Run with a failed step",
  render: () => <WorkflowStory workflows={[competitorWatch("failed")]} features={STORY_ALL_FEATURES} />,
};

export const BranchAndApproval: Story = {
  name: "Branch and approval",
  render: () => <WorkflowStory workflows={[newCompetitorAlert()]} />,
};

export const GitHubRuns: Story = {
  name: "GitHub runs",
  render: () => <WorkflowStory workflows={[githubTriage()]} features={STORY_ALL_FEATURES} />,
};

export const FieldNames: Story = {
  name: "Field names",
  render: () => (
    <WorkflowStory
      workflows={[githubTriage()]}
      features={STORY_ALL_FEATURES}
      catalogs={{ ...STORY_CATALOGS, answers: true }}
    />
  ),
};

export const EmptyCanvas: Story = {
  name: "Empty canvas",
  render: () => (
    <WorkflowStory
      workflows={[{ id: "untitled", title: "Untitled workflow", graph: { nodes: [], edges: [], strokes: [] } }]}
    />
  ),
};

function moodboardGroup(folded: boolean): StoryWorkflow {
  const open = { group: "story-moodboard", groupName: "Moodboard" };
  const group = folded ? { ...open, groupFolded: true } : open;
  const pictures = ["moodboard-01.jpg", "moodboard-02.jpg", "moodboard-03.jpg"];
  return {
    id: "moodboard-group",
    title: "Moodboard cover",
    graph: {
      nodes: [
        ...pictures.map((file, index) => ({
          kind: "asset" as const,
          id: `picture-${index + 1}`,
          at: { x: index * 300, y: 0 },
          fields: { file, ...group },
        })),
        {
          kind: "image",
          id: "cover",
          at: { x: 1100, y: 0 },
          fields: { prompt: "Cover image for the note, in the moodboard style", aspect: "16:9" },
        },
      ],
      edges: pictures.map((_, index) => ({
        id: `picture-${index + 1}>cover:image`,
        from: `picture-${index + 1}`,
        to: "cover",
        type: "image" as const,
      })),
      strokes: [],
    },
  };
}

export const Groups: Story = {
  render: () => <WorkflowStory workflows={[moodboardGroup(false)]} features={STORY_ALL_FEATURES} />,
};

export const GroupsCollapsed: Story = {
  name: "Groups, collapsed",
  render: () => <WorkflowStory workflows={[moodboardGroup(true)]} features={STORY_ALL_FEATURES} />,
};

export const Text: Story = {
  render: () => (
    <NodeGallery selected="heading">
      <TextNode id="empty" />
      <TextNode id="heading" text="RESEARCH" size="lg" bold />
      <TextNode id="body" text="Runs every weekday before the market stand-up." />
    </NodeGallery>
  ),
};

export const Prompt: Story = {
  render: () => (
    <NodeGallery selected="filled">
      <PromptNode id="empty" />
      <PromptNode id="filled" text={TASK} />
    </NodeGallery>
  ),
};

const REFERENCES = [
  { id: "file-1", name: "launch-hero.png" },
  { id: "file-2", name: "launch-hero-dark.png" },
];

const agentWithReferences: StoryWorkflow = {
  id: "agent-references",
  title: "Launch illustration",
  graph: {
    nodes: [
      ...REFERENCES.map((file, index) => ({
        kind: "asset" as const,
        id: `reference-${index + 1}`,
        at: { x: 0, y: index * 340 },
        fields: { fileId: file.id, file: file.name },
      })),
      {
        kind: "agent",
        id: "illustrate",
        at: { x: 420, y: 120 },
        fields: {
          agentId: AGENT,
          task: "Make one 4:5 illustration that keeps the character and the style of the two pictures. Do not invent a new character.",
        },
      },
    ],
    edges: REFERENCES.map((_, index) => ({
      id: `reference-${index + 1}>illustrate:image`,
      from: `reference-${index + 1}`,
      to: "illustrate",
      type: "image" as const,
    })),
    strokes: [],
  },
};

export const AgentWithPictures: Story = {
  name: "Agent with connected pictures",
  render: () => <WorkflowStory workflows={[agentWithReferences]} features={STORY_ALL_FEATURES} />,
};

export const Agent: Story = {
  render: () => (
    <NodeGallery selected="result" results={{ result: [{ id: "agent-result", at: todayAt(9, 14), value: RESULT }] }}>
      <AgentNode id="empty" agentId={AGENT} />
      <AgentNode id="result" agentId={AGENT} task={TASK} />
    </NodeGallery>
  ),
};

const LIVE_STEPS: readonly { detail: string; activity: AgentStepActivity }[] = [
  { detail: "Searched the web: “Northwind Atlas launch”", activity: "searching" },
  { detail: "Reading northwind.com/changelog", activity: "reading" },
  { detail: "Reading northwind.com/pricing", activity: "reading" },
  { detail: "Opening news.ycombinator.com", activity: "browsing" },
  { detail: "Searched the web: “Northwind Slack connector”", activity: "searching" },
  { detail: "Reading northwind.com/blog/atlas", activity: "reading" },
  { detail: "Reviewing the results", activity: "reviewing" },
];

function RunningAgentGallery() {
  const [step, setStep] = createSignal(0);
  const timer = setInterval(() => setStep((value) => (value + 1) % LIVE_STEPS.length), 1800);
  onCleanup(() => clearInterval(timer));
  return (
    <NodeGallery
      selected="research"
      status={{ research: "running" }}
      fields={{ research: { stepName: "Research competitors" }, summary: { stepName: "Summary for #market" } }}
      edges={[{ id: "research>summary", from: "research", to: "summary", type: "text" }]}
      progress={(id) => {
        const current = LIVE_STEPS[step()];
        if (id !== "research" || !current) return undefined;
        return {
          agentId: AGENT,
          detail: current.detail,
          previous: LIVE_STEPS[step() - 1]?.detail,
          activity: current.activity,
          done: step(),
        };
      }}
    >
      <AgentNode id="research" agentId={AGENT} task={TASK} />
      <LlmNode id="summary" prompt="Summarize the research in 3 lines for the market team" />
    </NodeGallery>
  );
}

export const AgentRunning: Story = {
  name: "Agent, running with step names",
  render: () => <RunningAgentGallery />,
};

export const Llm: Story = {
  name: "LLM",
  render: () => (
    <NodeGallery
      selected="result"
      results={{
        result: [
          {
            id: "llm-result",
            at: todayAt(9, 14),
            value: LLM_RESULT,
          },
        ],
      }}
    >
      <LlmNode id="empty" />
      <LlmNode
        id="result"
        prompt="Summarize the research in 3 lines for the market team"
        system="You write for busy readers. Use short sentences and no adjectives."
      />
    </NodeGallery>
  ),
};

export const LlmChatGptNotConnected: Story = {
  name: "LLM, ChatGPT not connected",
  render: () => (
    <NodeGallery catalogs={CHATGPT_NOT_CONNECTED}>
      <LlmNode id="empty" />
      <AgentNode id="chief" agentId="chief" />
    </NodeGallery>
  ),
};

export const ImageStory: Story = {
  name: "Image",
  render: () => (
    <NodeGallery selected="filled">
      <ImageNode id="empty" />
      <ImageNode
        id="filled"
        image={STORY_IMAGES[0]?.name}
        prompt="Hero image for the Atlas comparison page, one product window"
      />
      <ImageNode id="wide" image={STORY_IMAGES[3]?.name} aspect="16:9" />
    </NodeGallery>
  ),
};

const RANGE_VIDEO_MODEL = {
  id: "higgsfield-kling3_0_story",
  provider: "higgsfield",
  name: "Kling 3.0",
  maker: "Kuaishou",
  subscription: "Higgsfield",
  credits: true,
  kinds: ["video"],
  voices: false,
  aspects: ["16:9", "9:16", "1:1"],
  durations: Array.from({ length: 13 }, (_, index) => index + 3),
  resolutions: ["720p", "1080p"],
} as const satisfies WorkflowCatalogs["imageModels"][number];

export const VideoCustomLength: Story = {
  name: "Video, custom length",
  render: () => (
    <NodeGallery
      selected="custom"
      catalogs={{ ...STORY_CATALOGS, imageModels: [RANGE_VIDEO_MODEL, ...STORY_CATALOGS.imageModels] }}
      fields={{
        listed: { media: "video", model: RANGE_VIDEO_MODEL.id, aspect: "16:9", duration: 10 },
        custom: { media: "video", model: RANGE_VIDEO_MODEL.id, aspect: "16:9", duration: 7 },
      }}
    >
      <ImageNode id="listed" prompt="A drone shot over a coastal town at sunrise" />
      <ImageNode id="custom" prompt="A drone shot over a coastal town at sunrise" />
    </NodeGallery>
  ),
};

const UNAVAILABLE_VIDEO_MODEL = { id: "openbot-kling-4.0-omni", name: "Kling 4.0 · Omni", kinds: ["video"] } as const;

export const VideoModelUnavailable: Story = {
  name: "Video, model not available",
  render: () => (
    <NodeGallery
      selected="saved"
      catalogs={{ ...STORY_CATALOGS, imageModelsReady: true, unavailableModels: [UNAVAILABLE_VIDEO_MODEL] }}
      fields={{ saved: { media: "video", model: UNAVAILABLE_VIDEO_MODEL.id, aspect: "16:9", duration: 5 } }}
    >
      <ImageNode id="saved" prompt="A drone shot over a coastal town at sunrise" />
    </NodeGallery>
  ),
};

const STORY_CLIP = new URL("../../../packages/ui/src/assets/plush/fishing.webm", import.meta.url).href;

export const VideoWithClip: Story = {
  name: "Video, with a clip",
  render: () => (
    <NodeGallery
      selected="clip"
      catalogs={{
        ...STORY_CATALOGS,
        imageModels: [RANGE_VIDEO_MODEL, ...STORY_CATALOGS.imageModels],
        media: (value, kind) => (kind === "video" && value === "plush-clip" ? STORY_CLIP : undefined),
      }}
      fields={{
        empty: { media: "video", model: RANGE_VIDEO_MODEL.id, aspect: "16:9", duration: 6 },
        clip: { media: "video", model: RANGE_VIDEO_MODEL.id, aspect: "16:9", duration: 6 },
      }}
    >
      <ImageNode id="empty" prompt="A plush toy fishing from a small wooden pier at sunset" />
      <ImageNode id="clip" image="plush-clip" prompt="A plush toy fishing from a small wooden pier at sunset" />
    </NodeGallery>
  ),
};

export const ImageManyResults: Story = {
  name: "Image, many results",
  render: () => (
    <NodeGallery
      selected="filled"
      results={{
        filled: Array.from({ length: 12 }, (_, index) => ({
          id: `image-result-${index + 1}`,
          at: todayAt(9, index * 4),
          value: STORY_IMAGES[index % STORY_IMAGES.length]?.name ?? "",
        })),
      }}
    >
      <ImageNode id="filled" prompt="Hero image for the Atlas comparison page, one product window" />
    </NodeGallery>
  ),
};

export const ImageBatchFailedTake: Story = {
  name: "Image, batch with a failed take",
  render: () => (
    <NodeGallery
      selected="filled"
      results={{
        filled: [
          ...Array.from({ length: 11 }, (_, index) => ({
            id: `image-result-${index + 1}`,
            at: todayAt(9, index * 4),
            value: STORY_IMAGES[index % STORY_IMAGES.length]?.name ?? "",
          })),
          { id: "image-result-failed", at: todayAt(9, 50), value: "The image service did not answer.", failed: true },
        ],
      }}
      pending={{
        filled: [
          { id: "image-take-first", at: secondsAgo(25) },
          { id: "image-take-second", at: secondsAgo(25) },
        ],
      }}
    >
      <ImageNode id="filled" prompt="Hero image for the Atlas comparison page, one product window" />
    </NodeGallery>
  ),
};

const CREDITS_IMAGE_MODEL: WorkflowCatalogs["imageModels"][number] = {
  id: "openbot-story-image",
  provider: "openbot",
  name: "Story Image",
  maker: "Northwind Labs",
  credits: true,
  kinds: ["image"],
  voices: false,
  subscription: "OpenBot",
  aspects: ["1:1", "16:9"],
};

const TOO_FEW_CREDITS: WorkflowCatalogs = {
  ...STORY_CATALOGS,
  imageModels: [CREDITS_IMAGE_MODEL, ...STORY_CATALOGS.imageModels],
  creditBalance: 4,
};

const ENOUGH_CREDITS: WorkflowCatalogs = { ...TOO_FEW_CREDITS, creditBalance: 1250 };

export const ImagePaidWithCredits: Story = {
  name: "Image, paid with credits",
  render: () => (
    <NodeGallery
      selected="batch"
      catalogs={ENOUGH_CREDITS}
      fields={{ single: { model: CREDITS_IMAGE_MODEL.id }, batch: { model: CREDITS_IMAGE_MODEL.id, batch: 4 } }}
      results={{
        batch: [
          { id: "paid-result-1", at: todayAt(9, 0), value: STORY_IMAGES[0]?.name ?? "" },
          { id: "paid-result-failed", at: todayAt(9, 4), value: "The image service did not answer.", failed: true },
        ],
      }}
    >
      <ImageNode id="single" prompt="Hero image for the Atlas comparison page, one product window" />
      <ImageNode id="batch" prompt="Four cover options for the Atlas launch post" />
    </NodeGallery>
  ),
};

export const ImageBatchTooFewCredits: Story = {
  name: "Image, batch with too few credits",
  render: () => (
    <NodeGallery
      selected="filled"
      catalogs={TOO_FEW_CREDITS}
      fields={{ filled: { model: CREDITS_IMAGE_MODEL.id, batch: 4 } }}
      results={{
        filled: [
          { id: "credits-result-1", at: todayAt(9, 0), value: STORY_IMAGES[0]?.name ?? "" },
          { id: "credits-result-failed", at: todayAt(9, 4), value: "The image service did not answer.", failed: true },
        ],
      }}
    >
      <ImageNode id="filled" prompt="Hero image for the Atlas comparison page, one product window" />
    </NodeGallery>
  ),
};

const BRIEF = "Atlas launched on 22 Oct at €12 a seat, with a Slack connector";
const REFERENCE = "story-reference-picture";
const LONG_BRIEF = [
  "Atlas launched on 22 Oct at €12 a seat, with a Slack connector and a shared inbox for small teams.",
  "The launch post names three rivals: Relay, Northwind and Harbor. Relay costs €9 a seat but has no connectors.",
  "Northwind sells only yearly plans. Harbor has a free plan for 3 seats and a Slack connector since September.",
  "Early users on the forum ask for a Linear connector, an API and a way to export a workspace.",
].join("\n\n");
const LONG_PROMPT = [
  "Read the research notes and write a short brief for the market team.",
  "1. Start with one line that says what launched, when, and at what price.",
  "2. Compare the price per seat with each rival that the notes name. Give the numbers, not adjectives.",
  "3. List the connectors that each product has. Say which connector only Atlas has.",
  "4. Name the requests from early users that we can answer in our next post.",
  "5. End with one risk for our product and one action that we can take this week.",
  "Keep it under 120 words. Use the names of the products as the notes write them. Do not guess numbers that are not in the notes.",
].join("\n");

const SAVED_SETTINGS: Record<string, WorkflowStepSettings> = {
  "llm-saved": {
    settings: {
      provider: "codex",
      model: "gpt-5.6-luna",
      effort: "high",
      prompt: "Summarize the research in 3 lines for the market team",
      system: "You write for busy readers. Use short sentences and no adjectives.",
    },
    sources: [{ from: "brief", type: "text", stepId: "brief-result", attachmentId: null }],
  },
  "llm-long": {
    settings: {
      provider: "codex",
      model: "gpt-5.6-luna",
      effort: "high",
      prompt: LONG_PROMPT,
      system:
        "You write for busy readers on a market team. Use short sentences, plain words and no adjectives. Put numbers before opinions. When the notes do not answer a question, say so.",
    },
    sources: [{ from: "brief", type: "text", stepId: "brief-long", attachmentId: null }],
  },
  "image-saved": {
    settings: {
      media: "image",
      model: "gpt-image",
      account: "a0123456789abcdef",
      prompt: "Hero image for the Atlas comparison page, one product window",
      aspect: "16:9",
      background: "solid",
      options: JSON.stringify({ quality: "high" }),
    },
    sources: [{ from: "reference", type: "image", stepId: null, attachmentId: REFERENCE }],
  },
};

const SAVED_CATALOGS: WorkflowCatalogs = {
  ...STORY_CATALOGS,
  imageModels: STORY_CATALOGS.imageModels.map((model) =>
    model.id === "gpt-image"
      ? { ...model, options: [{ name: "quality", kind: "choice", values: ["standard", "high"], default: "standard" }] }
      : model,
  ),
  mediaPreview: (attachmentId) => (attachmentId === REFERENCE ? STORY_IMAGES[1]?.previewUrl : undefined),
  stepSettings: async (stepId) => SAVED_SETTINGS[stepId] ?? { settings: null, sources: null },
};

export const ResultSettings: Story = {
  name: "Result settings",
  render: () => (
    <NodeGallery
      selected="summary"
      catalogs={SAVED_CATALOGS}
      edges={[{ id: "brief-summary", from: "brief", to: "summary", type: "text" }]}
      results={{
        brief: [{ id: "brief-result", at: todayAt(9, 10), value: BRIEF }],
        summary: [
          { id: "llm-old", at: todayAt(8, 2), value: LLM_RESULT },
          { id: "llm-saved", at: todayAt(9, 14), value: LLM_RESULT },
        ],
        hero: [{ id: "image-saved", at: todayAt(9, 20), value: STORY_IMAGES[0]?.name ?? "" }],
      }}
      fields={{ summary: { provider: "codex", model: "gpt-6-luna", effort: "low" } }}
    >
      <PromptNode id="brief" text={BRIEF} />
      <LlmNode id="summary" prompt="Summarize the research in 3 lines" />
      <ImageNode id="hero" prompt="Hero image for the Atlas comparison page" />
    </NodeGallery>
  ),
};

export const ResultSettingsLongPrompt: Story = {
  name: "Result settings, long prompt",
  render: () => (
    <NodeGallery
      selected="summary"
      catalogs={SAVED_CATALOGS}
      edges={[{ id: "brief-summary", from: "brief", to: "summary", type: "text" }]}
      results={{
        brief: [{ id: "brief-long", at: todayAt(9, 10), value: LONG_BRIEF }],
        summary: [{ id: "llm-long", at: todayAt(9, 14), value: LLM_RESULT }],
      }}
      fields={{ summary: { provider: "codex", model: "gpt-6-luna", effort: "low" } }}
    >
      <PromptNode id="brief" text={LONG_BRIEF} />
      <LlmNode id="summary" prompt={LONG_PROMPT} />
    </NodeGallery>
  ),
};

const TWO_HIGGSFIELD_ACCOUNTS: WorkflowCatalogs = {
  ...STORY_CATALOGS,
  imageModels: STORY_CATALOGS.imageModels?.map((model) =>
    model.provider === "higgsfield"
      ? {
          ...model,
          accounts: [
            { id: "default", label: "Higgsfield", email: null, state: "connected", message: null },
            { id: "a1b2c3d4", label: "Higgsfield 2", email: null, state: "connected", message: null },
          ],
        }
      : model,
  ),
};

export const ImageTwoHiggsfieldAccounts: Story = {
  name: "Image, two Higgsfield accounts",
  render: () => {
    const model = TWO_HIGGSFIELD_ACCOUNTS.imageModels?.find((entry) => entry.provider === "higgsfield")?.id ?? "";
    return (
      <NodeGallery
        selected="second"
        catalogs={TWO_HIGGSFIELD_ACCOUNTS}
        fields={{ first: { model, account: "" }, second: { model, account: "a1b2c3d4" } }}
      >
        <ImageNode id="first" prompt="Hero image for the Atlas comparison page" />
        <ImageNode id="second" prompt="Hero image for the Atlas comparison page" />
      </NodeGallery>
    );
  },
};

function cutOutPicture(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 600;
  const context = canvas.getContext("2d");
  if (!context) return "";
  context.fillStyle = "rgba(0, 0, 0, 0.35)";
  context.beginPath();
  context.ellipse(240, 560, 150, 26, 0, 0, Math.PI * 2);
  context.fill();
  const body = context.createLinearGradient(0, 80, 0, 540);
  body.addColorStop(0, "#f0b35a");
  body.addColorStop(1, "#d95926");
  context.fillStyle = body;
  context.beginPath();
  context.roundRect(90, 80, 300, 460, 150);
  context.fill();
  context.fillStyle = "#ffffff";
  for (const x of [190, 290]) {
    context.beginPath();
    context.ellipse(x, 250, 34, 46, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = "#1b1b1f";
  for (const x of [198, 298]) {
    context.beginPath();
    context.arc(x, 262, 18, 0, Math.PI * 2);
    context.fill();
  }
  return canvas.toDataURL("image/png");
}

export const Asset: Story = {
  render: () => {
    const base = STORY_IMAGES[0];
    const cutOut = base && {
      ...base,
      id: "cut-out",
      name: "cut-out.png",
      mimeType: "image/png",
      previewUrl: cutOutPicture(),
    };
    const catalogs = cutOut ? { ...STORY_CATALOGS, files: [...STORY_CATALOGS.files, cutOut] } : STORY_CATALOGS;
    return (
      <NodeGallery selected="image" catalogs={catalogs}>
        <AssetNode id="empty" />
        <AssetNode id="image" file="moodboard-01.jpg" />
        <AssetNode id="file" file="pricing-sources.pdf" />
        <AssetNode id="clear" file="cut-out.png" />
      </NodeGallery>
    );
  },
};

export const Trigger: Story = {
  render: () => (
    <NodeGallery
      selected="schedule"
      github={STORY_GITHUB}
      fields={{
        github: { trigger: "github", repository: "openbot-preview/app", event: "issue.opened", filters: "notBot" },
        "github-empty": { trigger: "github", event: "issue.opened", filters: "notBot" },
        "github-many": {
          trigger: "github",
          repository: "openbot-preview/app",
          repositories: [
            "openbot-preview/app",
            "openbot-preview/desktop-release-pipeline-and-installers",
            "openbot-preview-labs/team-api-gateway",
          ].join("\n"),
          event: "issue.opened",
          filters: "notBot",
        },
      }}
    >
      <TriggerNode id="schedule" nextRun={STORY_SEED.nextRun} />
      <TriggerNode id="manual" trigger="manual" />
      <TriggerNode id="webhook" trigger="webhook" webhookUrl={storyWebhook("webhook")} />
      <TriggerNode id="message" trigger="message" />
      <TriggerNode id="github" trigger="github" />
      <TriggerNode id="github-empty" trigger="github" />
      <TriggerNode id="github-many" trigger="github" />
    </NodeGallery>
  ),
};

export const EmailTrigger: Story = {
  render: () => (
    <NodeGallery
      selected="support"
      fields={{
        support: {
          trigger: "email",
          connectionId: "story-mail-support",
          folder: "INBOX",
          from: "@acme-logistics.com",
          text: "order",
          files: "only",
        },
        empty: { trigger: "email", connectionId: "", folder: "", from: "", text: "", files: "any" },
      }}
    >
      <TriggerNode id="support" trigger="email" />
      <TriggerNode id="empty" trigger="email" />
    </NodeGallery>
  ),
};

export const Condition: Story = {
  render: () => (
    <NodeGallery
      selected="branch"
      edges={[
        { id: "source>branch:text", from: "source", to: "branch", type: "text" },
        { id: "branch.yes>post:text", from: "branch", to: "post", type: "text", branch: "yes" },
        { id: "branch.no>save:text", from: "branch", to: "save", type: "text", branch: "no" },
      ]}
      results={{ branch: [{ id: "branch-result", at: todayAt(9, 13), value: "yes" }] }}
    >
      <PromptNode id="source" text={RESULT} />
      <ConditionNode id="branch" rule={STORY_SEED.rule} />
      <OutputNode id="post" path={STORY_SEED.path} title={STORY_SEED.title} />
      <OutputNode id="save" target="file" path={STORY_SEED.path} title={STORY_SEED.title} />
    </NodeGallery>
  ),
};

export const Output: Story = {
  render: () => (
    <NodeGallery
      selected="channel"
      github={STORY_GITHUB}
      edges={[
        { id: "source>channel:text", from: "source", to: "channel", type: "text" },
        { id: "source>file:text", from: "source", to: "file", type: "text" },
        { id: "source>notify:text", from: "source", to: "notify", type: "text" },
        { id: "issue>comment:text", from: "issue", to: "comment", type: "text" },
        { id: "issue>label:text", from: "issue", to: "label", type: "text" },
        { id: "docs>review:text", from: "docs", to: "review", type: "text" },
      ]}
      fields={{
        issue: { trigger: "github", repository: "openbot-preview/app", event: "issue.opened", filters: "notBot" },
        docs: { trigger: "github", repository: "openbot-preview/docs", event: "pr.opened", filters: "notBot" },
        comment: { target: "github", action: "comment" },
        label: { target: "github", action: "label.add", labelsFrom: "agent", labels: "bug\nenhancement" },
        review: { target: "github", action: "review.approve" },
      }}
      results={{
        channel: [{ id: "output-result", at: todayAt(9, 14), value: "Posted to #market at 09:14." }],
        comment: [{ id: "github-result", at: todayAt(9, 15), value: "Commented on #42." }],
      }}
    >
      <PromptNode id="source" text={RESULT} />
      <OutputNode id="channel" path={STORY_SEED.path} title={STORY_SEED.title} />
      <OutputNode id="file" target="file" path={STORY_SEED.path} title={STORY_SEED.title} />
      <OutputNode id="notify" target="notify" path={STORY_SEED.path} title={STORY_SEED.title} />
      <TriggerNode id="issue" trigger="github" />
      <OutputNode id="comment" target="github" />
      <OutputNode id="label" target="github" />
      <TriggerNode id="docs" trigger="github" />
      <OutputNode id="review" target="github" />
    </NodeGallery>
  ),
};

export const EmailOutput: Story = {
  render: () => (
    <NodeGallery
      selected="reply"
      edges={[
        { id: "source>reply:text", from: "source", to: "reply", type: "text" },
        { id: "source>brief:text", from: "source", to: "brief", type: "text" },
      ]}
      fields={{
        start: {
          trigger: "email",
          connectionId: "story-mail-support",
          folder: "INBOX",
          from: "",
          text: "",
          files: "any",
        },
        reply: { target: "email", connectionId: "trigger", action: "reply", mode: "send", to: "" },
        brief: {
          target: "email",
          connectionId: "story-mail-billing",
          action: "send",
          mode: "draft",
          to: "team@northwind.studio",
          title: "Morning brief",
        },
      }}
      results={{
        reply: [{ id: "email-result", at: todayAt(9, 46), value: "Replied to jonas.weber@acme-logistics.com." }],
      }}
    >
      <TriggerNode id="start" trigger="email" />
      <PromptNode id="source" text={RESULT} />
      <OutputNode id="reply" target="email" />
      <OutputNode id="brief" target="email" />
    </NodeGallery>
  ),
};

export const Approval: Story = {
  render: () => (
    <NodeGallery
      selected="waiting"
      status={{ waiting: "approval" }}
      edges={[
        { id: "source>idle:text", from: "source", to: "idle", type: "text" },
        { id: "source>waiting:text", from: "source", to: "waiting", type: "text" },
      ]}
    >
      <PromptNode id="source" text={RESULT} />
      <ApprovalNode id="idle" question={STORY_SEED.question} />
      <ApprovalNode id="waiting" question={STORY_SEED.question} />
    </NodeGallery>
  ),
};

export const Note: Story = {
  render: () => (
    <NodeGallery selected="blue">
      <NoteNode id="yellow" text="Runs every weekday before the market stand-up." />
      <NoteNode id="blue" tone="blue" text="Ask Research before you change the sources." />
      <NoteNode id="green" tone="green" />
      <NoteNode id="pink" tone="pink" text="Atlas pricing changes often. Check it each week." />
    </NodeGallery>
  ),
};

export const FailedStep: Story = {
  name: "Failed step",
  render: () => (
    <NodeGallery
      selected="agent"
      status={{ agent: "failed", llm: "failed" }}
      errors={{
        agent: "Claude stopped: the usage limit resets at 14:00.",
        llm: "The model did not answer in 60 seconds.",
      }}
    >
      <AgentNode id="agent" agentId={AGENT} task={TASK} />
      <LlmNode id="llm" prompt="Summarize the research in 3 lines for the market team" />
    </NodeGallery>
  ),
};

export const MissingInput: Story = {
  name: "Missing input",
  render: () => (
    <NodeGallery selected="condition" status={{ output: "waiting", approval: "waiting" }}>
      <ConditionNode id="condition" rule={STORY_SEED.rule} />
      <ApprovalNode id="approval" question={STORY_SEED.question} />
      <OutputNode id="output" path={STORY_SEED.path} title={STORY_SEED.title} />
    </NodeGallery>
  ),
};

export const AgentRemoved: Story = {
  name: "Agent removed",
  render: () => (
    <NodeGallery selected="removed">
      <AgentNode id="removed" agentId="deleted-agent" task={TASK} />
    </NodeGallery>
  ),
};

const LONG_TASK = Array.from({ length: 12 }, () => TASK).join(". ");
const LONG_WEBHOOK = `webhook-${"a".repeat(48)}`;

export const LongText: Story = {
  name: "Long text",
  render: () => (
    <NodeGallery
      selected="agent"
      status={{ failed: "failed" }}
      errors={{ failed: `The provider sent an error that has no end. ${LONG_TASK}` }}
      results={{ agent: [{ id: "long-result", at: todayAt(9, 14), value: `${RESULT} ${LONG_TASK}` }] }}
    >
      <AgentNode id="agent" agentId={AGENT} task={LONG_TASK} />
      <ConditionNode id="condition" rule={LONG_TASK} />
      <OutputNode
        id="output"
        target="file"
        path={`Reports/${"competitor-watch-".repeat(8)}final.md`}
        title={STORY_SEED.title}
      />
      <TriggerNode id={LONG_WEBHOOK} trigger="webhook" webhookUrl={storyWebhook(LONG_WEBHOOK)} />
      <AgentNode id="failed" agentId={AGENT} task={TASK} />
    </NodeGallery>
  ),
};

export const Locked: Story = {
  render: () => (
    <NodeGallery selected="agent" locked={["prompt", "agent", "trigger", "note"]}>
      <TriggerNode id="trigger" nextRun={STORY_SEED.nextRun} />
      <PromptNode id="prompt" text={TASK} />
      <AgentNode id="agent" agentId={AGENT} task={TASK} />
      <NoteNode id="note" text="Locked so that nobody moves the sources by mistake." />
    </NodeGallery>
  ),
};

export const RunsDrawer: Story = {
  name: "Runs drawer",
  render: () => {
    const base = competitorWatch();
    const withRuns: StoryWorkflow = {
      ...base,
      runs: {
        runs: [
          {
            run: {
              id: "story-run-7",
              workflowId: base.id,
              number: 7,
              triggerNodeId: "trigger",
              source: "email",
              status: "running",
              error: null,
              startedAt: secondsAgo(42),
              endedAt: null,
              item: "Order #4824",
            },
            steps: [],
          },
          {
            run: {
              id: "story-run-6",
              workflowId: base.id,
              number: 6,
              triggerNodeId: "trigger",
              source: "email",
              status: "approval",
              error: null,
              startedAt: secondsAgo(95),
              endedAt: null,
              item: "Order #4823",
            },
            steps: [],
          },
          {
            run: {
              id: "story-run-5",
              workflowId: base.id,
              number: 5,
              triggerNodeId: "trigger",
              source: "email",
              status: "done",
              error: null,
              startedAt: secondsAgo(1800),
              endedAt: secondsAgo(1765),
              item: "Order #4822",
            },
            steps: [],
          },
        ],
        soloSteps: [],
        nextBefore: null,
        queued: [
          {
            id: "story-q-1",
            nodeId: "trigger",
            source: "email",
            item: "Order #4825",
            receivedAt: secondsAgo(18),
          },
          {
            id: "story-q-2",
            nodeId: "trigger",
            source: "email",
            item: "Order #4826",
            receivedAt: secondsAgo(9),
          },
        ],
        queuedTotal: 2,
      },
    };
    return <WorkflowStory workflows={[withRuns]} features={STORY_ALL_FEATURES} defaultRunsOpen />;
  },
};
