import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SpreadsheetCellValue } from "@openbot/contracts/ipc";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editSpreadsheetCell, readSpreadsheetCell } from "../src/main/spreadsheet-cell-editor";

const REPORT_DIRECTORY = join(process.cwd(), ".openbot-build", "spreadsheet-cell-edit-e2e");

const NAMESPACE = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONSHIPS = "http://schemas.openxmlformats.org/package/2006/relationships";
const OFFICE_RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function budgetWorkbook(): Uint8Array {
  return zipSync({
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0"?><Relationships xmlns="${RELATIONSHIPS}"><Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0"?><workbook xmlns="${NAMESPACE}" xmlns:r="${OFFICE_RELATIONSHIPS}"><sheets><sheet name="Budget" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0"?><Relationships xmlns="${RELATIONSHIPS}"><Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OFFICE_RELATIONSHIPS}/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/styles.xml": strToU8(
      `<?xml version="1.0"?><styleSheet xmlns="${NAMESPACE}"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      `<worksheet xmlns="${NAMESPACE}"><sheetData><row r="2"><c r="A2" t="inlineStr" s="2"><is><t>Item</t></is></c><c r="B2" t="inlineStr" s="2"><is><t>Cost</t></is></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>Rent</t></is></c><c r="B3" s="1"><v>1000</v></c></row><row r="4"><c r="A4" t="inlineStr"><is><t>Food</t></is></c><c r="B4" s="1"><v>250.5</v></c></row><row r="5"><c r="A5" t="inlineStr"><is><t>Total</t></is></c><c r="B5" s="1"><f>SUM(B3:B4)</f><v>1250.5</v></c></row></sheetData></worksheet>`,
    ),
  });
}

function sheetCell(bytes: Uint8Array, reference: string): string | null {
  const sheet = strFromU8(unzipSync(bytes)["xl/worksheets/sheet1.xml"] ?? new Uint8Array());
  return sheet.match(new RegExp(`<c r="${reference}"[^>]*?(?:/>|>.*?</c>)`, "u"))?.[0] ?? null;
}

async function refusal(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function check(checks: Record<string, boolean>, name: string, passed: boolean) {
  checks[name] = passed;
  process.stdout.write(`${passed ? "ok" : "FAIL"} ${name}\n`);
}

async function main() {
  const folder = await mkdtemp(join(tmpdir(), "openbot-xlsx-edit-"));
  const checks: Record<string, boolean> = {};
  const evidence: Record<string, string | null | SpreadsheetCellValue | string[] | Record<string, string | null>> = {};
  try {
    const path = join(folder, "budget.xlsx");
    await writeFile(path, budgetWorkbook());
    await chmod(path, 0o664);

    const formula = await readSpreadsheetCell(path, "Budget", 4, 1);
    evidence.formulaRead = formula;
    check(checks, "reads the formula input of B5", formula.formula && formula.input === "=SUM(B3:B4)");

    await editSpreadsheetCell(path, "Budget", 3, 1, "300");
    const edited = new Uint8Array(await readFile(path));
    evidence.b4 = sheetCell(edited, "B4");
    evidence.b5 = sheetCell(edited, "B5");
    check(checks, "writes the new value in B4", /<v>300<\/v>/u.test(String(evidence.b4)));
    check(checks, "keeps the style of B4", /s="1"/u.test(String(evidence.b4)));
    check(checks, "recalculates the formula in B5", /<v>1300<\/v>/u.test(String(evidence.b5)));
    check(checks, "keeps the formula in B5", /<f>SUM\(B3:B4\)<\/f>/u.test(String(evidence.b5)));
    check(checks, "keeps the bold header style", /s="2"/u.test(String(sheetCell(edited, "A2"))));
    check(checks, "keeps the file mode", ((await stat(path)).mode & 0o777) === 0o664);

    await Promise.all([
      editSpreadsheetCell(path, "Budget", 2, 1, "1100"),
      editSpreadsheetCell(path, "Budget", 5, 0, "Notes"),
      editSpreadsheetCell(path, "Budget", 5, 1, "=B5*2"),
    ]);
    const concurrent = new Uint8Array(await readFile(path));
    evidence.concurrent = {
      b3: sheetCell(concurrent, "B3"),
      a6: sheetCell(concurrent, "A6"),
      b6: sheetCell(concurrent, "B6"),
    };
    check(checks, "keeps all three concurrent edits", /<v>1100<\/v>/u.test(String(sheetCell(concurrent, "B3"))));
    check(checks, "adds a text cell in a new row", /Notes/u.test(String(sheetCell(concurrent, "A6"))));
    check(
      checks,
      "adds a formula cell in a new row",
      /<f>B5\*2<\/f><v>2800<\/v>/u.test(String(sheetCell(concurrent, "B6"))),
    );

    const leftovers = (await readdir(folder)).filter((name) => name !== "budget.xlsx");
    evidence.leftovers = leftovers;
    check(checks, "leaves no temporary files", leftovers.length === 0);

    evidence.unknownSheet = await refusal(() => editSpreadsheetCell(path, "Missing", 0, 0, "x"));
    check(checks, "refuses an unknown sheet", evidence.unknownSheet !== null);

    const textPath = join(folder, "notes.csv");
    await writeFile(textPath, "a,b\n");
    evidence.notWorkbook = await refusal(() => editSpreadsheetCell(textPath, "Budget", 0, 0, "x"));
    check(checks, "refuses a file that is not .xlsx", evidence.notWorkbook !== null);
    check(checks, "keeps the refused file", (await readFile(textPath, "utf8")) === "a,b\n");

    const brokenPath = join(folder, "broken.xlsx");
    await writeFile(brokenPath, "not a workbook");
    evidence.broken = await refusal(() => editSpreadsheetCell(brokenPath, "Budget", 0, 0, "x"));
    check(checks, "refuses a damaged workbook", evidence.broken !== null);
    check(checks, "keeps the damaged file", (await readFile(brokenPath, "utf8")) === "not a workbook");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }

  const passed = Object.values(checks).every(Boolean);
  await mkdir(REPORT_DIRECTORY, { recursive: true });
  const reportPath = join(REPORT_DIRECTORY, "report.json");
  await writeFile(reportPath, `${JSON.stringify({ passed, checks, evidence }, null, 2)}\n`);
  process.stdout.write(
    `${passed ? "PASSED" : "FAILED"}: ${Object.keys(checks).length} checks. Report: ${reportPath}\n`,
  );
  if (!passed) process.exitCode = 1;
}

await main();
