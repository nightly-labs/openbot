import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentTask,
  type ConversationMessage,
  type ConversationSnapshot,
  type QueueDelivery,
  routineCardMessageId,
  routineRunConversationEventItemType,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type { MockOpenBotOptions } from "../src/preview/mock-openbot";

export const AGENT_ID = "chief";
export const TABS_KEY = "openbot:thread-tabs:v1";

function message(id: string, author: "user" | "assistant", text: string, createdAt: string): ConversationMessage {
  return { id, author, source: author, text, createdAt, status: "completed" };
}

function thread(id: string, title: string, updatedAt: string, fields: Partial<AgentTask> = {}): AgentTask {
  return {
    id,
    agentId: AGENT_ID,
    threadId: `thread-${id}`,
    origin: "user",
    title,
    state: "idle",
    outcome: "completed",
    hold: null,
    activeTurnId: null,
    progress: null,
    error: null,
    queuedMessages: [],
    createdAt: updatedAt,
    updatedAt,
    closedAt: null,
    ...fields,
  };
}

const PRICING = thread("pricing", "Pricing page copy", "2026-08-19T09:58:00.000Z");

const PRICING_SHORT = thread("pricing-short", "Pricing page copy #2", "2026-08-19T10:04:00.000Z", {
  branch: {
    sourceTaskId: PRICING.id,
    sourceTitle: PRICING.title,
    sourceMessageId: "pricing-2",
    throughMessageId: "pricing-short-2",
  },
});

const PRICING_ORPHAN = thread("pricing-orphan", "Pricing FAQ", "2026-08-19T08:20:00.000Z", {
  branch: {
    sourceTaskId: "deleted-thread",
    sourceTitle: null,
    sourceMessageId: "deleted-2",
    throughMessageId: "pricing-orphan-2",
  },
});

const THREADS: AgentTask[] = [
  PRICING_SHORT,
  PRICING,
  thread("pricing-long", "Pricing page copy #3", "2026-08-19T10:01:00.000Z", {
    branch: {
      sourceTaskId: PRICING.id,
      sourceTitle: PRICING.title,
      sourceMessageId: "pricing-2",
      throughMessageId: "pricing-long-2",
    },
  }),
  thread("pricing-short-alt", "Pricing page copy #4", "2026-08-19T10:06:00.000Z", {
    branch: {
      sourceTaskId: PRICING_SHORT.id,
      sourceTitle: PRICING_SHORT.title,
      sourceMessageId: "pricing-short-2",
      throughMessageId: "pricing-short-alt-2",
    },
  }),
  thread("competitors", "Competitor scan", "2026-08-19T09:50:00.000Z", {
    state: "running",
    outcome: null,
    activeTurnId: "turn-competitors",
    progress: "Reading three pricing pages",
  }),
  thread("release", "Release notes draft", "2026-08-19T09:40:00.000Z", {
    outcome: "failed",
    error: "The provider stopped the turn: usage limit reached.",
  }),
  thread("links", "Check broken links", "2026-08-19T09:30:00.000Z", {
    origin: "agent",
    state: "queued",
    outcome: null,
    hold: "task-limit",
    queuedMessages: [
      { deliveryId: "links-1", text: "Check every link on the docs site.", createdAt: "2026-08-19T09:30:00.000Z" },
    ],
  }),
  PRICING_ORPHAN,
  thread("onboarding", "Old onboarding copy", "2026-08-18T16:00:00.000Z", {
    state: "closed",
    closedAt: "2026-08-18T17:00:00.000Z",
  }),
];

function snapshot(task: AgentTask, messages: ConversationMessage[]): ConversationSnapshot {
  return { agentId: AGENT_ID, threadId: task.threadId, activeTurnId: task.activeTurnId, revision: 1, messages };
}

