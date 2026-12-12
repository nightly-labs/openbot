import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentPromptResolution, AgentSummary, ChannelMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-routed-question-release-e2e");
const OWNER = { id: "member-owner", name: "Owner" };
const OTHER = { id: "member-other", name: "Other" };
const FIRST_REQUEST = "Draft the launch post.";
const FOLLOW_UP = "Add a short summary at the end.";
const WAIT_MS = 5_000;

type CaseName = "samePerson" | "otherPerson" | "questionAfterFollowUp" | "oneMember";

interface Release {
  agentId: string;
  threadId: string;
  turnId: string;
}

interface CaseReport {
  routedOwner: string | null;
  releases: Release[];
}

interface Report {
  cases: Partial<Record<CaseName, CaseReport>>;
  passed: boolean;
  failure?: string;
}
const report: Report = { cases: {}, passed: false };

const agent = (id: string, name: string): AgentSummary => ({
  id,
  name,
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "low",
  threadId: null,
  workspacePath: "/workspace",
  preview: "",
  updatedAt: null,
  avatarSeed: id,
  avatarHue: null,
  avatarUrl: null,
});
const lead = agent("agent-lead", "Lead");
const writer = agent("agent-writer", "Writer");
const editor = agent("agent-editor", "Editor");
const agents = [lead, writer, editor];

