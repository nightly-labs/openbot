import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { CHANNEL_CHATS_CAPABILITY, decodeChannelPage, decodeChannelSummaries } from "@openbot/contracts/ipc";
import { AGENTS_SYNC_COLLECTION, CHANNELS_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import { AGENT_MESSAGES_SYNC_LOG, CHANNEL_MESSAGES_SYNC_LOG } from "@openbot/contracts/team-protocol/sync-logs";
import { syncName } from "@openbot/contracts/team-protocol/sync-v1";
import { createOpenBotLogger } from "@openbot/logging";
import { plugin } from "bun";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-workspace-cache-e2e");
const FILES = join(OUT, "cache-directory");
const MOBILE_SRC = join(ROOT, "apps", "mobile", "src");
const MODEL_DIR = join(MOBILE_SRC, "features", "workspace", "model");
const CACHE_SOURCE = "apps/mobile/src/features/workspace/model/workspace-cache.ts";
const SCOPE = "https://e2e.openbot.test:user-e2e";
const SERVER_ID = "8f0c2c4e-6b1f-4f0e-9d55-cache0000001";
const ROUNDS = 7;
const AGENTS = 60;
const MESSAGES_PER_PAGE = 50;
const MESSAGE_TEXT_LENGTH = 1_100;
const CHANNELS = 6;
const SIGNAL_HOME = {
  preferred: null,
  current: "a",
  homes: [
    { id: "a", latencyMs: 41 },
    { id: "us", latencyMs: null },
  ],
};
const MAX_CACHE_JSON = 6 * 1024 * 1024;
const FORMAT_ONE_COMMIT = "36f908b57e~1";
const require = createRequire(import.meta.url);
const logger = createOpenBotLogger("mobile-workspace-cache-e2e");

const keychain = new Map<string, string>();

interface SealedData {
  iv: Buffer;
  ciphertext: Buffer;
  tag: Buffer;
}

class TestAesKey {
  constructor(readonly bytes: Buffer) {}
  static async import(encoded: string) {
    return new TestAesKey(Buffer.from(encoded, "base64"));
  }
  static async generate() {
    return new TestAesKey(randomBytes(32));
  }
  async encoded() {
    return this.bytes.toString("base64");
  }
}

class TestSealedData implements SealedData {
  constructor(
    readonly iv: Buffer,
    readonly ciphertext: Buffer,
    readonly tag: Buffer,
  ) {}
  static fromCombined(combined: string | Uint8Array) {
    const bytes = typeof combined === "string" ? Buffer.from(combined, "base64") : Buffer.from(combined);
    return new TestSealedData(bytes.subarray(0, 12), bytes.subarray(12, bytes.length - 16), bytes.subarray(-16));
  }
  async combined(encoding: "base64" | "bytes" = "bytes") {
    const bytes = Buffer.concat([this.iv, this.ciphertext, this.tag]);
    return encoding === "base64" ? bytes.toString("base64") : new Uint8Array(bytes);
  }
}

function filePath(uri: string) {
  return uri.startsWith("file://") ? new URL(uri).pathname : uri;
}

class TestFile {
  constructor(readonly uri: string) {}
  get exists() {
    return existsSync(filePath(this.uri));
  }
  async text() {
    return readFile(filePath(this.uri), "utf8");
  }
  async bytes() {
    return new Uint8Array(readFileSync(filePath(this.uri)));
  }
  textSync() {
    return readFileSync(filePath(this.uri), "utf8");
  }
  bytesSync() {
    return new Uint8Array(readFileSync(filePath(this.uri)));
  }
  async write(content: string | Uint8Array) {
    await writeFile(filePath(this.uri), content);
  }
  writeSync(content: string | Uint8Array) {
    writeFileSync(filePath(this.uri), content);
  }
  moveSync(destination: TestFile, options?: { overwrite?: boolean }) {
    if (existsSync(filePath(destination.uri)) && !options?.overwrite) throw new Error("The destination exists.");
    renameSync(filePath(this.uri), filePath(destination.uri));
  }
  delete() {
    rmSync(filePath(this.uri));
  }
}

plugin({
  name: "mobile-workspace-cache-boundaries",
  setup(build) {
    build.module("expo-secure-store", () => ({
      loader: "object",
      exports: {
        AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
        getItemAsync: async (key: string, options?: { keychainService?: string }) =>
          keychain.get(`${options?.keychainService ?? ""}:${key}`) ?? null,
        setItemAsync: async (key: string, value: string, options?: { keychainService?: string }) => {
          keychain.set(`${options?.keychainService ?? ""}:${key}`, value);
        },
        deleteItemAsync: async (key: string, options?: { keychainService?: string }) => {
          keychain.delete(`${options?.keychainService ?? ""}:${key}`);
        },
        getItem: (key: string, options?: { keychainService?: string }) =>
          keychain.get(`${options?.keychainService ?? ""}:${key}`) ?? null,
        setItem: (key: string, value: string, options?: { keychainService?: string }) => {
          keychain.set(`${options?.keychainService ?? ""}:${key}`, value);
        },
      },
    }));
    build.module("expo-crypto", () => ({
      loader: "object",
      exports: {
        AESEncryptionKey: TestAesKey,
        AESSealedData: TestSealedData,
        AESKeySize: { AES256: 256 },
        CryptoDigestAlgorithm: { SHA256: "SHA-256" },
        randomUUID,
        digestStringAsync: async (_algorithm: string, value: string) =>
          createHash("sha256").update(value).digest("hex"),
        aesEncryptAsync: async (plaintext: Uint8Array, key: TestAesKey, options: { additionalData: Uint8Array }) => {
          const iv = randomBytes(12);
          const cipher = createCipheriv("aes-256-gcm", key.bytes, iv);
          cipher.setAAD(options.additionalData);
          const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
          return new TestSealedData(iv, ciphertext, cipher.getAuthTag());
        },
        aesDecryptAsync: async (sealed: SealedData, key: TestAesKey, options: { additionalData: Uint8Array }) => {
          const decipher = createDecipheriv("aes-256-gcm", key.bytes, sealed.iv);
          decipher.setAAD(options.additionalData);
          decipher.setAuthTag(sealed.tag);
          return new Uint8Array(Buffer.concat([decipher.update(sealed.ciphertext), decipher.final()]));
        },
      },
    }));
    build.module("expo-file-system", () => ({
      loader: "object",
      exports: { File: TestFile },
    }));
    build.module("expo-file-system/legacy", () => ({
      loader: "object",
      exports: {
        cacheDirectory: `${FILES}/`,
        getInfoAsync: async (uri: string) => ({ exists: existsSync(filePath(uri)) }),
        readAsStringAsync: async (uri: string) => readFile(filePath(uri), "utf8"),
        writeAsStringAsync: async (uri: string, value: string) => writeFile(filePath(uri), value),
        deleteAsync: async (uri: string) => rm(filePath(uri), { recursive: true, force: true }),
        moveAsync: async ({ from, to }: { from: string; to: string }) => rename(filePath(from), filePath(to)),
        makeDirectoryAsync: async (uri: string) => {
          await mkdir(filePath(uri), { recursive: true });
        },
        readDirectoryAsync: async (uri: string) => readdir(filePath(uri)),
      },
    }));
    build.onResolve({ filter: /^@\// }, ({ path }) => ({ path: require.resolve(join(MOBILE_SRC, path.slice(2))) }));
    build.onLoad({ filter: /agent-avatar-cache\.ts$/ }, () => ({
      loader: "object",
      exports: { savedChannelImage: () => null, saveChannelImage: async () => {} },
    }));
    build.onLoad({ filter: /shared[/\\]lib[/\\]format-updated-at\.ts$/ }, () => ({
      loader: "object",
      exports: { formatUpdatedAt: (value: string) => value },
    }));
    build.onLoad({ filter: /shared[/\\]lib[/\\]text\.ts$/ }, () => ({
      loader: "object",
      exports: { currentText: () => ({ t: (key: string) => key, format: {} }) },
    }));
  },
});

interface CachedPages {
  conversations: { agentId: string; messages: { id: string; text: string }[] }[];
  channelPages: unknown[];
  warmed?: unknown;
}

interface SeedEntry {
  key: string;
  version: string;
  value: unknown;
}

interface SeedLog {
  cursor: string;
  olderCursor: string | null;
  complete: boolean;
  rows: { key: string; order: string; value: unknown }[];
  references: { key: string; value: unknown }[];
}

interface SyncState {
  collections: ReadonlyMap<string, readonly SeedEntry[]>;
  logs: ReadonlyMap<string, SeedLog>;
}

interface SplitPages extends CachedPages {
  syncLogs?: ReadonlyMap<string, SeedLog>;
}

interface SplitRead {
  agents: { id: string }[];
  drawer: { memberCount?: number; signalHome?: unknown } | null;
  channels: unknown[] | null;
  syncCollections?: ReadonlyMap<string, readonly SeedEntry[]>;
  readPages(): Promise<SplitPages | null>;
}

interface LegacyRead {
  agents: { id: string }[];
  conversations: { agentId: string; messages: unknown[] }[];
  channels: { channels: unknown[]; pages: unknown[] } | null;
}

interface CacheApi<Read> {
  read(serverId: string): Promise<Read | null>;
  write(serverId: string, value: unknown, warmed?: unknown, sync?: SyncState): Promise<boolean>;
  remove(serverId: string): Promise<void>;
  retain(serverIds: readonly string[]): Promise<void>;
  readHosts(): Promise<unknown[] | null>;
  writeHosts(hosts: readonly unknown[]): Promise<void>;
}

interface CacheModule<Read> {
  createWorkspaceCache(scope: string): CacheApi<Read> | null;
  deleteWorkspaceCaches(): Promise<void>;
  WORKSPACE_CACHE_SYNC_COLLECTIONS?: ReadonlySet<string>;
}

function releasedBase() {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  const hasCache = (commit: string) => {
    try {
      git("cat-file", "-e", `${commit}:${CACHE_SOURCE}`);
      return true;
    } catch {
      return false;
    }
  };
  for (const branch of ["origin/main", "main"]) {
    try {
      const base = git("merge-base", "HEAD", branch);
      if (hasCache(base)) return base;
    } catch {}
  }
  return git("rev-parse", "HEAD~1");
}

async function loadCopiedModule<Read>(source: string, folder: string): Promise<CacheModule<Read>> {
  const rewritten = source
    .replace(/from "\.\/([^"]+)"/g, (_match, name: string) => `from ${JSON.stringify(join(MODEL_DIR, name))}`)
    .replace(/from "@\/([^"]+)"/g, (_match, name: string) => `from ${JSON.stringify(join(MOBILE_SRC, name))}`);
  const target = join(OUT, folder, "workspace-cache.ts");
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, rewritten);
  return import(pathToFileURL(target).href);
}