export const THREAD_OPTIONS: MockOpenBotOptions = {
  tasks: { [AGENT_ID]: THREADS },
  runtimeSnapshot: {
    threadContextStates: [
      {
        agentId: AGENT_ID,
        threadId: PRICING.threadId,
        usage: { usedTokens: 148_000, windowTokens: 258_000, autoCompactAt: 0.8, nativeManaged: false },
        compaction: null,
      },
    ],
    agents: [],
    activeTurns: [],
    work: [],
    latestMessages: [],
    attentionComplete: true,
    pendingPrompts: [],
    pendingApprovals: [],
    pendingBrowserTakeovers: [],
    failedTurns: [],
  },
  taskConversations: {
    pricing: snapshot(PRICING, [
      message(
        "pricing-1",
        "user",
        "Write two headline options for the pricing page. Keep them under eight words.",
        "2026-08-19T09:55:00.000Z",
      ),
      message(
        "pricing-2",
        "assistant",
        "Two headline options are in `pricing.md`:\n\n1. **Your team of agents, on your computer.**\n2. **Hire agents. Keep your data.**",
        "2026-08-19T09:58:00.000Z",
      ),
    ]),
    "pricing-short": snapshot(PRICING_SHORT, [
      message(
        "pricing-short-1",
        "user",
        "Write two headline options for the pricing page. Keep them under eight words.",
        "2026-08-19T09:55:00.000Z",
      ),
      message(
        "pricing-short-2",
        "assistant",
        "Two headline options are in `pricing.md`:\n\n1. **Your team of agents, on your computer.**\n2. **Hire agents. Keep your data.**",
        "2026-08-19T09:58:00.000Z",
      ),
      message("pricing-short-3", "user", "Make the second one shorter.", "2026-08-19T10:03:00.000Z"),
      message("pricing-short-4", "assistant", "**Agents that keep your data.**", "2026-08-19T10:04:00.000Z"),
    ]),
    "pricing-orphan": snapshot(PRICING_ORPHAN, [
      message("pricing-orphan-1", "user", "List the questions people ask about pricing.", "2026-08-19T08:10:00.000Z"),
      message(
        "pricing-orphan-2",
        "assistant",
        "The top three: can I pay yearly, what counts as a member, and can I move my license.",
        "2026-08-19T08:12:00.000Z",
      ),
      message("pricing-orphan-3", "user", "Answer each in one sentence.", "2026-08-19T08:18:00.000Z"),
      message(
        "pricing-orphan-4",
        "assistant",
        "Yes, with the yearly switch. A member is a person who signs in. Yes, from Settings.",
        "2026-08-19T08:20:00.000Z",
      ),
    ]),
  },
};

const COMPETITORS = requireThread("competitors");

function requireThread(id: string): AgentTask {
  const task = THREADS.find((candidate) => candidate.id === id);
  if (!task) throw new Error(`No thread fixture: ${id}`);
  return task;
}

function queued(id: string, position: number, text: string): QueueDelivery {
  return {
    id,
    messageId: `message-${id}`,
    recipientAgentId: AGENT_ID,
    sender: { kind: "user" },
    text,
    attachments: [],
    replyToMessageId: null,
    status: "queued",
    position,
    turnId: null,
    error: null,
    createdAt: "2026-08-19T10:01:00.000Z",
    expectsReply: false,
  };
}

export const THREAD_QUEUE_OPTIONS: MockOpenBotOptions = {
  ...THREAD_OPTIONS,
  tasks: {
    [AGENT_ID]: THREADS.map((task) =>
      task.id === COMPETITORS.id
        ? {
            ...task,
            queue: [
              queued("competitors-queue-1", 1, "Also add the two newest competitors."),
              queued("competitors-queue-2", 2, "Keep the summary under one page."),
            ],
          }
        : task,
    ),
  },
  taskConversations: {
    ...THREAD_OPTIONS.taskConversations,
    competitors: snapshot(COMPETITORS, [
      message(
        "competitors-queue-message-1",
        "user",
        "Compare the pricing pages of our three closest competitors.",
        "2026-08-19T09:50:00.000Z",
      ),
      message(
        "competitors-queue-message-2",
        "assistant",
        "I have the first two pages. The third one loads its prices late, so I read it again.",
        "2026-08-19T09:56:00.000Z",
      ),
    ]),
  },
};

const COMPETITORS_DONE = thread("competitors", "Competitor scan", "2026-08-19T10:07:00.000Z");

