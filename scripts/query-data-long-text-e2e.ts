import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Effect } from "effect";
import { handleDataTool } from "../src/backend/agent/data-tools";
import {
  AGENT_DATABASE_LIMITS,
  type AgentDatabaseCutCell,
  type AgentDatabaseHostMessage,
  type AgentDatabaseHostProcess,
  type AgentDatabaseValue,
} from "../src/backend/agent-data/agent-database-protocol";
import { AgentDatabaseSupervisor } from "../src/backend/agent-data/agent-database-supervisor";
import { AgentTables } from "../src/backend/agent-data/agent-tables";

const OUT = resolve(import.meta.dirname, "../.openbot-build/query-data-long-text-e2e");
const HOST = resolve(import.meta.dirname, "../src/backend/agent-data/agent-database-host.ts");
const AGENT = "writer";
const MAX_CELL = AGENT_DATABASE_LIMITS.maxCellChars;

interface ToolAnswer {
  columns: string[];
  rows: AgentDatabaseValue[][];
  truncated: boolean;
  cutCells?: AgentDatabaseCutCell[];
  note?: string;
}

interface CaseReport {
  name: string;
  rows: number;
  truncated: boolean;
  cutCells: AgentDatabaseCutCell[];
  answerBytes: number;
  note: string | null;
  rebuilt?: boolean;
}

