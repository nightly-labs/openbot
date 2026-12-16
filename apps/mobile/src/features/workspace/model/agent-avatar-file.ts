import type { AvatarMood } from "@openbot/brand/bloub-avatar-motion";
import { type Directory, File } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import { nameHash, PLUSH_STYLE, renderPlushPicture } from "@/features/agents/model/plush/plush-picture";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { savedAgentAvatar } from "./agent-avatar-cache";
import type { MobileAgent } from "./workspace-types";

export type AvatarFileAgent = Pick<
  MobileAgent,
  "serverId" | "id" | "avatarUrl" | "avatarSeed" | "avatarHue" | "avatarColor"
>;

interface AvatarFile {
  name: string;
  write: (file: File, wanted: () => boolean) => Promise<void> | null;
}

const AVATAR_FILE_CACHE_LIMIT = 4_000;
const avatarFiles = new Map<string, AvatarFile>();

export function agentAvatarFile(agent: AvatarFileAgent, pixels: number, mood: AvatarMood = "idle"): AvatarFile {
  const photo = agent.avatarUrl ? savedAgentAvatar(agent.serverId, agent.id, agent.avatarUrl) : null;
  const key = photo ?? `${agent.avatarSeed}|${agent.avatarHue}|${agent.avatarColor}|${mood}|${pixels}`;
  const known = avatarFiles.get(key);
  if (known) return known;
  if (avatarFiles.size >= AVATAR_FILE_CACHE_LIMIT) avatarFiles.clear();
  const file = describeAvatarFile(agent, photo, pixels, mood);
  avatarFiles.set(key, file);
  return file;
}

function describeAvatarFile(
  agent: AvatarFileAgent,
  photo: string | null,
  pixels: number,
  mood: AvatarMood,
): AvatarFile {
  if (photo) {
    const source = new File(photo);
    return {
      name: `${nameHash(photo)}${source.extension}`,
      write: (file) => {
        source.copySync(file);
        return null;
      },
    };
  }
  return {
    name: `${nameHash(`${PLUSH_STYLE}|${agent.avatarSeed}|${agent.avatarHue}${agent.avatarColor ? `|${agent.avatarColor}` : ""}${mood === "idle" ? "" : `|${mood}`}`)}.png`,
    write: async (file, wanted) => {
      const data = await renderPlushPicture({
        seed: agent.avatarSeed,
        hue: agent.avatarHue,
        color: agent.avatarColor,
        mood,
        pixels,
        saturation: 1,
      });
      if (wanted() && !file.exists) file.writeSync(data, { encoding: "base64" });
    },
  };
}

const wantedNames = new Map<string, ReadonlySet<string>>();
const writing = new Map<string, Promise<unknown>>();

const listings = new Map<string, Promise<void>>();

export function syncAvatarFolder(
  folder: Directory,
  named: ReadonlySet<string>,
  agents: readonly AvatarFileAgent[],
  pixels: number,
  label: string,
  moods: readonly AvatarMood[] = ["idle"],
): void {
  folder.create({ intermediates: true, idempotent: true });
  wantedNames.set(folder.uri, named);
  const fail = (error: unknown) => supportLog.add("warn", "app", `${label} not saved: ${supportLogValue(error)}`);
  const listing = FileSystem.readDirectoryAsync(folder.uri)
    .then((names) => {
      const present = new Set(names);
      writeMissingAvatars(folder, present, agents, pixels, moods, fail);
      const wanted = wantedNames.get(folder.uri) ?? named;
      for (const name of present) if (!wanted.has(name)) new File(folder, name).delete();
    })
    .catch(fail)
    .finally(() => {
      if (listings.get(folder.uri) === listing) listings.delete(folder.uri);
    });
  listings.set(folder.uri, listing);
}

function writeMissingAvatars(
  folder: Directory,
  present: ReadonlySet<string>,
  agents: readonly AvatarFileAgent[],
  pixels: number,
  moods: readonly AvatarMood[],
  fail: (error: unknown) => void,
): void {
  const named = wantedNames.get(folder.uri);
  for (const agent of agents)
    for (const mood of moods) {
      const source = agentAvatarFile(agent, pixels, mood);
      if (!named?.has(source.name) || present.has(source.name)) continue;
      const file = new File(folder, source.name);
      if (writing.has(file.uri)) continue;
      try {
        const written = source.write(
          file,
          () => folder.exists && wantedNames.get(folder.uri)?.has(source.name) === true,
        );
        if (!written) continue;
        writing.set(
          file.uri,
          written.catch(fail).finally(() => writing.delete(file.uri)),
        );
      } catch (error) {
        fail(error);
      }
    }
}

export async function avatarFolderWritten(folder: Directory): Promise<void> {
  await listings.get(folder.uri);
  const prefix = folder.uri.endsWith("/") ? folder.uri : `${folder.uri}/`;
  await Promise.allSettled([...writing].filter(([uri]) => uri.startsWith(prefix)).map(([, write]) => write));
}
