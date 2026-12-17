import { type FileHandle, open } from "node:fs/promises";
import { crc32 } from "node:zlib";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { isMissingFileError } from "../backend/file-errors";

export type TransferZipEntry = { name: string; describe?: (path: string) => string; executable?: boolean } & (
  | { read: () => Promise<Uint8Array> }
  | { path: string }
);

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const ZIP64_END = 0x06064b50;
const ZIP64_LOCATOR = 0x07064b50;
const ZIP64_EXTRA = 0x0001;
const LOCAL_BYTES = 30;
const CENTRAL_BYTES = 46;
const END_BYTES = 22;
const ZIP64_END_BYTES = 56;
const ZIP64_LOCATOR_BYTES = 20;
const UINT16_MAX = 0xffff;
const UINT32_MAX = 0xffffffff;
const ZIP32_VERSION = 20;
const ZIP64_VERSION = 45;
const UTF8_NAME = 0x800;
const UNIX = 3;
const READ_BYTES = 1024 * 1024;
const WHOLE_FILE_BYTES = 1024 * 1024;
const DIRECTORY_FLUSH_BYTES = 1024 * 1024;
const LABEL_CHARACTERS = 160;
const logger = createOpenBotLogger("instance-transfer");

interface WrittenEntry {
  name: Uint8Array;
  crc: number;
  size: number;
  offset: number;
  mode: number | null;
}

export class TransferZipWriter {
  readonly #handle: FileHandle;
  readonly #maxBytes: number;
  readonly #tooLarge: () => Error;
  readonly #time: number;
  readonly #date: number;
  readonly #entries: WrittenEntry[] = [];
  #position = 0;

  constructor(handle: FileHandle, maxBytes: number, tooLarge: () => Error, now = new Date()) {
    this.#handle = handle;
    this.#maxBytes = maxBytes;
    this.#tooLarge = tooLarge;
    const year = Math.min(2107, Math.max(1980, now.getFullYear()));
    this.#time = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
    this.#date = ((year - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  }

  async add(entry: TransferZipEntry): Promise<boolean> {
    const mode = entry.executable === undefined ? null : entry.executable ? 0o100755 : 0o100644;
    if ("path" in entry) {
      const { name, path, describe } = entry;
      return this.#addFile(name, () => describe?.(path) ?? name, path, mode);
    }
    let data: Uint8Array;
    try {
      data = await entry.read();
    } catch (cause) {
      if (isMissingFileError(cause)) return false;
      throw cause;
    }
    await this.#addBytes(entry.name, data, mode);
    return true;
  }

  async finish(): Promise<void> {
    const directoryOffset = this.#position;
    let pending: Uint8Array[] = [];
    let pendingBytes = 0;
    for (const entry of this.#entries) {
      const record = centralRecord(entry, this.#time, this.#date);
      pending.push(record);
      pendingBytes += record.length;
      if (pendingBytes < DIRECTORY_FLUSH_BYTES) continue;
      await this.#write(concat(pending));
      pending = [];
      pendingBytes = 0;
    }
    if (pending.length > 0) await this.#write(concat(pending));
    const directoryBytes = this.#position - directoryOffset;
    const count = this.#entries.length;
    const zip64 = count >= UINT16_MAX || directoryBytes >= UINT32_MAX || directoryOffset >= UINT32_MAX;
    const tail: Uint8Array[] = [];
    if (zip64) {
      const recordOffset = this.#position;
      const record = new Uint8Array(ZIP64_END_BYTES);
      const view = dataView(record);
      view.setUint32(0, ZIP64_END, true);
      view.setBigUint64(4, BigInt(ZIP64_END_BYTES - 12), true);
      view.setUint16(12, ZIP64_VERSION, true);
      view.setUint16(14, ZIP64_VERSION, true);
      view.setBigUint64(24, BigInt(count), true);
      view.setBigUint64(32, BigInt(count), true);
      view.setBigUint64(40, BigInt(directoryBytes), true);
      view.setBigUint64(48, BigInt(directoryOffset), true);
      const locator = new Uint8Array(ZIP64_LOCATOR_BYTES);
      const locatorView = dataView(locator);
      locatorView.setUint32(0, ZIP64_LOCATOR, true);
      locatorView.setBigUint64(8, BigInt(recordOffset), true);
      locatorView.setUint32(16, 1, true);
      tail.push(record, locator);
    }
    const end = new Uint8Array(END_BYTES);
    const endView = dataView(end);
    endView.setUint32(0, END, true);
    endView.setUint16(8, Math.min(count, UINT16_MAX), true);
    endView.setUint16(10, Math.min(count, UINT16_MAX), true);
    endView.setUint32(12, Math.min(directoryBytes, UINT32_MAX), true);
    endView.setUint32(16, Math.min(directoryOffset, UINT32_MAX), true);
    tail.push(end);
    await this.#write(concat(tail));
  }

  async #addBytes(name: string, data: Uint8Array, mode: number | null): Promise<void> {
    const encoded = new TextEncoder().encode(name);
    const offset = this.#position;
    const zip64 = data.length >= UINT32_MAX;
    const crc = crc32(data) >>> 0;
    this.#reserve(LOCAL_BYTES + encoded.length + (zip64 ? 20 : 0) + data.length);
    await this.#write(concat([localHeader(encoded, zip64, crc, data.length, this.#time, this.#date), data]));
    this.#entries.push({ name: encoded, crc, size: data.length, offset, mode });
  }

  async #addFile(name: string, label: () => string, path: string, mode: number | null): Promise<boolean> {
    let file: FileHandle;
    try {
      file = await open(path, "r");
    } catch (cause) {
      if (isMissingFileError(cause)) return false;
      throw unreadableTransferFile(label(), cause);
    }
    try {
      const { size: expected } = await readFrom(label, () => file.stat());
      if (expected <= WHOLE_FILE_BYTES) await this.#addBytes(name, await readFrom(label, () => file.readFile()), mode);
      else await this.#addStream(name, label, file, expected, mode);
      return true;
    } finally {
      await file.close();
    }
  }

