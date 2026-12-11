import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";
import type { AgentApproval, AgentEvent, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AttentionRegistry } from "../src/backend/agent/attention-registry";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import type { RequestId } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/file-change-approval-target-e2e");
const AGENT = "agent-1";
const THREAD = "thread-1";
const TURN = "turn-1";
const PROJECT = join(sep, "srv", "openbot-e2e", "project");

class RecordingClient extends CodexAppServerClient {
  readonly answers = new Map<RequestId, unknown>();

  override get running(): boolean {
    return true;
  }

  override respond(id: RequestId, result: unknown): void {
    this.answers.set(id, result);
  }
}

const snapshot: ConversationSnapshot = {
  agentId: AGENT,
  threadId: THREAD,
  activeTurnId: null,
  revision: 0,
  messages: [],
};
const events: AgentEvent[] = [];

function fileChangeApprovalRegistry(): AttentionRegistry {
  return new AttentionRegistry({
    conversation: {
      agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
      publicThreadId: (_agentId, threadId) => threadId,
      ensureSnapshot: () => snapshot,
      emitConversation: () => {
        snapshot.revision += 1;
      },
    },
    browser: {
      listTabs: () => [],
      toolCanUseTab: () => false,
      beginTakeover: () => Effect.succeed(false),
      endTakeover: () => {},
    },
    hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
    routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
    emit: (event) => events.push(event),
    emitError: () => {},
    emitRuntimeSnapshot: () => {},
    lateAnswerTarget: () => ({}),
  });
}

interface Change {
  path: string;
  movePath?: string;
}

function started(itemId: string, changes: readonly Change[]) {
  return {
    method: "item/started",
    params: {
      threadId: THREAD,
      turnId: TURN,
      item: {
        type: "fileChange",
        id: itemId,
        status: "inProgress",
        changes: changes.map(({ path, movePath }) => ({
          path,
          kind: movePath ? { type: "update", move_path: movePath } : { type: "add" },
          diff: "",
        })),
      },
    },
  };
}

function completed(itemId: string) {
  return {
    method: "item/completed",
    params: {
      threadId: THREAD,
      turnId: TURN,
      item: { type: "fileChange", id: itemId, status: "completed", changes: [] },
    },
  };
}

let nextRequest = 1;

function surfaceFileChangeApproval(
  registry: AttentionRegistry,
  client: CodexAppServerClient,
  options: { readonly changes?: readonly Change[]; readonly grantRoot?: string; readonly requestId?: RequestId } = {},
): AgentApproval | undefined {
  const id = options.requestId ?? nextRequest++;
  const itemId = `item-${id}`;
  if (options.changes) registry.noteProviderNotification(client, started(itemId, options.changes));
  registry.surfaceApproval(
    client,
    {
      id,
      method: "item/fileChange/requestApproval",
      params: { threadId: THREAD, turnId: TURN, itemId, startedAtMs: 0, grantRoot: options.grantRoot ?? null },
    },
    "file-change",
  );
  return registry.pendingApproval(id);
}

export const CODEX_FILE_CHANGE_PATH = join(PROJECT, "src", "a.ts");

export function codexFileChangeApproval(requestId: RequestId): AgentApproval | undefined {
  return surfaceFileChangeApproval(fileChangeApprovalRegistry(), new RecordingClient("/nonexistent/codex"), {
    changes: [{ path: CODEX_FILE_CHANGE_PATH }],
    requestId,
  });
}

