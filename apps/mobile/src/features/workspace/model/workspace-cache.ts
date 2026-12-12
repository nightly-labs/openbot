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
import * as FileSystem from "expo-file-system/legacy";
import * as LockedKeychain from "@/shared/lib/locked-keychain";
import type { SyncSeedEntry, SyncSeedLog } from "../sync/server-sync";
import { decodeConversationPage } from "./conversation";
import { type DrawerSnapshot, decodeDrawerSnapshot } from "./drawer-snapshot";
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

interface CachedWorkspace {
  agents: RemoteAgent[];
  hidden: string[] | null;
  colors: { agentId: string; color: AvatarColor }[] | null;
  sidebar: SidebarLayoutSnapshot | null;
  capabilities: readonly string[] | null;
  drawer: DrawerSnapshot | null;
  channels: ChannelSummary[] | null;
  syncCollections?: ReadonlyMap<string, readonly SyncSeedEntry[]>;
  readPages(): Promise<CachedPages | null>;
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
  writeHosts(hosts: readonly RemoteTeamHost[]): Promise<void>;
}

const FORMAT = 1;
const SPLIT_FORMAT = 2;
const ROOT = "workspace-cache-v1/";
const KEY_NAME = "openbot.mobile.workspace-cache-key.v1";
const HOSTS_NAME = "~hosts";
const WORKSPACE_PART = "workspace";
const PAGES_PART = "pages";
const MAX_JSON_LENGTH = 6 * 1024 * 1024;

type CachePart = typeof WORKSPACE_PART | typeof PAGES_PART;

const segment = (value: string) => value.replace(/[^A-Za-z0-9._-]/gu, "_").replace(/^\.+/u, "_");
const rootDirectory = () => (FileSystem.cacheDirectory ? `${FileSystem.cacheDirectory}${ROOT}` : null);
const serverFileNames = (name: string) =>
  [name, `${name}~${WORKSPACE_PART}`, `${name}~${PAGES_PART}`].flatMap((base) => [`${base}.bin`, `${base}.next.bin`]);

let keyLoad: Promise<Crypto.AESEncryptionKey | null> | null = null;