function loadReleasedModule<Read>(commit: string, folder: string) {
  const source = execFileSync("git", ["show", `${commit}:${CACHE_SOURCE}`], { cwd: ROOT, encoding: "utf8" });
  return loadCopiedModule<Read>(source, folder);
}

async function loadCurrentWithoutTextDecoder() {
  const source = await readFile(join(ROOT, CACHE_SOURCE), "utf8");
  const saved = Object.getOwnPropertyDescriptor(globalThis, "TextDecoder");
  Reflect.deleteProperty(globalThis, "TextDecoder");
  try {
    return await loadCopiedModule<SplitRead>(source, "current-without-text-decoder");
  } finally {
    if (saved) Object.defineProperty(globalThis, "TextDecoder", saved);
  }
}

const UNICODE_TAIL = " zażółć gęślą jaźń 漢字 😀";

function message(agentId: string, index: number, day = 1) {
  const body = `${agentId} message ${index} `.padEnd(MESSAGE_TEXT_LENGTH - UNICODE_TAIL.length, "x") + UNICODE_TAIL;
  return {
    id: `${agentId}-m${index}`,
    author: index % 2 ? "assistant" : "user",
    text: body,
    createdAt: new Date(Date.UTC(2026, 10, day, 0, index)).toISOString(),
    status: "completed",
  };
}

