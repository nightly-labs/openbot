import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { ChannelOperationError } from "../src/backend/channel-effects";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-routing-fallback-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;

const ROUTING_FAILURES = ["error.agent.profileTimedOut", "error.agent.profileToolUse"] as const;
type RoutingFailure = (typeof ROUTING_FAILURES)[number];

interface CaseReport {
  routingCalls: number;
  task?: { ownerAgentId: string | null; state: string; error: string | null };
  leadAssigned?: boolean;
  coordinatorMessages?: string[];
}

interface Report {
  cases: Partial<Record<RoutingFailure, CaseReport>>;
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
  reasoningEffort: "xhigh",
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
const agents = [lead, writer];

async function until<T>(read: () => T | undefined, what: string): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const value = read();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}`);
    await new Promise((done) => setImmediate(done));
  }
}

async function runCase(failure: RoutingFailure): Promise<void> {
  const result: CaseReport = { routingCalls: 0 };
  report.cases[failure] = result;
  const directory = await mkdtemp(join(tmpdir(), "openbot-channel-routing-fallback-"));
  const database = new OpenBotDatabase(directory);
  let channels: ChannelService | null = null;
  try {
    await Effect.runPromise(database.initialize());
    const service = new ChannelService(
      database,
      new MailboxStore(directory, join(directory, "shared"), database),
      new ChannelImages(join(directory, "channel-images")),
      {
        agents: () => agents,
        generate: () =>
          Effect.suspend(() => {
            result.routingCalls += 1;
            return Effect.fail(new ChannelOperationError({ cause: new Error(sourceText(failure)) }));
          }),
        schedule: () => {},
        interrupt: () => Effect.void,
        busy: () => false,
        changed: () => {},
        error: (error) => {
          throw error;
        },
      },
    );
    channels = service;
    const channelId = randomUUID();
    await runCauseEffect(
      service.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: "Team",
            title: "Introduce the team",
            instructions: "",
            members: agents.map((item) => ({ agentId: item.id })),
            leadAgentId: lead.id,
          },
        },
        PERSON,
      ),
    );
    await runCauseEffect(
      service.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text: "Why are the replies so slow?",
          recipientAgentId: null,
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        PERSON,
      ),
    );
    const task = await until(
      () =>
        service.store
          .tasks(channelId)
          .find((item) => item.parentTaskId === null && (item.ownerAgentId !== null || item.state === "paused")),
      "the routed or stopped request",
    );
    result.task = { ownerAgentId: task.ownerAgentId, state: task.state, error: task.error };
    result.leadAssigned = service.store
      .assignments(channelId)
      .some((assignment) => assignment.taskId === task.id && assignment.agentId === lead.id);
    result.coordinatorMessages = service.store
      .messages(channelId)
      .filter((entry) => entry.author.kind === "coordinator")
      .map((entry) => entry.message.text);
    assert.equal(result.routingCalls, 1, "The routing turn did not run once.");
    assert.notEqual(task.state, "paused", `${failure} stopped the request.`);
    assert.equal(task.ownerAgentId, lead.id, `The lead did not take the request after ${failure}.`);
    assert.equal(task.error, null);
    assert.ok(result.leadAssigned, "The lead got no assignment.");
    assert.deepEqual(result.coordinatorMessages, []);
  } finally {
    if (channels) await Effect.runPromise(channels.stop());
    database.close();
    await rm(directory, { recursive: true, force: true });
  }
}

try {
  for (const failure of ROUTING_FAILURES) await runCase(failure);
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