export const UNREAD_OPTIONS: MockOpenBotOptions = {
  ...THREAD_OPTIONS,
  tasks: { [AGENT_ID]: THREADS.map((task) => (task.id === COMPETITORS_DONE.id ? COMPETITORS_DONE : task)) },
  taskConversations: {
    ...THREAD_OPTIONS.taskConversations,
    competitors: snapshot(COMPETITORS_DONE, [
      message(
        "competitors-1",
        "user",
        "Compare the pricing pages of our three closest competitors.",
        "2026-08-19T09:50:00.000Z",
      ),
      message(
        "competitors-2",
        "assistant",
        "All three charge per seat. Only one has a free plan, and none keeps data on the computer. The table is in `competitors.md`.",
        "2026-08-19T10:07:00.000Z",
      ),
    ]),
  },
  taskUnread: { pricing: 1, competitors: 1, "pricing-orphan": 2 },
};

const NAMING = thread(
  "naming",
  "ok so for the pricing page I need two headline options, keep them under eight words please",
  "2026-08-19T10:09:00.000Z",
  { state: "running", outcome: null, activeTurnId: "naming-turn", naming: true },
);

export const NAMING_OPTIONS: MockOpenBotOptions = {
  ...THREAD_OPTIONS,
  tasks: { [AGENT_ID]: [NAMING, ...THREADS] },
};

export function routineThreadOptions(mode: "archive" | "many" | "history" = "archive"): MockOpenBotOptions {
  const many = mode !== "archive";
  const start = many ? new Date(Date.now() - 130_000).toISOString() : "2026-08-19T10:01:00.000Z";
  const end = many ? new Date(Date.now() - 70_000).toISOString() : "2026-08-19T10:02:00.000Z";
  const turns: [string, string, string, string][] = [
    ["build", "Build check", "Check the desktop build.", "All 24 desktop tests passed."],
    ["docs", "Link check", "Check the links in the release notes.", "All 12 links work."],
  ];
  if (many) {
    turns.push(
      ["pricing-check", "Pricing check", "Check the prices.", "The prices match."],
      ["assets", "Image check", "Check the product images.", "All images loaded."],
      ["locale", "Translation check", "Check the translations.", "All languages are complete."],
      ["tests", "Web tests", "Run the web tests.", "All 18 web tests passed."],
      ["sign", "Signature check", "Verify the signatures.", "All signatures are valid."],
      ["publish", "Release check", "Check the release.", ""],
    );
  }
  const messages = [message("request", "user", "Check the build and the release notes.", "2026-08-19T10:00:00.000Z")];
  const conversations = { ...THREAD_OPTIONS.taskConversations };
  const tasks = turns.map(([id, name, request, answer]) => {
    const routine = { routineId: id, name, runId: `run-${id}`, scheduledFor: start };
    const task = thread(id, name, end, {
      origin: "agent",
      routineId: id,
      routineThreadOpened: false,
      state: answer ? "closed" : "running",
      closedAt: answer ? end : null,
      activeTurnId: answer ? null : `turn-${id}`,
      outcome: answer ? "completed" : null,
      ...(!answer
        ? {
            activeRoutineCards: [
              { runId: routine.runId, name, createdAt: start, sourceThreadId: null, status: "running" as const },
            ],
          }
        : {}),
    });
    const turnId = `turn-${id}`;
    messages.push({
      id: routineCardMessageId(routine.runId),
      author: "system",
      source: "system",
      text: name,
      createdAt: start,
      status: "completed",
      routine,
      itemType: routineRunConversationEventItemType(answer ? "succeeded" : "running", id, routine.runId),
    });
    conversations[id] = snapshot(task, [
      { ...message(`request-${id}`, "user", request, start), source: "routine", turnId, routine },
      ...(answer ? [{ ...message(`reply-${id}`, "assistant", answer, end), turnId }] : []),
    ]);
    return task;
  });
  if (mode === "history") {
    for (let index = 0; index < 130; index++) {
      const time = new Date(Date.parse(end) + index * 500).toISOString();
      messages.push(message(`later-${index}`, "assistant", `Release note ${index + 1}.`, time));
      conversations.build?.messages.push(message(`build-${index}`, "assistant", `Build report ${index + 1}.`, time));
    }
  }
  const recent = Array.from({ length: many ? 0 : INPUT_LIMITS.agentTasks - 2 }, (_, index) => {
    const id = `recent-${index}`;
    const at = "2026-08-19T10:03:00.000Z";
    return thread(id, `Routine ${index}`, at, {
      origin: "agent",
      routineId: id,
      routineThreadOpened: false,
      state: "closed",
      closedAt: at,
    });
  });
  return {
    tasks: { [AGENT_ID]: [PRICING, ...recent, ...tasks] },
    taskConversations: conversations,
    snapshots: {
      [AGENT_ID]: { agentId: AGENT_ID, threadId: `thread-${AGENT_ID}`, activeTurnId: null, revision: 1, messages },
    },
  };
}

