import { base64ToBytes } from "@openbot/team-client/base64";

export const FILE_CHUNK_BYTES = 512 * 1024;

export type ReadFileChunk = (offset: number) => Promise<string>;

export async function readChunkedFile(size: number, readChunk: ReadFileChunk): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = new Uint8Array(size);
  let offset = 0;
  while (offset < size) {
    const chunk = base64ToBytes(await readChunk(offset));
    if (chunk.length === 0) break;
    bytes.set(chunk.subarray(0, size - offset), offset);
    offset += chunk.length;
  }
  return offset < size ? bytes.slice(0, offset) : bytes;
}
