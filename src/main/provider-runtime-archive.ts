import { execFile } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { chmod, type FileHandle, mkdir, open, readdir, readlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline as pipeStreams, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { crc32, createGunzip, createInflateRaw } from "node:zlib";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Predicate, Stream } from "effect";
import { Tar } from "effect/encoding";
import { ProviderRuntimeFailure, runtimeIO } from "./provider-runtime-effects";

const execFileAsync = promisify(execFile);

const MAX_ARCHIVE_LIST_BYTES = 16 * 1024 * 1024;
function tarExecutable(): string {
  if (process.platform !== "win32") return "tar";
  return join(process.env.SystemRoot ?? process.env.windir ?? "C:\\Windows", "System32", "tar.exe");
}
export function archiveEntryName(name: string): string {
  return name.replace(/^(?:\.\/)+/u, "");
}

export function isSafeLinkTarget(target: string): boolean {
  return (
    target !== "" &&
    !target.includes("\0") &&
    !target.includes("\\") &&
    !target.startsWith("/") &&
    !/^[A-Za-z]:/u.test(target) &&
    target.split("/").every((part) => part !== "..")
  );
}

interface ArchiveListing {
  readonly names: readonly string[];
  readonly hasSpecialEntry: boolean;
}

function archiveFailure(key: "error.provider.archiveSpecialFile" | "error.provider.archiveUnsafePath") {
  return new ProviderRuntimeFailure({ cause: new Error(sourceText(key)) });
}

function unreadableArchive(): ProviderRuntimeFailure {
  return new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
}

function archivePathParts(name: string): readonly string[] | null | "unsafe" {
  if (name.includes("\0") || name.includes("\\")) return "unsafe";
  const relative = archiveEntryName(name);
  if (!relative) return null;
  const normalized = relative.replace(/\/+$/u, "");
  const parts = normalized.split("/");
  if (
    !normalized ||
    normalized.startsWith("/") ||
    /^[A-Za-z]:/u.test(normalized) ||
    parts.some((part) => !part || part === "." || part === "..")
  )
    return "unsafe";
  return parts;
}

function isMissingWindowsTar(failure: ProviderRuntimeFailure): boolean {
  const cause = failure.cause;
  return (
    process.platform === "win32" &&
    Predicate.hasProperty(cause, "code") &&
    cause.code === "ENOENT" &&
    Predicate.hasProperty(cause, "path") &&
    cause.path === tarExecutable() &&
    Predicate.hasProperty(cause, "syscall") &&
    Predicate.isString(cause.syscall) &&
    cause.syscall.startsWith("spawn")
  );
}

function withoutWindowsTar<A>(
  withTar: Effect.Effect<A, ProviderRuntimeFailure>,
  inProcess: Effect.Effect<A, ProviderRuntimeFailure>,
): Effect.Effect<A, ProviderRuntimeFailure> {
  return withTar.pipe(Effect.catch((failure) => (isMissingWindowsTar(failure) ? inProcess : Effect.fail(failure))));
}

function runTar(args: readonly string[]) {
  return runtimeIO((signal) =>
    execFileAsync(tarExecutable(), [...args], { encoding: "utf8", maxBuffer: MAX_ARCHIVE_LIST_BYTES, signal }),
  ).pipe(Effect.map(({ stdout }) => stdout.split(/\r?\n/u).filter(Boolean)));
}

function forEachTarEntry(
  archive: string,
  use: (
    entry: Tar.Entry<Tar.TarError | ProviderRuntimeFailure>,
  ) => Effect.Effect<void, ProviderRuntimeFailure | Tar.TarError>,
): Effect.Effect<void, ProviderRuntimeFailure> {
  return Effect.suspend(() =>
    Stream.fromAsyncIterable<Uint8Array, ProviderRuntimeFailure>(
      pipeStreams(createReadStream(archive), createGunzip(), () => undefined),
      (cause) => new ProviderRuntimeFailure({ cause }),
    ).pipe(
      Stream.pipeThroughChannel(Tar.decode()),
      Stream.runForEach(use),
      Effect.mapError((failure) => (Tar.isTarError(failure) ? unreadableArchive() : failure)),
    ),
  );
}

