import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ConversationMessage } from "@openbot/contracts/ipc";
import { redactPostText } from "@openbot/logging";
import { Effect } from "effect";
import { AgentStore } from "../src/backend/agent-store";
import { claudeHistoryReader } from "../src/backend/claude-history";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { importProviderHistory } from "../src/backend/provider-history-import";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-skill-turn-history-e2e");
const SESSIONS = { fresh: "22222222-3333-4444-8555-666666666661", upgraded: "22222222-3333-4444-8555-666666666662" };
const PROJECT = "-tmp-skill-project";
const PROMPT = "6a1f0c2e-0d5b-4c4e-9a51-6f0b9a7d1001";
const NARRATION = "6a1f0c2e-0d5b-4c4e-9a51-6f0b9a7d1002";
const SKILL_CALL = "6a1f0c2e-0d5b-4c4e-9a51-6f0b9a7d1003";
const SKILL_RESULT = "6a1f0c2e-0d5b-4c4e-9a51-6f0b9a7d1004";
const SKILL_TEXT = "6a1f0c2e-0d5b-4c4e-9a51-6f0b9a7d1005";
const FINAL = "6a1f0c2e-0d5b-4c4e-9a51-6f0b9a7d1006";
const NARRATION_TEXT = "I load the release skill.";
const FINAL_TEXT = "The release notes are ready.";

interface Check {
  name: string;
  rows: { id: string; turnId: string | undefined; itemType: string | undefined; text: string }[];
}

const report: { checks: Check[]; passed: boolean; error?: string } = { checks: [], passed: false };

interface TranscriptRecord {
  type: "user" | "assistant";
  uuid: string;
  isMeta?: true;
  message: {
    role: "user" | "assistant";
    content: unknown;
    id?: string;
    type?: "message";
    model?: string;
    stop_reason?: string;
  };
}

function transcript(session: string): string {
  let parent: string | null = null;
  let clock = Date.parse("2026-12-01T09:00:00.000Z");
  const lines: string[] = [];
  const push = (record: TranscriptRecord) => {
    clock += 100;
    lines.push(
      JSON.stringify({
        parentUuid: parent,
        isSidechain: false,
        sessionId: session,
        cwd: "/tmp/skill-project",
        timestamp: new Date(clock).toISOString(),
        ...record,
      }),
    );
    parent = record.uuid;
  };
  const assistant = (uuid: string, content: unknown[], stopReason: string) =>
    push({
      type: "assistant",
      uuid,
      message: {
        id: `msg_${uuid}`,
        type: "message",
        role: "assistant",
        model: "claude-opus-5-5",
        content,
        stop_reason: stopReason,
      },
    });
  push({ type: "user", uuid: PROMPT, message: { role: "user", content: "Write the release notes." } });
  assistant(NARRATION, [{ type: "text", text: NARRATION_TEXT }], "tool_use");
  assistant(
    SKILL_CALL,
    [{ type: "tool_use", id: "toolu_skill", name: "Skill", input: { skill: "release" } }],
    "tool_use",
  );
  push({
    type: "user",
    uuid: SKILL_RESULT,
    message: {
      role: "user",
      content: [{ type: "tool_result", tool_use_id: "toolu_skill", content: "Launching skill: release" }],
    },
  });
  push({
    type: "user",
    uuid: SKILL_TEXT,
    isMeta: true,
    message: {
      role: "user",
      content: [{ type: "text", text: "Base directory for this skill: /tmp/skills/release\n\nWrite short notes." }],
    },
  });
  assistant(FINAL, [{ type: "text", text: FINAL_TEXT }], "end_turn");
  return `${lines.join("\n")}\n`;
}

function liveMessage(
  id: string,
  itemType: ConversationMessage["itemType"],
  author: "user" | "assistant",
  text: string,
) {
  return {
    id,
    turnId: PROMPT,
    author,
    text,
    createdAt: "2026-12-01T09:00:00.500Z",
    status: "completed",
    ...(itemType ? { itemType } : {}),
  } satisfies ConversationMessage;
}

