import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AcpAgentClient } from "../src/backend/acp-client";
import { customAgentFlavor } from "../src/backend/acp-flavor";
import type { AgentClient } from "../src/backend/agent-client";
import { providerSync } from "../src/backend/provider-client-effects";
import { installFakeAgent, runTurn, startThread, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-history-save-failure-e2e");
const FAILING_TURNS = 10;
const UNSAVED_LIMIT = 8;
const SAVE_FAILURE = "disk I/O error";

interface Report {
  passed: boolean;
  failingTurns: TurnResult[];
  recoveredTurn: TurnResult | null;
  refusedTurn: TurnResult | null;
  turnAfterRefused: TurnResult | null;
  turnIds: string[];
  savedTurnIds: string[];
  failedSaves: number;
  diagnostics: string[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-history-save-failure-e2e-"));
const report: Report = {
  passed: false,
  failingTurns: [],
  recoveredTurn: null,
  refusedTurn: null,
  turnAfterRefused: null,
  turnIds: [],
  savedTurnIds: [],
  failedSaves: 0,
  diagnostics: [],
};
const clients: AgentClient[] = [];

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const executable = join(root, "bin", "history-agent");
  await installFakeAgent(executable, "custom-acp", { FAKE_LOG: join(root, "agent.jsonl"), FAKE_TITLE: "History" });
  let saveFails = true;
  let refuseNextTurn = false;
  const refusedTurnIds = new Set<string>();
  const client = new AcpAgentClient({ executable, version: "", source: "system" }, 20_000, {
    provider: "acp",
    flavor: customAgentFlavor("history-agent"),
    label: "History Agent",
    allowNoModels: true,
    argv: [],
    env: {},
    signInMessage: "Sign in to the fake agent.",
    history: {
      append: (_threadId, fragment) =>
        providerSync(() => {
          if (saveFails || refusedTurnIds.has(fragment.turnId)) {
            report.failedSaves += 1;
            throw new Error(SAVE_FAILURE);
          }
          report.savedTurnIds.push(fragment.turnId);
        }),
    },
  });
  clients.push(client);
  client.on("diagnostic", (message) => report.diagnostics.push(message));
  client.on("notification", (notification) => {
    if (notification.method !== "turn/started") return;
    const params = notification.params;
    const turn = params && typeof params === "object" && "turn" in params ? params.turn : null;
    const id = turn && typeof turn === "object" && "id" in turn && typeof turn.id === "string" ? turn.id : null;
    if (!id) return;
    report.turnIds.push(id);
    if (refuseNextTurn) refusedTurnIds.add(id);
    refuseNextTurn = false;
  });
  client.start();
  const thread = await startThread(client, { cwd: workspace });

  for (let index = 0; index < FAILING_TURNS; index++)
    report.failingTurns.push(await runTurn(client, thread, { text: `message ${index + 1}` }));
  saveFails = false;
  report.recoveredTurn = await runTurn(client, thread, { text: "message after the store recovers" });
  const savedBeforeRefusal = report.savedTurnIds.length;
  refuseNextTurn = true;
  report.refusedTurn = await runTurn(client, thread, { text: "message whose history is always refused" });
  report.turnAfterRefused = await runTurn(client, thread, { text: "message after the refused one" });

  for (const turn of report.failingTurns) {
    assert.equal(turn.status, "completed", "A turn that answered must stay completed when its history save fails.");
    assert.equal(turn.error, null, "A failed history save must not show an error on the answered turn.");
    assert.match(turn.reply, /History heard:/u, "The answer of the turn must reach the chat.");
  }
  assert.equal(report.recoveredTurn.status, "completed");
  assert.ok(
    report.diagnostics.some((message) => message.includes("ACP history persistence failed")),
    "The failed history save must stay in the diagnostic log.",
  );
  assert.equal(report.turnIds.length, FAILING_TURNS + 3, "Each turn must report its start.");
  const kept = report.turnIds.slice(FAILING_TURNS - UNSAVED_LIMIT, FAILING_TURNS + 1);
  assert.deepEqual(
    report.savedTurnIds.slice(0, savedBeforeRefusal),
    kept,
    "After the store recovers, the newest unsaved turns and the new turn are saved once each, oldest first.",
  );
  assert.ok(
    report.diagnostics.some((message) => message.includes("ACP history dropped unsaved turns")),
    "Turns that leave the unsaved queue must be named in the diagnostic log.",
  );
  assert.equal(report.refusedTurn.status, "completed");
  assert.equal(report.turnAfterRefused.status, "completed");
  assert.deepEqual(
    report.savedTurnIds.slice(savedBeforeRefusal),
    [report.turnIds[FAILING_TURNS + 2]],
    "A turn whose history is always refused must not stop the save of the next turn.",
  );
  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`ACP history save failure E2E passed: ${join(OUT, "report.json")}\n`);
