import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

const OUT = resolve(import.meta.dirname, "../.openbot-build/voice-late-card-answer");
const SERVER_ID = "local";
const THREAD_ID = "voice-late-card-answer-e2e-thread";

interface Case {
  name: string;
  cardTurnId: string | null;
  laterOrigin: "user" | "unknown";
  expectRead: boolean;
}

const CASES: Case[] = [
  { name: "late card answer is read once", cardTurnId: "voice-turn", laterOrigin: "user", expectRead: true },
  { name: "typed message stays silent", cardTurnId: null, laterOrigin: "user", expectRead: false },
  { name: "card of another turn stays silent", cardTurnId: "other-turn", laterOrigin: "user", expectRead: false },
  { name: "agent-started turn is still read", cardTurnId: null, laterOrigin: "unknown", expectRead: true },
];

const record = readDevInstanceRecords().find(
  (entry) => resolve(entry.projectRoot) === resolve(process.cwd()) && entry.service === "app",
);
assert.ok(record, "Start `bun run dev` for this worktree first.");
assertMutationAllowed({
  command: "voice-late-card-answer-e2e",
  allowMutations: process.argv.includes("--allow-mutations"),
  instanceNamed: true,
  target: record.instanceId,
});

const logger = createOpenBotLogger("voice-late-card-answer-e2e");
const session = await connectToDevApp(record.remoteDebuggingPort, logger, {
  expectedRendererPort: record.rendererPort,
  ownerPid: record.pid,
});
const page = session.page;

const results = await page.evaluate(
  async ({ cases, serverId, threadId }) => {
    const moduleUrl = new URL("/src/features/speech/speech-replies.ts", location.origin).href;
    const speech = await import(moduleUrl);
    const outcomes = [];
    for (const [index, test] of cases.entries()) {
      const agentId = `voice-late-card-answer-e2e-${index}`;
      const agent = { serverId, agentId };
      const isMainThread = () => true;
      const started: string[] = [];
      const stop = speech.onDictatedReplyStart((who: { agentId: string }) => {
        if (who.agentId === agentId) started.push(agentId);
      });
      const event = (value: {
        type: "turn-started" | "turn-completed";
        turnId: string;
        origin?: "user" | "unknown";
        status?: "completed";
        quiet?: boolean;
      }) => speech.readDictatedReplies({ agentId, threadId, ...value }, serverId, isMainThread);
      speech.noteDictatedMessage(agent, "Sign in to the site for me.", { always: true });
      event({ type: "turn-started", turnId: "voice-turn", origin: "user" });
      event({ type: "turn-completed", turnId: "voice-turn", status: "completed", quiet: true });
      if (test.cardTurnId) speech.noteLateCardAnswer(agent, test.cardTurnId);
      event({ type: "turn-started", turnId: "later-turn", origin: test.laterOrigin });
      event({ type: "turn-completed", turnId: "later-turn", status: "completed" });
      const readLater = started.length > 0;
      event({ type: "turn-started", turnId: "third-turn", origin: test.laterOrigin });
      event({ type: "turn-completed", turnId: "third-turn", status: "completed" });
      speech.dropDictatedReply(agent);
      stop();
      outcomes.push({ name: test.name, readLater, readCount: started.length, expectRead: test.expectRead });
    }
    return { moduleUrl, outcomes };
  },
  { cases: CASES, serverId: SERVER_ID, threadId: THREAD_ID },
);

const checks = results.outcomes.map((outcome) => ({
  ...outcome,
  passed: outcome.readLater === outcome.expectRead && outcome.readCount === (outcome.expectRead ? 1 : 0),
}));
mkdirSync(OUT, { recursive: true });
const reportPath = resolve(OUT, "report.json");
writeFileSync(reportPath, `${JSON.stringify({ moduleUrl: results.moduleUrl, checks }, null, 2)}\n`);
await session.close();
for (const check of checks) logger.info(`${check.passed ? "PASS" : "FAIL"} ${check.name}`, { ...check });
logger.info("Report written.", { reportPath });
assert.ok(
  checks.every((check) => check.passed),
  "A voice late card answer check failed.",
);
