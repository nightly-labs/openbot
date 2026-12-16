import {
  type AgentSummary,
  type AttachmentSummary,
  AVATAR_HUES,
  type ChannelMessage,
  type ChannelTask,
  CONVERSATION_TRACE_STEP_LIMIT,
  type ConversationMessage,
  type ConversationTraceStep,
  type RoutineSchedule,
} from "@openbot/contracts/ipc";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { strToU8, zlibSync } from "fflate";
import { AgentRoutineStore } from "../src/backend/agent-routine-store";
import type { AgentStore } from "../src/backend/agent-store";
import { ChannelRoutineStore } from "../src/backend/channel-routine-store";
import { ChannelStore } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { MailboxStore } from "../src/backend/mailbox-store";

export interface SeedScale {
  agents: number;
  messages: number;
  channels: number;
  channelMessages: number;
  attachments: number;
  tools: number;
  outputLines: number;
  routines: number;
}

export const NO_SCALE: SeedScale = {
  agents: 0,
  messages: 0,
  channels: 0,
  channelMessages: 0,
  attachments: 0,
  tools: 0,
  outputLines: 0,
  routines: 0,
};

const SCALE_KEYS: readonly (keyof SeedScale)[] = [
  "agents",
  "messages",
  "channels",
  "channelMessages",
  "attachments",
  "tools",
  "outputLines",
  "routines",
];

const SCALE_LIMITS: Record<keyof SeedScale, number> = {
  agents: 500,
  messages: 50_000,
  channels: 100,
  channelMessages: 50_000,
  attachments: 200,
  tools: CONVERSATION_TRACE_STEP_LIMIT,
  outputLines: 5_000,
  routines: 20,
};

export function parseSeedScale(raw: string): SeedScale {
  const scale: SeedScale = { ...NO_SCALE };
  let channelMessagesSet = false;
  for (const part of raw.split(",")) {
    const [name, value, ...rest] = part.trim().split(":");
    if (!isOneOf(SCALE_KEYS, name) || value === undefined || rest.length > 0) {
      throw new Error(`--scale takes key:count pairs from ${SCALE_KEYS.join(", ")}; got "${part}".`);
    }
    const count = Number(value);
    if (!Number.isInteger(count) || count < 0 || count > SCALE_LIMITS[name]) {
      throw new Error(`--scale ${name} must be an integer from 0 to ${SCALE_LIMITS[name]}; got "${value}".`);
    }
    scale[name] = count;
    if (name === "channelMessages") channelMessagesSet = true;
  }
  if (!channelMessagesSet) scale.channelMessages = scale.messages;
  if (scale.routines > 0 && scale.agents === 0 && scale.channels === 0) {
    throw new Error(
      "--scale routines go into the scaled agents and channels, so agents or channels must be at least 1.",
    );
  }
  if (scale.attachments > 0 && scale.agents === 0) {
    throw new Error("--scale attachments go into the first scaled agent, so agents must be at least 1.");
  }
  return scale;
}

export function scaleAgentId(index: number): string {
  return `scale-${String(index + 1).padStart(3, "0")}`;
}

export function scaleChannelId(index: number): string {
  return `scale-channel-${String(index + 1).padStart(3, "0")}`;
}

const TOPICS = [
  "the onboarding flow",
  "the billing export",
  "the search index",
  "the release checklist",
  "the sync protocol",
  "the settings page",
  "the crash report",
  "the pricing test",
];