async function main(): Promise<void> {
  const registry = fileChangeApprovalRegistry();
  const client = new RecordingClient("/nonexistent/codex");
  const results: { name: string; grantRoot: string | null | undefined; expected: string | null }[] = [];
  const expect = (name: string, approval: AgentApproval | undefined, expected: string | null) => {
    results.push({ name, grantRoot: approval?.grantRoot, expected });
  };

  const one = CODEX_FILE_CHANGE_PATH;
  expect(
    "one changed file shows its path",
    surfaceFileChangeApproval(registry, client, { changes: [{ path: one }] }),
    one,
  );
  expect(
    "several files show the folder that holds them",
    surfaceFileChangeApproval(registry, client, {
      changes: [{ path: join(PROJECT, "src", "a.ts") }, { path: join(PROJECT, "docs", "b.md") }],
    }),
    PROJECT,
  );
  expect(
    "a move counts its new path",
    surfaceFileChangeApproval(registry, client, {
      changes: [{ path: join(PROJECT, "src", "a.ts"), movePath: join(PROJECT, "lib", "a.ts") }],
    }),
    PROJECT,
  );
  expect(
    "files that only share the root folder show the root folder",
    surfaceFileChangeApproval(registry, client, {
      changes: [{ path: join(sep, "srv", "a.ts") }, { path: join(sep, "opt", "b.ts") }],
    }),
    sep,
  );
  expect(
    "files that only share the home folder show the home folder",
    surfaceFileChangeApproval(registry, client, {
      changes: [{ path: join(homedir(), "one", "a.ts") }, { path: join(homedir(), "two", "b.ts") }],
    }),
    homedir(),
  );
  expect(
    "a relative path shows no folder",
    surfaceFileChangeApproval(registry, client, { changes: [{ path: join("src", "a.ts") }] }),
    null,
  );
  expect(
    "a path that leaves the folder with .. counts where it ends",
    surfaceFileChangeApproval(registry, client, {
      changes: [{ path: one }, { path: [PROJECT, "src", "..", "..", "..", "..", "etc", "x"].join(sep) }],
    }),
    sep,
  );
  expect(
    "a path that is too long to send shows no folder",
    surfaceFileChangeApproval(registry, client, { changes: [{ path: join(PROJECT, "a".repeat(5_000)) }] }),
    null,
  );
  const codexRoot = join(PROJECT, "granted");
  expect(
    "a grantRoot from Codex is kept",
    surfaceFileChangeApproval(registry, client, { changes: [{ path: one }], grantRoot: codexRoot }),
    codexRoot,
  );
  expect("an approval with no started item shows no folder", surfaceFileChangeApproval(registry, client), null);

  const otherClient = new RecordingClient("/nonexistent/codex");
  registry.noteProviderNotification(client, started("item-other-client", [{ path: one }]));
  registry.surfaceApproval(
    otherClient,
    {
      id: "other-client",
      method: "item/fileChange/requestApproval",
      params: { threadId: THREAD, turnId: TURN, itemId: "item-other-client", startedAtMs: 0 },
    },
    "file-change",
  );
  expect("another provider process does not see the paths", registry.pendingApproval("other-client"), null);

  registry.noteProviderNotification(client, started("item-done", [{ path: one }]));
  registry.noteProviderNotification(client, completed("item-done"));
  registry.surfaceApproval(
    client,
    {
      id: "done",
      method: "item/fileChange/requestApproval",
      params: { threadId: THREAD, turnId: TURN, itemId: "item-done", startedAtMs: 0 },
    },
    "file-change",
  );
  expect("a completed item forgets its paths", registry.pendingApproval("done"), null);

  registry.noteProviderNotification(client, started("item-turn", [{ path: one }]));
  registry.noteProviderNotification(client, {
    method: "turn/completed",
    params: { threadId: THREAD, turn: { id: "turn-other" } },
  });
  registry.surfaceApproval(
    client,
    {
      id: "other-turn",
      method: "item/fileChange/requestApproval",
      params: { threadId: THREAD, turnId: TURN, itemId: "item-turn", startedAtMs: 0 },
    },
    "file-change",
  );
  expect("the end of another turn keeps the paths", registry.pendingApproval("other-turn"), one);
  registry.noteProviderNotification(client, {
    method: "turn/completed",
    params: { threadId: THREAD, turn: { id: TURN } },
  });
  registry.surfaceApproval(
    client,
    {
      id: "turn",
      method: "item/fileChange/requestApproval",
      params: { threadId: THREAD, turnId: TURN, itemId: "item-turn", startedAtMs: 0 },
    },
    "file-change",
  );
  expect("the end of the turn forgets its paths", registry.pendingApproval("turn"), null);

  registry.surfaceLegacyApproval(client, {
    id: "legacy",
    method: "applyPatchApproval",
    params: {
      conversationId: THREAD,
      callId: "call-legacy",
      fileChanges: {
        [join(PROJECT, "src", "a.ts")]: { type: "update", unified_diff: "", move_path: null },
        [join(PROJECT, "test", "a.test.ts")]: { type: "add", content: "" },
      },
      reason: null,
      grantRoot: null,
    },
  });
  expect("a legacy patch approval shows the folder of its files", registry.pendingApproval("legacy"), PROJECT);

  await Effect.runPromise(registry.respondToApproval({ requestId: 1, decision: "accept" }));
  await Effect.runPromise(registry.respondToApproval({ requestId: "legacy", decision: "accept" }));
  const replies = { codex: client.answers.get(1), legacy: client.answers.get("legacy") };
  const repliesUnchanged =
    JSON.stringify(replies) === JSON.stringify({ codex: { decision: "accept" }, legacy: { decision: "approved" } });

  const failures = results.filter((result) => result.grantRoot !== result.expected);
  const passed = failures.length === 0 && repliesUnchanged;
  await mkdir(OUT, { recursive: true });
  await writeFile(
    join(OUT, "report.json"),
    `${JSON.stringify({ passed, results, replies, repliesUnchanged, approvalEvents: events.filter((event) => event.type === "approval").length }, null, 2)}\n`,
  );
  for (const result of results)
    process.stdout.write(
      `${result.grantRoot === result.expected ? "PASS" : "FAIL"} ${result.name}: ${String(result.grantRoot)}\n`,
    );
  process.stdout.write(
    `${repliesUnchanged ? "PASS" : "FAIL"} the replies to Codex do not change: ${JSON.stringify(replies)}\n`,
  );
  if (!passed) process.exit(1);
}

if (import.meta.main) await main();
