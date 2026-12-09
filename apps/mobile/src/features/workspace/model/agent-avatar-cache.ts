import { AVATAR_MIME_TYPES, avatarFileExtension, isAvatarMimeType } from "@openbot/contracts/avatar-images";
import { Directory, File, Paths } from "expo-file-system";
import { AppState } from "react-native";

const ROOT = "agent-avatars-v1";
const CHANNELS = "_channels";
const MAX_BYTES = 20 * 1024 * 1024;

const segment = (value: string) => value.replace(/[^A-Za-z0-9._-]/gu, "_").replace(/^\.+/u, "_");
const agentFolder = (serverId: string, agentId: string) =>
  new Directory(Paths.cache, ROOT, segment(serverId), segment(agentId));
const channelFolder = (serverId: string, channelId: string) =>
  new Directory(Paths.cache, ROOT, segment(serverId), CHANNELS, segment(channelId));
const version = (avatarUrl: string) => new URL(avatarUrl).searchParams.get("v");
const filesIn = (folder: Directory): File[] =>
  folder.list().flatMap((entry) => (entry instanceof Directory ? filesIn(entry) : [entry]));

const EVICT_CHECK_BYTES = 2 * 1024 * 1024;
let knownBytes: number | null = null;
const savedUris = new Map<string, string | null>();

AppState.addEventListener("change", (state) => {
  if (state !== "active") return;
  savedUris.clear();
  knownBytes = null;
});

function evict() {
  const files = filesIn(new Directory(Paths.cache, ROOT)).sort(
    (a, b) => (a.modificationTime ?? 0) - (b.modificationTime ?? 0),
  );
  let total = files.reduce((sum, file) => sum + file.size, 0);
  for (const file of files) {
    if (total <= MAX_BYTES) break;
    total -= file.size;
    file.delete();
    savedUris.clear();
  }
  knownBytes = total;
}

function evictAfterWrite(bytes: number) {
  if (knownBytes === null || knownBytes + bytes > MAX_BYTES - EVICT_CHECK_BYTES) evict();
  else knownBytes += bytes;
}

const agentKey = (serverId: string, agentId: string, url: string) =>
  `agent\u0000${serverId}\u0000${agentId}\u0000${url}`;
const channelKey = (serverId: string, channelId: string, url: string) =>
  `channel\u0000${serverId}\u0000${channelId}\u0000${url}`;

export function savedAgentAvatar(serverId: string, agentId: string, avatarUrl: string): string | null {
  return savedImage(agentKey(serverId, agentId, avatarUrl), () => agentFolder(serverId, agentId), avatarUrl);
}

export function savedChannelImage(serverId: string, channelId: string, imageUrl: string): string | null {
  return savedImage(channelKey(serverId, channelId, imageUrl), () => channelFolder(serverId, channelId), imageUrl);
}

export function saveChannelImage(serverId: string, channelId: string, imageUrl: string, dataUrl: string): string {
  return saveImage(
    channelKey(serverId, channelId, imageUrl),
    () => channelFolder(serverId, channelId),
    imageUrl,
    dataUrl,
  );
}

function savedImage(key: string, folderOf: () => Directory, url: string): string | null {
  const known = savedUris.get(key);
  if (known !== undefined) return known;
  const uri = findSavedImage(folderOf, url);
  savedUris.set(key, uri);
  return uri;
}

function findSavedImage(folderOf: () => Directory, url: string): string | null {
  try {
    const v = version(url);
    if (!v) return null;
    const folder = folderOf();
    for (const type of AVATAR_MIME_TYPES) {
      const file = new File(folder, `${segment(v)}.${avatarFileExtension(type)}`);
      if (file.exists) return file.uri;
    }
  } catch {}
  return null;
}

export function saveAgentAvatar(serverId: string, agentId: string, avatarUrl: string, dataUrl: string): string {
  const uri = saveImage(
    agentKey(serverId, agentId, avatarUrl),
    () => agentFolder(serverId, agentId),
    avatarUrl,
    dataUrl,
  );
  if (uri !== dataUrl && savedAgentAvatarNotice === null)
    savedAgentAvatarNotice = setTimeout(noticeSavedAgentAvatars, SAVED_NOTICE_DELAY_MS);
  return uri;
}

const SAVED_NOTICE_DELAY_MS = 1_000;
let savedAgentAvatars = 0;
let savedAgentAvatarNotice: ReturnType<typeof setTimeout> | null = null;
const savedAgentAvatarListeners = new Set<() => void>();

function noticeSavedAgentAvatars() {
  savedAgentAvatarNotice = null;
  savedAgentAvatars += 1;
  for (const listener of savedAgentAvatarListeners) listener();
}

export function subscribeSavedAgentAvatars(listener: () => void): () => void {
  savedAgentAvatarListeners.add(listener);
  return () => savedAgentAvatarListeners.delete(listener);
}

export function savedAgentAvatarCount() {
  return savedAgentAvatars;
}

function saveImage(key: string, folderOf: () => Directory, url: string, dataUrl: string): string {
  const match = /^data:([a-z/]+);base64,(.+)$/u.exec(dataUrl);
  const v = version(url);
  if (!v || !match?.[1] || !match[2] || !isAvatarMimeType(match[1])) return dataUrl;
  try {
    const folder = folderOf();
    folder.create({ intermediates: true, idempotent: true });
    const name = `${segment(v)}.${avatarFileExtension(match[1])}`;
    const temporary = new File(folder, `${name}.tmp`);
    temporary.writeSync(match[2], { encoding: "base64" });
    const file = new File(folder, name);
    temporary.moveSync(file, { overwrite: true });
    for (const entry of folder.list()) if (entry.name !== name) entry.delete();
    for (const [saved, uri] of savedUris) if (uri?.startsWith(folder.uri)) savedUris.delete(saved);
    savedUris.set(key, file.uri);
    evictAfterWrite(file.size);
    return file.uri;
  } catch {
    return dataUrl;
  }
}

export async function agentAvatarDataUrl(uri: string): Promise<string> {
  if (uri.startsWith("data:")) return uri;
  const file = new File(uri);
  const type = AVATAR_MIME_TYPES.find((candidate) => file.name.endsWith(`.${avatarFileExtension(candidate)}`));
  if (!type) throw new Error("The agent avatar has an unknown type.");
  return `data:${type};base64,${await file.base64()}`;
}

export function deleteServerAvatars(serverId: string): void {
  try {
    const folder = new Directory(Paths.cache, ROOT, segment(serverId));
    savedUris.clear();
    knownBytes = null;
    if (folder.exists) folder.delete();
  } catch {}
}

export function deleteAgentAvatars(): void {
  try {
    const root = new Directory(Paths.cache, ROOT);
    savedUris.clear();
    knownBytes = null;
    if (root.exists) root.delete();
  } catch {}
}
