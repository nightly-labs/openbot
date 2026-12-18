import {
  type AgentEvent,
  type AgentTask,
  type ConversationMessage,
  routineCardMessageId,
  routineReportMessageId,
  routineRunConversationEventItemType,
} from "@openbot/contracts/ipc";
import type { RoutineRunCardControls, RoutineRunMarkerModel } from "@openbot/ui/data";
import { threadLists } from "@openbot/ui/features/conversation/threads/thread-items";
import { MAIN_THREAD_ID } from "@openbot/ui/features/conversation/threads/thread-types";
import { createMemo, createSignal, onSettled } from "solid-js";
import { toAgentMessage } from "../src/app-message-projection";
import type { ConversationThreads } from "../src/features/conversation/conversation-types";
import { StoryConversation } from "./conversation-story-support";
import { requireFixture, STORY_AGENTS, STORY_SERVERS } from "./fixtures";

const agent = { ...requireFixture(STORY_AGENTS[0], "Story agent"), name: "Atlas" };
const question = "Which branch should I check?";
const release = "release";
const source = "planning";

const examples = {
  [release]: {
    title: "Build check",
    instruction: "Check the latest desktop build and tell me if we can ship it.",
    progress: "Running tests on main",
    result: "All tests passed on main. The desktop build is ready to ship.",
    started: 48,
  },
  issues: {
    title: "Review open issues",
    instruction: "Find any reports that could block the release.",
    progress: "Checking new reports from the support team",
    result: "There are no new blockers.",
    started: 46,
  },
  notes: {
    title: "Draft release notes",
    instruction: "Write a short summary of the changes in this release.",
    progress: "Reviewing merged changes",
    result: "The draft has 12 entries in 3 groups: New, Better and Fixed.",
    started: 130,
  },
  downloads: {
    title: "Verify downloads",
    instruction: "Check the download links on the release page.",
    progress: "Checking the Windows installer",
    result: "All installers are available.",
    started: 39,
  },
  translations: {
    title: "Check translations",
    instruction: "Check the release notes in each language.",
    progress: "Comparing the German and French notes",
    result: "The release notes are ready.",
    started: 38,
  },
  docs: {
    title: "Update the help center",
    instruction: "Check the instructions for offline uploads.",
    progress: "Reading the upload guide",
    result: "The guide covers offline uploads.",
    started: 36,
  },
  support: {
    title: "Review support requests",
    instruction: "Find support requests about uploads.",
    progress: "Reading new requests",
    result: "No new requests mention uploads.",
    started: 35,
  },
  checksums: {
    title: "Compare checksums",
    instruction: "Verify the checksums of the published files.",
    progress: "Checking the macOS download",
    result: "The checksums match.",
    started: 33,
  },
};
export type RoutinePhase =
  | "running"
  | "question"
  | "succeeded"
  | "failed"
  | "queued"
  | "cancelled"
  | "long"
  | "group"
  | "overlap"
  | "many"
  | "pinned"
  | "thread";
type Run = keyof typeof examples;
type Status = RoutineRunMarkerModel["status"];

const prompt: Extract<AgentEvent, { type: "prompt" }> = {
  type: "prompt",
  agentId: agent.id,
  threadId: release,
  turnId: release,
  requestId: "choose-branch",
  questions: [
    {
      id: "branch",
      header: "Branch",
      question,
      isSecret: false,
      options: [
        { label: "main", description: "Check the current release." },
        { label: "preview", description: "Check the next release." },
      ],
    },
  ],
};

function routineExampleTitle(phase: RoutinePhase) {
  return phase === "long"
    ? "Desktop release check for macOS, Windows and Linux on the stable branch"
    : examples[release].title;
}