export function scaledReply(index: number): string {
  const topic = TOPICS[index % TOPICS.length] ?? "the plan";
  const paragraphs = [
    `## Notes on ${topic} (${index})`,
    "",
    `I read ${topic} again and compared it with the last report. The main change is in \`step ${index % 7}\`: ` +
      "it now waits for the write to finish before it returns, which removes the race we saw last week. " +
      "See [the design note](https://example.com/notes) for the full reasoning.",
    "",
    "- Keep the old path behind the flag until the next release.",
    `- Move the ${index % 3 === 0 ? "retry" : "timeout"} into one place.`,
    "- Add a test for the empty case.",
  ];
  if (index % 4 === 1) {
    paragraphs.push(
      "",
      "```ts",
      `export function step${index}(input: readonly number[]): number {`,
      "  let total = 0;",
      "  for (const value of input) {",
      "    if (value < 0) continue;",
      "    total += value * 2;",
      "  }",
      "  return total;",
      "}",
      "```",
    );
  }
  if (index % 6 === 3) {
    paragraphs.push(
      "",
      "| Case | Before | After |",
      "| --- | ---: | ---: |",
      `| cold | ${100 + (index % 50)} ms | ${60 + (index % 30)} ms |`,
      `| warm | ${40 + (index % 20)} ms | ${25 + (index % 10)} ms |`,
    );
  }
  return paragraphs.join("\n");
}

function scaledRequest(index: number): string {
  const topic = TOPICS[index % TOPICS.length] ?? "the plan";
  return `Check ${topic} again and tell me what changed since step ${index}.`;
}

function scaledMessages(
  prefix: string,
  count: number,
  tools: number,
  outputLines: number,
  now: number,
): ConversationMessage[] {
  const messages: ConversationMessage[] = [];
  for (let index = 0; index < count; index += 1) {
    const author = index % 2 === 0 ? "user" : "assistant";
    const createdAt = now - 60 * 60_000 - (count - index) * 60_000;
    const turnId = tools > 0 ? `${prefix}-turn-${index - (index % 2)}` : undefined;
    if (author === "assistant" && turnId !== undefined) {
      messages.push(...toolTurnMessages(turnId, index, tools, outputLines, createdAt - 59_000, createdAt));
      continue;
    }
    messages.push({
      id: `${prefix}-${index}`,
      ...(turnId === undefined ? {} : { turnId }),
      author,
      source: author,
      text: author === "user" ? scaledRequest(index) : scaledReply(index),
      createdAt: new Date(createdAt).toISOString(),
      status: "completed",
    });
  }
  return messages;
}

const NARRATIONS = [
  "I start with the callers, so I know what the change touches.",
  "The callers are clear. Now I read the files and run the tests.",
  "Two tests failed on the first run. I fix the order and run them again.",
];

function toolTurnMessages(
  turnId: string,
  index: number,
  tools: number,
  outputLines: number,
  start: number,
  end: number,
) {
  const topic = TOPICS[index % TOPICS.length] ?? "the plan";
  const span = (end - start) / (tools + 1);
  const narrations = Math.min(NARRATIONS.length, tools);
  const commentary = (id: string, text: string, at: number): ConversationMessage => ({
    id,
    turnId,
    author: "assistant",
    text,
    createdAt: new Date(at).toISOString(),
    status: "completed",
    itemType: "commentary",
  });
  const messages = [
    commentary(
      `${turnId}:reasoning`,
      `**Planning the check**\n\nI compare ${topic} with the last report, then run the tests for \`step ${index % 7}\`.`,
      start + span / 2,
    ),
  ];
  for (let narration = 0; narration < narrations; narration += 1) {
    const at = start + ((narration + 1) * (end - start)) / (narrations + 1);
    messages.push(commentary(`${turnId}:narration:${narration}`, NARRATIONS[narration] ?? "", at));
  }
  const steps: ConversationTraceStep[] = [];
  for (let step = 0; step < tools; step += 1) steps.push(traceStep(index, step, start + (step + 1) * span, span));
  messages.push({
    id: `${turnId}:assistant`,
    turnId,
    author: "assistant",
    text: `${scaledReply(index)}\n\n${largeOutput(index, outputLines)}`,
    createdAt: new Date(end).toISOString(),
    status: "completed",
    itemType: "agentMessage",
    trace: { startedAt: new Date(start).toISOString(), endedAt: new Date(end).toISOString(), steps },
  });
  return messages;
}