interface Report {
  passed: boolean;
  maxCellChars: number;
  maxResultBytes: number;
  cases: CaseReport[];
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-query-data-long-text-e2e-"));
const report: Report = {
  passed: false,
  maxCellChars: MAX_CELL,
  maxResultBytes: AGENT_DATABASE_LIMITS.maxResultBytes,
  cases: [],
};
const children: ChildProcess[] = [];

function stdioHost(): AgentDatabaseHostProcess {
  const child = spawn(
    process.platform === "win32" ? "node.exe" : "node",
    ["--disable-warning=ExperimentalWarning", HOST],
    {
      stdio: ["pipe", "pipe", "inherit"],
    },
  );
  children.push(child);
  const listeners: ((message: AgentDatabaseHostMessage) => void)[] = [];
  createInterface({ input: child.stdout }).on("line", (line) => {
    const message: AgentDatabaseHostMessage = JSON.parse(line);
    for (const listener of listeners) listener(message);
  });
  return {
    send: (request) => child.stdin.write(`${JSON.stringify(request)}\n`),
    onMessage: (listener) => listeners.push(listener),
    onExit: (listener) => child.once("exit", (code) => listener(code)),
    kill: () => child.kill("SIGKILL"),
  };
}

const tables = new AgentTables({
  sharedRoot: root,
  supervisor: new AgentDatabaseSupervisor({ spawnHost: stdioHost }),
});

async function tool(name: string, sql: string, params: (string | number)[] = []): Promise<string> {
  const response = await Effect.runPromise(handleDataTool(name, { sql, params }, AGENT, tables));
  assert.ok(response, `${name} was not handled`);
  const text = response.contentItems[0]?.text ?? "";
  assert.ok(response.success, `${name} failed: ${text}`);
  return text;
}

async function query(name: string, sql: string, params: (string | number)[] = []): Promise<ToolAnswer> {
  const text = await tool("query_data", sql, params);
  const answer: ToolAnswer = JSON.parse(text);
  report.cases.push({
    name,
    rows: answer.rows.length,
    truncated: answer.truncated,
    cutCells: answer.cutCells ?? [],
    answerBytes: Buffer.byteLength(text),
    note: answer.note ?? null,
  });
  return answer;
}

async function readInParts(id: number, firstPart: string, length: number): Promise<string> {
  let text = firstPart;
  for (let start = MAX_CELL + 1; start <= length; start += MAX_CELL) {
    const part = await query(`part ${id} from ${start}`, "SELECT substr(body, ?, ?) AS part FROM docs WHERE id = ?", [
      start,
      MAX_CELL,
      id,
    ]);
    const value = part.rows[0]?.[0];
    assert.equal(typeof value, "string");
    text += String(value);
  }
  return text;
}

function lastCase(): CaseReport {
  const last = report.cases.at(-1);
  assert.ok(last);
  return last;
}

try {
  await mkdir(OUT, { recursive: true });

  const issue = await query(
    "issue reproduction",
    "SELECT length(replace(hex(zeroblob(1200)),'0','A')) AS expected_chars, replace(hex(zeroblob(1200)),'0','A') AS payload LIMIT 1",
  );
  assert.equal(issue.rows[0]?.[0], 2400);
  assert.equal(String(issue.rows[0]?.[1]).length, 2400, "the 2,400-character value was cut");
  assert.equal(issue.truncated, false);
  assert.equal(issue.cutCells, undefined);
  assert.equal(issue.note, undefined);

  await tool("execute_data", "CREATE TABLE docs (id INTEGER PRIMARY KEY, body TEXT NOT NULL)");
  const short = "A short note.";
  const ascii = Array.from({ length: 100_000 }, (_, index) => String.fromCharCode(97 + (index % 26))).join("");
  const emoji = `x${"😀é".repeat(16_500)}`;
  await tool("execute_data", "INSERT INTO docs (id, body) VALUES (1, ?), (2, ?), (3, ?)", [short, ascii, emoji]);

  const shortAnswer = await query("short value", "SELECT body FROM docs WHERE id = 1");
  assert.equal(shortAnswer.rows[0]?.[0], short);
  assert.equal(shortAnswer.truncated, false);

  for (const [id, original] of [
    [2, ascii],
    [3, emoji],
  ] as const) {
    const answer = await query(`cut value ${id}`, "SELECT id, body FROM docs WHERE id = ?", [id]);
    const fullLength = [...original].length;
    assert.equal(answer.truncated, true, "a cut value did not set truncated");
    assert.deepEqual(answer.cutCells, [{ row: 0, column: "body", length: fullLength }]);
    assert.match(answer.note ?? "", /substr\(<column>, <start>, 32000\)/);
    assert.match(answer.note ?? "", /start 32001, then 64001, and so on, until you have the full length/);
    assert.match(answer.note ?? "", /Never write a cut value back/);
    const cell = String(answer.rows[0]?.[1]);
    assert.ok(cell.endsWith("…"));
    const kept = cell.slice(0, -1);
    assert.equal([...kept].length, MAX_CELL, "the cut did not keep exactly the cell limit in characters");
    assert.ok(!/[\uD800-\uDBFF]$/.test(kept), "the cut split a surrogate pair");
    const rebuilt = await readInParts(id, kept, fullLength);
    assert.equal(rebuilt, original, `value ${id} could not be read back in full with substr`);
    const cutCase = report.cases.find((entry) => entry.name === `cut value ${id}`);
    if (cutCase) cutCase.rebuilt = true;
  }

  await tool(
    "execute_data",
    "INSERT INTO docs (id, body) SELECT 100 + value, replace(hex(zeroblob(15000)), '0', 'B') FROM json_each('[1,2,3,4,5,6,7,8,9,10]')",
  );
  const sized = await query("size limit", "SELECT body FROM docs WHERE id > 100 ORDER BY id");
  assert.ok(sized.rows.length > 0 && sized.rows.length < 10, "the size limit did not stop the rows");
  assert.equal(sized.truncated, true);
  assert.equal(sized.cutCells, undefined);
  assert.match(sized.note ?? "", new RegExp(`stops after ${sized.rows.length} rows because one answer holds at most`));
  assert.ok(lastCase().answerBytes <= AGENT_DATABASE_LIMITS.maxResultBytes + 2_000, "the answer passed the size limit");

  const wide = await query(
    "first row larger than the size limit",
    "SELECT body AS a, body AS b, body AS c, body AS d, body AS e, body AS f, body AS g, body AS h, body AS i FROM docs WHERE id = 2",
  );
  assert.equal(wide.rows.length, 0, "a row larger than the size limit was sent");
  assert.match(wide.note ?? "", /stops after 0 rows/);

  const counted = await query(
    "row limit",
    "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n LIMIT 600) SELECT x FROM n",
  );
  assert.equal(counted.rows.length, AGENT_DATABASE_LIMITS.maxRows);
  assert.match(counted.note ?? "", /stops at the first 500 rows/);

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  tables.dispose();
  for (const child of children) child.kill("SIGKILL");
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(
    `${JSON.stringify({ ...report, cases: report.cases.map(({ note, ...entry }) => ({ ...entry, note: note?.slice(0, 80) ?? null })) }, null, 2)}\n`,
  );
}
