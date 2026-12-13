import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";

const PAGE_FILE_EXTENSIONS: ReadonlySet<string> = new Set([
  ".aac",
  ".avif",
  ".css",
  ".flac",
  ".gif",
  ".ico",
  ".jpeg",
  ".jpg",
  ".js",
  ".json",
  ".m4a",
  ".m4v",
  ".mjs",
  ".mp3",
  ".mp4",
  ".oga",
  ".ogg",
  ".ogv",
  ".opus",
  ".otf",
  ".png",
  ".svg",
  ".ttf",
  ".wav",
  ".webm",
  ".webp",
  ".woff",
  ".woff2",
]);
const PAGE_FILE_LIMIT = 64;
const PAGE_BYTES_LIMIT = 50 * 1024 * 1024;
const PAGE_DOWNLOAD_SLOTS = 4;
const PAGE_REUSE_MS = 30_000;
const HTML_REFERENCE = /\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/giu;
const CSS_REFERENCE = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s"')]+))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/giu;

export type PageFileDownload = (siblingPath: string, maxBytes: number) => Promise<Uint8Array>;

export function isHtmlPageName(name: string): boolean {
  return /\.html?$/iu.test(name);
}

export function remoteSiblingPath(pagePath: string, relativePath: string): string {
  const folderEnd = Math.max(pagePath.lastIndexOf("/"), pagePath.lastIndexOf("\\"));
  return `${pagePath.slice(0, folderEnd + 1)}${relativePath}`;
}

function pageFilePath(reference: string, from: string, extensions: ReadonlySet<string>): string | undefined {
  const bare = reference.trim().split(/[?#]/u, 1)[0] ?? "";
  if (!bare || /^[a-z][a-z\d+.-]*:/iu.test(bare) || bare.startsWith("/") || bare.startsWith("\\")) return undefined;
  let decoded: string;
  try {
    decoded = decodeURIComponent(bare);
  } catch {
    return undefined;
  }
  if (/[\0\\:]/u.test(decoded)) return undefined;
  const path = posix.normalize(posix.join(from, decoded));
  if (path === ".." || path.startsWith("../") || posix.isAbsolute(path)) return undefined;
  if (path.split("/").some((segment) => !segment || segment.startsWith("."))) return undefined;
  return extensions.has(posix.extname(path).toLowerCase()) ? path : undefined;
}

function references(bytes: Uint8Array, pattern: RegExp, from: string, extensions: ReadonlySet<string>): string[] {
  const text = new TextDecoder().decode(bytes);
  return [...text.matchAll(pattern)].flatMap((match) => {
    const path = pageFilePath(match.slice(1).find((group) => group !== undefined) ?? "", from, extensions);
    return path ? [path] : [];
  });
}

export async function isRemotePageCurrent(pagePath: string, bytes: Uint8Array): Promise<boolean> {
  const cached = await Promise.all([stat(pagePath), readFile(pagePath)]).catch(() => null);
  if (!cached) return false;
  const [info, saved] = cached;
  return Date.now() - info.mtimeMs < PAGE_REUSE_MS && Buffer.from(bytes).equals(saved);
}

async function writePageFile(target: string, bytes: Uint8Array): Promise<boolean> {
  try {
    await mkdir(dirname(target), { recursive: true, mode: 0o700 });
    await writeFile(target, bytes, { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

export async function writeRemotePage(
  folder: string,
  page: { name: string; bytes: Uint8Array },
  download: PageFileDownload,
  extensions: ReadonlySet<string> = PAGE_FILE_EXTENSIONS,
): Promise<string> {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const pagePath = join(folder, page.name);
  await writeFile(pagePath, page.bytes, { mode: 0o600 });
  const queue = [
    ...references(page.bytes, HTML_REFERENCE, ".", extensions),
    ...references(page.bytes, CSS_REFERENCE, ".", extensions),
  ];
  const seen = new Set<string>();
  let total = 0;
  const next = (): string | undefined => {
    while (queue.length > 0 && seen.size < PAGE_FILE_LIMIT) {
      const path = queue.shift();
      if (path && !seen.has(path)) {
        seen.add(path);
        return path;
      }
    }
    return undefined;
  };
  const worker = async (): Promise<void> => {
    for (let path = next(); path !== undefined && total < PAGE_BYTES_LIMIT; path = next()) {
      const bytes = await download(path, PAGE_BYTES_LIMIT - total).catch(() => null);
      if (!bytes || total + bytes.byteLength > PAGE_BYTES_LIMIT) continue;
      total += bytes.byteLength;
      if (!(await writePageFile(join(folder, ...path.split("/")), bytes))) continue;
      if (path.toLowerCase().endsWith(".css"))
        queue.push(...references(bytes, CSS_REFERENCE, posix.dirname(path), extensions));
    }
  };
  await Promise.all(Array.from({ length: PAGE_DOWNLOAD_SLOTS }, worker));
  return pagePath;
}
