import * as FileSystem from "expo-file-system/legacy";

export interface AvatarNameIndex {
  listed: () => Promise<ReadonlySet<string>>;
  has: (name: string) => boolean | undefined;
  add: (name: string) => void;
  remove: (name: string) => void;
}

export function avatarNameIndex(folderUri: () => string | null, prefix: string): AvatarNameIndex {
  const names = new Set<string>();
  const removed = new Set<string>();
  let ready = false;
  let listing: Promise<ReadonlySet<string>> | null = null;
  return {
    listed: () => {
      listing ??= (async () => {
        const uri = folderUri();
        const found = uri ? await FileSystem.readDirectoryAsync(uri).catch(() => []) : [];
        for (const name of found) if (name.startsWith(prefix) && !removed.has(name)) names.add(name);
        ready = true;
        return names;
      })();
      return listing;
    },
    has: (name) => (names.has(name) ? true : ready ? false : undefined),
    add: (name) => {
      removed.delete(name);
      names.add(name);
    },
    remove: (name) => {
      removed.add(name);
      names.delete(name);
    },
  };
}
