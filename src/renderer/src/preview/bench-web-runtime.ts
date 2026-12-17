import type { ConversationMessage, ConversationTurnTrace } from "@openbot/contracts/ipc";
import type { WebRuntimeFactory } from "../features/web-client/web-client-context";
import type { WebWorkspaceRuntime } from "../features/web-client/web-runtime";
import { createMockOpenBot } from "./mock-openbot";
import { mockWebRuntimeFor } from "./mock-web-runtime";

interface WebBench {
  ready: Promise<string>;
  calls: Record<string, number>;
  agentNames: { open: string; other: string };
  resetCalls: () => void;
  idle: () => Promise<void>;
  stream: (tokens: number, marker: string, other?: boolean) => Promise<void>;
  append: (count: number, prefix: string) => void;
}

const DEFAULT_SEEDED_MESSAGES = 160;
const START = Date.parse("2026-10-01T09:00:00.000Z");

function benchOptions(): { messages: number; rich: boolean; steps: boolean } {
  const query = new URLSearchParams(globalThis.location?.search ?? "");
  const requested = Number(query.get("benchMessages"));
  const content = query.get("benchContent");
  return {
    messages: Number.isInteger(requested) && requested > 0 ? requested : DEFAULT_SEEDED_MESSAGES,
    rich: content === "rich" || content === "steps",
    steps: content === "steps",
  };
}

function stepNote(
  turnId: string,
  createdAt: string,
  text: string,
  status: "streaming" | "completed",
): ConversationMessage {
  return {
    id: `${turnId}-note`,
    turnId,
    author: "assistant",
    source: "assistant",
    itemType: "commentary",
    text,
    createdAt,
    status,
  };
}

function richReplyText(index: number): string {
  const body = [
    `## Item ${index - 1}`,
    "",
    `I checked the release notes, ${index % 7} open issues and the last build log for item ${index - 1}.`,
    "",
    `- **Status:** ready, with ${index} files touched across \`src/main\` and \`packages/ui\`.`,
    "- **Risk:** low; the tests pass on macOS, Windows and Linux.",
    "- **Follow-up:** watch the nightly run and the crash reports for one day.",
    "",
  ];
  if (index % 4 === 1) {
    body.push("```ts");
    for (let line = 0; line < 18; line++)
      body.push(
        `export function step${index}_${line}(input: number): number { return input * ${line + 1} + ${index}; }`,
      );
    body.push("```", "");
  }
  if (index % 10 === 3) {
    body.push("| Platform | Build | Tests | Time |", "| --- | --- | --- | ---: |");
    for (const platform of ["macOS", "Windows", "Linux", "Web"])
      body.push(`| ${platform} | passed | ${200 + index} passed | ${(index % 9) + 3} min |`);
    body.push("");
  }
  body.push(
    `The change keeps the old behavior for item ${index - 2}, and the migration preserves every row. I will keep watching the build and tell you when it finishes.`,
  );
  return body.join("\n");
}

function richTrace(turnId: string, endedAt: number): ConversationTurnTrace {
  const at = (offsetMs: number) => new Date(endedAt - 6_400 + offsetMs).toISOString();
  return {
    startedAt: at(0),
    endedAt: new Date(endedAt).toISOString(),
    steps: [
      { id: `${turnId}:thought`, kind: "reasoning", startedAt: at(180), endedAt: at(1_420) },
      {
        id: `${turnId}:read`,
        kind: "tool",
        text: "Reading the release notes…",
        startedAt: at(1_500),
        endedAt: at(2_260),
      },
      {
        id: `${turnId}:command`,
        kind: "tool",
        command: "bun run test:changed",
        startedAt: at(2_340),
        endedAt: at(3_910),
      },
      {
        id: `${turnId}:edit`,
        kind: "tool",
        text: "Making the requested changes…",
        startedAt: at(4_020),
        endedAt: at(5_480),
      },
    ],
    tokens: 18_400,
  };
}

function seededText(index: number): string {
  if (index % 2 === 0)
    return `Question ${index}: can you check the release notes and the open issues for item ${index}?`;
  const body = [
    `Here is what I found for item ${index - 1}.`,
    "",
    `- **Status:** the change is ready, with ${index} files touched.`,
    "- **Risk:** low; the tests pass on every platform.",
    "",
  ];
  if (index % 6 === 1) body.push("```ts", `export const item${index} = { id: ${index}, ready: true };`, "```", "");
  body.push("I will keep watching the build and tell you when it finishes.");
  return body.join("\n");
}

function token(index: number): string {
  if (index % 40 === 39) return "\n\n";
  return `word${index % 97} `;
}

const nextTask = () =>
  new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(null);
  });

