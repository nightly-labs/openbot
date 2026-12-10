import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { BundledPdfBinaryData } from "../apps/mobile/src/features/chat/model/pdf-cmaps";
import { PDFJS_CMAPS_VERSION } from "../apps/mobile/src/features/chat/model/pdf-cmaps.generated";

const root = join(import.meta.dirname, "..");
const reportDirectory = join(root, ".openbot-build", "pdf-cmaps");
const requireFromMobile = createRequire(join(root, "apps", "mobile", "package.json"));
const pdfjsPackage = join(dirname(requireFromMobile.resolve("pdfjs-dist/package.json")), "package.json");
const installedVersion: string = JSON.parse(readFileSync(pdfjsPackage, "utf8")).version;

const SAMPLE_TEXT_HEX = "4F60597D4E16754C";

function cjkPdf(): Uint8Array {
  const content = `BT /F1 24 Tf 20 100 Td <${SAMPLE_TEXT_HEX}> Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [6 0 R] >>",
    "<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 4 >> /FontDescriptor 7 0 R >>",
    "<< /Type /FontDescriptor /FontName /STSong-Light /Flags 6 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 880 /StemV 93 >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  const rows = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${rows}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}

async function drawnGlyphs(withBundledCMaps: boolean): Promise<number> {
  const document = await getDocument({
    data: cjkPdf(),
    useSystemFonts: true,
    verbosity: 0,
    ...(withBundledCMaps ? { BinaryDataFactory: BundledPdfBinaryData } : {}),
  }).promise;
  const page = await document.getPage(1);
  const operators = await page.getOperatorList();
  let glyphs = 0;
  operators.fnArray.forEach((operator, index) => {
    if (operator === OPS.showText) glyphs += operators.argsArray[index][0].filter(Boolean).length;
  });
  await document.cleanup();
  return glyphs;
}

const withoutBundledCMaps = await drawnGlyphs(false);
const withBundledCMaps = await drawnGlyphs(true);
const report = {
  pdfjsVersion: installedVersion,
  generatedForVersion: PDFJS_CMAPS_VERSION,
  expectedGlyphs: SAMPLE_TEXT_HEX.length / 4,
  withoutBundledCMaps,
  withBundledCMaps,
  passed:
    installedVersion === PDFJS_CMAPS_VERSION &&
    withoutBundledCMaps === 0 &&
    withBundledCMaps === SAMPLE_TEXT_HEX.length / 4,
};
mkdirSync(reportDirectory, { recursive: true });
const reportPath = join(reportDirectory, "report.json");
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\nReport: ${reportPath}\n`);
if (!report.passed) process.exit(1);
