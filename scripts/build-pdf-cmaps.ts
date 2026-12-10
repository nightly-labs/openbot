import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const outputDirectory = join(root, "apps", "mobile", "src", "features", "chat", "model");
const MAX_PART_CHARACTERS = 950_000;
const PART_PREFIX = "pdf-cmaps-part-";
const INDEX_FILE = "pdf-cmaps.generated.ts";

const requireFromMobile = createRequire(join(root, "apps", "mobile", "package.json"));
const pdfjsDirectory = dirname(requireFromMobile.resolve("pdfjs-dist/package.json"));
const pdfjsVersion: string = JSON.parse(readFileSync(join(pdfjsDirectory, "package.json"), "utf8")).version;
const cmapDirectory = join(pdfjsDirectory, "cmaps");

function licenseHeader(): string {
  const notice = readFileSync(join(cmapDirectory, "LICENSE"), "utf8")
    .split("\n")
    .map((line) => line.replace(/^%%Copyright: ?/u, "").trimEnd())
    .filter((line) => !/^-+$/u.test(line));
  return [
    "/**",
    ` * The CMap files of pdfjs-dist ${pdfjsVersion}, as base64, for the Android PDF preview.`,
    " *",
    " * Generated from node_modules/pdfjs-dist/cmaps by scripts/build-pdf-cmaps.ts.",
    " * Do not edit by hand: run bun scripts/build-pdf-cmaps.ts, or",
    " * bun scripts/build-pdf-cmaps.ts --check to verify.",
    " *",
    ...notice.map((line) => (line ? ` * ${line}` : " *")),
    " */",
  ]
    .join("\n")
    .replace(/ \*\n( \*\n)+/gu, " *\n");
}

function cmapEntries(): [string, string][] {
  return readdirSync(cmapDirectory)
    .filter((name) => name.endsWith(".bcmap"))
    .sort()
    .map((name) => [name, readFileSync(join(cmapDirectory, name)).toString("base64")]);
}

function splitParts(entries: [string, string][]): [string, string][][] {
  const parts: [string, string][][] = [[]];
  let size = 0;
  for (const entry of entries) {
    const entrySize = entry[0].length + entry[1].length;
    if (size + entrySize > MAX_PART_CHARACTERS && (parts.at(-1)?.length ?? 0) > 0) {
      parts.push([]);
      size = 0;
    }
    parts.at(-1)?.push(entry);
    size += entrySize;
  }
  return parts;
}

function partName(index: number): string {
  return `PDF_CMAPS_PART_${index + 1}`;
}

function renderPart(entries: [string, string][], index: number): string {
  const packed = entries.map(([name, data]) => `${name}:${data}`).join(";");
  return `${licenseHeader()}\n\nexport const ${partName(index)} =\n  "${packed}";\n`;
}

function renderIndex(partCount: number): string {
  const indexes = Array.from({ length: partCount }, (_, index) => index);
  const imports = indexes
    .map((index) => `import { ${partName(index)} } from "./${PART_PREFIX}${index + 1}.generated";`)
    .join("\n");
  const parts = indexes.map(partName).join(", ");
  return [
    licenseHeader(),
    "",
    imports,
    "",
    `export const PDFJS_CMAPS_VERSION = "${pdfjsVersion}";`,
    "",
    `export const PDF_CMAP_PARTS = [${parts}];`,
    "",
  ].join("\n");
}

function renderFiles(): Map<string, string> {
  const parts = splitParts(cmapEntries());
  const files = new Map<string, string>();
  parts.forEach((entries, index) => {
    files.set(`${PART_PREFIX}${index + 1}.generated.ts`, renderPart(entries, index));
  });
  files.set(INDEX_FILE, renderIndex(parts.length));
  return files;
}

function staleFiles(files: Map<string, string>): string[] {
  const expected = [...files].filter(([name, content]) => {
    const path = join(outputDirectory, name);
    return !existsSync(path) || readFileSync(path, "utf8") !== content;
  });
  const extra = readdirSync(outputDirectory).filter(
    (name) => (name.startsWith(PART_PREFIX) || name === INDEX_FILE) && !files.has(name),
  );
  return [...expected.map(([name]) => name), ...extra];
}

const files = renderFiles();
if (process.argv.includes("--check")) {
  const stale = staleFiles(files);
  if (stale.length > 0) {
    process.stderr.write(`PDF CMap files are out of date for pdfjs-dist ${pdfjsVersion}: ${stale.join(", ")}\n`);
    process.stderr.write("Run bun scripts/build-pdf-cmaps.ts.\n");
    process.exit(1);
  }
  process.stdout.write(`PDF CMap files match pdfjs-dist ${pdfjsVersion}.\n`);
} else {
  for (const [name, content] of files) writeFileSync(join(outputDirectory, name), content);
  process.stdout.write(`Wrote ${files.size} PDF CMap files for pdfjs-dist ${pdfjsVersion}.\n`);
}