const listArchiveWithTar = Effect.fn("ProviderArchive.listArchiveWithTar")(function* (
  path: string,
  links: boolean,
): Effect.fn.Return<ArchiveListing, ProviderRuntimeFailure> {
  const [names, details] = yield* Effect.all([runTar(["-tzf", path]), runTar(["-tvzf", path])], {
    concurrency: "unbounded",
  });
  const unsafeEntry = (line: string, index: number) => {
    const type = line.trimStart().charAt(0);
    if (type === "-" || type === "d") return false;
    if (type !== "l" || !links || details.length !== names.length) return true;
    const marker = ` ${names[index]} -> `;
    const at = line.indexOf(marker);
    return at < 0 || !isSafeLinkTarget(line.slice(at + marker.length));
  };
  return { names, hasSpecialEntry: details.some(unsafeEntry) };
});

const listArchiveInProcess = Effect.fn("ProviderArchive.listArchiveInProcess")(function* (
  path: string,
  links: boolean,
): Effect.fn.Return<ArchiveListing, ProviderRuntimeFailure> {
  const names: string[] = [];
  let hasSpecialEntry = false;
  yield* forEachTarEntry(path, ({ header, body }) => {
    names.push(header.path);
    const safeLink = header.type === "Symlink" && links && isSafeLinkTarget(header.linkTarget ?? "");
    if (header.type !== "File" && header.type !== "Directory" && !safeLink) hasSpecialEntry = true;
    return Stream.runDrain(body);
  });
  return { names, hasSpecialEntry };
});

export const listArchiveNames = Effect.fn("ProviderArchive.listArchiveNames")(function* (
  path: string,
): Effect.fn.Return<readonly string[], ProviderRuntimeFailure> {
  return yield* withoutWindowsTar(
    runTar(["-tzf", path]),
    listArchiveInProcess(path, false).pipe(Effect.map(({ names }) => names)),
  );
});

export const assertSafeArchive = Effect.fn("ProviderArchive.assertSafeArchive")(function* (
  path: string,
  allowedRoots: readonly string[],
  message: string,
  options: { links?: boolean } = {},
): Effect.fn.Return<void, ProviderRuntimeFailure> {
  const links = options.links ?? false;
  const { names, hasSpecialEntry } = yield* withoutWindowsTar(
    listArchiveWithTar(path, links),
    listArchiveInProcess(path, links),
  );
  if (hasSpecialEntry) return yield* archiveFailure("error.provider.archiveSpecialFile");
  for (const name of names) {
    const parts = archivePathParts(name);
    if (parts === null) continue;
    if (parts === "unsafe") return yield* archiveFailure("error.provider.archiveUnsafePath");
    if (!allowedRoots.includes(parts[0] ?? "")) return yield* new ProviderRuntimeFailure({ cause: new Error(message) });
  }
});

const extractArchiveInProcess = Effect.fn("ProviderArchive.extractArchiveInProcess")(function* (
  archive: string,
  destination: string,
): Effect.fn.Return<void, ProviderRuntimeFailure> {
  yield* forEachTarEntry(archive, ({ header, body }) =>
    Effect.gen(function* () {
      const parts = archivePathParts(header.path);
      if (parts === "unsafe") return yield* archiveFailure("error.provider.archiveUnsafePath");
      if (header.type !== "File" && header.type !== "Directory")
        return yield* archiveFailure("error.provider.archiveSpecialFile");
      if (parts === null) return yield* Stream.runDrain(body);
      const path = join(destination, ...parts);
      if (header.type === "Directory") return yield* runtimeIO(() => mkdir(path, { recursive: true }));
      yield* runtimeIO(() => mkdir(dirname(path), { recursive: true }));
      yield* Effect.acquireUseRelease(
        runtimeIO(() => open(path, "w")),
        (handle) => Stream.runForEach(body, (chunk) => runtimeIO(() => handle.writeFile(chunk))),
        (handle) => runtimeIO(() => handle.close()).pipe(Effect.orDie),
      );
    }),
  );
});

export const extractArchive = Effect.fn("ProviderArchive.extractArchive")(function* (
  archive: string,
  destination: string,
): Effect.fn.Return<void, ProviderRuntimeFailure> {
  yield* withoutWindowsTar(
    runTar(["-xzf", archive, "-C", destination, "--no-same-owner"]).pipe(Effect.asVoid),
    extractArchiveInProcess(archive, destination),
  );
});

interface ZipEntry {
  name: string;
  method: number;
  crc: number;
  compressedBytes: number;
  bytes: number;
  localHeaderOffset: number;
  unixPermissions: number;
}