function cacheKey(): Promise<Crypto.AESEncryptionKey | null> {
  keyLoad ??= (async () => {
    let stored: string | null;
    try {
      stored = await LockedKeychain.getItemAsync(KEY_NAME);
    } catch {
      return null;
    }
    if (stored) return Crypto.AESEncryptionKey.import(stored, "base64");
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

function asciiJson(value: unknown): string {
  return JSON.stringify(value).replace(
    /[\u007f-\uffff]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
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
  };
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
  const queues = new Map<string | null, Promise<unknown>>();
  const inOrder = <T>(serverId: string | null, operation: () => Promise<T>): Promise<T> => {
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
    if (!(await FileSystem.getInfoAsync(file)).exists) return null;
    try {
      const sealed = Crypto.AESSealedData.fromCombined(await FileSystem.readAsStringAsync(file));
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
  const seal = async (
    serverId: string | null,
    part: CachePart | undefined,
    key: Crypto.AESEncryptionKey,
    json: string,
  ) => {
    const sealed = await Crypto.aesEncryptAsync(asciiBytes(json), key, {
      additionalData: await binding(serverId, part),
    });
    const { folder: directory, file, next } = await paths(serverId, part);
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    await FileSystem.writeAsStringAsync(next, await sealed.combined("base64"));
    await FileSystem.deleteAsync(file, { idempotent: true });
    await FileSystem.moveAsync({ from: next, to: file });
  };
  const deleteFiles = async (serverId: string, part?: CachePart) => {
    const { file, next } = await paths(serverId, part);
    await FileSystem.deleteAsync(file, { idempotent: true });
    await FileSystem.deleteAsync(next, { idempotent: true });
  };
  const readPages = (serverId: string, pagesId: string) =>
    inOrder(serverId, async () => {
      const key = await cacheKey();
      return key ? unseal(key, serverId, PAGES_PART, pagesDecoder(pagesId)) : null;
    });

  return {
    read: (serverId) =>
      inOrder(serverId, async () => {
        const key = await cacheKey();
        if (!key) return null;
        const legacy = await unseal(key, serverId, undefined, decodeLegacyServer);
        if (legacy) return legacy;
        const split = await unseal(key, serverId, WORKSPACE_PART, decodeWorkspacePart);
        if (!split) return null;
        return { ...split.workspace, readPages: () => readPages(serverId, split.pagesId) };
      }),
    readHosts: () =>
      inOrder(null, async () => {
        const key = await cacheKey();
        return key ? unseal(key, null, undefined, decodeCachedHosts) : null;
      }),
    writeHosts: (hosts) =>
      inOrder(null, async () => {
        const key = await cacheKey();
        if (key) await seal(null, undefined, key, asciiJson({ format: FORMAT, hosts }));
      }),
    write: (serverId, value, warmed, sync) =>
      inOrder(serverId, async () => {
        const key = await cacheKey();
        if (!key) return false;
        const agents = value.agents.map(({ foreignProvider, ...agent }) => ({
          ...agent,
          provider: agent.provider ?? foreignProvider,
        }));
        const pagesId = Crypto.randomUUID();
        const channelSummaries = value.channels?.channels ?? [];
        const syncVersions = {
          [AGENTS_SYNC_COLLECTION.name]: savedVersions(
            agents,
            (agent) => agent.id,
            sync?.collections.get(AGENTS_SYNC_COLLECTION.name),
          ),
          [CHANNELS_SYNC_COLLECTION.name]: savedVersions(
            channelSummaries,
            CHANNELS_SYNC_COLLECTION.key,
            sync?.collections.get(CHANNELS_SYNC_COLLECTION.name),
          ),
        };
        const head = asciiJson({
          format: SPLIT_FORMAT,
          pagesId,
          agents,
          hidden: value.hidden,
          colors: value.colors,
          sidebar: value.sidebar,
          capabilities: value.capabilities,
          drawer: value.drawer,
          channels: value.channels?.channels ?? null,
          ...(Object.values(syncVersions).some((pairs) => pairs.length) ? { syncVersions } : {}),
        });
        let length = head.length;
        const conversations: string[] = [];
        const channelPages: string[] = [];
        const keptWarmedConversations: string[] = [];
        const keptWarmedChannels: string[] = [];
        const syncLogs: string[] = [];
        const logOf = (base: string, param: string) => {
          const name = logName(base, param);
          return name ? { name, checkpoint: sync?.logs.get(name) } : null;
        };
        const pages = [
          ...value.conversations.map((page) => {
            const messages = page.messages.filter(({ itemType }) => itemType !== ROUTINE_QUIET_ANSWER_ITEM_TYPE);
            const log = logOf(AGENT_MESSAGES_SYNC_LOG.name, page.agentId);
            return {
              page: { ...page, messages },
              log: log && {
                name: log.name,
                saved: savedLog(log.checkpoint, messages, AGENT_MESSAGES_SYNC_LOG.key, page.references),
              },
              at: messages.at(-1)?.createdAt ?? "",
              warmed: warmed?.conversations?.has(page.agentId) ?? false,
              id: page.agentId,
              kept: conversations,
              keptWarmed: keptWarmedConversations,
            };
          }),
          ...(value.channels?.pages ?? []).map((page) => {
            const log = logOf(CHANNEL_MESSAGES_SYNC_LOG.name, page.channel.id);
            return {
              page: releasedChannelPage(page),
              log: log && {
                name: log.name,
                saved: savedLog(log.checkpoint, page.messages, CHANNEL_MESSAGES_SYNC_LOG.key),
              },
              at: page.messages.at(-1)?.message.createdAt ?? "",
              warmed: warmed?.channels?.has(page.channel.id) ?? false,
              id: page.channel.id,
              kept: channelPages,
              keptWarmed: keptWarmedChannels,
            };
          }),
        ].sort((a, b) => Number(a.warmed) - Number(b.warmed) || b.at.localeCompare(a.at));
        for (const { page, log, kept, warmed: isWarmed, id, keptWarmed } of pages) {
          const json = asciiJson(page);
          const logJson = log?.saved ? `${asciiJson(log.name)}:${asciiJson(log.saved)}` : null;
          length += json.length + 1 + (logJson ? logJson.length + 1 : 0);
          if (length > MAX_JSON_LENGTH) break;
          kept.push(json);
          if (logJson) syncLogs.push(logJson);
          if (isWarmed) keptWarmed.push(id);
        }
        const warmedField =
          keptWarmedConversations.length || keptWarmedChannels.length
            ? `,"warmed":${asciiJson({ conversations: keptWarmedConversations, channels: keptWarmedChannels })}`
            : "";
        const syncLogsField = syncLogs.length ? `,"syncLogs":{${syncLogs.join(",")}}` : "";
        const pagesJson = `{"format":${SPLIT_FORMAT},"pagesId":${asciiJson(pagesId)},"conversations":[${conversations.join(",")}],"channelPages":[${channelPages.join(",")}]${warmedField}${syncLogsField}}`;
        await seal(serverId, PAGES_PART, key, pagesJson);
        await seal(serverId, WORKSPACE_PART, key, head);
        await deleteFiles(serverId);
        return true;
      }),
    remove: (serverId) =>
      inOrder(serverId, async () => {
        await deleteFiles(serverId);
        await deleteFiles(serverId, WORKSPACE_PART);
        await deleteFiles(serverId, PAGES_PART);
      }),
    retain: async (serverIds) => {
      const directory = await folder();
      if (!(await FileSystem.getInfoAsync(directory)).exists) return;
      const kept = new Set([
        `${HOSTS_NAME}.bin`,
        `${HOSTS_NAME}.next.bin`,
        ...serverIds.flatMap((serverId) => serverFileNames(segment(serverId))),
      ]);
      for (const name of await FileSystem.readDirectoryAsync(directory))
        if (!kept.has(name)) await FileSystem.deleteAsync(`${directory}${name}`, { idempotent: true });
    },
  };
}

export async function deleteWorkspaceCaches(): Promise<void> {
  keyLoad = null;
  await LockedKeychain.deleteItemAsync(KEY_NAME).catch(() => undefined);
  const root = rootDirectory();
  if (root) await FileSystem.deleteAsync(root, { idempotent: true }).catch(() => undefined);
}