function channel(index: number) {
  return {
    id: `channel-${index}`,
    name: `Channel ${index}`,
    title: "Team",
    instructions: "",
    members: [{ agentId: "agent-0" }, { agentId: "agent-1" }],
    leadAgentId: "agent-0",
    unreadCount: 0,
    activeTasks: 0,
    lastMessage: null,
    archived: false,
    revision: 1,
    createdAt: "2026-11-01T00:00:00.000Z",
  };
}

function workspaceValue(agentCount = AGENTS) {
  const agents = Array.from({ length: agentCount }, (_, index) => ({
    id: `agent-${index}`,
    name: `Agent ${index}`,
    title: "Helper",
    description: "An agent for the cache test.",
    preview: "Last reply",
    updatedAt: "2026-11-27T10:00:00.000Z",
    avatarSeed: `seed-${index}`,
    avatarHue: null,
    avatarUrl: null,
  }));
  const conversations = agents.map((agent, index) => ({
    agentId: agent.id,
    threadId: `thread-${index}`,
    activeTurnId: null,
    revision: 3,
    messages: Array.from({ length: MESSAGES_PER_PAGE }, (_, messageIndex) => message(agent.id, messageIndex)),
    pageInfo: { hasOlder: false, olderCursor: null },
    references: {},
  }));
  const channels = Array.from({ length: CHANNELS }, (_, index) => channel(index));
  const pages = channels.map((summary) => ({
    channel: summary,
    messages: Array.from({ length: 10 }, (_, index) => ({
      id: `${summary.id}-cm${index}`,
      channelId: summary.id,
      sequence: index + 1,
      author: { kind: "agent", id: "agent-0", name: "Agent 0" },
      taskId: null,
      superseded: false,
      message: message(summary.id, index, 2),
    })),
    tasks: [],
    olderCursor: null,
    throughSequence: 10,
  }));
  return {
    agents,
    hidden: ["agent-3"],
    colors: [{ agentId: "agent-1", color: "blue" }],
    sidebar: null,
    conversations,
    capabilities: ["chat-channels"],
    drawer: { memberCount: 3, signalHome: SIGNAL_HOME },
    channels: { channels, pages },
  };
}

const STALE_AGENT = "agent-5";
const STALE_LOG_AGENT = "agent-1";
const BUDGET_SERVER_ID = "8f0c2c4e-6b1f-4f0e-9d55-cache0000002";

function order(index: number) {
  return String(index).padStart(6, "0");
}

function syncStateOf(source: ReturnType<typeof workspaceValue>): SyncState {
  const collections = new Map<string, SeedEntry[]>([
    [
      AGENTS_SYNC_COLLECTION.name,
      source.agents.map((agent, index) => ({
        key: agent.id,
        version: `agent-v${index}`,
        value: agent.id === STALE_AGENT ? { ...agent, name: "Renamed later" } : agent,
      })),
    ],
    [
      CHANNELS_SYNC_COLLECTION.name,
      source.channels.channels.map((summary, index) => ({
        key: summary.id,
        version: `channel-v${index}`,
        value: summary,
      })),
    ],
  ]);
  const logs = new Map<string, SeedLog>();
  for (const page of source.conversations) {
    logs.set(syncName(AGENT_MESSAGES_SYNC_LOG.name, page.agentId), {
      cursor: `1.${page.agentId}`,
      olderCursor: null,
      complete: true,
      rows: page.messages.map((entry, index) => ({
        key: entry.id,
        order: order(index),
        value: page.agentId === STALE_LOG_AGENT && index === 0 ? { ...entry, text: "Edited later" } : entry,
      })),
      references: [],
    });
  }
  for (const page of source.channels.pages) {
    logs.set(syncName(CHANNEL_MESSAGES_SYNC_LOG.name, page.channel.id), {
      cursor: `2.${page.channel.id}`,
      olderCursor: `older.${page.channel.id}`,
      complete: false,
      rows: page.messages.map((entry, index) => ({ key: entry.id, order: order(index), value: entry })),
      references: [],
    });
  }
  return { collections, logs };
}