const ZIP_END_MAX_BYTES = 22 + 0xffff;
const ZIP_UNIX_TYPE_MASK = 0o170000;
const ZIP_UNIX_REGULAR_FILE = 0o100000;
const ZIP_UNIX_DIRECTORY = 0o040000;
const ZIP_UNIX_PERMISSIONS_MASK = 0o777;
const EXTRACTED_FILE_MAX_MODE = 0o755;
const EXTRACTED_FILE_OWNER_MODE = 0o600;
export const extractZipFiles = Effect.fn("ProviderArchive.extractZipFiles")(function* (
  archive: string,
  destination: string,
  names: readonly string[],
  message: string,
): Effect.fn.Return<void, ProviderRuntimeFailure> {
  yield* Effect.acquireUseRelease(
    runtimeIO(() => open(archive, "r")),
    (handle) =>
      Effect.gen(function* () {
        const entries = yield* readZipDirectoryEffect(handle, (name) => names.includes(name), message);
        if (entries.length !== names.length) return yield* new ProviderRuntimeFailure({ cause: new Error(message) });
        for (const entry of entries) {
          const dataStart = yield* zipDataOffsetEffect(handle, entry);
          yield* extractZipEntryEffect(archive, dataStart, entry, join(destination, entry.name));
        }
      }),
    (handle) => runtimeIO(() => handle.close()).pipe(Effect.orDie),
  );
});
export const extractZipTree = Effect.fn("ProviderArchive.extractZipTree")(function* (
  archive: string,
  destination: string,
  root: string | readonly string[],
  message: string,
): Effect.fn.Return<void, ProviderRuntimeFailure> {
  yield* Effect.acquireUseRelease(
    runtimeIO(() => open(archive, "r")),
    (handle) =>
      Effect.gen(function* () {
        const entries = yield* readZipDirectoryEffect(handle, (name) => isZipTreeName(name, root), message);
        for (const entry of entries) {
          const path = join(destination, ...entry.name.replace(/\/$/u, "").split("/"));
          if (entry.name.endsWith("/")) {
            yield* runtimeIO(() => mkdir(path, { recursive: true }));
            continue;
          }
          yield* runtimeIO(() => mkdir(dirname(path), { recursive: true }));
          const dataStart = yield* zipDataOffsetEffect(handle, entry);
          yield* extractZipEntryEffect(archive, dataStart, entry, path);
        }
      }),
    (handle) => runtimeIO(() => handle.close()).pipe(Effect.orDie),
  );
});

function isZipTreeName(name: string, root: string | readonly string[]): boolean {
  if (name.includes("\0") || name.includes("\\")) return false;
  const parts = name.replace(/\/$/u, "").split("/");
  const roots: readonly string[] = typeof root === "string" ? [root] : root;
  return (
    (roots.includes("") || roots.includes(parts[0] ?? "")) &&
    parts.every((part) => part && part !== "." && part !== ".." && !part.includes(":"))
  );
}

const readZipDirectoryEffect = Effect.fn("ProviderArchive.readZipDirectory")(function* (
  handle: FileHandle,
  accepts: (name: string) => boolean,
  message: string,
): Effect.fn.Return<ZipEntry[], ProviderRuntimeFailure> {
  const { size } = yield* runtimeIO(() => handle.stat());
  const tailBytes = Math.min(size, ZIP_END_MAX_BYTES);
  const tail = yield* readAtEffect(handle, size - tailBytes, tailBytes);
  let end = -1;
  for (let index = tail.length - 22; index >= 0; index -= 1) {
    if (tail.readUInt32LE(index) === 0x06054b50) {
      end = index;
      break;
    }
  }
  if (end < 0)
    return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
  const count = tail.readUInt16LE(end + 10);
  const directoryBytes = tail.readUInt32LE(end + 12);
  const directoryOffset = tail.readUInt32LE(end + 16);
  if (count === 0xffff || directoryBytes === 0xffffffff || directoryOffset === 0xffffffff) {
    return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
  }
  const directory = yield* readAtEffect(handle, directoryOffset, directoryBytes);
  const entries: ZipEntry[] = [];
  let offset = 0;
  for (let index = 0; index < count; index += 1) {
    if (offset + 46 > directory.length || directory.readUInt32LE(offset) !== 0x02014b50) {
      return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
    }
    const madeBy = directory.readUInt16LE(offset + 4) >> 8;
    const flags = directory.readUInt16LE(offset + 8);
    const nameBytes = directory.readUInt16LE(offset + 28);
    const extraBytes = directory.readUInt16LE(offset + 30);
    const commentBytes = directory.readUInt16LE(offset + 32);
    const unixMode = directory.readUInt32LE(offset + 38) >>> 16;
    const entry: ZipEntry = {
      name: directory.toString("utf8", offset + 46, offset + 46 + nameBytes),
      method: directory.readUInt16LE(offset + 10),
      crc: directory.readUInt32LE(offset + 16),
      compressedBytes: directory.readUInt32LE(offset + 20),
      bytes: directory.readUInt32LE(offset + 24),
      localHeaderOffset: directory.readUInt32LE(offset + 42),
      unixPermissions: madeBy === 3 ? unixMode & ZIP_UNIX_PERMISSIONS_MASK : 0,
    };
    offset += 46 + nameBytes + extraBytes + commentBytes;
    const folder = entry.name.endsWith("/");
    const type = folder ? ZIP_UNIX_DIRECTORY : ZIP_UNIX_REGULAR_FILE;
    const unixType = unixMode & ZIP_UNIX_TYPE_MASK;
    if (madeBy === 3 && unixType !== 0 && unixType !== type) {
      return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveSpecialFile")) });
    }
    if (folder && entry.bytes !== 0)
      return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
    if ((flags & 1) !== 0 || ![0, 8].includes(entry.method) || entry.compressedBytes === 0xffffffff) {
      return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
    }
    if (!accepts(entry.name) || entries.some((other) => other.name === entry.name))
      return yield* new ProviderRuntimeFailure({ cause: new Error(message) });
    entries.push(entry);
  }
  return entries;
});