const meetingThreadId = "openbot-thread-9de852a0-75a0-411a-936d-d3c7f64a6339";
const meetingFileId = "548b1606-fb8c-498d-ac2b-ec10e173287e";
const launchNote = "The launch date is Friday.";
const meetingTime = "2026-12-15T13:03:00.000Z";
const archivedMeeting = thread(
  meetingThreadId,
  sourceText("status.agent.meetThreadTitle", { time: "2026-12-15 13:03" }),
  meetingTime,
  {
    threadId: meetingThreadId,
    origin: "agent",
    state: "closed",
    closedAt: meetingTime,
  },
);

function meetingLine(id: string, text: string, itemType = "call-status"): ConversationMessage {
  return {
    id,
    text,
    itemType,
    createdAt: meetingTime,
    status: "completed",
    author: "system",
    source: "system",
  };
}

const meetingMessages: ConversationMessage[] = [
  {
    ...message(
      "brief",
      "assistant",
      sourceText("status.agent.meetRequest", { speaker: "Alex", text: "Chief, make a launch note." }),
      meetingTime,
    ),
    author: "system",
    source: "system",
  },
  {
    ...message(meetingFileId, "assistant", "", meetingTime),
    itemType: "agent_attachment",
    attachments: [
      {
        id: "launch-file",
        name: "Launch.txt",
        size: launchNote.length,
        kind: "file",
        mimeType: "text/plain",
        previewKind: "text",
        previewUrl: `data:text/plain,${encodeURIComponent(launchNote)}`,
      },
    ],
  },
  message("ready", "assistant", "The launch note is ready.", meetingTime),
];

function meetingOptions(task: AgentTask): MockOpenBotOptions {
  return {
    tasks: { [AGENT_ID]: [task] },
    snapshots: {
      [AGENT_ID]: {
        agentId: AGENT_ID,
        threadId: "thread-chief",
        activeTurnId: null,
        revision: 1,
        messages: [
          meetingLine("join", sourceText("status.agent.meetJoining", { guest: "Chief" })),
          meetingLine("joined", sourceText("status.agent.meetJoined")),
          meetingLine("date", "Maya\nWe agreed to launch on Friday.", "call-transcript-speaker"),
          meetingLine("request", "Alex\nChief, make a launch note.", "call-transcript-speaker"),
          meetingLine("work", sourceText("status.agent.meetThread", { id: meetingThreadId })),
          meetingLine("reply", sourceText("status.agent.meetPosted", { text: "The launch note is ready." })),
          ...(task.state === "closed" ? [meetingLine("end", sourceText("status.agent.meetEnded"))] : []),
        ],
      },
    },
    taskConversations: {
      [meetingThreadId]: snapshot(task, meetingMessages),
    },
  };
}

export const LIVE_MEETING_OPTIONS = meetingOptions({
  ...archivedMeeting,
  state: "idle",
  closedAt: null,
  liveMeeting: true,
});
export const ARCHIVED_MEETING_OPTIONS = meetingOptions(archivedMeeting);

export const OLDER_MEETING_OPTIONS: MockOpenBotOptions = {
  ...ARCHIVED_MEETING_OPTIONS,
  taskConversations: {
    [meetingThreadId]: snapshot(archivedMeeting, [
      ...Array.from({ length: 105 }, (_, index) =>
        message(`note-${index}`, "assistant", `Launch note revision ${index + 1}.`, meetingTime),
      ),
      ...meetingMessages,
    ]),
  },
  tasks: {
    [AGENT_ID]: [
      ...Array.from({ length: INPUT_LIMITS.agentTasks }, (_, index) =>
        thread(`notes-${index}`, `Notes ${index + 1}`, "2026-12-16T13:03:00.000Z", {
          state: "closed",
          closedAt: "2026-12-16T13:03:00.000Z",
        }),
      ),
      archivedMeeting,
    ],
  },
};