function traceStep(index: number, step: number, at: number, span: number): ConversationTraceStep {
  const file = `src/features/step-${index % 7}/part-${step}.ts`;
  const base = {
    id: `toolu_${index}_${step}`,
    kind: "tool" as const,
    startedAt: new Date(at).toISOString(),
    endedAt: new Date(at + span * 0.8).toISOString(),
  };
  if (step % 4 === 0)
    return { ...base, text: `Search for callers of step${index}`, command: `rg -n "step${index}" src` };
  if (step % 4 === 1) return { ...base, text: `Read ${file}` };
  if (step % 4 === 3) return { ...base, text: `Edit ${file}` };
  const command = `bun run test:desktop -- ${file.replace(/\.ts$/, ".test.ts")}`;
  if (step % 8 !== 6) return { ...base, text: `Run the tests for part ${step}`, command };
  return {
    ...base,
    text: `Run the tests for part ${step}`,
    command,
    failed: true,
    error: `Process exited with code 1: 2 of ${12 + (step % 9)} tests failed in part-${step}.test.ts (expected 3 entries, got 2).`,
  };
}

function largeOutput(index: number, outputLines: number): string {
  const lines: string[] = [];
  if (index % 4 === 3) {
    lines.push("```text");
    const tests = outputLines > 0 ? outputLines : 80;
    for (let test = 0; test < tests; test += 1) {
      const mark = test % 23 === 5 ? "\u2717" : "\u2713";
      lines.push(
        ` ${mark} src/features/step-${index % 7}/part-${test}.test.ts > keeps the order (${12 + (test % 40)} ms)`,
      );
    }
    lines.push(` Tests  ${tests - Math.ceil(tests / 23)} passed | ${Math.ceil(tests / 23)} failed (${tests})`, "```");
  } else {
    lines.push("```ts");
    const parts = outputLines > 0 ? Math.ceil(outputLines / 6) : 20;
    for (let part = 0; part < parts; part += 1) {
      lines.push(
        `export function part${part}(input: readonly Entry[], limit = ${(part + 1) * 10}): Entry[] {`,
        `  const kept = input.filter((entry) => entry.step === ${part} && entry.size < limit);`,
        "  kept.sort((left, right) => left.createdAt.localeCompare(right.createdAt));",
        `  return kept.slice(0, ${part + 5});`,
        "}",
        "",
      );
    }
    lines.push("```");
  }
  return ["Full output:", "", ...lines].join("\n");
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(strToU8(type), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

export function largePng(width: number, height: number, seed: number): Uint8Array {
  const raw = new Uint8Array(height * (1 + width * 3));
  let state = seed || 1;
  for (let y = 0; y < height; y += 1) {
    const row = y * (1 + width * 3);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      state = (state * 1_103_515_245 + 12_345) >>> 0;
      const noise = state >>> 27;
      const offset = row + 1 + x * 3;
      raw[offset] = ((x * 255) / width + noise) & 0xff;
      raw[offset + 1] = ((y * 255) / height + noise) & 0xff;
      raw[offset + 2] = (seed * 37 + noise) & 0xff;
    }
  }
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 2, 0, 0, 0], 8);
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", zlibSync(raw, { level: 1 })),
    pngChunk("IEND", new Uint8Array()),
  ];
  const png = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

function scaledTask(
  channelId: string,
  taskId: string,
  requestMessageId: string,
  ownerAgentId: string,
  instruction: string,
): ChannelTask {
  return {
    id: taskId,
    channelId,
    parentTaskId: null,
    rootTaskId: taskId,
    ownerAgentId,
    requestMessageId,
    instruction,
    attachmentDraftIds: [],
    expectedResult: "Complete the requested work and report the result.",
    sourceMessageIds: [requestMessageId],
    dependencies: [],
    resources: ["host"],
    state: "completed",
    revision: 0,
    assignmentCount: 1,
    error: null,
  };
}

