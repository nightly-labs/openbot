import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { redactPostText } from "@openbot/logging";
import { Duration, Effect } from "effect";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { isRecord } from "../src/backend/protocol";
import type { ProviderHistoryFragment, ReadProviderHistory } from "../src/backend/provider-history";
import { compactImportedProviderHistory, importProviderHistory } from "../src/backend/provider-history-import";

const REPORT_PATH = resolve(import.meta.dirname, "../.openbot-build/provider-history-large-turn/report.json");
const MIB = 1024 ** 2;
const ITEM_BYTES = MIB;
const ITEMS = 400;
const ITEMS_PER_FRAGMENT = 50;
const MAX_SINGLE_READ_SHARE = 0.25;
const SESSION_ID = "large-codex-session";
const TURN_ID = "large-codex-turn";
const AGENT_ID = "large-turn-agent";

interface ChildResult {
  importedTurns: number;
  importState: string | null;
  turnImported: boolean;
  stagedRows: number;
  compactedRows: number;
  importedMessages: number;
  stagedMegabytes: number;
  sweptRows: number;
  largestReadMegabytes: number;
}

function* largeTurn(): Generator<ProviderHistoryFragment> {
  const filler = "x".repeat(ITEM_BYTES);
  const fragments = ITEMS / ITEMS_PER_FRAGMENT;
  for (let fragment = 0; fragment < fragments; fragment += 1) {
    yield {
      turnId: TURN_ID,
      status: "completed",
      startedAt: 1,
      itemOffset: fragment * ITEMS_PER_FRAGMENT,
      complete: fragment === fragments - 1,
      items: Array.from({ length: ITEMS_PER_FRAGMENT }, (_, index) => {
        const itemIndex = fragment * ITEMS_PER_FRAGMENT + index;
        return {
          type: "agentMessage",
          id: `${TURN_ID}-${itemIndex}`,
          text: `${itemIndex} ${filler}`,
          status: "completed",
        };
      }),
    };
  }
}

function rowTextBytes(rows: unknown): number {
  if (!Array.isArray(rows)) return 0;
  let bytes = 0;
  for (const row of rows)
    if (isRecord(row)) for (const value of Object.values(row)) if (typeof value === "string") bytes += value.length;
  return bytes;
}

function trackLargestRead(database: OpenBotDatabase): () => number {
  const statement = Object.getPrototypeOf(database.connection.prepare("SELECT 1"));
  const all: (...parameters: unknown[]) => unknown = statement.all;
  let largest = 0;
  statement.all = function (this: unknown, ...parameters: unknown[]) {
    const rows = all.apply(this, parameters);
    largest = Math.max(largest, rowTextBytes(rows));
    return rows;
  };
  return () => largest;
}

function countOf(database: OpenBotDatabase, sql: string, ...parameters: string[]): number {
  const row = database.connection.prepare(sql).get(...parameters);
  if (!isRecord(row) || typeof row.count !== "number")
    throw new Error(`The large turn check read an invalid count: ${sql}`);
  return row.count;
}