export function RoutineConversation(props: { phase: RoutinePhase; showLaterMessages?: boolean }) {
  const now = Date.now();
  const at = (seconds: number) => new Date(now - seconds * 1000).toISOString();
  const group = () => props.phase === "group" || props.phase === "pinned" || props.phase === "thread";
  const runs = (): Run[] => {
    if (props.phase === "many")
      return ["notes", release, "issues", "downloads", "translations", "docs", "support", "checksums"];
    if (props.phase === "overlap") return [release, "issues"];
    return group() ? [release, "issues", "notes"] : [release];
  };
  const [tab, setTab] = createSignal<string>(props.phase === "thread" ? source : MAIN_THREAD_ID);
  const [opened, setOpened] = createSignal<readonly string[]>([]);
  const open = (id: string) => {
    if (runs().some((run) => run === id)) setOpened((ids) => (ids.includes(id) ? ids : [...ids, id]));
    setTab(id);
  };
  const [outcomes, setOutcomes] = createSignal<Partial<Record<Run, Status>>>({});
  const [branch, setBranch] = createSignal("main");
  const [sent, setSent] = createSignal<ConversationMessage[]>([]);
  const status = (id: Run): Status => {
    const changed = outcomes()[id];
    if (changed) return changed;
    if (id === "notes") return "succeeded";
    if (props.phase === "question" || (props.phase === "many" && id === release)) return "needs-attention";
    if (props.phase === "many") return id === "checksums" ? "queued" : "running";
    if (props.phase === "overlap") return "running";
    if (props.phase === "group" || props.phase === "pinned" || props.phase === "thread" || props.phase === "long")
      return "running";
    return props.phase;
  };
  const working = (id: Run) => ["running", "queued", "needs-attention"].includes(status(id));
  const stop = (id: Run) => setOutcomes((previous) => ({ ...previous, [id]: "cancelled" }));
  const title = (id: Run) => (id === release ? routineExampleTitle(props.phase) : examples[id].title);
  const report = (id: Run) => {
    if (status(id) === "failed") return "The upload test failed. I’d hold the release until it passes.";
    if (status(id) === "succeeded") return examples[id].result.replace("main", branch());
    return undefined;
  };
  const controls = (id: Run): RoutineRunCardControls => ({
    progress: status(id) === "running" ? examples[id].progress : undefined,
    request: status(id) === "needs-attention" ? "question" : undefined,
    question: status(id) === "needs-attention" ? question : undefined,
    details: () => ({
      instruction: examples[id].instruction,
      steps: [],
      answer: id === release ? undefined : report(id),
      endedAt: working(id) ? undefined : at(id === "notes" ? 31 : 2),
    }),
    onOpenThread: () => open(id),
    onStop: working(id) ? () => stop(id) : undefined,
  });
  const conversation = createMemo(() => {
    const messages: ConversationMessage[] = [
      {
        id: "ship",
        author: "user",
        text: "Can we ship the desktop update today?",
        createdAt: at(175),
        status: "completed",
      },
      {
        id: "prepare",
        author: "assistant",
        text: "I’ll check the build and the release notes.",
        createdAt: at(170),
        status: "completed",
      },
    ];
    for (const id of runs()) {
      if ((props.phase === "overlap" && id === "issues") || id === "downloads") {
        messages.push({
          id: "between-runs",
          author: "user",
          text: "Check the open issues and the download links, too.",
          createdAt: at(examples[id].started + 1),
          status: "completed",
        });
      }
      const current = status(id);
      const createdAt = at(examples[id].started);
      messages.push({
        id: routineCardMessageId(id),
        author: "system",
        source: "system",
        text: title(id),
        createdAt,
        status: "completed",
        routine: { routineId: id, runId: id, name: title(id), scheduledFor: createdAt },
        itemType: current === "queued" ? "routine" : routineRunConversationEventItemType(current, id, id),
      });
    }
    messages.push(
      { id: "changes", author: "user", text: "What changed in this version?", createdAt: at(28), status: "completed" },
      {
        id: "uploads",
        author: "assistant",
        text: "Uploads now resume when your connection comes back.",
        createdAt: at(25),
        status: "completed",
      },
    );
    if (props.showLaterMessages || props.phase === "pinned" || props.phase === "thread") {
      const followUps = [
        "What should we test before we ship?",
        "Start an upload, disconnect, then reconnect. Check that the file arrives once and opens correctly.",
        "Which files should we use?",
        "Try a photo, a ZIP file and a video. Use the video to check a slow connection.",
        "What if I cancel an upload while I’m offline?",
        "It should stay cancelled when you reconnect.",
        "Add that to the test plan.",
        "Added. I’ll also check that the next file in the queue starts.",
        "Can you draft a release note?",
        "Uploads now resume automatically when you reconnect. You don’t need to select the file again.",
        "Can you make it shorter?",
        "Uploads pick up where they left off when you reconnect.",
        "Use that one. What should the heading be?",
        "I’d use **Resume interrupted uploads**.",
        "Keep the heading short, too.",
        "**Resumable uploads**\n\nUploads pick up where they left off when you reconnect.",
      ];
      for (const [index, text] of followUps.entries()) {
        messages.push({
          id: `follow-up-${index}`,
          author: index % 2 === 0 ? "user" : "assistant",
          text,
          createdAt: at(20 - index),
          status: "completed",
        });
      }
    }
    messages.push(...sent());
    if (report(release))
      messages.push({
        id: routineReportMessageId(release),
        author: "assistant",
        text: report(release) ?? "",
        createdAt: at(2),
        status: "completed",
        replyToMessageId: routineCardMessageId(release),
      });
    return messages;
  });
  const send = async (text: string) => {
    const id = crypto.randomUUID();
    setSent((rows) => [
      ...rows,
      { id, author: "user", text, createdAt: new Date().toISOString(), status: "completed" },
    ]);
    return { messageId: id };
  };
  const threads = createMemo<ConversationThreads>(() => {
    const tasks = runs().map(
      (id): AgentTask => ({
        id,
        agentId: agent.id,
        threadId: id,
        title: title(id),
        origin: "agent",
        state: status(id) === "queued" ? "queued" : working(id) ? "running" : "idle",
        outcome: working(id)
          ? null
          : status(id) === "failed"
            ? "failed"
            : status(id) === "succeeded"
              ? "completed"
              : "interrupted",
        hold: null,
        activeTurnId: working(id) ? id : null,
        progress: controls(id).progress ?? null,
        error: null,
        queuedMessages: [],
        createdAt: at(examples[id].started),
        updatedAt: at(2),
        closedAt: null,
        routineId: id,
        routineThreadOpened: opened().includes(id),
      }),
    );
    if (props.phase === "thread")
      tasks.push({
        id: source,
        threadId: source,
        origin: "user",
        agentId: agent.id,
        title: "Release planning",
        state: "idle",
        outcome: null,
        hold: null,
        activeTurnId: null,
        progress: null,
        error: null,
        queuedMessages: [],
        createdAt: at(189),
        updatedAt: at(3),
        closedAt: null,
      });
    const lists = threadLists({
      tasks,
      open: tasks.filter((item) => item.id === tab() || item.id === source).map((item) => item.id),
      mainUpdatedAt: at(2),
      draft: false,
      draftTitle: "",
      hidden: new Set(),
      waitsFor: (task) => (task.id === release && status(release) === "needs-attention" ? "question" : undefined),
    });
    const task = tasks.find((item) => item.id === tab());
    const current = runs().find((id) => id === tab());
    const history: ConversationMessage[] = current
      ? [
          {
            id: "instruction",
            author: "user",
            source: "routine",
            text: examples[current].instruction,
            status: "completed",
            createdAt: at(examples[current].started),
          },
          {
            id: "work",
            author: "assistant",
            text: report(current) ?? examples[current].progress,
            status: "completed",
            createdAt: at(2),
          },
        ]
      : conversation();
    const back = () => open(MAIN_THREAD_ID);
    return {
      header: {
        ...lists,
        activeId: tab(),
        canStartNew: false,
        onOpen: (id) => open(id),
        onNew: back,
        onClose: back,
        onCloseOthers: () => {},
        onCloseToTheLeft: () => {},
        onCloseToTheRight: () => {},
        onMove: () => {},
        onRestore: back,
      },
      side: { tabs: [], thread: () => undefined, onToSide: () => {}, onToChat: back, onClose: back, onMove: () => {} },
      open: task,
      tasks,
      limit: props.phase === "many" ? 6 : 4,
      running: runs().filter(working).length,
      conversation: task
        ? {
            agentId: agent.id,
            threadId: task.threadId,
            activeTurnId: task.activeTurnId,
            revision: 1,
            messages: history,
          }
        : undefined,
      olderMessages: undefined,
      newerMessages: undefined,
      approval: undefined,
      acceptsFiles: false,
      acceptsReplies: false,
      onSend: async (text) => {
        await send(text);
        return true;
      },
      onStop: () => {
        if (current) stop(current);
      },
      onRead: undefined,
      onRespondApproval: async () => true,
      contextState: undefined,
      branchSource: () => undefined,
      routineCard: (run) => controls(runs().find((id) => id === run.runId) ?? release),
      routineThread: (id) => () => open(id),
      onOpenRoutineThread: async (id) => {
        open(id);
        return true;
      },
      onOpenRoutineRun: async (id) => {
        open(id);
        return true;
      },
      focusMessage: null,
      onOpenMessage: async () => false,
    };
  });

  onSettled(() => {
    for (const id of runs())
      void window.openbot.events.saveRoutine(
        {
          id,
          owner: { kind: "agent", id: agent.id },
          name: title(id),
          instruction: examples[id].instruction,
          active: false,
          timezone: "UTC",
          trigger: { kind: "schedule", schedule: { kind: "weekdays", time: "10:32" } },
        },
        STORY_SERVERS[0].id,
      );
  });
  const main = createMemo(() =>
    props.phase === "thread" ? [] : conversation().map((message) => toAgentMessage(message, agent.id)),
  );
  const threadPrompt = () => (tab() === release && status(release) === "needs-attention" ? prompt : undefined);
  return (
    <StoryConversation
      agent={agent}
      agents={[agent]}
      messages={main()}
      availableRoutineIds={runs()}
      threads={threads()}
      prompt={threadPrompt()}
      onAnswerPrompt={async (answers) => {
        setBranch(answers.branch?.[0] ?? "main");
        setOutcomes((previous) => ({ ...previous, [release]: "succeeded" }));
        open(MAIN_THREAD_ID);
        return true;
      }}
      onSendMessage={send}
    />
  );
}
