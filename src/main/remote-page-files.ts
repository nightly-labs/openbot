import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";

const PAGE_FILE_EXTENSIONS = new Set([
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

function pageFilePath(reference: string, from: string): string | undefined {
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
  return PAGE_FILE_EXTENSIONS.has(posix.extname(path).toLowerCase()) ? path : undefined;
}

function references(bytes: Uint8Array, pattern: RegExp, from: string): string[] {
  const text = new TextDecoder().decode(bytes);
  return [...text.matchAll(pattern)].flatMap((match) => {
    const path = pageFilePath(match.slice(1).find((group) => group !== undefined) ?? "", from);
    return path ? [path] : [];
  });
}

export async function writeRemotePage(
  folder: string,
  page: { name: string; bytes: Uint8Array },
  download: PageFileDownload,
): Promise<string> {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const pagePath = join(folder, page.name);
  await writeFile(pagePath, page.bytes, { mode: 0o600 });
  const seen = new Set<string>();
  let total = 0;
  let wave = references(page.bytes, HTML_REFERENCE, ".");
  while (wave.length > 0) {
    const batch = [...new Set(wave)].filter((path) => !seen.has(path)).slice(0, PAGE_FILE_LIMIT - seen.size);
    for (const path of batch) seen.add(path);
    const files = await Promise.all(
      batch.map((path) =>
        download(path, PAGE_BYTES_LIMIT).then(
          (bytes) => ({ path, bytes }),
          () => null,
        ),
      ),
    );
    wave = [];
    for (const file of files) {
      if (!file || total + file.bytes.byteLength > PAGE_BYTES_LIMIT) continue;
      total += file.bytes.byteLength;
      const target = join(folder, ...file.path.split("/"));
      await mkdir(dirname(target), { recursive: true, mode: 0o700 });
      await writeFile(target, file.bytes, { mode: 0o600 });
      if (file.path.toLowerCase().endsWith(".css"))
        wave.push(...references(file.bytes, CSS_REFERENCE, posix.dirname(file.path)));
    }
  }
  return pagePath;
}
