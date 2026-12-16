import assert from "node:assert/strict";
import { existsSync, realpathSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect, Result } from "effect";
import { withStartModels } from "../src/backend/acp-client";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { decodeModelListResponse } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/cursor-workspace-trust-e2e");

interface SessionEntry {
  method: string;
  cwd: string;
  allowed: boolean;
}

interface Report {
  passed: boolean;
  modelListError?: string | null;
  models?: string[];
  threadError?: string | null;
  agentFolderMarker?: boolean;
  startFolderMarker?: boolean;
  sessions?: SessionEntry[];
}

const root = realpathSync(await mkdtemp(join(tmpdir(), "openbot-cursor-workspace-trust-e2e-")));
const report: Report = { passed: false };
const clients: AgentClient[] = [];
const dataHome = join(root, "cursor-data");
const agentFolder = join(root, "Agents", "Helper");
const sessionLog = join(root, "sessions.jsonl");
const previousDataHome = process.env.CURSOR_DATA_DIR;

function errorText(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function marker(folder: string): string {
  const slug = folder
    .replace(/[^a-zA-Z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return join(dataHome, "projects", slug, ".workspace-trusted");
}

try {
  process.env.CURSOR_DATA_DIR = dataHome;
  await mkdir(agentFolder, { recursive: true });
  const executable = join(root, "bin", "cursor-agent");
  await installFakeAgent(executable, "cursor-workspace-trust", { FAKE_CURSOR_SESSION_LOG: sessionLog });
  const cli: AgentCliInfo = { executable, version: "2026.12.14-b001b4d", source: "system" };
  const client = requireProviderDriver("cursor").createClient(cli, 10_000, NO_PROVIDER_CREDENTIALS);
  clients.push(client);
  client.start();

  const listed = await Effect.runPromise(
    Effect.result(client.request("model/list", withStartModels({}), decodeModelListResponse)),
  );
  report.modelListError = Result.isSuccess(listed) ? null : errorText(listed.failure.cause);
  report.models = Result.isSuccess(listed) ? listed.success.data.map((model) => model.model ?? "") : [];

  report.threadError = await startThread(client, { cwd: agentFolder, model: "auto" }).then(
    () => null,
    (error: unknown) => errorText(error),
  );
  report.agentFolderMarker = existsSync(marker(agentFolder));
  report.startFolderMarker = existsSync(marker(realpathSync(process.cwd())));
  report.sessions = await readJsonl<SessionEntry>(sessionLog);

  assert.equal(report.modelListError, null, "Cursor lists its models.");
  assert.deepEqual(report.models, ["auto"], "OpenBot shows the models that Cursor lists.");
  assert.equal(report.threadError, null, "A Cursor agent opens a chat in its own folder.");
  assert.ok(report.agentFolderMarker, "OpenBot trusts the agent folder for Cursor.");
  assert.equal(report.startFolderMarker, false, "OpenBot does not trust the folder that it runs in.");
  assert.ok(
    report.sessions.some((entry) => entry.cwd !== agentFolder && entry.cwd !== realpathSync(process.cwd())),
    "Cursor lists its models in a separate empty folder.",
  );
  assert.ok(
    report.sessions.some((entry) => entry.cwd === agentFolder),
    "Cursor opened a session in the agent folder.",
  );
  assert.ok(
    report.sessions.every((entry) => entry.allowed),
    "Cursor refused no session for an untrusted folder.",
  );

  report.passed = true;
} finally {
  await stopClients(clients);
  if (previousDataHome === undefined) delete process.env.CURSOR_DATA_DIR;
  else process.env.CURSOR_DATA_DIR = previousDataHome;
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