  async #addStream(
    name: string,
    label: () => string,
    file: FileHandle,
    expected: number,
    mode: number | null,
  ): Promise<void> {
    const encoded = new TextEncoder().encode(name);
    const offset = this.#position;
    this.#reserve(LOCAL_BYTES + encoded.length + 20 + expected);
    await this.#write(localHeader(encoded, true, 0, 0, this.#time, this.#date));
    const buffer = Buffer.allocUnsafe(READ_BYTES);
    let crc = 0;
    let size = 0;
    for (;;) {
      const { bytesRead } = await readFrom(label, () => file.read(buffer, 0, READ_BYTES, null));
      if (bytesRead === 0) break;
      const chunk = buffer.subarray(0, bytesRead);
      crc = crc32(chunk, crc);
      size += bytesRead;
      this.#reserve(bytesRead);
      await this.#write(chunk);
    }
    crc >>>= 0;
    const sizes = new Uint8Array(16);
    const view = dataView(sizes);
    view.setBigUint64(0, BigInt(size), true);
    view.setBigUint64(8, BigInt(size), true);
    await writeAt(this.#handle, crcBytes(crc), offset + 14);
    await writeAt(this.#handle, sizes, offset + LOCAL_BYTES + encoded.length + 4);
    this.#entries.push({ name: encoded, crc, size, offset, mode });
  }

  #reserve(bytes: number): void {
    if (this.#position + bytes > this.#maxBytes) throw this.#tooLarge();
  }

  async #write(bytes: Uint8Array): Promise<void> {
    this.#reserve(bytes.length);
    await writeAt(this.#handle, bytes, this.#position);
    this.#position += bytes.length;
  }
}

export function transferFileLabel(owner: string, relativeName: string): string {
  const names = relativeName.split("/").filter((part) => part.length > 0);
  const full = [owner, ...names].join(" / ");
  if ([...full].length <= LABEL_CHARACTERS) return full;
  const kept = [...names];
  while (kept.length > 1 && [...shortenedLabel(owner, kept)].length > LABEL_CHARACTERS) kept.shift();
  const characters = [...(kept.length > 0 ? shortenedLabel(owner, kept) : owner)];
  return characters.length <= LABEL_CHARACTERS
    ? characters.join("")
    : `…${characters.slice(1 - LABEL_CHARACTERS).join("")}`;
}

function shortenedLabel(owner: string, names: readonly string[]): string {
  return `${owner} / … / ${names.join(" / ")}`;
}

export function unreadableTransferFile(label: string, cause: unknown): Error {
  const code = cause instanceof Error && "code" in cause && typeof cause.code === "string" ? cause.code : undefined;
  logger.warn("A transfer file could not be read.", { code: code ?? "unknown" });
  return new Error(sourceText(unreadableText(code), { item: label }));
}

function unreadableText(code: string | undefined) {
  switch (code) {
    case "EBUSY":
      return "error.import.transferFileBusy";
    case "EACCES":
    case "EPERM":
      return "error.import.transferFileNoAccess";
    case "ENAMETOOLONG":
      return "error.import.transferFilePathLong";
    default:
      return "error.import.transferFileUnreadable";
  }
}

async function readFrom<A>(label: () => string, read: () => Promise<A>): Promise<A> {
  try {
    return await read();
  } catch (cause) {
    throw unreadableTransferFile(label(), cause);
  }
}

function localHeader(name: Uint8Array, zip64: boolean, crc: number, size: number, time: number, date: number) {
  const header = new Uint8Array(LOCAL_BYTES + name.length + (zip64 ? 20 : 0));
  const view = dataView(header);
  view.setUint32(0, LOCAL, true);
  view.setUint16(4, zip64 ? ZIP64_VERSION : ZIP32_VERSION, true);
  view.setUint16(6, UTF8_NAME, true);
  view.setUint16(10, time, true);
  view.setUint16(12, date, true);
  view.setUint32(14, crc, true);
  view.setUint32(18, zip64 ? UINT32_MAX : size, true);
  view.setUint32(22, zip64 ? UINT32_MAX : size, true);
  view.setUint16(26, name.length, true);
  view.setUint16(28, zip64 ? 20 : 0, true);
  header.set(name, LOCAL_BYTES);
  if (zip64) {
    const extra = LOCAL_BYTES + name.length;
    view.setUint16(extra, ZIP64_EXTRA, true);
    view.setUint16(extra + 2, 16, true);
    view.setBigUint64(extra + 4, BigInt(size), true);
    view.setBigUint64(extra + 12, BigInt(size), true);
  }
  return header;
}

function centralRecord(entry: WrittenEntry, time: number, date: number): Uint8Array {
  const wideSize = entry.size >= UINT32_MAX;
  const wideOffset = entry.offset >= UINT32_MAX;
  const wide = [...(wideSize ? [entry.size, entry.size] : []), ...(wideOffset ? [entry.offset] : [])];
  const extraBytes = wide.length > 0 ? 4 + wide.length * 8 : 0;
  const version = wide.length > 0 ? ZIP64_VERSION : ZIP32_VERSION;
  const record = new Uint8Array(CENTRAL_BYTES + entry.name.length + extraBytes);
  const view = dataView(record);
  view.setUint32(0, CENTRAL, true);
  view.setUint16(4, entry.mode === null ? version : (UNIX << 8) | version, true);
  view.setUint16(6, version, true);
  view.setUint16(8, UTF8_NAME, true);
  view.setUint16(12, time, true);
  view.setUint16(14, date, true);
  view.setUint32(16, entry.crc, true);
  view.setUint32(20, wideSize ? UINT32_MAX : entry.size, true);
  view.setUint32(24, wideSize ? UINT32_MAX : entry.size, true);
  view.setUint16(28, entry.name.length, true);
  view.setUint16(30, extraBytes, true);
  view.setUint32(38, entry.mode === null ? 0 : (entry.mode * 0x10000) >>> 0, true);
  view.setUint32(42, wideOffset ? UINT32_MAX : entry.offset, true);
  record.set(entry.name, CENTRAL_BYTES);
  if (extraBytes > 0) {
    const extra = CENTRAL_BYTES + entry.name.length;
    view.setUint16(extra, ZIP64_EXTRA, true);
    view.setUint16(extra + 2, wide.length * 8, true);
    for (const [index, value] of wide.entries()) view.setBigUint64(extra + 4 + index * 8, BigInt(value), true);
  }
  return record;
}

function crcBytes(crc: number): Uint8Array {
  const bytes = new Uint8Array(4);
  dataView(bytes).setUint32(0, crc, true);
  return bytes;
}

async function writeAt(handle: FileHandle, bytes: Uint8Array, position: number): Promise<void> {
  for (let written = 0; written < bytes.length; ) {
    const { bytesWritten } = await handle.write(bytes, written, bytes.length - written, position + written);
    if (bytesWritten <= 0) throw new Error(sourceText("error.import.transferNoSpace"));
    written += bytesWritten;
  }
}

function dataView(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  if (parts.length === 1 && parts[0]) return parts[0];
  return Buffer.concat(parts);
}
