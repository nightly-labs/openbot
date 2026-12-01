// Checks OpenBot's Command Code provider against the real Command Code CLI on this computer, over ACP.
// It lists the models and opens one session in each of two folders. It sends no prompt, so it uses no
// model quota. It needs the CLI installed and signed in (`commandcode login`). It does not run in CI:
// it runs only when OPENBOT_LIVE_COMMANDCODE=1 is set.
// `OPENBOT_LIVE_COMMANDCODE=1 bun scripts/commandcode-live-acp-e2e.ts`.
// Writes .openbot-build/commandcode-live-acp-e2e/report.json.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { resolveCommandCodeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/commandcode-live-acp-e2e");
const BUILD_DIR = resolve(import.meta.dirname, "../.openbot-build");
const MODEL = "commandcode/claude-sonnet-5-5";

interface Report {
  passed: boolean;
  skipped?: string;
  failure?: string;
  cli?: { executable: string; version: string | null; source: string | null };
  models?: { count: number; sample: string[] };
  sessions?: { folderA: string; folderB: string; separate: boolean };
}

const report: Report = { passed: false };
const clients: AgentClient[] = [];
let scratch: string | undefined;

try {
  if (process.env.OPENBOT_LIVE_COMMANDCODE !== "1") {
    report.skipped = "Set OPENBOT_LIVE_COMMANDCODE=1 to run this check against the signed-in CLI.";
    process.stdout.write(`${report.skipped}\n`);
  } else {
    const cli = await runCauseEffect(resolveCommandCodeCli());
    report.cli = { executable: cli.executable, version: cli.version ?? null, source: cli.source ?? null };
    const driver = requireProviderDriver("commandcode");
    const client = driver.createClient(cli, 60_000, NO_PROVIDER_CREDENTIALS);
    clients.push(client);
    client.start();

    // 1. The signed-in account lists its models, each with the `commandcode/` prefix.
    const listed = await runCauseEffect(client.request("model/list", {}, decodeModelListResponse));
    const models = listed.data.flatMap((entry) => entry.model ?? []);
    assert.ok(models.length > 0, "The signed-in CLI lists models.");
    assert.ok(
      models.every((id) => id.startsWith("commandcode/")),
      "Every model has the commandcode/ prefix.",
    );
    assert.ok(models.includes(MODEL), `The model list includes ${MODEL}.`);
    report.models = { count: models.length, sample: models.slice(0, 3) };

    // 2. One session in each of two folders. The CLI refuses a second folder in one process, so this
    //    fails if OpenBot does not give each folder its own process.
    await mkdir(BUILD_DIR, { recursive: true });
    scratch = await mkdtemp(join(BUILD_DIR, "commandcode-live-"));
    const folderA = join(scratch, "a");
    const folderB = join(scratch, "b");
    await mkdir(folderA, { recursive: true });
    await mkdir(folderB, { recursive: true });
    const threadA = await startThread(client, { cwd: folderA, model: MODEL });
    const threadB = await startThread(client, { cwd: folderB, model: MODEL });
    assert.match(threadA, /^commandcode:[0-9a-f]{12}:/, "Folder A gets a routed thread.");
    assert.match(threadB, /^commandcode:[0-9a-f]{12}:/, "Folder B gets a routed thread.");
    report.sessions = { folderA: threadA, folderB: threadB, separate: threadA !== threadB };
    report.passed = true;
  }
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  // Stop the agent processes first: they hold the folders open on Windows.
  await stopClients(clients);
  if (scratch) await rm(scratch, { recursive: true, force: true }).catch(() => undefined);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