async function until<T>(read: () => T | undefined, what: string): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const value = read();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}`);
    await new Promise((done) => setImmediate(done));
  }
}

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-routed-question-release-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;
const busyWriters = new Set<string>();
const routedWaits = new Set<string>();
const questionsAtRouting = new Map<string, () => void>();
const releases: Release[] = [];

const followUpOwner = (channelId: string) =>
  channels?.store.tasks(channelId).find((task) => task.instruction === FOLLOW_UP)?.ownerAgentId ?? null;

const questionCard = (
  channelId: string,
  taskId: string,
  turnId: string,
  resolution: AgentPromptResolution | null = null,
): ChannelMessage => {
  const id = randomUUID();
  return {
    id,
    channelId,
    sequence: 0,
    author: { kind: "agent", id: writer.id, name: writer.name },
    taskId,
    superseded: false,
    message: {
      id,
      text: "",
      author: "assistant",
      createdAt: new Date().toISOString(),
      status: "completed",
      turnId,
      questionPrompt: {
        requestId: `question-${turnId}`,
        questions: [
          { id: "tone", header: "Tone", question: "Which tone should the post use?", isSecret: false, options: null },
        ],
        resolution,
      },
    },
  };
};

try {
  await Effect.runPromise(database.initialize());
  const service = new ChannelService(
    database,
    new MailboxStore(directory, join(directory, "shared"), database),
    new ChannelImages(join(directory, "channel-images")),
    {
      agents: () => agents,
      generate: () =>
        Effect.sync(() => {
          for (const [channelId, showQuestion] of questionsAtRouting) {
            questionsAtRouting.delete(channelId);
            showQuestion();
          }
          return JSON.stringify({ agentIds: [writer.id] });
        }),
      schedule: () => {},
      interrupt: () => Effect.void,
      busy: (agentId, channelId) => {
        if (agentId !== writer.id || !busyWriters.has(channelId)) return false;
        if (followUpOwner(channelId) === writer.id) routedWaits.add(channelId);
        return true;
      },
      releaseQuestions: (agentId, threadId, turnId) => {
        releases.push({ agentId, threadId, turnId });
      },
      changed: () => {},
      error: (error) => {
        throw error;
      },
    },
  );
  channels = service;

  const runCase = async (
    followUpAuthor: typeof OWNER,
    options: { oneMember?: boolean; questionAfterFollowUp?: boolean } = {},
  ): Promise<CaseReport> => {
    const channelId = randomUUID();
    const turnId = `turn-${randomUUID()}`;
    const members = options.oneMember ? [writer] : agents;
    await runCauseEffect(
      service.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: "Launch",
            title: "Prepare the launch",
            instructions: "",
            members: members.map((item) => ({ agentId: item.id })),
            leadAgentId: options.oneMember ? writer.id : lead.id,
          },
        },
        OWNER,
      ),
    );
    const send = (text: string, recipientAgentId: string | null, author: typeof OWNER) =>
      runCauseEffect(
        service.command(
          {
            type: "send",
            operationId: randomUUID(),
            channelId,
            text,
            recipientAgentId,
            replyToMessageId: null,
            attachmentDraftIds: [],
          },
          author,
        ),
      );

    await send(FIRST_REQUEST, writer.id, OWNER);
    const firstTask = await until(
      () => service.store.tasks(channelId).find((task) => task.instruction === FIRST_REQUEST),
      "the first request",
    );
    const firstTurn = await until(
      () =>
        service.store
          .assignments(channelId)
          .find((item) => item.taskId === firstTask.id && item.agentId === writer.id && item.state === "starting"),
      "the writer's first turn",
    );
    service.store.update(service.store.get(channelId), {
      tasks: [{ ...firstTask, state: "running" }],
      assignments: [{ ...firstTurn, state: "running", turnId }],
    });
    const showQuestion = () =>
      service.store.update(service.store.get(channelId), { messages: [questionCard(channelId, firstTask.id, turnId)] });
    if (options.questionAfterFollowUp) {
      service.store.update(service.store.get(channelId), {
        messages: [questionCard(channelId, firstTask.id, turnId, { status: "answered", responses: {} })],
      });
      questionsAtRouting.set(channelId, showQuestion);
    } else showQuestion();
    busyWriters.add(channelId);
    const before = releases.length;

    await send(FOLLOW_UP, null, followUpAuthor);
    await until(() => (routedWaits.has(channelId) ? true : undefined), "the routed follow-up to wait for the writer");
    const result = {
      routedOwner: followUpOwner(channelId),
      releases: releases.slice(before).filter((release) => release.turnId === turnId),
    };
    busyWriters.delete(channelId);
    service.store.update(service.store.get(channelId), {
      tasks: service.store.tasks(channelId).map((task) => ({ ...task, state: "cancelled" as const })),
      assignments: service.store
        .assignments(channelId)
        .map((assignment) => ({ ...assignment, state: "completed" as const })),
    });
    return result;
  };

  const samePerson = await runCase(OWNER);
  report.cases.samePerson = samePerson;
  assert.equal(samePerson.routedOwner, writer.id, "The lead did not route the follow-up to the writer.");
  assert.equal(samePerson.releases.length, 1, "The routed follow-up did not close the writer's open question.");
  assert.equal(samePerson.releases[0]?.agentId, writer.id);

  const otherPerson = await runCase(OTHER);
  report.cases.otherPerson = otherPerson;
  assert.equal(
    otherPerson.routedOwner,
    writer.id,
    "The lead did not route the other person's follow-up to the writer.",
  );
  assert.deepEqual(otherPerson.releases, [], "Another person's follow-up closed the question of the owner's work.");

  const questionAfterFollowUp = await runCase(OWNER, { questionAfterFollowUp: true });
  report.cases.questionAfterFollowUp = questionAfterFollowUp;
  assert.equal(questionAfterFollowUp.routedOwner, writer.id);
  assert.deepEqual(
    questionAfterFollowUp.releases,
    [],
    "A follow-up closed a question that the agent asked after the follow-up was sent.",
  );

  const oneMember = await runCase(OWNER, { oneMember: true });
  report.cases.oneMember = oneMember;
  assert.equal(oneMember.routedOwner, writer.id, "The only member did not get the follow-up.");
  assert.equal(oneMember.releases.length, 1, "The follow-up did not close the only member's open question.");

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  if (channels) await Effect.runPromise(channels.stop());
  database.close();
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
