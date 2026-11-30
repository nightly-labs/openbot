import {
  LIVE_ACTIVITY_SECRET_BYTES,
  type LiveActivityKeys,
  liveActivityHostSecret,
  liveActivityKeys,
} from "@openbot/team-client/live-activity-seal";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { untilForeground } from "../../../shared/lib/until-foreground";

const key = "openbot.mobile.live-activity-secret.v1";

export interface LiveActivityHostKeys {
  secret: Uint8Array;
  keys: LiveActivityKeys;
}

let loaded: Uint8Array | null = null;
let loading: Promise<Uint8Array> | null = null;
let storage: Promise<void> = Promise.resolve();
let generation = 0;
const hosts = new Map<string, { phoneSecret: Uint8Array; value: LiveActivityHostKeys }>();

export function loadLiveActivitySecret(): Promise<Uint8Array> {
  if (loaded) return Promise.resolve(loaded);
  if (loading) return loading;
  const current: Promise<Uint8Array> = readSecret(generation).finally(() => {
    if (loading === current) loading = null;
  });
  loading = current;
  return current;
}

async function readSecret(started: number): Promise<Uint8Array> {
  await untilForeground();
  const secret = await inOrder(() => storedSecret(started));
  if (!secret || started !== generation) return loadLiveActivitySecret();
  loaded = secret;
  return secret;
}

async function storedSecret(started: number): Promise<Uint8Array | null> {
  if (started !== generation) return null;
  const stored = await SecureStore.getItemAsync(key);
  const secret = stored ? fromHex(stored) : null;
  if (secret?.length === LIVE_ACTIVITY_SECRET_BYTES) return secret;
  if (started !== generation) return null;
  const created = Crypto.getRandomBytes(LIVE_ACTIVITY_SECRET_BYTES);
  await SecureStore.setItemAsync(key, toHex(created));
  return created;
}

function inOrder<T>(operation: () => Promise<T>): Promise<T> {
  const result = storage.then(operation);
  storage = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function liveActivityHostKeys(phoneSecret: Uint8Array, serverId: string): LiveActivityHostKeys {
  const cached = hosts.get(serverId);
  if (cached?.phoneSecret === phoneSecret) return cached.value;
  const secret = liveActivityHostSecret(phoneSecret, serverId);
  const value = { secret, keys: liveActivityKeys(secret) };
  hosts.set(serverId, { phoneSecret, value });
  return value;
}

export function resetLiveActivitySecret(): Promise<void> {
  generation += 1;
  loaded = null;
  loading = null;
  hosts.clear();
  return inOrder(() => SecureStore.deleteItemAsync(key));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(value: string): Uint8Array | null {
  if (!/^(?:[0-9a-f]{2})+$/u.test(value)) return null;
  return Uint8Array.from(value.match(/../gu) ?? [], (pair) => Number.parseInt(pair, 16));
}
