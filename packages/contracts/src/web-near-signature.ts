import { isBoundedString } from "./ipc-bounded-values";
import { isDynamicRecord, isNumber } from "./runtime-values";

export const WEB_NEAR_SIGNATURE_CHANNEL = "openbot:near-signature";
export const WEB_NEAR_SIGNATURE_PATH = "/near/signed";
export const WEB_NEAR_SIGNATURE_TTL_MS = 10 * 60_000;
export const WEB_NEAR_SIGNATURE_KEY_PREFIX = "openbot:near-signature:";

const NONCE_LIMIT = 128;
const DATA_LIMIT = 16_384;

export function webNearSignatureKey(nonce: string): string {
  return `${WEB_NEAR_SIGNATURE_KEY_PREFIX}${nonce}`;
}

export function encodeWebNearSignatureMark(now: number): string {
  return JSON.stringify({ expiresAt: now + WEB_NEAR_SIGNATURE_TTL_MS });
}

export function isLiveWebNearSignatureMark(value: string | null, now: number): boolean {
  if (value === null) return false;
  let mark: unknown;
  try {
    mark = JSON.parse(value);
  } catch {
    return false;
  }
  return isDynamicRecord(mark) && isNumber(mark.expiresAt) && mark.expiresAt > now;
}

export interface WebNearSignature {
  nonce: string;
  data: string;
}

export function decodeWebNearSignature(value: unknown): WebNearSignature | null {
  return isDynamicRecord(value) &&
    isBoundedString(value.nonce, NONCE_LIMIT) &&
    value.nonce.length > 0 &&
    isBoundedString(value.data, DATA_LIMIT) &&
    value.data.length > 0
    ? { nonce: value.nonce, data: value.data }
    : null;
}

export function webNearSignatureReceipt(nonce: string): { received: string } {
  return { received: nonce };
}

export function decodeWebNearSignatureReceipt(value: unknown): string | null {
  return isDynamicRecord(value) && isBoundedString(value.received, NONCE_LIMIT) ? value.received : null;
}