async function run(): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "openbot-claude-skill-turn-"));
  const projectDirectory = join(root, "claude", "projects", PROJECT);
  mkdirSync(projectDirectory, { recursive: true });
  for (const session of Object.values(SESSIONS))
    writeFileSync(join(projectDirectory, `${session}.jsonl`), transcript(session));
  const database = new OpenBotDatabase(join(root, "state"));
  try {
    const agentStore = new AgentStore(join(root, "state"), join(root, "home"), database);
    await runCauseEffect(agentStore.initialize());
    const readHistory = claudeHistoryReader({
      configDirectory: join(root, "claude"),
      projectDirectoryName: PROJECT,
      indexDirectory: join(root, "index"),
    });
    const sentTurns: string[] = [];
    const chat = async (key: keyof typeof SESSIONS, name: string, oldCopy: boolean) => {
      const agent = await runCauseEffect(agentStore.getOrCreate(`skill-${key}`, "Skill agent", "Skill agent"));
      const threadId = await runCauseEffect(agentStore.ensureThreadId(agent.id));
      const live = [
        liveMessage(PROMPT, undefined, "user", "Write the release notes."),
        liveMessage(`${PROMPT}:narration:0`, "commentary", "assistant", NARRATION_TEXT),
        liveMessage(`${PROMPT}:assistant`, "agentMessage", "assistant", FINAL_TEXT),
        ...(oldCopy ? [{ ...liveMessage(FINAL, "agentMessage", "assistant", FINAL_TEXT), turnId: SKILL_TEXT }] : []),
      ];
      for (const message of live) database.upsertProviderHistoryMessage({ agentId: agent.id, threadId, message });
      sentTurns.length = 0;
      await Effect.runPromise(
        importProviderHistory({
          database,
          readHistory: (request, consume) =>
            readHistory(request, (fragment) => {
              if (fragment.complete) sentTurns.push(fragment.turnId);
              return consume(fragment);
            }),
          sessionId: `skill-session-${key}`,
          provider: "claude",
          externalSessionId: SESSIONS[key],
          agentId: agent.id,
          publicThreadId: threadId,
          cwd: "/tmp/skill-project",
          findDelivery: () => null,
          findMessageDelivery: () => null,
          quietRoutineDelivery: () => false,
          redactModelText: redactPostText,
        }),
      );
      const rows = database.readConversation(agent.id, threadId).messages;
      report.checks.push({
        name,
        rows: rows.map((row) => ({ id: row.id, turnId: row.turnId, itemType: row.itemType, text: row.text })),
      });
      return { rows, live };
    };

    const fresh = await chat("fresh", "skill turn after a restart", false);
    assert.deepEqual(sentTurns, [PROMPT], "the hidden skill text does not start a turn");
    assert.equal(fresh.rows.filter((row) => row.text === FINAL_TEXT).length, 1, "the final answer shows once");
    assert.equal(fresh.rows.filter((row) => row.text === NARRATION_TEXT).length, 1, "the narration shows once");
    assert.equal(fresh.rows.length, fresh.live.length, "the import adds no row");

    const upgraded = await chat("upgraded", "first start after the update, with an old copy", true);
    assert.equal(upgraded.rows.filter((row) => row.text === NARRATION_TEXT).length, 1, "the narration shows once");
    assert.equal(upgraded.rows.length, upgraded.live.length, "the import adds no row next to an old copy");
    assert.equal(
      upgraded.rows.filter((row) => row.text === FINAL_TEXT).length,
      2,
      "the live answer and the old copy stay, and no third copy is added",
    );
    assert.equal(
      upgraded.rows.find((row) => row.id === FINAL)?.turnId,
      SKILL_TEXT,
      "the old copy keeps its turn and does not move next to the live answer",
    );
    report.passed = true;
  } finally {
    database.close();
    await rm(root, { recursive: true, force: true });
  }
}

try {
  await run();
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(report.passed ? "PASS\n" : `FAIL: ${report.error ?? "unknown"}\n`);
}