async function runChild(root: string): Promise<ChildResult> {
  const homeRoot = join(root, "home");
  mkdirSync(homeRoot, { recursive: true });
  const database = new OpenBotDatabase(join(root, "data"));
  const agentStore = new AgentStore(join(root, "data"), homeRoot, database);
  await runCauseEffect(agentStore.initialize());
  const agent = await runCauseEffect(agentStore.getOrCreate(AGENT_ID, "Large turn", "Large turn"));
  const threadId = await runCauseEffect(agentStore.ensureThreadId(agent.id));
  const readHistory: ReadProviderHistory = (_request, consume) =>
    Effect.gen(function* () {
      for (const fragment of largeTurn()) if (!(yield* consume(fragment))) return;
    });
  const largestRead = trackLargestRead(database);
  const imported = await Effect.runPromise(
    importProviderHistory({
      database,
      readHistory,
      sessionId: SESSION_ID,
      provider: "codex",
      externalSessionId: `${SESSION_ID}-external`,
      agentId: AGENT_ID,
      publicThreadId: threadId,
      findDelivery: () => null,
      findMessageDelivery: () => null,
      redactModelText: redactPostText,
      quietRoutineDelivery: () => false,
      quietTeammateThread: true,
      requestAnswered: () => false,
      requestReplied: () => false,
    }),
  );
  const stagedMegabytes = Math.round(
    countOf(database, "SELECT CAST(total(length(item_json)) AS INTEGER) AS count FROM provider_history_staging") / MIB,
  );
  const swept = await Effect.runPromise(compactImportedProviderHistory(database, Duration.zero));
  const largestReadBytes = largestRead();
  return {
    importedTurns: imported.turns,
    importState: database.providerHistoryImport(SESSION_ID)?.state ?? null,
    turnImported:
      countOf(
        database,
        "SELECT COUNT(*) AS count FROM provider_history_turns WHERE session_id = ? AND turn_id = ? AND imported = 1",
        SESSION_ID,
        TURN_ID,
      ) === 1,
    stagedRows: countOf(
      database,
      "SELECT COUNT(*) AS count FROM provider_history_staging WHERE session_id = ?",
      SESSION_ID,
    ),
    compactedRows: countOf(
      database,
      `SELECT COUNT(*) AS count FROM provider_history_staging WHERE session_id = ? AND substr(item_json, 1, 8) = '"sha256:'`,
      SESSION_ID,
    ),
    importedMessages: database.readTurnConversation(AGENT_ID, threadId, TURN_ID).messages.length,
    stagedMegabytes,
    sweptRows: swept.rows,
    largestReadMegabytes: Math.round(largestReadBytes / MIB),
  };
}

if (import.meta.main) {
  const childRoot = process.argv
    .find((argument) => argument.startsWith("--child-root="))
    ?.slice("--child-root=".length);
  if (childRoot) {
    process.stdout.write(`${JSON.stringify(await runChild(childRoot))}\n`, () => process.exit(0));
  } else {
    const root = mkdtempSync(join(tmpdir(), "openbot-provider-history-large-turn-"));
    try {
      const child = spawnSync(process.execPath, [import.meta.filename, `--child-root=${root}`], {
        encoding: "utf8",
        maxBuffer: 16 * MIB,
      });
      const lastLine = child.stdout.trim().split("\n").at(-1) ?? "";
      const result: ChildResult | null = child.status === 0 && lastLine.startsWith("{") ? JSON.parse(lastLine) : null;
      const acceptance = {
        childFinished: child.status === 0 && result !== null,
        turnImported: result?.importedTurns === 1 && result.turnImported,
        importComplete: result?.importState === "complete",
        allMessagesImported: result?.importedMessages === ITEMS,
        allItemsCompacted: result?.stagedRows === ITEMS && result.compactedRows === ITEMS,
        noReadLoadsTheWholeTurn:
          result !== null && result.largestReadMegabytes < ((ITEMS * ITEM_BYTES) / MIB) * MAX_SINGLE_READ_SHARE,
      };
      const report = {
        schemaVersion: 1,
        generatedAt: new Date().toISOString(),
        command: process.argv.join(" "),
        turn: { items: ITEMS, itemBytes: ITEM_BYTES },
        child: { status: child.status, signal: child.signal, stderrTail: child.stderr.slice(-2000) },
        result,
        acceptance,
      };
      mkdirSync(resolve(REPORT_PATH, ".."), { recursive: true });
      writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
      const failed = Object.entries(acceptance).flatMap(([name, passed]) => (passed ? [] : [name]));
      if (failed.length > 0)
        throw new Error(`Provider history large turn check failed: ${failed.join(", ")}. ${REPORT_PATH}`);
      process.stdout.write(`Provider history large turn check passed. Wrote ${REPORT_PATH}.\n`);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
}
