import { type RemoteHostKeyStore, remoteHostFingerprint } from "@openbot/team-client";
import { accountScope } from "@/shared/lib/account-scope";
import * as LockedKeychain from "@/shared/lib/locked-keychain";

const EARLY_READ_MS = 5_000;
interface EarlyRead {
  read: Promise<string | null>;
  at: number;
}

const earlyReads = new Map<string, EarlyRead>();

function keyName(apiUrl: string, userId: string, hostId: string) {
  return `openbot.host-key.v1.${accountScope(apiUrl, userId)}.${remoteHostFingerprint(hostId)}`;
}

export function prefetchTrustedHostKeys(apiUrl: string, userId: string, hostIds: readonly string[]) {
  for (const hostId of hostIds) {
    const name = keyName(apiUrl, userId, hostId);
    if (earlyReads.has(name)) continue;
    const read = LockedKeychain.getItemAsync(name);
    read.catch(() => undefined);
    earlyReads.set(name, { read, at: Date.now() });
  }
}

function takeEarlyRead(name: string): Promise<string | null> | null {
  const early = earlyReads.get(name);
  earlyReads.delete(name);
  return early && Date.now() - early.at < EARLY_READ_MS ? early.read : null;
}

export function trustedHostKeys(apiUrl: string, userId: string): RemoteHostKeyStore {
  return {
    get: (hostId) => {
      const name = keyName(apiUrl, userId, hostId);
      return takeEarlyRead(name) ?? LockedKeychain.getItemAsync(name);
    },
    set: (hostId, publicKey) => {
      const name = keyName(apiUrl, userId, hostId);
      earlyReads.delete(name);
      return LockedKeychain.setItemAsync(name, publicKey);
    },
  };
}