function keptLogNames(pages: SplitPages) {
  return [
    ...pages.conversations.map((page) => syncName(AGENT_MESSAGES_SYNC_LOG.name, page.agentId)),
    ...pages.channelPages.map((page) => {
      assert.ok(
        typeof page === "object" && page && "channel" in page && typeof page.channel === "object" && page.channel,
      );
      assert.ok("id" in page.channel && typeof page.channel.id === "string");
      return syncName(CHANNEL_MESSAGES_SYNC_LOG.name, page.channel.id);
    }),
  ].filter((name) => name !== syncName(AGENT_MESSAGES_SYNC_LOG.name, STALE_LOG_AGENT));
}

const HOSTS = [
  {
    hostId: SERVER_ID,
    name: "Test server",
    logoKey: null,
    devicePublicKey: "test-device-key",
    membershipId: "membership-1",
    role: "owner",
  },
];

async function accountFolder() {
  const hash = createHash("sha256").update(SCOPE).digest("hex");
  return join(FILES, "workspace-cache-v1", hash);
}

async function listedFiles() {
  const folder = await accountFolder();
  return existsSync(folder) ? (await readdir(folder)).sort() : [];
}

async function sealedPlainLength(name: string) {
  const data = await readFile(join(await accountFolder(), name));
  const sealed = name.endsWith(".sealed") ? data : Buffer.from(data.toString("utf8"), "base64");
  return sealed.length - 12 - 16;
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return Number((sorted[Math.floor(sorted.length / 2)] ?? 0).toFixed(2));
}

async function timed<T>(operation: () => Promise<T>): Promise<Timed<T>> {
  const start = performance.now();
  const value = await operation();
  return { value, ms: performance.now() - start };
}

function required<T>(value: T | null): T {
  assert.ok(value, "The cache directory is not set.");
  return value;
}