export interface ScaledSeedOptions {
  agentStore: AgentStore;
  mailbox: MailboxStore;
  scale: SeedScale;
  agentModel: Pick<AgentSummary, "provider" | "model" | "reasoningEffort">;
  channelMembers: readonly string[];
  now: number;
  transferDirectories: string[];
}

export async function seedScale(options: ScaledSeedOptions): Promise<void> {
  const { agentStore, mailbox, scale, agentModel, channelMembers, now, transferDirectories } = options;
  for (let index = 0; index < scale.agents; index += 1) {
    const agentId = scaleAgentId(index);
    const name = `Scale ${index + 1}`;
    await runCauseEffect(agentStore.getOrCreate(agentId, name, "Benchmark agent"));
    await runCauseEffect(
      agentStore.updateAgent({
        agentId,
        name,
        title: "Benchmark agent",
        description: "Holds a long, generated conversation for resource benchmarks.",
        provider: agentModel.provider,
        model: agentModel.model,
        reasoningEffort: agentModel.reasoningEffort,
        avatarSeed: agentId,
        avatarHue: AVATAR_HUES[index % AVATAR_HUES.length] ?? null,
      }),
    );
    const threadId = await runCauseEffect(agentStore.ensureThreadId(agentId));
    const messages = scaledMessages(agentId, scale.messages, scale.tools, scale.outputLines, now);
    if (index === 0) {
      for (let image = 0; image < scale.attachments; image += 1) {
        const attachment: AttachmentSummary = await runCauseEffect(
          mailbox.storeGeneratedAttachment({
            name: `scale-image-${image + 1}.png`,
            mimeType: "image/png",
            bytes: largePng(2_400, 1_600, image + 1),
            ownerAgentId: agentId,
            ownerThreadId: threadId,
          }),
        );
        transferDirectories.push(`generated/${attachment.id}`);
        messages.push({
          id: `${agentId}-image-${image}`,
          author: "assistant",
          source: "assistant",
          text: `Image ${image + 1} of the generated set.`,
          createdAt: new Date(now - 30 * 60_000 + image * 1_000).toISOString(),
          status: "completed",
          attachments: [attachment],
        });
      }
    }
    agentStore.database.persistConversation(
      { agentId, threadId, activeTurnId: null, revision: 0, messages },
      "dev-seed.created",
      { seedVersion: 1, scaled: true },
      `dev-seed:scale-conversation:${agentId}`,
    );
  }
  const store = new ChannelStore(agentStore.database);
  for (let index = 0; index < scale.channels; index += 1) {
    const channelId = scaleChannelId(index);
    const [lead = "chief"] = channelMembers;
    let channel = store.update(
      store.create(channelId, {
        name: `Scale channel ${index + 1}`,
        title: "Generated benchmark history",
        instructions: "Answer briefly.",
        members: channelMembers.map((agentId) => ({ agentId })),
        leadAgentId: lead,
      }),
      {},
      `dev-seed:${channelId}`,
    );
    for (const agentId of channelMembers) store.context(channelId, agentId);
    const messages: ChannelMessage[] = [];
    const tasks: ChannelTask[] = [];
    for (let position = 0; position < scale.channelMessages; position += 1) {
      const id = `${channelId}-${position}`;
      const taskId = `${channelId}-task-${Math.floor(position / 2)}`;
      const fromMember = position % 2 === 0;
      const agentId = channelMembers[position % channelMembers.length] ?? lead;
      if (fromMember) tasks.push(scaledTask(channelId, taskId, id, agentId, scaledRequest(position)));
      const author: ChannelMessage["author"] = fromMember
        ? { kind: "member", id: "local", name: "You" }
        : { kind: "agent", id: agentId, name: agentId };
      messages.push({
        id,
        channelId,
        taskId,
        author,
        sequence: 0,
        superseded: false,
        message: {
          id,
          text: fromMember ? scaledRequest(position) : scaledReply(position),
          author: fromMember ? "user" : "assistant",
          createdAt: new Date(now - 60 * 60_000 - (scale.channelMessages - position) * 60_000).toISOString(),
          status: "completed",
          turnId: fromMember ? undefined : `${channelId}-turn-${position}`,
        },
      });
    }
    for (let start = 0; start < messages.length; start += 200) {
      const slice = messages.slice(start, start + 200);
      const sliceTasks = tasks.filter((task) => slice.some((message) => message.id === task.requestMessageId));
      channel = store.update(channel, { messages: slice, tasks: sliceTasks }, `dev-seed:${channelId}:${start}`);
    }
  }
  seedScaledRoutines(agentStore, scale, now);
}

