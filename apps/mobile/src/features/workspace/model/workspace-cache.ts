import { isStorageGb } from "@openbot/contracts/billing";
import {
  type AvatarColor,
  type ChannelPage,
  type ChannelSummary,
  type ConversationPage,
  decodeChannelPage,
  decodeChannelSummaries,
  isAvatarColor,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
  type SidebarLayoutSnapshot,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { optionalServerAppearanceField } from "@openbot/contracts/team-protocol/host-appearance-v1";
import { AGENTS_SYNC_COLLECTION, CHANNELS_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import { AGENT_MESSAGES_SYNC_LOG, CHANNEL_MESSAGES_SYNC_LOG } from "@openbot/contracts/team-protocol/sync-logs";
import { SYNC_LIMITS, syncName } from "@openbot/contracts/team-protocol/sync-v1";
import type { RemoteTeamHost } from "@openbot/team-client";
import * as Crypto from "expo-crypto";
import { File } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import * as LockedKeychain from "@/shared/lib/locked-keychain";
import type { SyncSeedEntry, SyncSeedLog } from "../sync/server-sync";
import { decodeConversationPage } from "./conversation";
import { type DrawerSnapshot, decodeDrawerSnapshot } from "./drawer-snapshot";
import { StrictUtf8Decoder } from "./strict-utf8-decoder";
import { decodeAgentSummaries, decodeSidebarLayout, type RemoteAgent } from "./workspace-records";

interface CachedServer {
  agents: RemoteAgent[];
  hidden: string[] | null;
  colors: { agentId: string; color: AvatarColor }[] | null;
  sidebar: SidebarLayoutSnapshot | null;
  conversations: ConversationPage[];
  capabilities: readonly string[] | null;
  drawer: DrawerSnapshot | null;
  channels: { channels: ChannelSummary[]; pages: ChannelPage[] } | null;
}

interface WorkspaceCacheWarmIds {
  conversations?: ReadonlySet<string>;
  channels?: ReadonlySet<string>;
}

export const WORKSPACE_CACHE_SYNC_COLLECTIONS: ReadonlySet<string> = new Set([
  AGENTS_SYNC_COLLECTION.name,
  CHANNELS_SYNC_COLLECTION.name,
]);

export interface WorkspaceSyncState {
  collections: ReadonlyMap<string, readonly SyncSeedEntry[]>;
  logs: ReadonlyMap<string, SyncSeedLog>;
}

export function workspaceSyncFingerprint(state: WorkspaceSyncState): string {
  const collections = [...state.collections].map(
    ([name, entries]) => `${name}=${entries.map((entry) => `${entry.key}@${entry.version}`).join(",")}`,
  );
  const logs = [...state.logs].map(([name, log]) => `${name}@${log.cursor}`);
  return [...collections, ...logs].join("\n");
}

export interface CachedPages {
  conversations: ConversationPage[];
  channelPages: ChannelPage[];
  warmed?: { conversations: string[]; channels: string[] } | null;
  syncLogs?: ReadonlyMap<string, SyncSeedLog>;
}

export interface CachedWorkspace {
  agents: RemoteAgent[];
  hidden: string[] | null;
  colors: { agentId: string; color: AvatarColor }[] | null;
  sidebar: SidebarLayoutSnapshot | null;
  capabilities: readonly string[] | null;
  drawer: DrawerSnapshot | null;
  channels: ChannelSummary[] | null;
  syncCollections?: ReadonlyMap<string, readonly SyncSeedEntry[]>;
  readPages(): Promise<CachedPages | null>;
  pagesIfRead(): CachedPages | null | undefined;
}

export interface CachedStart {
  hosts: RemoteTeamHost[];
  heads: (CachedWorkspace | null)[];
}

export interface WorkspaceCache {
  read(serverId: string): Promise<CachedWorkspace | null>;
  write(
    serverId: string,
    value: CachedServer,
    warmed?: WorkspaceCacheWarmIds,
    sync?: WorkspaceSyncState,
  ): Promise<boolean>;
  remove(serverId: string): Promise<void>;
  retain(serverIds: readonly string[]): Promise<void>;
  readHosts(): Promise<RemoteTeamHost[] | null>;
  takeStart(): CachedStart | null;
  writeHosts(hosts: readonly RemoteTeamHost[]): Promise<void>;
  ready(): Promise<readonly string[]>;
}

const FORMAT = 1;
const SPLIT_FORMAT = 2;
const PAGE_FORMAT = 3;
const ROOT = "workspace-cache-v1/";
const KEY_NAME = "openbot.mobile.workspace-cache-key.v1";
const HOSTS_NAME = "~hosts";
const WORKSPACE_PART = "workspace";
const PAGES_PART = "pages";
const PAGE_PART = "page";
const MAX_JSON_LENGTH = 6 * 1024 * 1024;

type CachePart = typeof WORKSPACE_PART | typeof PAGES_PART;
type PageKind = "conversation" | "channel";

interface PageFile {
  kind: PageKind;
  id: string;
  file: string;
  warmed: boolean;
}

interface WrittenPage {
  messages: readonly unknown[];
  shell: string;
  log: string;
  file: string;
  length: number;
}

const segment = (value: string) => value.replace(/[^A-Za-z0-9._-]/gu, "_").replace(/^\.+/u, "_");
const rootDirectory = () => (FileSystem.cacheDirectory ? `${FileSystem.cacheDirectory}${ROOT}` : null);
const serverFileNames = (name: string) =>
  [name, `${name}~${WORKSPACE_PART}`, `${name}~${PAGES_PART}`].flatMap((base) => [`${base}.bin`, `${base}.next.bin`]);
const pageFilePrefix = (name: string) => `${name}~${PAGE_PART}~`;
const pageFileName = (name: string, file: string) => `${pageFilePrefix(name)}${file}.sealed`;

interface Settled<T> {
  promise: Promise<T>;
  done: boolean;
  value: T | undefined;
}

function settle<T>(promise: Promise<T>): Settled<T> {
  const state: Settled<T> = { promise, done: false, value: undefined };
  promise.then(
    (value) => {
      state.done = true;
      state.value = value;
    },
    () => {
      state.done = true;
    },
  );
  return state;
}

interface ScopeState {
  queues: Map<string | null, Promise<unknown>>;
  written: Map<string, Map<string, WrittenPage>>;
  retired: Set<string>;
}

const scopeStates = new Map<string, ScopeState>();
let keyLoad: Promise<Crypto.AESEncryptionKey | null> | null = null;

async function storedKey(): Promise<Crypto.AESEncryptionKey | null> {
  const stored = await LockedKeychain.getItemAsync(KEY_NAME);
  return stored ? Crypto.AESEncryptionKey.import(stored, "base64") : null;
}

let earlyKey: Promise<Crypto.AESEncryptionKey | null> | null = null;

export function prefetchWorkspaceCacheKey() {
  if (keyLoad || earlyKey) return;
  const early = storedKey();
  early.catch(() => undefined);
  earlyKey = early;
}

function cacheKey(): Promise<Crypto.AESEncryptionKey | null> {
  keyLoad ??= (async () => {
    const early = earlyKey;
    earlyKey = null;
    const found = await (early ?? storedKey());
    if (found) return found;
    const key = await Crypto.AESEncryptionKey.generate(Crypto.AESKeySize.AES256);
    await LockedKeychain.setItemAsync(KEY_NAME, await key.encoded("base64"));
    return key;
  })().catch(() => null);
  const load = keyLoad;
  void load.then((key) => {
    if (!key && keyLoad === load) keyLoad = null;
  });
  return load;
}

const NON_ASCII = /[\u007f-\uffff]/;

function asciiJson(value: unknown): string {
  const json = JSON.stringify(value);
  if (!NON_ASCII.test(json)) return json;
  return json.replace(/[\u007f-\uffff]/g, (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

const nativeTextEncoder = typeof TextEncoder === "function" ? new TextEncoder() : null;

function asciiBytes(text: string): Uint8Array {
  if (nativeTextEncoder) return nativeTextEncoder.encode(text);
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index);
  return bytes;
}

const nativeTextDecoder = typeof TextDecoder === "function" ? new TextDecoder() : null;

function asciiText(bytes: Uint8Array): string {
  if (nativeTextDecoder) return nativeTextDecoder.decode(bytes);
  let text = "";
  for (let index = 0; index < bytes.length; index += 8192)
    text += String.fromCharCode(...bytes.subarray(index, index + 8192));
  return text;
}

const utf8Decoder = nativeTextDecoder ?? new StrictUtf8Decoder();

function pageJson(value: unknown): string {
  return nativeTextEncoder ? JSON.stringify(value) : asciiJson(value);
}

function decodeCachedColors(value: unknown): CachedServer["colors"] {
  if (!Array.isArray(value)) return null;
  return value.flatMap((entry: unknown) =>
    isDynamicRecord(entry) && isString(entry.agentId) && isAvatarColor(entry.color)
      ? [{ agentId: entry.agentId, color: entry.color }]
      : [],
  );
}

function decodeCachedChannels(value: unknown): CachedServer["channels"] {
  if (!isDynamicRecord(value) || !Array.isArray(value.pages)) return null;
  try {
    return { channels: decodeChannelSummaries(value.channels), pages: value.pages.map(decodeChannelPage) };
  } catch {
    return null;
  }
}

function decodeCachedWarmed(value: unknown): CachedPages["warmed"] {
  if (!isDynamicRecord(value)) return null;
  const conversations = Array.isArray(value.conversations) ? value.conversations.filter(isString) : [];
  const channels = Array.isArray(value.channels) ? value.channels.filter(isString) : [];
  return { conversations, channels };
}

function decodeCachedChannelSummaries(value: unknown): ChannelSummary[] | null {
  if (value === null) return null;
  try {
    return decodeChannelSummaries(value);
  } catch {
    return null;
  }
}

function decodeHidden(value: unknown): string[] | null {
  if (value === null) return null;
  if (Array.isArray(value) && value.every(isString)) return value;
  throw new Error("The workspace cache is invalid.");
}

function decodeWorkspaceFields(value: DynamicRecord) {
  const capabilities = value.capabilities;
  return {
    agents: decodeAgentSummaries(value.agents),
    hidden: decodeHidden(value.hidden),
    colors: decodeCachedColors(value.colors),
    sidebar: value.sidebar === null ? null : decodeSidebarLayout(value.sidebar),
    capabilities: Array.isArray(capabilities) && capabilities.every(isString) ? capabilities : null,
    drawer: decodeDrawerSnapshot(value.drawer),
  };
}

function releasedChannelPage(page: ChannelPage): ChannelPage {
  const waits = page.waits?.filter((wait) => wait.reason !== "agent-working");
  const { waits: _waits, ...rest } = page;
  return waits?.length ? { ...rest, waits } : rest;
}

function decodeLegacyServer(value: unknown): CachedWorkspace {
  if (!isDynamicRecord(value) || value.format !== FORMAT || !Array.isArray(value.conversations))
    throw new Error("The workspace cache is invalid.");
  const channels = decodeCachedChannels(value.channels);
  const conversations: unknown[] = value.conversations;
  return {
    ...decodeWorkspaceFields(value),
    channels: channels?.channels ?? null,
    readPages: async () => ({
      conversations: conversations.map(decodeConversationPage),
      channelPages: channels?.pages ?? [],
    }),
    pagesIfRead: () => undefined,
  };
}

function isPageFile(value: unknown): value is PageFile {
  return (
    isDynamicRecord(value) &&
    (value.kind === "conversation" || value.kind === "channel") &&
    isString(value.id) &&
    isString(value.file) &&
    /^[A-Za-z0-9-]+$/u.test(value.file) &&
    isBoolean(value.warmed)
  );
}

interface SavedSyncLog {
  cursor: string;
  olderCursor: string | null;
  complete: boolean;
  orders: [string, string][];
  references: string[];
}

function sameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function logName(base: string, param: string): string | null {
  try {
    return syncName(base, param);
  } catch {
    return null;
  }
}

function savedVersions<Entity>(
  entities: readonly Entity[],
  key: (entity: Entity) => string,
  entries: readonly SyncSeedEntry[] | undefined,
): [string, string][] {
  if (!entries?.length) return [];
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  return entities.flatMap((entity): [string, string][] => {
    const entry = byKey.get(key(entity));
    return entry && sameJson(entry.value, entity) ? [[entry.key, entry.version]] : [];
  });
}

function savedLog<Entity>(
  checkpoint: SyncSeedLog | undefined,
  rows: readonly Entity[],
  key: (entity: Entity) => string,
  references: DynamicRecord = {},
): SavedSyncLog | null {
  if (!checkpoint || checkpoint.rows.length !== rows.length || rows.length > SYNC_LIMITS.logRows) return null;
  const byKey = new Map(rows.map((row) => [key(row), row]));
  for (const row of checkpoint.rows) if (!sameJson(byKey.get(row.key), row.value)) return null;
  return {
    cursor: checkpoint.cursor,
    olderCursor: checkpoint.olderCursor,
    complete: checkpoint.complete,
    orders: checkpoint.rows.map((row) => [row.key, row.order]),
    references: checkpoint.references.flatMap((reference) =>
      Object.hasOwn(references, reference.key) && sameJson(references[reference.key], reference.value)
        ? [reference.key]
        : [],
    ),
  };
}

function rawById(value: unknown): Map<string, unknown> {
  const byId = new Map<string, unknown>();
  if (!Array.isArray(value)) return byId;
  for (const item of value) if (isDynamicRecord(item) && isString(item.id)) byId.set(item.id, item);
  return byId;
}

function decodeSyncVersions(value: unknown, sources: DynamicRecord): Map<string, SyncSeedEntry[]> {
  const collections = new Map<string, SyncSeedEntry[]>();
  if (!isDynamicRecord(value)) return collections;
  for (const [name, source] of Object.entries(sources)) {
    const pairs = value[name];
    if (!Array.isArray(pairs)) continue;
    const byId = rawById(source);
    const entries: SyncSeedEntry[] = [];
    for (const pair of pairs) {
      if (!Array.isArray(pair) || !isString(pair[0]) || !isString(pair[1])) {
        entries.length = 0;
        break;
      }
      const raw = byId.get(pair[0]);
      if (raw !== undefined) entries.push({ key: pair[0], version: pair[1], value: raw });
    }
    if (entries.length) collections.set(name, entries);
  }
  return collections;
}

function decodeSavedLog(
  value: unknown,
  rows: ReadonlyMap<string, unknown>,
  references: DynamicRecord,
): SyncSeedLog | null {
  if (!isDynamicRecord(value) || !isString(value.cursor) || !isBoolean(value.complete)) return null;
  const olderCursor = isString(value.olderCursor) ? value.olderCursor : null;
  const { orders } = value;
  if ((olderCursor === null && value.olderCursor !== null) || !Array.isArray(orders) || orders.length !== rows.size)
    return null;
  const seeded: { key: string; order: string; value: unknown }[] = [];
  for (const pair of orders) {
    if (!Array.isArray(pair) || !isString(pair[0]) || !isString(pair[1]) || !rows.has(pair[0])) return null;
    seeded.push({ key: pair[0], order: pair[1], value: rows.get(pair[0]) });
  }
  const keys = Array.isArray(value.references) ? value.references.filter(isString) : [];
  return {
    cursor: value.cursor,
    olderCursor,
    complete: value.complete,
    rows: seeded,
    references: keys.flatMap((key) => (Object.hasOwn(references, key) ? [{ key, value: references[key] }] : [])),
  };
}

function decodeSyncLogs(value: DynamicRecord): Map<string, SyncSeedLog> {
  const logs = new Map<string, SyncSeedLog>();
  const saved = value.syncLogs;
  if (!isDynamicRecord(saved)) return logs;
  const add = (name: string | null, rows: unknown, references: unknown) => {
    if (!name || !Object.hasOwn(saved, name)) return;
    const log = decodeSavedLog(saved[name], rawById(rows), isDynamicRecord(references) ? references : {});
    if (log) logs.set(name, log);
  };
  for (const page of Array.isArray(value.conversations) ? value.conversations : [])
    if (isDynamicRecord(page) && isString(page.agentId))
      add(logName(AGENT_MESSAGES_SYNC_LOG.name, page.agentId), page.messages, page.references);
  for (const page of Array.isArray(value.channelPages) ? value.channelPages : [])
    if (isDynamicRecord(page) && isDynamicRecord(page.channel) && isString(page.channel.id))
      add(logName(CHANNEL_MESSAGES_SYNC_LOG.name, page.channel.id), page.messages, undefined);
  return logs;
}

function decodeWorkspacePart(value: unknown) {
  if (!isDynamicRecord(value) || value.format !== SPLIT_FORMAT || !isString(value.pagesId))
    throw new Error("The workspace cache is invalid.");
  return {
    pagesId: value.pagesId,
    pageFiles: Array.isArray(value.pageFiles) ? value.pageFiles.filter(isPageFile) : null,
    workspace: {
      ...decodeWorkspaceFields(value),
      channels: decodeCachedChannelSummaries(value.channels),
      syncCollections: decodeSyncVersions(value.syncVersions, {
        [AGENTS_SYNC_COLLECTION.name]: value.agents,
        [CHANNELS_SYNC_COLLECTION.name]: value.channels,
      }),
    },
  };
}

function pagesDecoder(pagesId: string) {
  return (value: unknown): CachedPages => {
    if (
      !isDynamicRecord(value) ||
      value.format !== SPLIT_FORMAT ||
      value.pagesId !== pagesId ||
      !Array.isArray(value.conversations) ||
      !Array.isArray(value.channelPages)
    )
      throw new Error("The workspace cache is invalid.");
    return {
      conversations: value.conversations.map(decodeConversationPage),
      channelPages: value.channelPages.map(decodeChannelPage),
      warmed: decodeCachedWarmed(value.warmed),
      syncLogs: decodeSyncLogs(value),
    };
  };
}

function decodeCachedHost(value: unknown): RemoteTeamHost {
  if (!isDynamicRecord(value)) throw new Error("The cached server list is invalid.");
  const { hostId, name, logoKey, devicePublicKey, membershipId, role, memberLimit, hosted, keyChangedAt } = value;
  const { restartAvailable, storageGb, appearance, hidden } = value;
  if (
    !isString(hostId) ||
    !isString(name) ||
    (logoKey !== null && !isString(logoKey)) ||
    !isString(devicePublicKey) ||
    !devicePublicKey ||
    !isString(membershipId) ||
    (role !== "owner" && role !== "admin" && role !== "member") ||
    (memberLimit !== undefined && !(isNumber(memberLimit) && Number.isSafeInteger(memberLimit))) ||
    (hosted !== undefined && !isBoolean(hosted)) ||
    (keyChangedAt !== undefined && !isNumber(keyChangedAt))
  )
    throw new Error("The cached server list is invalid.");
  return {
    hostId,
    name,
    logoKey,
    devicePublicKey,
    membershipId,
    role,
    ...(memberLimit === undefined ? {} : { memberLimit }),
    ...(hosted === undefined ? {} : { hosted }),
    ...(hidden === true ? { hidden } : {}),
    ...(isBoolean(restartAvailable) ? { restartAvailable } : {}),
    ...(isStorageGb(storageGb) ? { storageGb } : {}),
    ...optionalServerAppearanceField(appearance),
    ...(keyChangedAt === undefined ? {} : { keyChangedAt }),
  };
}

function decodeCachedHosts(value: unknown): RemoteTeamHost[] {
  if (!isDynamicRecord(value) || value.format !== FORMAT || !Array.isArray(value.hosts))
    throw new Error("The cached server list is invalid.");
  return value.hosts.map(decodeCachedHost);
}

function decodePageFile(page: PageFile, value: unknown): ConversationPage | ChannelPage | null {
  if (page.kind === "conversation") {
    const decoded = decodeConversationPage(value);
    return decoded.agentId === page.id ? decoded : null;
  }
  const decoded = decodeChannelPage(value);
  return decoded.channel.id === page.id ? decoded : null;
}

function logMark(checkpoint: SyncSeedLog | null | undefined): string {
  return checkpoint
    ? [checkpoint.cursor, checkpoint.olderCursor ?? "", checkpoint.complete, checkpoint.rows.length].join("\u0000")
    : "";
}

function pageFileJson(page: unknown, log: SavedSyncLog | null): string {
  const json = pageJson(page);
  return log ? `${json.slice(0, -1)},"syncLog":${pageJson(log)}}` : json;
}

function pageLogName(page: PageFile): string | null {
  return logName(page.kind === "conversation" ? AGENT_MESSAGES_SYNC_LOG.name : CHANNEL_MESSAGES_SYNC_LOG.name, page.id);
}

function decodePageFileWithLog(page: PageFile, value: unknown) {
  if (!isDynamicRecord(value)) return null;
  const { syncLog, ...rest } = value;
  const decoded = decodePageFile(page, rest);
  if (!decoded) return null;
  const references = page.kind === "conversation" && isDynamicRecord(rest.references) ? rest.references : {};
  return { page: decoded, log: decodeSavedLog(syncLog, rawById(rest.messages), references) };
}

function newerFirst(left: string, right: string) {
  if (left === right) return 0;
  return left < right ? 1 : -1;
}

function sameItems(left: readonly unknown[], right: readonly unknown[]) {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

function pageShell(page: ConversationPage | ChannelPage): string {
  const { messages: _messages, ...shell } = page;
  return JSON.stringify(shell);
}

export function createWorkspaceCache(scope: string): WorkspaceCache | null {
  const root = rootDirectory();
  if (!root) return null;
  const account = Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, scope);
  const folder = async () => `${root}${await account}/`;
  const paths = async (serverId: string | null, part?: CachePart) => {
    const base = serverId === null ? HOSTS_NAME : segment(serverId);
    const name = part ? `${base}~${part}` : base;
    const directory = await folder();
    return { folder: directory, file: `${directory}${name}.bin`, next: `${directory}${name}.next.bin` };
  };
  const binding = async (serverId: string | null, part?: CachePart) =>
    asciiBytes(asciiJson(part ? [SPLIT_FORMAT, await account, serverId, part] : [FORMAT, await account, serverId]));
  const pageBinding = async (serverId: string, page: Pick<PageFile, "kind" | "id" | "file">) =>
    asciiBytes(asciiJson([PAGE_FORMAT, await account, serverId, PAGE_PART, page.kind, page.id, page.file]));
  const state = () => {
    const known = scopeStates.get(scope);
    if (known) return known;
    const created: ScopeState = { queues: new Map(), written: new Map(), retired: new Set() };
    scopeStates.set(scope, created);
    return created;
  };
  const inOrder = <T>(serverId: string | null, operation: () => Promise<T>): Promise<T> => {
    const { queues } = state();
    const result = (queues.get(serverId) ?? Promise.resolve()).then(operation, operation);
    const tail = result.catch(() => undefined);
    queues.set(serverId, tail);
    void tail.then(() => {
      if (queues.get(serverId) === tail) queues.delete(serverId);
    });
    return result;
  };
  const unseal = async <T>(
    key: Crypto.AESEncryptionKey,
    serverId: string | null,
    part: CachePart | undefined,
    decode: (value: unknown) => T,
  ): Promise<T | null> => {
    const { file } = await paths(serverId, part);
    const handle = new File(file);
    if (!handle.exists) return null;
    try {
      const text = handle.textSync();
      const sealed = Crypto.AESSealedData.fromCombined(text);
      const plain = await Crypto.aesDecryptAsync(sealed, key, {
        output: "bytes",
        additionalData: await binding(serverId, part),
      });
      return decode(JSON.parse(asciiText(plain)));
    } catch {
      await FileSystem.deleteAsync(file, { idempotent: true });
      return null;
    }
  };
  const sealText = async (
    serverId: string | null,
    part: CachePart | undefined,
    key: Crypto.AESEncryptionKey,
    json: string,
  ) => {
    const sealed = await Crypto.aesEncryptAsync(asciiBytes(json), key, {
      additionalData: await binding(serverId, part),
    });
    return sealed.combined("base64");
  };
  const replaceSealed = async (serverId: string | null, part: CachePart | undefined, text: string) => {
    const { file, next } = await paths(serverId, part);
    const pending = new File(next);
    pending.writeSync(text);
    pending.moveSync(new File(file), { overwrite: true });
  };
  const seal = async (
    serverId: string | null,
    part: CachePart | undefined,
    key: Crypto.AESEncryptionKey,
    json: string,
  ) => {
    const text = sealText(serverId, part, key, json);
    text.catch(() => undefined);
    await FileSystem.makeDirectoryAsync(await folder(), { intermediates: true });
    await replaceSealed(serverId, part, await text);
  };
  const deleteFiles = async (serverId: string, part?: CachePart) => {
    const { file, next } = await paths(serverId, part);
    await FileSystem.deleteAsync(file, { idempotent: true });
    await FileSystem.deleteAsync(next, { idempotent: true });
  };
  const deletePageFiles = async (serverId: string, keep: ReadonlySet<string>) => {
    const directory = await folder();
    if (!(await FileSystem.getInfoAsync(directory)).exists) return;
    const prefix = pageFilePrefix(segment(serverId));
    const names = await FileSystem.readDirectoryAsync(directory);
    await Promise.all(
      names
        .filter((name) => name.startsWith(prefix) && !keep.has(name))
        .map((name) => FileSystem.deleteAsync(`${directory}${name}`, { idempotent: true })),
    );
  };
  const readPageFile = async (key: Crypto.AESEncryptionKey, serverId: string, page: PageFile, directory: string) => {
    const uri = `${directory}${pageFileName(segment(serverId), page.file)}`;
    try {
      const sealed = Crypto.AESSealedData.fromCombined(new File(uri).bytesSync());
      const plain = await Crypto.aesDecryptAsync(sealed, key, {
        output: "bytes",
        additionalData: await pageBinding(serverId, page),
      });
      const decoded = decodePageFileWithLog(page, JSON.parse(utf8Decoder.decode(plain)));
      return decoded ? { ...decoded, length: plain.length } : null;
    } catch {
      return null;
    }
  };
  const readPageFiles = (serverId: string, pageFiles: readonly PageFile[]) =>
    inOrder(serverId, async (): Promise<CachedPages | null> => {
      const key = await cacheKey();
      if (!key) return null;
      const directory = await folder();
      const pages = await Promise.all(pageFiles.map((page) => readPageFile(key, serverId, page, directory)));
      const conversations: ConversationPage[] = [];
      const channelPages: ChannelPage[] = [];
      const syncLogs = new Map<string, SyncSeedLog>();
      const { written } = state();
      const known = written.get(serverId) ?? new Map<string, WrittenPage>();
      for (const [index, read] of pages.entries()) {
        const pageFile = pageFiles[index];
        if (!read || !pageFile) continue;
        const { page, log, length } = read;
        if ("agentId" in page) conversations.push(page);
        else channelPages.push(page);
        const logKey = log ? pageLogName(pageFile) : null;
        if (log && logKey) syncLogs.set(logKey, log);
        const entryKey = `${pageFile.kind}\u0000${pageFile.id}`;
        if (!known.has(entryKey))
          known.set(entryKey, {
            messages: page.messages,
            shell: pageShell(page),
            log: logMark(logKey ? log : null),
            file: pageFile.file,
            length,
          });
      }
      if (!written.has(serverId)) written.set(serverId, known);
      const warmedConversations = pageFiles.filter((page) => page.warmed && page.kind === "conversation");
      const warmedChannels = pageFiles.filter((page) => page.warmed && page.kind === "channel");
      return {
        conversations,
        channelPages,
        warmed:
          warmedConversations.length || warmedChannels.length
            ? { conversations: warmedConversations.map(({ id }) => id), channels: warmedChannels.map(({ id }) => id) }
            : null,
        syncLogs,
      };
    });
  const readPages = (serverId: string, pagesId: string) =>
    inOrder(serverId, async () => {
      const key = await cacheKey();
      return key ? unseal(key, serverId, PAGES_PART, pagesDecoder(pagesId)) : null;
    });

  const readServer = (serverId: string) =>
    inOrder(serverId, async (): Promise<CachedWorkspace | null> => {
      const key = await cacheKey();
      if (!key) return null;
      const legacy = await unseal(key, serverId, undefined, decodeLegacyServer);
      if (legacy) return legacy;
      const split = await unseal(key, serverId, WORKSPACE_PART, decodeWorkspacePart);
      if (!split) return null;
      const { pageFiles, pagesId } = split;
      return {
        ...split.workspace,
        readPages: () => (pageFiles ? readPageFiles(serverId, pageFiles) : readPages(serverId, pagesId)),
        pagesIfRead: () => undefined,
      };
    });
  const withEarlyPages = (head: CachedWorkspace | null): CachedWorkspace | null => {
    if (!head) return null;
    let early: Settled<CachedPages | null> | null = settle(head.readPages());
    return {
      ...head,
      readPages: () => {
        const pages = early;
        early = null;
        return pages?.promise ?? head.readPages();
      },
      pagesIfRead: () => {
        if (!early?.done) return undefined;
        const pages = early.value ?? null;
        early = null;
        return pages;
      },
    };
  };
  const earlyServers = new Map<string, Settled<CachedWorkspace | null>>();
  const readHostsNow = (withHeads: boolean) =>
    inOrder(null, async () => {
      const key = await cacheKey();
      const hosts = key ? await unseal(key, null, undefined, decodeCachedHosts) : null;
      if (withHeads)
        for (const host of hosts ?? [])
          if (!earlyServers.has(host.hostId))
            earlyServers.set(host.hostId, settle(readServer(host.hostId).then(withEarlyPages)));
      return hosts;
    });
  let earlyHosts: Settled<RemoteTeamHost[] | null> | null = settle(readHostsNow(true));
  const ready = earlyHosts.promise.then(
    async (hosts) => {
      const hostIds = (hosts ?? []).map((host) => host.hostId);
      await Promise.all(hostIds.map((hostId) => earlyServers.get(hostId)?.promise.catch(() => null)));
      return hostIds;
    },
    () => [],
  );
  const takeStart = (): CachedStart | null => {
    if (!earlyHosts?.done) return null;
    const hosts = earlyHosts.value ?? [];
    const heads = hosts.map((host) => earlyServers.get(host.hostId));
    if (heads.some((head) => !head?.done)) return null;
    earlyHosts = null;
    for (const host of hosts) earlyServers.delete(host.hostId);
    return { hosts, heads: heads.map((head) => head?.value ?? null) };
  };

  return {
    ready: () => ready,
    takeStart,
    read: (serverId) => {
      const early = earlyServers.get(serverId);
      earlyServers.delete(serverId);
      return early?.promise ?? readServer(serverId);
    },
    readHosts: () => {
      const early = earlyHosts;
      earlyHosts = null;
      return early?.promise ?? readHostsNow(false);
    },
    writeHosts: (hosts) => {
      earlyHosts = null;
      return inOrder(null, async () => {
        const key = await cacheKey();
        if (key) await seal(null, undefined, key, asciiJson({ format: FORMAT, hosts }));
      });
    },
    write: (serverId, value, warmed, sync) => {
      earlyServers.delete(serverId);
      return inOrder(serverId, async () => {
        const key = await cacheKey();
        if (!key) return false;
        const name = segment(serverId);
        const directory = await folder();
        const agents = value.agents.map(({ foreignProvider, ...agent }) => ({
          ...agent,
          provider: agent.provider ?? foreignProvider,
        }));
        const { written, retired } = state();
        const previous = written.get(serverId) ?? new Map<string, WrittenPage>();
        const listing = FileSystem.readDirectoryAsync(directory).catch(() => null);
        const logOf = (base: string, param: string) => {
          const logKey = logName(base, param);
          const checkpoint = logKey ? sync?.logs.get(logKey) : undefined;
          return { checkpoint, mark: logMark(checkpoint) };
        };
        const candidates = [
          ...value.conversations.map((page) => {
            const messages = page.messages.filter(({ itemType }) => itemType !== ROUTINE_QUIET_ANSWER_ITEM_TYPE);
            const log = logOf(AGENT_MESSAGES_SYNC_LOG.name, page.agentId);
            return {
              kind: "conversation" as const,
              id: page.agentId,
              source: page.messages,
              page: messages.length === page.messages.length ? page : { ...page, messages },
              log: log.mark,
              savedLog: () => savedLog(log.checkpoint, messages, AGENT_MESSAGES_SYNC_LOG.key, page.references),
              at: messages.at(-1)?.createdAt ?? "",
              warmed: warmed?.conversations?.has(page.agentId) ?? false,
            };
          }),
          ...(value.channels?.pages ?? []).map((page) => {
            const log = logOf(CHANNEL_MESSAGES_SYNC_LOG.name, page.channel.id);
            return {
              kind: "channel" as const,
              id: page.channel.id,
              source: page.messages,
              page: releasedChannelPage(page),
              log: log.mark,
              savedLog: () => savedLog(log.checkpoint, page.messages, CHANNEL_MESSAGES_SYNC_LOG.key),
              at: page.messages.at(-1)?.message.createdAt ?? "",
              warmed: warmed?.channels?.has(page.channel.id) ?? false,
            };
          }),
        ].sort((a, b) => Number(a.warmed) - Number(b.warmed) || newerFirst(a.at, b.at));
        const syncVersions = {
          [AGENTS_SYNC_COLLECTION.name]: savedVersions(
            agents,
            (agent) => agent.id,
            sync?.collections.get(AGENTS_SYNC_COLLECTION.name),
          ),
          [CHANNELS_SYNC_COLLECTION.name]: savedVersions(
            value.channels?.channels ?? [],
            CHANNELS_SYNC_COLLECTION.key,
            sync?.collections.get(CHANNELS_SYNC_COLLECTION.name),
          ),
        };
        const head = {
          format: SPLIT_FORMAT,
          pagesId: Crypto.randomUUID(),
          agents,
          hidden: value.hidden,
          colors: value.colors,
          sidebar: value.sidebar,
          capabilities: value.capabilities,
          drawer: value.drawer,
          channels: value.channels?.channels ?? null,
          ...(Object.values(syncVersions).some((pairs) => pairs.length) ? { syncVersions } : {}),
        };
        const headJson = asciiJson(head);
        let length = headJson.length + ',"pageFiles":[]'.length;
        const listed = await listing;
        if (!listed) await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
        const present = new Set(listed ?? []);
        const kept = new Map<string, WrittenPage>();
        const pageFiles: PageFile[] = [];
        const pending: { page: PageFile; bytes: Uint8Array }[] = [];
        for (const candidate of candidates) {
          const entryKey = `${candidate.kind}\u0000${candidate.id}`;
          const shell = pageShell(candidate.page);
          const known = previous.get(entryKey);
          const reuse =
            known &&
            sameItems(known.messages, candidate.source) &&
            known.shell === shell &&
            known.log === candidate.log &&
            present.has(pageFileName(name, known.file)) &&
            !retired.has(pageFileName(name, known.file))
              ? known
              : null;
          const bytes = reuse ? null : asciiBytes(pageFileJson(candidate.page, candidate.savedLog()));
          const pageLength = reuse ? reuse.length : (bytes?.length ?? 0);
          const file = reuse ? reuse.file : Crypto.randomUUID();
          const pageFile = { kind: candidate.kind, id: candidate.id, file, warmed: candidate.warmed };
          length += pageLength + asciiJson(pageFile).length + 1;
          if (length > MAX_JSON_LENGTH) break;
          pageFiles.push(pageFile);
          kept.set(entryKey, { messages: candidate.source, shell, log: candidate.log, file, length: pageLength });
          if (bytes !== null) pending.push({ page: pageFile, bytes });
        }
        const sealedHead = sealText(
          serverId,
          WORKSPACE_PART,
          key,
          `${headJson.slice(0, -1)},"pageFiles":${asciiJson(pageFiles)}}`,
        );
        sealedHead.catch(() => undefined);
        written.delete(serverId);
        const { file: headFile, next: headNext } = await paths(serverId, WORKSPACE_PART);
        const headWritten = sealedHead.then((text) => new File(headNext).write(text));
        headWritten.catch(() => undefined);
        await Promise.all(
          pending.map(async ({ page, bytes }) => {
            const sealed = await Crypto.aesEncryptAsync(bytes, key, {
              additionalData: await pageBinding(serverId, page),
            });
            await new File(`${directory}${pageFileName(name, page.file)}`).write(await sealed.combined("bytes"));
          }),
        );
        await headWritten;
        new File(headNext).moveSync(new File(headFile), { overwrite: true });
        written.set(serverId, kept);
        const keep = new Set(pageFiles.map((page) => pageFileName(name, page.file)));
        const stale = new Set(serverFileNames(name).filter((file) => !file.startsWith(`${name}~${WORKSPACE_PART}.`)));
        for (const file of present)
          if (file.startsWith(pageFilePrefix(name)) && !keep.has(file) && !retired.has(file)) {
            retired.add(file);
            FileSystem.deleteAsync(`${directory}${file}`, { idempotent: true }).catch(() => undefined);
          }
        for (const file of present)
          if (stale.has(file)) await FileSystem.deleteAsync(`${directory}${file}`, { idempotent: true });
        return true;
      });
    },
    remove: (serverId) => {
      earlyServers.delete(serverId);
      return inOrder(serverId, async () => {
        state().written.delete(serverId);
        await deleteFiles(serverId);
        await deleteFiles(serverId, WORKSPACE_PART);
        await deleteFiles(serverId, PAGES_PART);
        await deletePageFiles(serverId, new Set());
      });
    },
    retain: async (serverIds) => {
      const directory = await folder();
      if (!(await FileSystem.getInfoAsync(directory)).exists) return;
      const names = serverIds.map(segment);
      const kept = new Set([`${HOSTS_NAME}.bin`, `${HOSTS_NAME}.next.bin`, ...names.flatMap(serverFileNames)]);
      const prefixes = names.map(pageFilePrefix);
      for (const name of await FileSystem.readDirectoryAsync(directory))
        if (!kept.has(name) && !prefixes.some((prefix) => name.startsWith(prefix)))
          await FileSystem.deleteAsync(`${directory}${name}`, { idempotent: true });
    },
  };
}

let shared: { scope: string; cache: WorkspaceCache | null } | null = null;

export function openWorkspaceCache(scope: string): WorkspaceCache | null {
  if (shared?.scope !== scope) shared = { scope, cache: createWorkspaceCache(scope) };
  return shared.cache;
}

export async function deleteWorkspaceCaches(): Promise<void> {
  shared = null;
  scopeStates.clear();
  earlyKey = null;
  keyLoad = null;
  await LockedKeychain.deleteItemAsync(KEY_NAME).catch(() => undefined);
  const root = rootDirectory();
  if (root) await FileSystem.deleteAsync(root, { idempotent: true }).catch(() => undefined);
}
