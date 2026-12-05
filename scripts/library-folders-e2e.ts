import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, LIBRARY_FOLDER_LIMITS, libraryFolderPath, STORAGE_LIMITS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { z } from "zod";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/library-folders-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-library-folders-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { LIBRARY_FOLDERS_FILE, LibraryFoldersStore } = await import("../src/backend/library-folders-store");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { StorageUsageScanner, StorageUsageService } = await import("../src/backend/storage-usage");
const { LibraryFoldersService } = await import("../src/main/library-folders-service");
type WorkflowFileOwner = import("../src/backend/workflows/workflow-file-owners").WorkflowFileOwner;

const CALL_MARK = "LIBRARY-CALL";
const PERSON = { id: "local", name: "Alex" };

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const calls = text.includes(${JSON.stringify(CALL_MARK)}) ? [...text.matchAll(/<<ARGS([\\s\\S]*?)ARGS>>/g)] : [];
      const match = calls.at(-1);
      if (!match) return setTimeout(() => finish(params.threadId, turnId), 20);
      const id = "tool-" + turnId;
      const { __tool, __direct, __twice, ...args } = JSON.parse(match[1].replace(/\\\\"/g, '"'));
      const call = {
        method: "item/tool/call",
        params: {
          threadId: params.threadId,
          turnId,
          callId: "call-" + turnId,
          namespace: "openbot",
          tool: __direct ? __tool : "tool_call",
          arguments: __direct ? args : { name: "openbot." + __tool, arguments: args },
        },
      };
      waiting.set(id, { threadId: params.threadId, turnId, again: __twice ? call : null });
      return write({ id, ...call });
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      if (message.method && message.id !== undefined) answer(message);
      else if (!message.method && waiting.has(message.id)) {
        const turn = waiting.get(message.id);
        waiting.delete(message.id);
        log({ turnId: turn.turnId, result: message.result ?? null, error: message.error ?? null });
        if (turn.again) {
          const id = message.id + "-again";
          waiting.set(id, { threadId: turn.threadId, turnId: turn.turnId, again: null });
          write({ id, ...turn.again });
        } else finish(turn.threadId, turn.turnId);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface LibraryToolArgs {
  paths?: string[];
  folder?: string | number;
  action?: string;
  name?: string;
  to?: string;
  files?: string[];
}

interface ToolLog {
  turnId: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: unknown;
}

const report: {
  calls: { name: string; turnId: string; success: boolean | null; text: string }[];
  checks: { name: string; passed: boolean }[];
  storedFolders: { path: string; files: number }[];
  missingFileCounts?: Record<"before" | "after", { agent: number; chats: number }>;
  passed: boolean;
  error?: string;
} = { calls: [], checks: [], storedFolders: [], passed: false };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function toolLogs(): ToolLog[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

const attachedSchema = z.object({
  status: z.literal("attached"),
  messageId: z.string(),
  attachments: z.array(z.object({ id: z.string(), name: z.string() })),
  folder: z
    .union([
      z.object({ path: z.string(), created: z.boolean() }),
      z.object({ placed: z.literal(false), reason: z.string() }),
    ])
    .optional(),
});
const listingSchema = z.object({
  folders: z.array(
    z.object({
      path: z.string(),
      fileCount: z.number(),
      files: z.array(z.object({ id: z.string(), name: z.string(), path: z.string() })),
    }),
  ),
  unfiled: z
    .object({
      fileCount: z.number(),
      files: z.array(z.object({ id: z.string(), name: z.string(), path: z.string() })),
    })
    .optional(),
  workflowFiles: z
    .array(
      z.object({
        workflow: z.string(),
        workflowFolder: z.string().nullable(),
        fileCount: z.number(),
        files: z.array(z.object({ id: z.string(), name: z.string(), path: z.string() })),
      }),
    )
    .optional(),
  truncated: z.boolean(),
});
const refusalSchema = z.object({ error: z.string() });
const organizedSchema = z.object({
  folder: z.string().optional(),
  created: z.boolean().optional(),
  was: z.string().optional(),
  to: z.string().nullable().optional(),
  filesPlaced: z.number().optional(),
  deleted: z.string().optional(),
  foldersDeleted: z.number().optional(),
  filesInNoFolder: z.number().optional(),
});
const storedSchema = z.object({
  version: z.literal(1),
  revision: z.number(),
  folders: z.array(
    z.object({ id: z.string(), agentId: z.string(), name: z.string(), parentId: z.string().optional() }),
  ),
  placement: z.record(z.string(), z.string()),
});

async function startHost(directory: string, withFolders: boolean) {
  const database = new OpenBotDatabase(directory);
  const store = new AgentStore(directory, home, database);
  const mailbox = new MailboxStore(directory, store.sharedRoot, store.database);
  const foldersPath = join(directory, LIBRARY_FOLDERS_FILE);
  const libraryFolders = withFolders ? new LibraryFoldersStore(foldersPath) : null;
  if (libraryFolders) await runCauseEffect(libraryFolders.initialize());
  const workflowOwners = new Map<string, WorkflowFileOwner>();
  const storageSources = {
    roots: {
      database: store.database.path,
      downloads: store.downloadsRoot,
      caches: [],
      logs: [],
      runtimes: null,
      data: directory,
    },
    database: () => store.database.connection,
    mailbox,
    agents: () => agents.listAgents(),
    workflowFiles: () => workflowOwners,
    libraryFiles: () => new Set(libraryFolders ? Object.keys(libraryFolders.getSnapshot().placement) : []),
  };
  const storage = new StorageUsageService(new StorageUsageScanner(storageSources), storageSources);
  const foldersService = libraryFolders
    ? new LibraryFoldersService({ store: libraryFolders, storage, agents: () => agents.listAgents() })
    : null;
  let folderChanges = 0;
  libraryFolders?.onChanged(() => {
    folderChanges += 1;
  });
  const agents = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
    timezone: () => "UTC",
    libraryFolders: foldersService?.forAgents() ?? null,
  });
  await runCauseEffect(agents.initialize());

  const idle = (agentId: string) =>
    waitFor("the chat turn to end", () =>
      agents
        .listQueue(agentId)
        .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
    );

  return {
    agents,
    mailbox,
    storage,
    libraryFolders,
    workflowOwners,
    folderChanges: () => folderChanges,
    stored: () => storedSchema.parse(JSON.parse(readFileSync(foldersPath, "utf8"))),
    hasFoldersFile: () => existsSync(foldersPath),
    async create(name: string) {
      const agent = await runCauseEffect(
        agents.createAgent({
          name,
          description: `${name} makes files.`,
          avatarSeed: name.toLowerCase(),
          avatarHue: null,
          initialMessage: "Hello.",
        }),
      );
      await idle(agent.id);
      return agent;
    },
    async call(
      name: string,
      agentId: string,
      tool: string,
      args: LibraryToolArgs,
      mode: { direct?: boolean; twice?: boolean } = {},
    ) {
      const before = toolLogs().length;
      const request = { __tool: tool, __direct: mode.direct === true, __twice: mode.twice === true, ...args };
      await runCauseEffect(
        agents.sendMessage({ agentId, text: `${CALL_MARK} <<ARGS${JSON.stringify(request)}ARGS>>` }, PERSON),
      );
      const count = mode.twice ? 2 : 1;
      const entries = await waitFor(`${name} tool result`, () => {
        const logs = toolLogs().slice(before);
        return logs.length >= count && logs;
      });
      await idle(agentId);
      return entries.map((entry) => {
        const text = entry.result?.contentItems.map((item) => item.text).join("\n") ?? JSON.stringify(entry.error);
        report.calls.push({ name, turnId: entry.turnId, success: entry.result?.success ?? null, text });
        return { success: entry.result?.success === true, text };
      });
    },
    async stop() {
      await runCauseEffect(agents.stop()).catch(() => {});
      await Effect.runPromise(storage.dispose()).catch(() => {});
      database.close();
    },
  };
}

type Host = Awaited<ReturnType<typeof startHost>>;
const hosts: Host[] = [];

try {
  await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
  const host = await startHost(userData, true);
  hosts.push(host);
  const maker = await host.create("Maker");
  const other = await host.create("Other");
  const fileOf = async (workspace: string, name: string) => {
    const path = join(workspace, name);
    await writeFile(path, `${name}\n`);
    return path;
  };
  const attach = async (name: string, agentId: string, file: string, folder?: string | number, twice = false) => {
    const results = await host.call(
      name,
      agentId,
      "attach_files_to_response",
      { paths: [file], ...(folder === undefined ? {} : { folder }) },
      { direct: true, twice },
    );
    return results.map((result) => ({
      ...result,
      attached: result.success ? attachedSchema.parse(JSON.parse(result.text)) : null,
    }));
  };
  const one = async (name: string, agentId: string, file: string, folder?: string | number) => {
    const [result] = await attach(name, agentId, file, folder);
    if (!result) throw new Error(`${name}: no tool result.`);
    return result;
  };
  const list = async (name: string, agentId: string, folder?: string) => {
    const [result] = await host.call(name, agentId, "list_library_folders", folder === undefined ? {} : { folder });
    if (!result) throw new Error(`${name}: no tool result.`);
    return { ...result, listing: result.success ? listingSchema.parse(JSON.parse(result.text)) : null };
  };
  const storedFolder = (agentId: string, ...names: string[]) => {
    const { folders } = host.stored();
    let parentId: string | undefined;
    let found: (typeof folders)[number] | undefined;
    for (const name of names) {
      found = folders.find(
        (folder) => folder.agentId === agentId && folder.parentId === parentId && folder.name === name,
      );
      if (!found) return null;
      parentId = found.id;
    }
    return found ?? null;
  };
  const storedFileIds = () => new Set(host.mailbox.listStoredFiles().map((file) => file.attachment.id));

  pass("A host with no folder has no folders file", !host.hasFoldersFile());
  const first = await one(
    "attach with a new path",
    maker.id,
    await fileOf(maker.workspacePath, "hero.txt"),
    "Autumn campaign/Images",
  );
  const firstId = first.attached?.attachments[0]?.id ?? "";
  const campaign = storedFolder(maker.id, "Autumn campaign");
  const images = storedFolder(maker.id, "Autumn campaign", "Images");
  pass(
    "The result names the folder path and says that it is new",
    first.success &&
      first.attached?.folder !== undefined &&
      "path" in first.attached.folder &&
      first.attached.folder.path === "Autumn campaign/Images" &&
      first.attached.folder.created,
    first.text,
  );
  pass(
    "The folders file has the two levels and the file in the last one",
    campaign !== null &&
      images !== null &&
      campaign.parentId === undefined &&
      host.stored().folders.length === 2 &&
      host.stored().placement[firstId] === images.id,
    JSON.stringify(host.stored()),
  );
  const firstStored = host.mailbox.listStoredFiles().find((file) => file.attachment.id === firstId);
  pass(
    "The attached file is a stored file of the agent that attached it",
    firstStored?.agentId === maker.id && firstStored.attachment.name === "hero.txt" && existsSync(firstStored.path),
    JSON.stringify(firstStored),
  );

  const second = await one(
    "attach with the path in a different case",
    maker.id,
    await fileOf(maker.workspacePath, "banner.txt"),
    "autumn CAMPAIGN/images/",
  );
  const secondId = second.attached?.attachments[0]?.id ?? "";
  pass(
    "A different letter case makes no folder",
    second.success &&
      second.attached?.folder !== undefined &&
      "path" in second.attached.folder &&
      second.attached.folder.path === "Autumn campaign/Images" &&
      !second.attached.folder.created &&
      host.stored().folders.length === 2 &&
      host.stored().placement[secondId] === images?.id,
    second.text,
  );

  const video = await one(
    "attach with one new level",
    maker.id,
    await fileOf(maker.workspacePath, "teaser.txt"),
    "Autumn campaign/Video",
  );
  const reports = await one(
    "attach with a top-level folder",
    maker.id,
    await fileOf(maker.workspacePath, "summary.txt"),
    "Reports",
  );
  pass(
    "A path makes only the levels that the agent does not have",
    video.attached?.folder !== undefined &&
      "created" in video.attached.folder &&
      video.attached.folder.created &&
      storedFolder(maker.id, "Autumn campaign", "Video")?.parentId === campaign?.id &&
      reports.attached?.folder !== undefined &&
      "created" in reports.attached.folder &&
      reports.attached.folder.created &&
      storedFolder(maker.id, "Reports") !== null &&
      host.stored().folders.length === 4,
    `${video.text}\n${reports.text}`,
  );

  const beforeBad = host.stored();
  const tooDeep = await one(
    "attach with six levels",
    maker.id,
    await fileOf(maker.workspacePath, "deep.txt"),
    "a/b/c/d/e/f",
  );
  const longName = await one(
    "attach with a long name",
    maker.id,
    await fileOf(maker.workspacePath, "long.txt"),
    `Reports/${"n".repeat(LIBRARY_FOLDER_LIMITS.name + 1)}`,
  );
  const noName = await one(
    "attach with no folder name",
    maker.id,
    await fileOf(maker.workspacePath, "slash.txt"),
    " / ",
  );
  for (const [label, result, reason] of [
    ["six levels", tooDeep, `at most ${LIBRARY_FOLDER_LIMITS.levels} levels`],
    ["a long name", longName, `at most ${LIBRARY_FOLDER_LIMITS.name} characters`],
    ["no name", noName, "must name a Library folder"],
  ] as const) {
    const folder = result.attached?.folder;
    const id = result.attached?.attachments[0]?.id ?? "";
    pass(
      `A path with ${label} keeps the attachment and gives the reason`,
      result.success &&
        folder !== undefined &&
        "placed" in folder &&
        folder.reason.includes(reason) &&
        storedFileIds().has(id) &&
        host.stored().placement[id] === undefined,
      result.text,
    );
  }
  pass(
    "A refused path changes nothing in the folders file",
    JSON.stringify(host.stored()) === JSON.stringify(beforeBad),
  );

  const plain = await one("attach with no folder", maker.id, await fileOf(maker.workspacePath, "plain.txt"));
  pass(
    "An attach call with no folder puts the file in no folder",
    plain.success &&
      plain.attached?.folder === undefined &&
      host.stored().placement[plain.attached?.attachments[0]?.id ?? ""] === undefined,
    plain.text,
  );

  const filesBefore = storedFileIds().size;
  const notText = await one(
    "attach with a number as folder",
    maker.id,
    await fileOf(maker.workspacePath, "number.txt"),
    5,
  );
  pass(
    "A folder that is not text is refused",
    !notText.success && notText.text.includes("folder") && storedFileIds().size === filesBefore,
    notText.text,
  );

  const twice = await attach(
    "attach two times with one call id",
    maker.id,
    await fileOf(maker.workspacePath, "retry.txt"),
    "Retry",
    true,
  );
  const [retryFirst, retrySecond] = twice;
  pass(
    "A repeated call gives one message, one file and one folder",
    twice.length === 2 &&
      retryFirst?.attached !== null &&
      retrySecond?.attached !== null &&
      retryFirst?.attached?.messageId === retrySecond?.attached?.messageId &&
      retryFirst?.attached?.attachments[0]?.id === retrySecond?.attached?.attachments[0]?.id &&
      retrySecond?.attached?.folder !== undefined &&
      "path" in retrySecond.attached.folder &&
      retrySecond.attached.folder.path === "Retry" &&
      storedFileIds().size === filesBefore + 1 &&
      host.stored().folders.filter((folder) => folder.name === "Retry").length === 1 &&
      host.stored().placement[retryFirst?.attached?.attachments[0]?.id ?? ""] === storedFolder(maker.id, "Retry")?.id,
    twice.map((result) => result.text).join("\n"),
  );

  const all = await list("list the folders", maker.id);
  const listedImages = all.listing?.folders.find((folder) => folder.path === "Autumn campaign/Images");
  pass(
    "The list has each folder path in tree order",
    all.success &&
      JSON.stringify(all.listing?.folders.map((folder) => folder.path)) ===
        JSON.stringify(["Autumn campaign", "Autumn campaign/Images", "Autumn campaign/Video", "Reports", "Retry"]),
    all.text,
  );
  pass(
    "A folder has its files, with the id, name and stored path of each",
    listedImages?.fileCount === 2 &&
      JSON.stringify(listedImages.files.map((file) => file.id).sort()) === JSON.stringify([firstId, secondId].sort()) &&
      listedImages.files.some((file) => file.name === "hero.txt") &&
      listedImages.files.every((file) => existsSync(file.path)),
    all.text,
  );
  const plainId = plain.attached?.attachments[0]?.id ?? "";
  pass(
    "The list has the files in no folder, with the id of each",
    all.listing?.unfiled?.fileCount === 4 &&
      all.listing.unfiled.files.length === 4 &&
      all.listing.unfiled.files.some((file) => file.id === plainId && file.name === "plain.txt") &&
      all.listing.truncated === false,
    all.text,
  );
  const branch = await list("list one folder", maker.id, "autumn campaign");
  pass(
    "A folder argument limits the list to that folder and the folders in it",
    JSON.stringify(branch.listing?.folders.map((folder) => folder.path)) ===
      JSON.stringify(["Autumn campaign", "Autumn campaign/Images", "Autumn campaign/Video"]) &&
      branch.listing?.unfiled === undefined,
    branch.text,
  );
  const missing = await list("list an unknown folder", maker.id, "Winter");
  pass(
    "An unknown folder is a failed result that says so",
    !missing.success && missing.text.includes("You have no Library folder") && missing.text.includes("Winter"),
    missing.text,
  );

  const empty = await list("list as an agent with no folder", other.id);
  pass(
    "An agent does not see the folders or files of a different agent",
    empty.success && empty.listing?.folders.length === 0 && empty.listing.unfiled?.fileCount === 0,
    empty.text,
  );
  const sameName = await one(
    "attach as a different agent",
    other.id,
    await fileOf(other.workspacePath, "own.txt"),
    "Reports",
  );
  pass(
    "The same folder name of a different agent is a new folder of that agent",
    sameName.attached?.folder !== undefined &&
      "created" in sameName.attached.folder &&
      sameName.attached.folder.created &&
      storedFolder(other.id, "Reports") !== null &&
      storedFolder(other.id, "Reports")?.id !== storedFolder(maker.id, "Reports")?.id,
    sameName.text,
  );

  const organize = async (name: string, agentId: string, args: LibraryToolArgs) => {
    const [result] = await host.call(name, agentId, "organize_library", args);
    if (!result) throw new Error(`${name}: no tool result.`);
    return { ...result, value: result.success ? organizedSchema.parse(JSON.parse(result.text)) : null };
  };
  const refused = async (name: string, agentId: string, args: LibraryToolArgs, reason: string) => {
    const before = JSON.stringify(host.stored());
    const result = await organize(name, agentId, args);
    pass(
      `${name}: refused with the reason, and nothing changes`,
      !result.success &&
        refusalSchema.parse(JSON.parse(result.text)).error.includes(reason) &&
        JSON.stringify(host.stored()) === before,
      result.text,
    );
  };
  const idOf = (result: { attached: { attachments: { id: string }[] } | null } | undefined) =>
    result?.attached?.attachments[0]?.id ?? "";
  const deepId = idOf(tooDeep);
  const longId = idOf(longName);
  const otherFileId = idOf(sameName);
  const storedBefore = storedFileIds();
  const changesBefore = host.folderChanges();

  const drafts = await organize("create a nested folder", maker.id, { action: "create", folder: "Drafts/Social" });
  pass(
    "create makes each level of the path",
    drafts.success &&
      drafts.value?.folder === "Drafts/Social" &&
      drafts.value.created === true &&
      drafts.value.filesPlaced === 0 &&
      storedFolder(maker.id, "Drafts", "Social") !== null &&
      host.folderChanges() > changesBefore,
    drafts.text,
  );
  const again = await organize("create a folder that exists", maker.id, { action: "create", folder: "drafts/SOCIAL" });
  pass(
    "create of a path that exists makes no folder",
    again.success &&
      again.value?.created === false &&
      host.stored().folders.filter((f) => f.name === "Social").length === 1,
    again.text,
  );
  const notes = await organize("create a folder with a file", maker.id, {
    action: "create",
    folder: "Notes",
    files: [plainId],
  });
  pass(
    "create with files puts the files in the new folder",
    notes.success &&
      notes.value?.filesPlaced === 1 &&
      host.stored().placement[plainId] === storedFolder(maker.id, "Notes")?.id,
    notes.text,
  );
  const placed = await organize("place files in a folder", maker.id, {
    action: "place",
    to: "drafts/social",
    files: [deepId, longId],
  });
  const social = storedFolder(maker.id, "Drafts", "Social");
  pass(
    "place moves the files into a folder of the path",
    placed.success &&
      placed.value?.to === "Drafts/Social" &&
      placed.value.filesPlaced === 2 &&
      host.stored().placement[deepId] === social?.id &&
      host.stored().placement[longId] === social?.id,
    placed.text,
  );
  const out = await organize("place a file in no folder", maker.id, { action: "place", files: [deepId] });
  pass(
    "place with no to takes the file out of its folder",
    out.success && out.value?.to === null && host.stored().placement[deepId] === undefined,
    out.text,
  );
  await refused(
    "place an unknown file",
    maker.id,
    { action: "place", to: "Notes", files: ["no-such-file"] },
    "No Library file has the id",
  );
  await refused(
    "place a file of a different agent",
    maker.id,
    { action: "place", to: "Notes", files: [otherFileId] },
    "is not one of your Library files",
  );

  const renamed = await organize("rename a folder", maker.id, { action: "rename", folder: "Drafts", name: "Posts" });
  pass(
    "rename changes the name and keeps the folders and files in it",
    renamed.success &&
      renamed.value?.folder === "Posts" &&
      renamed.value.was === "Drafts" &&
      storedFolder(maker.id, "Drafts") === null &&
      storedFolder(maker.id, "Posts", "Social")?.id === social?.id &&
      host.stored().placement[longId] === social?.id,
    renamed.text,
  );
  await refused(
    "rename to the name of a sibling",
    maker.id,
    { action: "rename", folder: "Posts", name: "reports" },
    'You already have a Library folder "Reports"',
  );
  await refused(
    "rename with a slash",
    maker.id,
    { action: "rename", folder: "Posts", name: "A/B" },
    "cannot have a slash",
  );
  await refused("rename with no name", maker.id, { action: "rename", folder: "Posts" }, "rename needs name");

  const moved = await organize("move a folder into a folder", maker.id, {
    action: "move",
    folder: "Posts/Social",
    to: "Reports",
  });
  pass(
    "move puts the folder and its files in the new parent",
    moved.success &&
      moved.value?.folder === "Reports/Social" &&
      moved.value.was === "Posts/Social" &&
      storedFolder(maker.id, "Reports", "Social")?.id === social?.id &&
      host.stored().placement[longId] === social?.id,
    moved.text,
  );
  const top = await organize("move a folder to the top level", maker.id, { action: "move", folder: "Reports/Social" });
  pass(
    "move with no to puts the folder at the top level",
    top.success && top.value?.folder === "Social" && storedFolder(maker.id, "Social")?.parentId === undefined,
    top.text,
  );
  await refused(
    "move a folder into a folder in it",
    maker.id,
    { action: "move", folder: "Autumn campaign", to: "Autumn campaign/Images" },
    "This folder cannot go there",
  );
  await organize("create a deep path", maker.id, { action: "create", folder: "L1/L2/L3/L4" });
  await refused(
    "move a folder below the level limit",
    maker.id,
    { action: "move", folder: "Autumn campaign", to: "L1/L2/L3/L4" },
    `only ${LIBRARY_FOLDER_LIMITS.levels} levels deep`,
  );
  await refused(
    "rename a folder of a different agent",
    other.id,
    { action: "rename", folder: "Autumn campaign", name: "Mine" },
    'You have no Library folder "Autumn campaign"',
  );

  const campaignFiles = [firstId, secondId, idOf(video)];
  const deleted = await organize("delete a folder", maker.id, { action: "delete", folder: "autumn campaign" });
  pass(
    "delete removes the folder and the folders in it; its files stay, in no folder",
    deleted.success &&
      deleted.value?.deleted === "Autumn campaign" &&
      deleted.value.foldersDeleted === 3 &&
      deleted.value.filesInNoFolder === 3 &&
      storedFolder(maker.id, "Autumn campaign") === null &&
      campaignFiles.every((fileId) => storedFileIds().has(fileId) && host.stored().placement[fileId] === undefined),
    deleted.text,
  );
  await organize("delete the deep path", maker.id, { action: "delete", folder: "L1" });
  pass(
    "No organize action adds or removes a stored file",
    JSON.stringify([...storedFileIds()].sort()) === JSON.stringify([...storedBefore].sort()),
  );
  const after = await list("list after organize", maker.id);
  pass(
    "The list shows the organized folders and files",
    JSON.stringify(after.listing?.folders.map((folder) => folder.path)) ===
      JSON.stringify(["Reports", "Retry", "Posts", "Notes", "Social"]) &&
      after.listing?.unfiled?.files.some((file) => file.id === firstId) === true &&
      after.listing.folders.find((folder) => folder.path === "Social")?.files[0]?.id === longId,
    after.text,
  );

  const names = new Map(host.stored().folders.map((folder) => [folder.id, folder]));
  const pathOf = (id: string): string => {
    const folder = names.get(id);
    if (!folder) return "";
    return folder.parentId === undefined ? folder.name : `${pathOf(folder.parentId)}/${folder.name}`;
  };
  report.storedFolders = host.stored().folders.map((folder) => ({
    path: pathOf(folder.id),
    files: Object.values(host.stored().placement).filter((folderId) => folderId === folder.id).length,
  }));

  const store = host.libraryFolders;
  if (!store) throw new Error("The host has no Library folders store.");
  const context = { agentIds: new Set([maker.id]), fileAgent: () => undefined };
  for (let count = host.stored().folders.length; count < LIBRARY_FOLDER_LIMITS.folders; count += 1) {
    await runCauseEffect(
      store.mutate({ type: "create", id: randomUUID(), agentId: maker.id, name: `Fill ${count}` }, context),
    );
  }
  const full = await one(
    "attach when the store is full",
    maker.id,
    await fileOf(maker.workspacePath, "full.txt"),
    "One more",
  );
  const fullFolder = full.attached?.folder;
  pass(
    "A full store keeps the attachment and gives the reason",
    full.success &&
      fullFolder !== undefined &&
      "placed" in fullFolder &&
      fullFolder.reason.includes(String(LIBRARY_FOLDER_LIMITS.folders)) &&
      storedFileIds().has(full.attached?.attachments[0]?.id ?? "") &&
      host.stored().folders.length === LIBRARY_FOLDER_LIMITS.folders,
    full.text,
  );
  const existing = await one(
    "attach to a folder of a full store",
    maker.id,
    await fileOf(maker.workspacePath, "fits.txt"),
    "Reports",
  );
  pass(
    "A full store still takes a file in a folder that the agent has",
    existing.attached?.folder !== undefined && "path" in existing.attached.folder && !existing.attached.folder.created,
    existing.text,
  );

  const reportsFolder = storedFolder(maker.id, "Reports");
  if (!reportsFolder) throw new Error("The agent has no Reports folder.");
  const goneFileId = randomUUID();
  await runCauseEffect(
    store.mutate(
      { type: "place", fileIds: [goneFileId], folderId: reportsFolder.id },
      { agentIds: new Set([maker.id]), fileAgent: (fileId) => (fileId === goneFileId ? maker.id : undefined) },
    ),
  );
  const keptBefore = Object.keys(host.stored().placement).filter((fileId) => fileId !== goneFileId);
  await runCauseEffect(
    store.reconcileFiles(new Set(host.mailbox.listStoredFiles().map((stored) => stored.attachment.id))),
  );
  const placementAfter = host.stored().placement;
  pass(
    "The start removes the entry of a file that the host no longer has, and keeps the others",
    keptBefore.length > 0 &&
      !(goneFileId in placementAfter) &&
      keptBefore.every((fileId) => placementAfter[fileId] !== undefined),
    JSON.stringify({ keptBefore: keptBefore.length, after: Object.keys(placementAfter).length }),
  );

  const fills = host.stored().folders.filter((folder) => folder.name.startsWith("Fill "));
  for (const fill of fills.slice(0, 6))
    await runCauseEffect(store.mutate({ type: "delete", folderId: fill.id }, context));
  const make = async (name: string, parentId?: string) => {
    const id = randomUUID();
    await runCauseEffect(
      store.mutate({ type: "create", id, agentId: maker.id, name, ...(parentId ? { parentId } : {}) }, context),
    );
    return id;
  };
  const parent = await make("Undo parent");
  const child = await make("Undo child", parent);
  let chain = await make("Level 1");
  for (let level = 2; level < LIBRARY_FOLDER_LIMITS.levels; level += 1) chain = await make(`Level ${level}`, chain);
  const childEntry = {
    folder: store.getSnapshot().folders.find((folder) => folder.id === child),
    index: store.getSnapshot().folders.findIndex((folder) => folder.id === child),
  };
  if (!childEntry.folder) throw new Error("The child folder is missing.");
  await runCauseEffect(store.mutate({ type: "delete", folderId: child }, context));
  await runCauseEffect(
    store.mutate({ type: "move", folderId: parent, parentId: chain, beforeFolderId: null }, context),
  );
  await runCauseEffect(
    store.mutate(
      { type: "restore", folders: [{ folder: childEntry.folder, index: childEntry.index }], placement: {} },
      context,
    ),
  );
  const restoredFolders = store.getSnapshot().folders;
  const restoredChild = restoredFolders.find((folder) => folder.id === child);
  const depthOf = (id: string): number => libraryFolderPath(restoredFolders, id).length;
  pass(
    "Undo never puts a folder deeper than the level limit",
    restoredChild !== undefined &&
      restoredFolders.findIndex((folder) => folder.id === child) <
        restoredFolders.findIndex((folder) => folder.id === parent) &&
      depthOf(parent) === LIBRARY_FOLDER_LIMITS.levels &&
      restoredChild.parentId === undefined &&
      restoredFolders.every((folder) => depthOf(folder.id) <= LIBRARY_FOLDER_LIMITS.levels),
    JSON.stringify({ parent: depthOf(parent), child: depthOf(child), childParent: restoredChild?.parentId ?? null }),
  );

  const madeBy = async (name: string) => {
    const made = await runCauseEffect(
      host.mailbox.storeGeneratedAttachment({
        bytes: new TextEncoder().encode(name),
        kind: "image",
        name,
        mimeType: "image/png",
      }),
    );
    return made.id;
  };
  const weekly = { id: "workflow-weekly", name: "Weekly posts", folder: { id: "workflow-folder", name: "Marketing" } };
  const madeShotId = await madeBy("weekly-shot.png");
  host.workflowOwners.set(madeShotId, { workflow: weekly, createdAt: null });
  const strayId = await madeBy("stray.png");
  const workflowGroup = (listing: z.infer<typeof listingSchema> | null) =>
    listing?.workflowFiles?.find((group) => group.workflow === weekly.name);
  const seenByMaker = await list("list shows the files that workflows made", maker.id);
  const makerGroup = workflowGroup(seenByMaker.listing);
  pass(
    "list_library_folders shows a workflow file by workflow and workflow folder, and not a generated file with no workflow",
    makerGroup?.workflowFolder === "Marketing" &&
      makerGroup.fileCount === 1 &&
      makerGroup.files[0]?.id === madeShotId &&
      !seenByMaker.text.includes(strayId),
    seenByMaker.text,
  );
  for (const fill of fills.slice(6, 8))
    await runCauseEffect(store.mutate({ type: "delete", folderId: fill.id }, context));
  await organize("create a folder for workflow files", maker.id, { action: "create", folder: "Workflow picks" });
  const picked = await organize("place a workflow file", maker.id, {
    action: "place",
    to: "Workflow picks",
    files: [madeShotId],
  });
  const picks = storedFolder(maker.id, "Workflow picks");
  const afterPick = await list("list after the workflow file is placed", maker.id);
  pass(
    "organize_library place moves a workflow file into a folder of the agent",
    picked.success &&
      picked.value?.filesPlaced === 1 &&
      host.stored().placement[madeShotId] === picks?.id &&
      afterPick.listing?.folders.some(
        (folder) => folder.path === "Workflow picks" && folder.files.some((file) => file.id === madeShotId),
      ) === true &&
      workflowGroup(afterPick.listing) === undefined,
    picked.text,
  );
  const seenByOther = await list("a different agent lists after the workflow file is placed", other.id);
  pass(
    "A workflow file in a folder of one agent is not listed for a different agent",
    seenByOther.success && !seenByOther.text.includes(madeShotId),
    seenByOther.text,
  );
  await refused(
    "a different agent takes a workflow file from a folder of the agent",
    other.id,
    { action: "place", files: [madeShotId] },
    "in a Library folder of another agent",
  );
  await refused(
    "place a generated file with no workflow",
    maker.id,
    { action: "place", to: "Workflow picks", files: [strayId] },
    "is not one of your Library files",
  );
  const unpicked = await organize("take a workflow file out of the folder", maker.id, {
    action: "place",
    files: [madeShotId],
  });
  const afterUnpick = await list("list after the workflow file is taken out", other.id);
  pass(
    "place with no to takes a workflow file out, and each agent sees it under its workflow again",
    unpicked.success &&
      host.stored().placement[madeShotId] === undefined &&
      workflowGroup(afterUnpick.listing)?.files.some((file) => file.id === madeShotId) === true,
    unpicked.text,
  );

  const crowded = await startHost(join(root, "user-data-crowded"), true);
  hosts.push(crowded);
  const keeper = await crowded.create("Keeper");
  const largerBytes = new TextEncoder().encode("a larger stored file\n".repeat(8));
  for (let index = 0; index < STORAGE_LIMITS.files; index += 1)
    await runCauseEffect(
      crowded.mailbox.storeGeneratedAttachment({
        bytes: largerBytes,
        name: `larger-${index}.txt`,
        mimeType: "text/plain",
        ownerAgentId: keeper.id,
      }),
    );
  const notePath = join(keeper.workspacePath, "note.md");
  await writeFile(notePath, "n\n");
  const [noteResult] = await crowded.call(
    "attach a small file on a host with more files than the storage list shows",
    keeper.id,
    "attach_files_to_response",
    { paths: [notePath] },
    { direct: true },
  );
  const noteId = noteResult?.success
    ? (attachedSchema.parse(JSON.parse(noteResult.text)).attachments[0]?.id ?? "")
    : "";
  const [crowdedList] = await crowded.call("list on the crowded host", keeper.id, "list_library_folders", {});
  const crowdedListing = crowdedList?.success ? listingSchema.parse(JSON.parse(crowdedList.text)) : null;
  pass(
    "On a host with more stored files than the storage list shows, list_library_folders counts a small new file",
    noteId !== "" && crowdedListing?.unfiled?.fileCount === STORAGE_LIMITS.files + 1,
    crowdedList?.text.slice(0, 400),
  );
  const [notePlaced] = await crowded.call("place the small file on the crowded host", keeper.id, "organize_library", {
    action: "place",
    to: "Notes",
    files: [noteId],
  });
  const notesFolder = crowded
    .stored()
    .folders.find((folder) => folder.agentId === keeper.id && folder.name === "Notes");
  pass(
    "organize_library place puts a small new file in a folder on a host with more stored files than the storage list shows",
    notePlaced?.success === true && notesFolder !== undefined && crowded.stored().placement[noteId] === notesFolder.id,
    notePlaced?.text,
  );
  const crowdedRows = (await runCauseEffect(crowded.storage.usage({ scope: "host" }))).files;
  pass(
    "Right after the place, the cached host storage rows have the small file in a folder and stay at most the row limit",
    crowdedRows.length === STORAGE_LIMITS.files && crowdedRows.some((file) => file.id === noteId),
    JSON.stringify({ rows: crowdedRows.length, note: noteId }),
  );
  const largerIds = crowded.mailbox
    .listStoredFiles()
    .filter((file) => file.attachment.name.startsWith("larger-"))
    .map((file) => file.attachment.id);
  const [archived] = await crowded.call(
    "place 250 files in a folder on the crowded host",
    keeper.id,
    "organize_library",
    {
      action: "place",
      to: "Archive",
      files: largerIds.slice(0, 250),
    },
  );
  const listUnfiledIds = async (label: string) => {
    const [result] = await crowded.call(label, keeper.id, "list_library_folders", {});
    const listing = result?.success ? listingSchema.parse(JSON.parse(result.text)) : null;
    return { listing, ids: listing?.unfiled?.files.map((file) => file.id) ?? [] };
  };
  const firstBatch = await listUnfiledIds("list with more than 200 files in folders");
  const inNoFolder = (id: string) => crowded.stored().placement[id] === undefined;
  pass(
    "With more than 200 files in folders, list_library_folders still gives the ids of files in no folder",
    archived?.success === true &&
      firstBatch.ids.length === 200 &&
      firstBatch.ids.every(inNoFolder) &&
      firstBatch.listing?.unfiled?.fileCount === STORAGE_LIMITS.files - 250 &&
      firstBatch.listing.folders.some((folder) => folder.path === "Archive" && folder.fileCount === 250) &&
      firstBatch.listing.truncated === true,
    JSON.stringify({
      placed: archived?.text,
      ids: firstBatch.ids.length,
      unfiled: firstBatch.listing?.unfiled?.fileCount,
    }),
  );
  const [sorted] = await crowded.call("place the listed files on the crowded host", keeper.id, "organize_library", {
    action: "place",
    to: "Sorted",
    files: firstBatch.ids,
  });
  const secondBatch = await listUnfiledIds("list after the listed files are placed");
  pass(
    "After the agent places the listed files, list_library_folders gives the next files in no folder",
    sorted?.success === true &&
      secondBatch.ids.length === 200 &&
      secondBatch.ids.every(inNoFolder) &&
      !secondBatch.ids.some((id) => firstBatch.ids.includes(id)) &&
      secondBatch.listing?.unfiled?.fileCount === STORAGE_LIMITS.files - 450,
    JSON.stringify({
      placed: sorted?.text,
      ids: secondBatch.ids.length,
      unfiled: secondBatch.listing?.unfiled?.fileCount,
    }),
  );

  const bare = await startHost(join(root, "user-data-bare"), false);
  hosts.push(bare);
  const solo = await bare.create("Solo");
  const soloPath = join(solo.workspacePath, "solo.txt");
  await writeFile(soloPath, "solo\n");
  const [unavailable] = await bare.call(
    "attach on a host with no folders",
    solo.id,
    "attach_files_to_response",
    { paths: [soloPath], folder: "Reports" },
    { direct: true },
  );
  const unavailableResult = unavailable?.success ? attachedSchema.parse(JSON.parse(unavailable.text)) : null;
  pass(
    "With no store the file is attached and the result says that folders are not available",
    unavailableResult?.folder !== undefined &&
      "placed" in unavailableResult.folder &&
      unavailableResult.folder.reason.includes("not available") &&
      bare.mailbox.listStoredFiles().some((file) => file.attachment.id === unavailableResult.attachments[0]?.id) &&
      !bare.hasFoldersFile(),
    unavailable?.text,
  );
  const [unavailableList] = await bare.call("list on a host with no folders", solo.id, "list_library_folders", {});
  pass(
    "With no store list_library_folders is a failed result",
    unavailableList?.success === false && unavailableList.text.includes("not available"),
    unavailableList?.text,
  );

  const soloFileId = unavailableResult?.attachments[0]?.id ?? "";
  const soloStored = bare.mailbox.listStoredFiles().find((file) => file.attachment.id === soloFileId);
  const soloUsage = () => runCauseEffect(bare.storage.usage({ scope: "agent", agentId: solo.id, force: true }));
  const fileCounts = (usage: Awaited<ReturnType<typeof soloUsage>>) => ({
    agent: usage.agents.reduce((sum, row) => sum + row.fileCount, 0),
    chats: usage.conversations.reduce((sum, row) => sum + row.fileCount, 0),
  });
  const beforeRemoval = await soloUsage();
  if (soloStored) await rm(soloStored.path);
  const afterRemoval = await soloUsage();
  const countsBefore = fileCounts(beforeRemoval);
  const countsAfter = fileCounts(afterRemoval);
  report.missingFileCounts = { before: countsBefore, after: countsAfter };
  pass(
    "A chat file deleted from the disk keeps its record as missing and leaves the agent and chat file counts",
    soloStored !== undefined &&
      afterRemoval.files.find((file) => file.id === soloFileId)?.status === "missing" &&
      countsBefore.agent - countsAfter.agent === 1 &&
      countsBefore.chats - countsAfter.chats === 1,
    JSON.stringify(report.missingFileCounts),
  );

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  for (const host of hosts) await host.stop();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