const zipDataOffsetEffect = Effect.fn("ProviderArchive.zipDataOffset")(function* (
  handle: FileHandle,
  entry: ZipEntry,
): Effect.fn.Return<number, ProviderRuntimeFailure> {
  const header = yield* readAtEffect(handle, entry.localHeaderOffset, 30);
  if (header.readUInt32LE(0) !== 0x04034b50)
    return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
  return entry.localHeaderOffset + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
});

const extractZipEntryEffect = Effect.fn("ProviderArchive.extractZipEntry")(function* (
  archive: string,
  dataStart: number,
  entry: ZipEntry,
  path: string,
): Effect.fn.Return<void, ProviderRuntimeFailure> {
  let crc = 0;
  let bytes = 0;
  const check = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      crc = crc32(chunk, crc);
      bytes += chunk.length;
      callback(bytes > entry.bytes ? new Error(sourceText("error.provider.archiveUnreadable")) : null, chunk);
    },
  });
  if (entry.compressedBytes === 0) {
    yield* runtimeIO(() => writeFile(path, "", { flag: "wx" }));
  } else {
    const input = createReadStream(archive, { start: dataStart, end: dataStart + entry.compressedBytes - 1 });
    const output = createWriteStream(path, { flags: "wx" });
    yield* runtimeIO(() =>
      entry.method === 8 ? pipeline(input, createInflateRaw(), check, output) : pipeline(input, check, output),
    );
  }
  if (bytes !== entry.bytes || crc >>> 0 !== entry.crc)
    return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
  if (entry.unixPermissions !== 0 && process.platform !== "win32")
    yield* runtimeIO(() => chmod(path, (entry.unixPermissions & EXTRACTED_FILE_MAX_MODE) | EXTRACTED_FILE_OWNER_MODE));
});

const readAtEffect = Effect.fn("ProviderArchive.readAt")(function* (
  handle: FileHandle,
  position: number,
  length: number,
): Effect.fn.Return<Buffer, ProviderRuntimeFailure> {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = yield* runtimeIO(() => handle.read(buffer, 0, length, position));
  if (bytesRead !== length)
    return yield* new ProviderRuntimeFailure({ cause: new Error(sourceText("error.provider.archiveUnreadable")) });
  return buffer;
});
export const rejectNonRegularFiles = Effect.fn("ProviderArchive.rejectNonRegularFiles")(function* (
  root: string,
  options: { links?: boolean } = {},
): Effect.fn.Return<void, ProviderRuntimeFailure> {
  const entries = yield* runtimeIO(() => readdir(root, { withFileTypes: true }));
  yield* Effect.forEach(
    entries,
    (entry) =>
      Effect.gen(function* () {
        const path = join(root, entry.name);
        const safeLink =
          entry.isSymbolicLink() && options.links && isSafeLinkTarget(yield* runtimeIO(() => readlink(path)));
        if (!safeLink && (entry.isSymbolicLink() || (!entry.isFile() && !entry.isDirectory())))
          return yield* new ProviderRuntimeFailure({
            cause: new Error(sourceText("error.provider.runtimeSpecialFile")),
          });
        if (entry.isDirectory()) yield* rejectNonRegularFiles(path, options);
      }),
    { concurrency: "unbounded", discard: true },
  );
});
