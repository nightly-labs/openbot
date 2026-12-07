import { createReadStream } from "node:fs";
import { open, readdir, rm, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { Zip, ZipDeflate } from "fflate";

const ZIP32_MAX_ENTRIES = 0xffff;
const ZIP32_MAX_BYTES = 0xffff_ffff;

interface DirectoryZipLimits {
  maxEntries?: number;
  maxBytes?: number;
}

export async function writeDirectoryZip(
  sourceRoot: string,
  destinationPath: string,
  parentFolderName: string,
  limits?: DirectoryZipLimits,
): Promise<void> {
  const maxEntries = limits?.maxEntries ?? ZIP32_MAX_ENTRIES;
  const maxBytes = limits?.maxBytes ?? ZIP32_MAX_BYTES;
  const files = await collectDirectoryFiles(sourceRoot);
  if (files.length > maxEntries) {
    throw new Error(`Backup exceeds the ZIP32 entry limit of ${maxEntries} files.`);
  }
  const handle = await open(destinationPath, "w", 0o600);
  let pending = Promise.resolve();
  let writtenBytes = 0;
  let failed = false;
  try {
    let zipError: unknown = null;
    const zip = new Zip((failure, chunk) => {
      if (failure) {
        zipError ??= failure;
        return;
      }
      writtenBytes += chunk.byteLength;
      if (writtenBytes > maxBytes) {
        zipError ??= new Error(`Backup archive exceeds the ZIP32 size limit of ${maxBytes} bytes.`);
        return;
      }
      pending = pending.then(() => writeAll(handle, chunk));
    });
    for (const filePath of files) {
      const info = await stat(filePath);
      if (info.size > maxBytes) {
        throw new Error(`Backup file exceeds the ZIP32 size limit of ${maxBytes} bytes.`);
      }
      const rel = relative(sourceRoot, filePath).split("\\").join("/");
      const entryName = parentFolderName ? `${parentFolderName}/${rel}` : rel;
      const entry = new ZipDeflate(entryName, { level: 6 });
      zip.add(entry);
      let fileBytes = 0;
      for await (const chunk of createReadStream(filePath)) {
        const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
        fileBytes += bytes.byteLength;
        if (fileBytes > maxBytes) {
          throw new Error(`Backup file exceeds the ZIP32 size limit of ${maxBytes} bytes.`);
        }
        entry.push(bytes, false);
        await pending;
        if (zipError) throw zipError;
      }
      entry.push(new Uint8Array(0), true);
      await pending;
      if (zipError) throw zipError;
    }
    zip.end();
    await pending;
    if (zipError) throw zipError;
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    await pending.catch(() => undefined);
    await handle.close();
    if (failed) await rm(destinationPath, { force: true }).catch(() => undefined);
  }
}

async function writeAll(handle: Awaited<ReturnType<typeof open>>, bytes: Uint8Array): Promise<void> {
  let offset = 0;
  while (offset < bytes.length) {
    const { bytesWritten } = await handle.write(bytes, offset, bytes.length - offset);
    if (bytesWritten <= 0) throw new Error("Failed to write zip chunk.");
    offset += bytesWritten;
  }
}

async function collectDirectoryFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectDirectoryFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}
