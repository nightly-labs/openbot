import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { ThreadFileHistory } from "../src/backend/agent/thread-file-history";
import { THREAD_FILE_HISTORY_THREAD_LIMIT } from "../src/backend/database/thread-file-history";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { resolveWorkspaceFile } from "../src/backend/workspace-paths";

const OUT = resolve(import.meta.dirname, "../.openbot-build/thread-file-history-restart-e2e");
const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-thread-file-history-")));
const userData = join(root, "user-data");
const workspacePath = join(root, "agents", "chief");
const projectFile = join(root, "project", "src", "terrain_preview.py");
const agent = { id: "chief", workspacePath };
const threadId = "main-thread";

interface OpenedHistory {
  database: OpenBotDatabase;
  history: ThreadFileHistory;
}

async function open(): Promise<OpenedHistory> {
  const database = new OpenBotDatabase(userData);
  await Effect.runPromise(database.initialize());
  return { database, history: new ThreadFileHistory(() => database) };
}

async function reopen(opened: OpenedHistory): Promise<OpenedHistory> {
  opened.database.close();
  return open();
}

function resolveBareName({ history }: OpenedHistory): Promise<string> {
  return Effect.runPromise(
    resolveWorkspaceFile(agent, "terrain_preview.py", {
      allowOutside: true,
      allowedRoots: [workspacePath],
      fileHistory: history.paths(agent.id, threadId),
      workFolders: history.folders(agent.id, threadId),
    }).pipe(
      Effect.map((file) => file.path),
      Effect.catch((failure) =>
        Effect.succeed(`refused: ${failure.cause instanceof Error ? failure.cause.message : String(failure.cause)}`),
      ),
    ),
  );
}

try {
  await mkdir(workspacePath, { recursive: true });
  await mkdir(join(root, "project", "src"), { recursive: true });
  await writeFile(projectFile, 'def preview_terrain():\n    return "terrain preview"\n');

  let opened = await open();
  const beforeRecord = await resolveBareName(opened);
  opened.history.record(agent.id, threadId, [projectFile], [join(root, "project")]);
  const sameSession = await resolveBareName(opened);

  opened = await reopen(opened);
  const afterRestart = await resolveBareName(opened);

  for (let index = 0; index < THREAD_FILE_HISTORY_THREAD_LIMIT + 2; index += 1) {
    opened.history.record(agent.id, `routine-${index}`, [join(root, "project", `${index}.py`)]);
  }
  opened = await reopen(opened);
  const keptThreads = opened.database.agentThreadFileHistory(agent.id).map((saved) => saved.threadId);

  opened.history.record(agent.id, threadId, [projectFile]);
  opened.history.forgetThread(threadId);
  opened = await reopen(opened);
  const afterChatDelete = opened.database.agentThreadFileHistory(agent.id).some((saved) => saved.threadId === threadId);
  opened.database.close();

  const report = {
    beforeRecord,
    sameSession,
    afterRestart,
    keptThreadCount: keptThreads.length,
    oldestKeptThread: keptThreads[0],
    newestKeptThread: keptThreads.at(-1),
    afterChatDeleteHasRow: afterChatDelete,
  };
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);

  assert.match(beforeRecord, /^refused: Nothing exists at terrain_preview\.py/u);
  assert.equal(sameSession, projectFile);
  assert.equal(afterRestart, projectFile);
  assert.equal(keptThreads.length, THREAD_FILE_HISTORY_THREAD_LIMIT);
  assert.equal(keptThreads[0], "routine-2");
  assert.equal(keptThreads.at(-1), `routine-${THREAD_FILE_HISTORY_THREAD_LIMIT + 1}`);
  assert.equal(afterChatDelete, false);
  process.stdout.write(`PASS ${join(OUT, "report.json")}\n`);
} finally {
  await rm(root, { recursive: true, force: true });
}
