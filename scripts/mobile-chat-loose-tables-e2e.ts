import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Token } from "marked";

const OUT = resolve(import.meta.dirname, "../.openbot-build/mobile-chat-loose-tables-e2e");
const TABLE = "| Tool | Price |\n|---|---|\n| A | $1 |\n| B | $2 |";
const indent = (text: string, prefix: string) =>
  text
    .split("\n")
    .map((line) => prefix + line)
    .join("\n");

const CASES: { name: string; body: string; expected: string }[] = [
  { name: "plain table", body: `Intro\n\n${TABLE}`, expected: "paragraph,space,table" },
  { name: "table indented 4 spaces", body: `Intro\n\n${indent(TABLE, "    ")}`, expected: "paragraph,space,table" },
  { name: "table indented with a tab", body: indent(TABLE, "\t"), expected: "table" },
  { name: "table after <br>", body: `<br>\n${TABLE}`, expected: "html,table" },
  {
    name: "table after <img>",
    body: `<img src="chart.png">\n${TABLE}\n\nDone.`,
    expected: "html,table,space,paragraph",
  },
  {
    name: "table inside <details>",
    body: `<details><summary>Prices</summary>\n${TABLE}\n</details>`,
    expected: "html,table,html",
  },
  { name: "table in a ~~~ fence stays code", body: `~~~\n${TABLE}\n~~~`, expected: "code" },
  { name: "indented code with a plain line stays code", body: indent(`${TABLE}\nnot a row`, "    "), expected: "code" },
  { name: "HTML with no table stays HTML", body: "<div>\na | b\n</div>", expected: "html" },
  {
    name: "table in a list stays in the list",
    body: `1. Item\n\n   ${TABLE.split("\n").join("\n   ")}`,
    expected: "list",
  },
];

interface CaseResult {
  name: string;
  expected: string;
  finished: string;
  streamed: string;
  strict: string;
  rawLengthKept: boolean;
  passed: boolean;
}

function types(tokens: readonly Token[]): string {
  return tokens.map((token) => token.type).join(",");
}

function rawLength(tokens: readonly Token[]): number {
  return tokens.reduce((length, token) => length + token.raw.length, 0);
}

async function run(): Promise<void> {
  const { parseFinishedChatMarkdown, parseStreamingChatMarkdown } = await import(
    "../apps/mobile/src/features/chat/model/chat-markdown-parser"
  );
  const { withLooseTables } = await import("../apps/mobile/src/features/chat/model/chat-loose-tables");
  const results: CaseResult[] = CASES.map(({ name, body, expected }) => {
    const strictTokens = parseFinishedChatMarkdown(body);
    const finished = withLooseTables(strictTokens);
    for (let end = 1; end < body.length; end += 7) parseStreamingChatMarkdown(body.slice(0, end));
    const streamed = withLooseTables(parseStreamingChatMarkdown(body));
    const rawLengthKept = rawLength(finished) === body.length && rawLength(streamed) === body.length;
    const result = {
      name,
      expected,
      finished: types(finished),
      streamed: types(streamed),
      strict: types(strictTokens),
      rawLengthKept,
      passed: false,
    };
    result.passed = result.finished === expected && result.streamed === expected && rawLengthKept;
    return result;
  });
  const plain = parseFinishedChatMarkdown(`Intro\n\n${TABLE}`);
  const sameArray = withLooseTables(plain) === plain;
  const recovered = parseFinishedChatMarkdown(`<br>\n${TABLE}`);
  const firstRender = withLooseTables(recovered)[1];
  const secondRender = withLooseTables(recovered)[1];
  const stableTokens = firstRender !== undefined && firstRender === secondRender;
  const passed = results.every((result) => result.passed) && sameArray && stableTokens;
  for (const result of results)
    process.stdout.write(`${result.passed ? "PASS" : "FAIL"} ${result.name}: ${result.finished}\n`);
  process.stdout.write(`${sameArray ? "PASS" : "FAIL"} a reply with no loose table keeps its token list\n`);
  process.stdout.write(`${stableTokens ? "PASS" : "FAIL"} a recovered table keeps one token object across renders\n`);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ passed, sameArray, stableTokens, results }, null, 2)}\n`);
  process.stdout.write(`${passed ? "PASSED" : "FAILED"}: ${join(OUT, "report.json")}\n`);
  if (!passed) process.exitCode = 1;
}

await run();