interface Timed<T> {
  value: T;
  ms: number;
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
async function check(name: string, run: () => Promise<unknown>) {
  try {
    const detail = await run();
    checks.push({ name, passed: true, ...(detail === undefined ? {} : { detail }) });
  } catch (error) {
    checks.push({ name, passed: false, detail: error instanceof Error ? error.message : String(error) });
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(FILES, { recursive: true });

const base = releasedBase();
const released = await loadReleasedModule<SplitRead>(base, "released");
const current: CacheModule<SplitRead> = await import(pathToFileURL(join(MODEL_DIR, "workspace-cache.ts")).href);
const value = workspaceValue();
const withoutTextDecoder = await loadCurrentWithoutTextDecoder();
const releasedCache: CacheApi<SplitRead> = required(released.createWorkspaceCache(SCOPE));
const currentCache: CacheApi<SplitRead> = required(current.createWorkspaceCache(SCOPE));

const formatOne = await loadCopiedModule<LegacyRead>(
  execFileSync("git", ["show", `${FORMAT_ONE_COMMIT}:${CACHE_SOURCE}`], { cwd: ROOT, encoding: "utf8" }),
  "format-one",
);

const timings: Record<
  | "releasedRead"
  | "releasedFullWrite"
  | "releasedChangeWrite"
  | "currentRead"
  | "currentFullWrite"
  | "currentChangeWrite",
  number[]
> = {
  releasedRead: [],
  releasedFullWrite: [],
  releasedChangeWrite: [],
  currentRead: [],
  currentFullWrite: [],
  currentChangeWrite: [],
};

const headName = `${SERVER_ID}~workspace.bin`;
const isPageFile = (name: string) => name.startsWith(`${SERVER_ID}~page~`) && name.endsWith(".sealed");
const pageFiles = async () => (await listedFiles()).filter(isPageFile);

function changedOne(round: number, base = value) {
  const conversations = [...base.conversations];
  const page = conversations[round % conversations.length];
  assert.ok(page);
  conversations[round % conversations.length] = {
    ...page,
    revision: page.revision + round,
    messages: [...page.messages.slice(1), message(page.agentId, MESSAGES_PER_PAGE + round)],
  };
  return { ...base, conversations };
}

async function readAll(cache: CacheApi<SplitRead>) {
  const head = await cache.read(SERVER_ID);
  assert.ok(head, "The workspace part was not read.");
  const pages = await head.readPages();
  return { head, pages };
}

await check("new code reads a format 1 file of an old release", async () => {
  const old = required(formatOne.createWorkspaceCache(SCOPE));
  assert.equal(await old.write(SERVER_ID, value), true);
  assert.deepEqual(await listedFiles(), [`${SERVER_ID}.bin`]);
  const { head, pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  assert.equal(head.agents.length, AGENTS);
  assert.ok(pages && pages.conversations.length > 0 && pages.channelPages.length > 0);
  await currentCache.remove(SERVER_ID);
  return { conversations: pages.conversations.length, channelPages: pages.channelPages.length };
});

await check("released code writes and reads a 3 MB cache (baseline)", async () => {
  for (let round = 0; round < ROUNDS; round += 1) {
    const full = structuredClone(value);
    const write = await timed(() => releasedCache.write(SERVER_ID, full));
    assert.equal(write.value, true);
    timings.releasedFullWrite.push(write.ms);
    const change = await timed(() => releasedCache.write(SERVER_ID, changedOne(round, full)));
    timings.releasedChangeWrite.push(change.ms);
  }
  assert.equal(await releasedCache.write(SERVER_ID, value), true);
  for (let round = 0; round < ROUNDS; round += 1) {
    const read = await timed(async () => {
      const head = await releasedCache.read(SERVER_ID);
      return { head, pages: await head?.readPages() };
    });
    assert.equal(read.value.head?.agents.length, AGENTS);
    timings.releasedRead.push(read.ms);
  }
  return { files: await listedFiles() };
});

await check("new code reads the released split files after an upgrade", async () => {
  const { head, pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  assert.equal(head.agents.length, AGENTS);
  assert.equal(head.channels?.length, CHANNELS);
  assert.ok(pages && pages.conversations.length > 0, "The released conversation pages were not read.");
  assert.equal(pages.channelPages.length > 0, true);
  return { conversations: pages.conversations.length, channelPages: pages.channelPages.length };
});

await check("a channel refresh removes a deleted first message from the released cache", async () => {
  const { MobileChannelStore } = await import(
    pathToFileURL(join(MOBILE_SRC, "features/channels/model/channel-store.ts")).href
  );
  const head = await currentCache.read(SERVER_ID);
  const pages = await head?.readPages();
  assert.ok(head?.channels && pages?.channelPages.length);
  const saved = decodeChannelPage(pages.channelPages[0]);
  const channelId = saved.channel.id;
  const channels = decodeChannelSummaries(head.channels);
  const latest = { ...saved, messages: saved.messages.slice(1) };
  const store = new MobileChannelStore(async (method: string) => (method === "GET" ? channels : latest));
  const serverId = "8f0c2c4e-6b1f-4f0e-9d55-cache0000003";
  store.restore(serverId, [CHANNEL_CHATS_CAPABILITY], channels, [saved]);
  const writes: Promise<boolean>[] = [];
  const stopSaving = store.subscribeCachedChannels(serverId, (id: string) => {
    writes.push(currentCache.write(id, { ...value, conversations: [], channels: store.cachedChannels(id) }));
  });
  const leave = store.observe(serverId, channelId);
  try {
    await store.refresh(serverId, channelId);
    const refreshed = decodeChannelPage(store.channelView(serverId, channelId).page);
    assert.deepEqual(refreshed.messages, latest.messages);
    await Promise.all(writes);
    const offline = await (await currentCache.read(serverId))?.readPages();
    const cached = decodeChannelPage(offline?.channelPages[0]);
    assert.deepEqual(cached.messages, latest.messages);
    const count = writes.length;
    await store.refresh(serverId, channelId);
    assert.equal(writes.length, count);
    return { before: saved.messages.length, after: cached.messages.length };
  } finally {
    stopSaving();
    leave();
    store.dispose();
    await currentCache.remove(serverId);
  }
});

await check("the first new write replaces the released pages file with one file per page", async () => {
  assert.equal(await currentCache.write(SERVER_ID, value), true);
  const files = await listedFiles();
  assert.equal(files.includes(`${SERVER_ID}~pages.bin`), false);
  assert.equal(files.includes(headName), true);
  const pages = await pageFiles();
  assert.ok(pages.length > 0);
  assert.equal(files.length, pages.length + 1);
  return { pageFiles: pages.length };
});

await check("a write with no changed page writes no page file, and one changed page writes one", async () => {
  const cache = required(current.createWorkspaceCache(SCOPE));
  assert.equal(await cache.write(SERVER_ID, value), true);
  const first = new Set(await pageFiles());
  assert.equal(await cache.write(SERVER_ID, value), true);
  assert.deepEqual(new Set(await pageFiles()), first);
  const changed = changedOne(1);
  assert.equal(await cache.write(SERVER_ID, changed), true);
  const after = await pageFiles();
  assert.equal(after.filter((name) => !first.has(name)).length, 1);
  assert.equal(after.length, first.size);
  const { pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  const page = pages?.conversations.find((entry) => entry.agentId === changed.conversations[1]?.agentId);
  assert.equal(page?.messages.at(-1)?.id, changed.conversations[1]?.messages.at(-1)?.id);
  return { pageFiles: after.length };
});

await check("after a restart, a write of the restored pages keeps every page file", async () => {
  assert.equal(await currentCache.write(SERVER_ID, value), true);
  const before = await pageFiles();
  const restarted = await loadCopiedModule<SplitRead>(
    await readFile(join(ROOT, CACHE_SOURCE), "utf8"),
    "current-restarted",
  );
  const cache = required(restarted.createWorkspaceCache(SCOPE));
  const { pages } = await readAll(cache);
  assert.ok(pages);
  const restored = {
    ...value,
    conversations: pages.conversations,
    channels: { channels: value.channels.channels, pages: pages.channelPages },
  };
  assert.equal(await cache.write(SERVER_ID, restored), true);
  assert.deepEqual(await pageFiles(), before);
  return { pageFiles: before.length };
});

await check("new code writes and reads the same 3 MB cache", async () => {
  for (let round = 0; round < ROUNDS; round += 1) {
    const cache = required(current.createWorkspaceCache(SCOPE));
    const full = structuredClone(value);
    const write = await timed(() => cache.write(SERVER_ID, full));
    assert.equal(write.value, true);
    timings.currentFullWrite.push(write.ms);
    const change = await timed(() => cache.write(SERVER_ID, changedOne(round, full)));
    timings.currentChangeWrite.push(change.ms);
  }
  assert.equal(await currentCache.write(SERVER_ID, value), true);
  let conversations = 0;
  for (let round = 0; round < ROUNDS; round += 1) {
    const read = await timed(() => readAll(required(current.createWorkspaceCache(SCOPE))));
    assert.equal(read.value.head.agents.length, AGENTS);
    conversations = read.value.pages?.conversations.length ?? 0;
    timings.currentRead.push(read.ms);
  }
  return { conversations };
});

await check("the drawer snapshot keeps the Signal server settings and drops a damaged copy", async () => {
  const read = await currentCache.read(SERVER_ID);
  assert.ok(read, "The workspace part was not read.");
  assert.deepEqual(read.drawer, { memberCount: 3, signalHome: SIGNAL_HOME });
  const damaged = { ...value, drawer: { memberCount: 3, signalHome: { ...SIGNAL_HOME, current: "Not An Id" } } };
  assert.equal(await currentCache.write(SERVER_ID, damaged), true);
  const reread = await currentCache.read(SERVER_ID);
  assert.deepEqual(reread?.drawer, { memberCount: 3 });
  assert.equal(await currentCache.write(SERVER_ID, value), true);
  return read.drawer;
});

await check("the code without TextDecoder reads the same page files", async () => {
  const { head, pages } = await readAll(required(withoutTextDecoder.createWorkspaceCache(SCOPE)));
  assert.equal(head.agents.length, AGENTS);
  const page = pages?.conversations[0];
  assert.ok(page);
  assert.ok(page.messages[0]?.text.endsWith(UNICODE_TAIL));
  return { conversations: pages?.conversations.length };
});

await check("the page files keep the same pages as the released cache", async () => {
  const isolated = required(released.createWorkspaceCache(`${SCOPE}:compare`));
  await isolated.write(SERVER_ID, value);
  const releasedHead = await isolated.read(SERVER_ID);
  const releasedPages = await releasedHead?.readPages();
  const { pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  assert.ok(releasedPages && pages);
  assert.deepEqual(pages.conversations, releasedPages.conversations);
  assert.deepEqual(pages.channelPages, releasedPages.channelPages);
  assert.deepEqual(pages.warmed ?? null, releasedPages.warmed ?? null);
  const compareFolder = join(
    dirname(await accountFolder()),
    createHash("sha256").update(`${SCOPE}:compare`).digest("hex"),
  );
  await rm(compareFolder, { recursive: true, force: true });
  return { conversations: pages.conversations.length, channelPages: pages.channelPages.length };
});

await check("the page files stay within the released size limit", async () => {
  const { head, pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  const plainLength = JSON.stringify(head).length + JSON.stringify(pages).length;
  assert.ok(plainLength <= MAX_CACHE_JSON * 2.1, `The cache holds ${plainLength} characters.`);
  return { decodedJsonCharacters: plainLength };
});

await check(
  "sync versions and log checkpoints round trip with the saved entities, and a changed entity drops its pair",
  async () => {
    const state = syncStateOf(value);
    assert.equal(await currentCache.write(SERVER_ID, value, undefined, state), true);
    const head = await currentCache.read(SERVER_ID);
    assert.ok(head, "The workspace part was not read.");
    const agentSeeds = head.syncCollections?.get(AGENTS_SYNC_COLLECTION.name) ?? [];
    assert.equal(agentSeeds.length, AGENTS - 1);
    assert.equal(
      agentSeeds.some((entry) => entry.key === STALE_AGENT),
      false,
      "A changed agent kept its version.",
    );
    const savedAgents = new Map(
      (state.collections.get(AGENTS_SYNC_COLLECTION.name) ?? []).map((entry) => [entry.key, entry]),
    );
    for (const entry of agentSeeds) {
      assert.equal(entry.version, savedAgents.get(entry.key)?.version);
      assert.deepEqual(
        entry.value,
        value.agents.find((agent) => agent.id === entry.key),
      );
    }
    assert.equal(head.syncCollections?.get(CHANNELS_SYNC_COLLECTION.name)?.length, CHANNELS);
    const pages = await head.readPages();
    assert.ok(pages?.syncLogs, "The pages part was not read.");
    const expected = keptLogNames(pages);
    const savedLogs = pages.syncLogs;
    assert.deepEqual([...savedLogs.keys()].sort(), [...expected].sort());
    for (const name of expected) {
      const saved = savedLogs.get(name);
      const written = state.logs.get(name);
      assert.ok(saved && written, `The checkpoint ${name} is missing.`);
      assert.equal(saved.cursor, written.cursor);
      assert.equal(saved.olderCursor, written.olderCursor);
      assert.equal(saved.complete, written.complete);
      assert.deepEqual(saved.rows, written.rows, `The rows of ${name} differ.`);
    }
    return { agentVersions: agentSeeds.length, checkpoints: savedLogs.size, droppedLog: STALE_LOG_AGENT };
  },
);

await check("a sync state with the same cursors writes no page file, and one changed cursor writes one", async () => {
  const cache = required(current.createWorkspaceCache(SCOPE));
  assert.equal(await cache.write(SERVER_ID, value, undefined, syncStateOf(value)), true);
  const first = new Set(await pageFiles());
  assert.equal(await cache.write(SERVER_ID, value, undefined, syncStateOf(value)), true);
  assert.deepEqual(new Set(await pageFiles()), first);
  const restarted = await loadCopiedModule<SplitRead>(
    await readFile(join(ROOT, CACHE_SOURCE), "utf8"),
    "current-restarted-sync",
  );
  const fresh = required(restarted.createWorkspaceCache(SCOPE));
  const { pages: restoredPages } = await readAll(fresh);
  assert.ok(restoredPages);
  const restored = {
    ...value,
    conversations: restoredPages.conversations,
    channels: { channels: value.channels.channels, pages: restoredPages.channelPages },
  };
  assert.equal(await fresh.write(SERVER_ID, restored, undefined, syncStateOf(value)), true);
  const afterRestart = await pageFiles();
  assert.equal(afterRestart.length, first.size);
  assert.equal(afterRestart.filter((file) => !first.has(file)).length, 1, "Only the page with the stale log is new.");
  assert.equal(await fresh.write(SERVER_ID, restored, undefined, syncStateOf(value)), true);
  assert.deepEqual(await pageFiles(), afterRestart);
  const before = new Set(afterRestart);
  const state = syncStateOf(value);
  const name = syncName(AGENT_MESSAGES_SYNC_LOG.name, "agent-2");
  const log = state.logs.get(name);
  assert.ok(log);
  const logs = new Map(state.logs);
  logs.set(name, { ...log, cursor: "2.agent-2" });
  assert.equal(await fresh.write(SERVER_ID, restored, undefined, { ...state, logs }), true);
  const after = await pageFiles();
  assert.equal(after.filter((file) => !before.has(file)).length, 1);
  const { pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  assert.equal(pages?.syncLogs?.get(name)?.cursor, "2.agent-2");
  await rm(join(OUT, "current-restarted-sync"), { recursive: true, force: true });
  return { pageFiles: after.length };
});

await check("the cache saves and restores only the collections that the sync snapshot keeps", async () => {
  const kept = current.WORKSPACE_CACHE_SYNC_COLLECTIONS;
  assert.ok(kept, "The cache does not name the collections that it saves.");
  const state = syncStateOf(value);
  const collections = new Map(state.collections);
  collections.set("queue.v1", [{ key: "queue-item", version: "queue-v1", value: { id: "queue-item" } }]);
  collections.set("conversation-reads.v1", [{ key: "agent-0", version: "read-v1", value: { id: "agent-0" } }]);
  assert.equal(await currentCache.write(SERVER_ID, value, undefined, { ...state, collections }), true);
  const head = await currentCache.read(SERVER_ID);
  assert.deepEqual([...(head?.syncCollections?.keys() ?? [])].sort(), [...kept].sort());
  return { collections: [...kept] };
});

await check(
  "a released bundle reads the agents of the files with the sync fields, and its write drops them (rollback)",
  async () => {
    await currentCache.write(SERVER_ID, value, undefined, syncStateOf(value));
    const read = await releasedCache.read(SERVER_ID);
    assert.ok(read, "The released bundle did not read the new files.");
    assert.equal(read.agents.length, AGENTS);
    assert.equal(read.channels?.length, CHANNELS);
    assert.equal(await read.readPages(), null);
    await releasedCache.retain([SERVER_ID]);
    assert.deepEqual(await listedFiles(), [headName]);
    assert.equal(await releasedCache.write(SERVER_ID, value), true);
    const after = await currentCache.read(SERVER_ID);
    assert.equal(after?.syncCollections?.size, 0);
    const pages = await after?.readPages();
    assert.equal(pages?.syncLogs?.size, 0);
    assert.equal(pages?.conversations.length, value.conversations.length);
    assert.equal(await currentCache.write(SERVER_ID, value), true);
    const { pages: rewritten } = await readAll(required(current.createWorkspaceCache(SCOPE)));
    assert.equal(rewritten?.conversations.length, value.conversations.length);
    return { releasedBase: base, conversations: pages?.conversations.length };
  },
);

await check("the sync fields count in the 6 MB limit, and a page that does not fit drops its checkpoint", async () => {
  const big = workspaceValue(AGENTS * 2 + 10);
  try {
    assert.equal(await currentCache.write(BUDGET_SERVER_ID, big, undefined, syncStateOf(big)), true);
    const files = (await listedFiles()).filter((name) => name.startsWith(`${BUDGET_SERVER_ID}~`));
    let plain = 0;
    for (const name of files) plain += await sealedPlainLength(name);
    assert.ok(plain <= MAX_CACHE_JSON + 1024, `The cache holds ${plain} characters.`);
    const pages = await (await currentCache.read(BUDGET_SERVER_ID))?.readPages();
    assert.ok(pages?.syncLogs, "The pages part was not read.");
    assert.ok(pages.conversations.length < big.conversations.length, "The test data did not reach the limit.");
    assert.deepEqual([...pages.syncLogs.keys()].sort(), [...keptLogNames(pages)].sort());
    return {
      plainCharacters: plain,
      keptConversations: pages.conversations.length,
      conversations: big.conversations.length,
      checkpoints: pages.syncLogs.size,
    };
  } finally {
    await currentCache.remove(BUDGET_SERVER_ID);
  }
});

await check("a released bundle reads the agents after the new write and finds no pages (rollback)", async () => {
  const read = await releasedCache.read(SERVER_ID);
  assert.equal(read?.agents.length, AGENTS);
  assert.equal(await read?.readPages(), null);
});

await check("a released bundle still reads the unchanged server list file", async () => {
  await currentCache.writeHosts(HOSTS);
  const hosts = await releasedCache.readHosts();
  assert.equal(hosts?.length, 1);
});

await check("a released bundle's retain deletes the page files without error", async () => {
  await releasedCache.retain([SERVER_ID]);
  assert.deepEqual(await listedFiles(), [headName, "~hosts.bin"]);
});

await check("after a rollback write, the new code reads the released pages file", async () => {
  await currentCache.write(SERVER_ID, value);
  const olderAgents = { ...value, agents: value.agents.slice(0, 5) };
  await releasedCache.write(SERVER_ID, olderAgents);
  const { head, pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  assert.equal(head.agents.length, 5);
  assert.ok(pages && pages.conversations.length > 0);
  const cache = required(current.createWorkspaceCache(SCOPE));
  await cache.write(SERVER_ID, value);
  assert.equal(existsSync(join(await accountFolder(), `${SERVER_ID}~pages.bin`)), false);
  return { agentsFromReleasedFile: head.agents.length };
});

await check("after a format 1 rollback write, the new code prefers the newer format 1 file", async () => {
  await currentCache.write(SERVER_ID, value);
  const old = required(formatOne.createWorkspaceCache(SCOPE));
  await old.write(SERVER_ID, { ...value, agents: value.agents.slice(0, 5) });
  const { head } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  assert.equal(head.agents.length, 5);
  await required(current.createWorkspaceCache(SCOPE)).write(SERVER_ID, value);
  assert.equal(existsSync(join(await accountFolder(), `${SERVER_ID}.bin`)), false);
  assert.equal((await readAll(required(current.createWorkspaceCache(SCOPE)))).head.agents.length, AGENTS);
  return { agentsFromFormatOneFile: head.agents.length };
});

await check("a read of an older head after a write does not make a later write name a removed page file", async () => {
  const cache = required(current.createWorkspaceCache(SCOPE));
  await cache.write(SERVER_ID, value);
  const older = await cache.read(SERVER_ID);
  await cache.write(SERVER_ID, changedOne(1));
  await older?.readPages();
  await cache.write(SERVER_ID, changedOne(2));
  const { pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  const total = value.conversations.length + value.channels.pages.length;
  assert.equal((pages?.conversations.length ?? 0) + (pages?.channelPages.length ?? 0), total);
});

await check("a page file swapped from another page is dropped, and the other pages stay", async () => {
  const cache = required(current.createWorkspaceCache(SCOPE));
  await cache.write(SERVER_ID, value);
  const folder = await accountFolder();
  const [first, second] = await pageFiles();
  assert.ok(first && second);
  await writeFile(join(folder, second), await readFile(join(folder, first)));
  const { pages } = await readAll(required(current.createWorkspaceCache(SCOPE)));
  const total = value.conversations.length + value.channels.pages.length;
  assert.equal((pages?.conversations.length ?? 0) + (pages?.channelPages.length ?? 0), total - 1);
});

await check("a damaged workspace part is deleted and reads as empty", async () => {
  await currentCache.write(SERVER_ID, value);
  const folder = await accountFolder();
  await writeFile(join(folder, headName), Buffer.from("damaged").toString("base64"));
  assert.equal(await required(current.createWorkspaceCache(SCOPE)).read(SERVER_ID), null);
  assert.equal(existsSync(join(folder, headName)), false);
});

await check("server removal deletes every cache file of the server", async () => {
  await currentCache.write(SERVER_ID, value);
  await currentCache.remove(SERVER_ID);
  assert.deepEqual(await listedFiles(), ["~hosts.bin"]);
});

await check("new retain keeps the files of a listed server and deletes others", async () => {
  await currentCache.write(SERVER_ID, value);
  await currentCache.write("removed-server", value);
  const kept = await listedFiles();
  await currentCache.retain([SERVER_ID]);
  const after = await listedFiles();
  assert.equal(
    after.some((name) => name.startsWith("removed-server")),
    false,
  );
  assert.deepEqual(
    after,
    kept.filter((name) => !name.startsWith("removed-server")),
  );
});

await check("no cache file has plain text", async () => {
  const folder = await accountFolder();
  for (const name of await listedFiles()) {
    const raw = await readFile(join(folder, name));
    assert.equal(raw.includes("agent-1"), false, `${name} has plain text.`);
    assert.equal(
      Buffer.from(raw.toString("utf8"), "base64").toString("latin1").includes("agent-1"),
      false,
      `${name} has plain text.`,
    );
  }
});

await check("sign-out with the released bundle deletes the page files and the key", async () => {
  await currentCache.write(SERVER_ID, value);
  await released.deleteWorkspaceCaches();
  assert.equal(existsSync(join(FILES, "workspace-cache-v1")), false);
  assert.equal(
    [...keychain.keys()].some((key) => key.includes("workspace-cache-key")),
    false,
  );
});

await check("sign-out with the new bundle deletes the page files and the key", async () => {
  const cache = current.createWorkspaceCache(SCOPE);
  assert.ok(cache);
  await cache.write(SERVER_ID, value);
  await current.deleteWorkspaceCaches();
  assert.equal(existsSync(join(FILES, "workspace-cache-v1")), false);
  assert.equal(
    [...keychain.keys()].some((key) => key.includes("workspace-cache-key")),
    false,
  );
});

const report = {
  generatedAt: new Date().toISOString(),
  releasedBase: { formatOne: FORMAT_ONE_COMMIT, split: base },
  runtime: `bun ${Bun.version}`,
  rounds: ROUNDS,
  data: { agents: AGENTS, messagesPerPage: MESSAGES_PER_PAGE, channels: CHANNELS },
  medianMs: Object.fromEntries(Object.entries(timings).map(([name, values]) => [name, median(values)])),
  timingsMs: timings,
  checks,
  passed: checks.every((entry) => entry.passed),
};
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
await rm(join(OUT, "released"), { recursive: true, force: true });
await rm(join(OUT, "format-one"), { recursive: true, force: true });
await rm(join(OUT, "current-restarted"), { recursive: true, force: true });
await rm(join(OUT, "current-without-text-decoder"), { recursive: true, force: true });
await rm(FILES, { recursive: true, force: true });
for (const entry of checks) {
  if (entry.passed) logger.info(`ok ${entry.name}`);
  else logger.error(`FAIL ${entry.name}: ${JSON.stringify(entry.detail)}`);
}
logger.info(`Median ms: ${JSON.stringify(report.medianMs)}`);
logger.info(`Report: ${join(OUT, "report.json")}`);
if (!report.passed) process.exit(1);