const SCALED_SCHEDULES: readonly RoutineSchedule[] = [
  { kind: "daily", time: "08:30" },
  { kind: "weekdays", time: "09:15" },
  { kind: "weekly", weekday: 3, time: "14:00" },
  { kind: "hourly", minute: 20 },
  { kind: "daily", time: "18:45" },
  { kind: "monthly", day: 12, time: "11:00" },
];
const SCALED_RUN_HISTORY = 6;
const SCALED_RUN_STATUSES = ["succeeded", "succeeded", "failed", "succeeded", "cancelled", "succeeded"] as const;

function scaledSchedule(index: number): RoutineSchedule {
  return SCALED_SCHEDULES[index % SCALED_SCHEDULES.length] ?? { kind: "daily", time: "09:00" };
}

function scaledRunTimes(schedule: RoutineSchedule, now: number): string[] {
  const step = schedule.kind === "hourly" ? 60 * 60_000 : 24 * 60 * 60_000;
  return Array.from({ length: SCALED_RUN_HISTORY }, (_, index) =>
    new Date(Math.floor(now / step) * step - (index + 1) * step).toISOString(),
  );
}

function seedScaledRoutines(agentStore: AgentStore, scale: SeedScale, now: number): void {
  if (scale.routines === 0) return;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const agentRoutines = new AgentRoutineStore(agentStore.database);
  const channelRoutines = new ChannelRoutineStore(agentStore.database);
  const created = new Date(now - 30 * 24 * 60 * 60_000);
  for (let agent = 0; agent < scale.agents; agent += 1) {
    const agentId = scaleAgentId(agent);
    for (let index = 0; index < scale.routines; index += 1) {
      const schedule = scaledSchedule(agent + index);
      const routine = agentRoutines.create(
        {
          agentId,
          name: `Scale routine ${agent + 1}.${index + 1}`,
          instruction: "Write a short status note.",
          active: false,
          timezone,
          schedule,
        },
        created,
      );
      scaledRunTimes(schedule, now).forEach((scheduledFor, position) => {
        const run = agentRoutines.createRun(routine, routine.trigger.id, "scheduled", scheduledFor);
        agentRoutines.updateRunStatus(
          run.id,
          SCALED_RUN_STATUSES[position % SCALED_RUN_STATUSES.length] ?? "succeeded",
        );
      });
    }
  }
  for (let channel = 0; channel < scale.channels; channel += 1) {
    const channelId = scaleChannelId(channel);
    for (let index = 0; index < scale.routines; index += 1) {
      const schedule = scaledSchedule(channel + index + 1);
      const routine = channelRoutines.create(
        {
          channelId,
          name: `Scale channel routine ${channel + 1}.${index + 1}`,
          instruction: "Write a short status note.",
          active: false,
          timezone,
          schedule,
        },
        created,
      );
      scaledRunTimes(schedule, now).forEach((scheduledFor, position) => {
        const run = channelRoutines.createRun(routine, routine.trigger.id, "scheduled", scheduledFor);
        channelRoutines.updateRunStatus(
          run.id,
          SCALED_RUN_STATUSES[position % SCALED_RUN_STATUSES.length] ?? "succeeded",
        );
      });
    }
  }
}
