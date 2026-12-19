import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { AcpAgentClient } from "../src/backend/acp-client";
import { DEVIN_ACP_FLAVOR } from "../src/backend/acp-flavor";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { importProviderHistory, retiredSessionNeedsHistoryRead } from "../src/backend/provider-history-import";
import { providerHistoryPersistence } from "../src/backend/provider-history-persistence";
import { installFakeAgent, stopClients } from "./provider-fakes/host";

const out = resolve(import.meta.dirname, "../.openbot-build/devin-history-replay-e2e");
await mkdir(out, { recursive: true });
const root = await mkdtemp(join(out, "run-"));
const database = new OpenBotDatabase(root);
const store = new AgentStore(root, join(root, "home"), database);
const sessionId = "devin-history";
const provider = "devin";
const history = providerHistoryPersistence(database, provider);
const append = history.append;
assert.ok(append);
const passes = [];
try {
  await runCauseEffect(store.initialize());
  const agent = await runCauseEffect(store.getOrCreate("replay", "Replay", "Replay"));
  const threadId = await runCauseEffect(store.ensureThreadId(agent.id));
  for (const [parts, expected] of [
    ["A,B,C", "ABC"],
    ["A,B,C", "ABC"],
    ["A,B,C,C", "ABCC"],
    ["AB,CC", "ABCC"],
    ["AB", "ABCC"],
    ["A,A,B,C,C", "ABCCABCC"],
    ["A,A,B,C,C", "ABCCABCC"],
    ["AAB,CC", "ABCCABCC"],
    ["AAB,CC,C", "ABCCABCCC"],
  ] as const) {
    const executable = join(root, "bin", "devin");
    await installFakeAgent(executable, "devin-history", { FAKE_PARTS: parts });
    let count = 0;
    let firstTick = 0;
    let delayMs = 0;
    const client = new AcpAgentClient({ executable, version: "", source: "system" }, 20_000, {
      provider,
      flavor: DEVIN_ACP_FLAVOR,
      allowNoModels: true,
      argv: [],
      env: {},
      signInMessage: "Test sign-in",
      history: {
        ...history,
        append: (external, fragment) =>
          append(external, fragment).pipe(
            Effect.tap(() =>
              parts === "AB" ? Effect.promise(() => new Promise<void>((resume) => setImmediate(resume))) : Effect.void,
            ),
            Effect.tap(() =>
              Effect.sync(() => {
                count++;
                if (count === 1) {
                  const start = performance.now();
                  setImmediate(() => {
                    firstTick = count;
                    delayMs = performance.now() - start;
                  });
                }
              }),
            ),
          ),
      },
    });
    try {
      client.start();
      if (passes.length) database.markProviderHistoryImportState(sessionId, "active");
      await runCauseEffect(
        importProviderHistory({
          database,
          sessionId,
          provider,
          externalSessionId: sessionId,
          agentId: agent.id,
          publicThreadId: threadId,
          readHistory: client.readHistory.bind(client),
          cwd: root,
          retired: true,
          findDelivery: () => null,
          findMessageDelivery: () => null,
          redactModelText: (text) => text,
          quietRoutineDelivery: () => false,
        }),
      );
      const turns = database.stagedProviderHistoryTurns(sessionId);
      assert.equal(turns.length, 2);
      assert.ok(turns.every((turn) => turn.complete && turn.imported));
      const first = `${sessionId}:history:000000000001`;
      const second = `${sessionId}:history:000000000002`;
      const items = (turnId: string, afterIndex = -1) =>
        database.stagedProviderHistoryItems({ sessionId, turnId, afterIndex, limit: 500 });
      const saved = [...items(first), ...items(first, 499)];
      assert.equal(saved[0]?.item.text, expected);
      assert.equal(saved.length, 651);
      for (const [index, row] of saved.slice(1).entries()) assert.equal(row.item.id, `tool-${index}`);
      assert.equal(items(second).find(({ item }) => item.id === `${second}:thought`)?.item.text, "X".repeat(32 * 8192));
      assert.equal(
        retiredSessionNeedsHistoryRead(database.providerHistoryImport(sessionId), "2000-01-01T00:00:00Z"),
        false,
      );
      assert.ok(firstTick > 0 && firstTick < count);
      passes.push({ parts, count, firstTick, delayMs, rows: saved.length });
    } finally {
      await stopClients([client]);
    }
  }
  await writeFile(join(out, "report.json"), JSON.stringify({ passes }, null, 2));
  process.stdout.write(`Devin history replay passed. ${JSON.stringify(passes)}\n`);
} finally {
  database.close();
  await rm(root, { recursive: true, force: true });
}