export const createBenchWebRuntime: WebRuntimeFactory = (_accountId, events) => {
  const mock = createMockOpenBot();
  const base = mockWebRuntimeFor(mock, events);
  const calls: Record<string, number> = {};
  let running = 0;
  let resolveReady: (agentId: string) => void = () => {};
  const ready = new Promise<string>((resolve) => {
    resolveReady = resolve;
  });
  let agentId = "";
  let otherAgentId = "";
  const agentNames = { open: "", other: "" };

  async function seed(): Promise<void> {
    const [agent, other] = await mock.api.agent.listAgents();
    if (!agent || !other) throw new Error("The mock host needs two agents.");
    agentId = agent.id;
    otherAgentId = other.id;
    agentNames.open = agent.name;
    agentNames.other = other.name;
    const options = benchOptions();
    mock.updateConversationSnapshot(agentId, (snapshot) => {
      const messages: ConversationMessage[] = [];
      for (let index = 0; index < options.messages; index++) {
        const user = index % 2 === 0;
        const turnId = `bench-turn-${Math.floor(index / 2)}`;
        const createdAt = START + index * 60_000;
        if (options.steps && !user)
          messages.push(
            stepNote(turnId, new Date(createdAt - 30_000).toISOString(), `Checking item ${index - 1}.`, "completed"),
          );
        messages.push({
          id: `bench-${index}`,
          turnId,
          author: user ? "user" : "assistant",
          source: user ? "user" : "assistant",
          text: options.rich && !user ? richReplyText(index) : seededText(index),
          createdAt: new Date(createdAt).toISOString(),
          status: "completed",
          ...(options.rich && !user && { trace: richTrace(turnId, createdAt) }),
        });
      }
      snapshot.messages = messages;
      snapshot.activeTurnId = null;
    });
    resolveReady(agentId);
  }

  function counted<Args extends unknown[], Result>(
    name: string,
    call: (...args: Args) => Promise<Result>,
  ): (...args: Args) => Promise<Result> {
    return async (...args) => {
      calls[name] = (calls[name] ?? 0) + 1;
      running += 1;
      try {
        return await call(...args);
      } finally {
        running -= 1;
      }
    };
  }
  const runtime: WebWorkspaceRuntime = {
    ...base,
    connect: counted("connect", async (...args) => {
      await seed();
      return base.connect(...args);
    }),
    listHosts: counted("listHosts", base.listHosts),
    listAgents: counted("listAgents", base.listAgents),
    conversation: counted("conversation", (id, before, fromHost) => {
      if (before !== undefined) calls.conversationOlder = (calls.conversationOlder ?? 0) + 1;
      return base.conversation(id, before, fromHost);
    }),
    conversationReads: counted("conversationReads", base.conversationReads),
    markRead: counted("markRead", base.markRead),
    queue: counted("queue", base.queue),
    status: counted("status", base.status),
    models: counted("models", base.models),
    ...(base.getSidebarLayout && { getSidebarLayout: counted("getSidebarLayout", base.getSidebarLayout) }),
    ...(base.accountUsage && { accountUsage: counted("accountUsage", base.accountUsage) }),
  };

  async function idle(): Promise<void> {
    for (let quiet = 0; quiet < 3; ) {
      await nextTask();
      quiet = running === 0 ? quiet + 1 : 0;
    }
  }

  async function stream(tokens: number, marker: string, other = false): Promise<void> {
    const target = other ? otherAgentId : agentId;
    const threadId = mock.readConversationSnapshot(target).threadId ?? `thread-${target}`;
    const turnId = `bench-stream-${Date.now()}`;
    const messageId = `${turnId}-reply`;
    const createdAt = new Date().toISOString();
    const steps = benchOptions().steps;
    const note = "Checking the build and the open issues.";
    mock.emitAgentEvent({ type: "turn-started", agentId: target, threadId, turnId });
    await idle();
    if (steps) {
      mock.emitConversationDelta({
        agentId: target,
        threadId,
        turnId,
        messageId: `${turnId}-note`,
        delta: note,
        createdAt,
        itemType: "commentary",
      });
      await idle();
    }
    let text = "";
    for (let index = 0; index < tokens; index++) {
      const delta = index === tokens - 1 ? marker : token(index);
      text += delta;
      mock.emitConversationDelta({ agentId: target, threadId, turnId, messageId, delta, createdAt });
      await nextTask();
    }
    mock.updateConversationSnapshot(target, (snapshot) => {
      snapshot.activeTurnId = null;
      snapshot.messages = [
        ...snapshot.messages,
        ...(steps ? [stepNote(turnId, createdAt, note, "completed")] : []),
        { id: messageId, turnId, author: "assistant", source: "assistant", text, createdAt, status: "completed" },
      ];
    });
    mock.emitAgentEvent({ type: "turn-completed", agentId: target, threadId, turnId, status: "completed" });
    await idle();
  }

  function append(count: number, prefix: string): void {
    const createdAt = new Date().toISOString();
    mock.updateConversationSnapshot(otherAgentId, (snapshot) => {
      const added: ConversationMessage[] = [];
      for (let index = 0; index < count; index++) {
        added.push({
          id: `bench-${prefix}-${index}`,
          turnId: `bench-${prefix}-turn-${index}`,
          author: "assistant",
          source: "assistant",
          text: `${prefix} ${index}: the build is still running.`,
          createdAt,
          status: "completed",
        });
      }
      snapshot.messages = [...snapshot.messages, ...added];
    });
  }

  const bench: WebBench = {
    ready,
    calls,
    agentNames,
    resetCalls: () => {
      for (const name of Object.keys(calls)) delete calls[name];
    },
    idle,
    stream,
    append,
  };
  Object.assign(globalThis, { openbotWebBench: bench });
  return runtime;
};
