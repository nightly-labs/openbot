import { type RemoteHostKeyStore, remoteHostFingerprint } from "@openbot/team-client";
import { accountScope } from "@/shared/lib/account-scope";
import * as LockedKeychain from "@/shared/lib/locked-keychain";

const EARLY_READ_MS = 5_000;
interface EarlyRead {
  read: Promise<string | null>;
  at: number;
  done: boolean;
  value: string | null;
}

const earlyReads = new Map<string, EarlyRead>();

function keyName(apiUrl: string, userId: string, hostId: string) {
  return `openbot.host-key.v1.${accountScope(apiUrl, userId)}.${remoteHostFingerprint(hostId)}`;
}

export function prefetchTrustedHostKeys(apiUrl: string, userId: string, hostIds: readonly string[]) {
  for (const hostId of hostIds) {
    const name = keyName(apiUrl, userId, hostId);
    if (earlyReads.has(name)) continue;
    const early: EarlyRead = { read: LockedKeychain.getItemAsync(name), at: Date.now(), done: false, value: null };
    early.read.then(
      (value) => {
        early.done = true;
        early.value = value;
      },
      () => undefined,
    );
    earlyReads.set(name, early);
  }
}

function takeEarlyRead(name: string): Promise<string | null> | null {
  const early = earlyReads.get(name);
  earlyReads.delete(name);
  return early && Date.now() - early.at < EARLY_READ_MS ? early.read : null;
}

export function readTrustedHostKeyNow(apiUrl: string, userId: string, hostId: string): { value: string | null } | null {
  const name = keyName(apiUrl, userId, hostId);
  const early = earlyReads.get(name);
  if (!early?.done || Date.now() - early.at >= EARLY_READ_MS) return null;
  earlyReads.delete(name);
  return { value: early.value };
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
