import {
  decodeWebNearSignature,
  decodeWebNearSignatureReceipt,
  isLiveWebNearSignatureMark,
  WEB_NEAR_SIGNATURE_CHANNEL,
  webNearSignatureKey,
} from "@openbot/contracts/web-near-signature";

const RECEIPT_TIMEOUT_MS = 20_000;

export function handOffNearSignature(fragment: URLSearchParams): Promise<boolean> {
  const signature = decodeWebNearSignature({ nonce: fragment.get("nonce"), data: fragment.get("data") });
  if (!signature) return Promise.resolve(false);
  try {
    const key = webNearSignatureKey(signature.nonce);
    const marked = isLiveWebNearSignatureMark(localStorage.getItem(key), Date.now());
    localStorage.removeItem(key);
    if (!marked) return Promise.resolve(false);
  } catch {
    return Promise.resolve(false);
  }
  const channel = new BroadcastChannel(WEB_NEAR_SIGNATURE_CHANNEL);
  return new Promise<boolean>((resolve) => {
    const done = (received: boolean) => {
      clearTimeout(timer);
      channel.close();
      resolve(received);
    };
    const timer = setTimeout(() => done(false), RECEIPT_TIMEOUT_MS);
    channel.onmessage = (event) => {
      if (decodeWebNearSignatureReceipt(event.data) === signature.nonce) done(true);
    };
    channel.postMessage(signature);
  });
}
