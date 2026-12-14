const BINARY_CHUNK = 0x2000;

export function bytesToBase64(bytes: Uint8Array): string {
  const input: Uint8Array & { toBase64?(): string } = bytes;
  if (typeof input.toBase64 === "function") return input.toBase64();
  let binary = "";
  for (let index = 0; index < bytes.length; index += BINARY_CHUNK)
    binary += String.fromCharCode(...bytes.subarray(index, index + BINARY_CHUNK));
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const decoder: Uint8ArrayConstructor & { fromBase64?(value: string): Uint8Array<ArrayBuffer> } = Uint8Array;
  if (typeof decoder.fromBase64 === "function") return decoder.fromBase64(value);
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  return base64ToBytes(value.replaceAll("-", "+").replaceAll("_", "/") + padding);
}
