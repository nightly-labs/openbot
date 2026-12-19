import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import { createOpenBotLogger } from "@openbot/logging";
import type { Token } from "marked";
import {
  parseChatMarkdownDocument,
  walkChatMarkdown,
} from "../apps/mobile/src/features/chat/model/chat-markdown-parser";
import { liveActivityMarkdown } from "../packages/team-client/src/live-activity-text";

const OUT = resolve(import.meta.dirname, "../.openbot-build/chat-math-shell-variables-e2e");
const logger = createOpenBotLogger("chat-math-shell-variables-e2e");

interface Case {
  name: string;
  input: string;
  math: string[];
  textKept: boolean;
}

const CASES: Case[] = [
  {
    name: "powershell-format-arguments",
    input: "Run 'Value={0} Other={1}' -f $w.First,$w.Second in PowerShell.",
    math: [],
    textKept: true,
  },
  { name: "shell-path-variables", input: "Use $HOME/$USER or $PATH:$HOME here.", math: [], textKept: true },
  { name: "quoted-shell-variables", input: 'Copy "$SRC" to "$DST" now.', math: [], textKept: true },
  { name: "subexpressions", input: "Print $(Get-Date) and $(whoami) now.", math: [], textKept: true },
  { name: "prices", input: "It costs $5 and $6 now.", math: [], textKept: true },
  { name: "formula-then-letters", input: "Take the $n$th term.", math: [], textKept: true },
  { name: "escaped-dollar", input: "An escaped \\$x$ dollar.", math: [], textKept: false },
  { name: "formula", input: "Energy is $E=mc^2$ here.", math: ["E=mc^2"], textKept: false },
  { name: "formula-then-comma", input: "Take $x$, then $y$.", math: ["x", "y"], textKept: false },
  { name: "formula-then-hyphen", input: "Read the $x$-axis.", math: ["x"], textKept: false },
  { name: "formula-then-cjk", input: "因此$x^2$是正数", math: ["x^2"], textKept: false },
  { name: "escaped-dollar-in-formula", input: "Escaped $a\\$b$ dollar.", math: ["a\\$b"], textKept: false },
  { name: "display-math", input: "Inline $$x^2$$ display.", math: ["x^2"], textKept: false },
];

interface CaseResult {
  name: string;
  math: string[];
  preview: string;
  liveActivity: string;
  passed: boolean;
}

function inlineMath(input: string): string[] {
  const math: string[] = [];
  walkChatMarkdown([...parseChatMarkdownDocument(input)], (token: Token) => {
    if (token.type === "inlineMath" && typeof token.text === "string") math.push(token.text);
  });
  return math;
}

function runCase(test: Case): CaseResult {
  const math = inlineMath(test.input);
  const preview = markdownPreviewText(test.input);
  const liveActivity = liveActivityMarkdown(test.input, 500);
  const sameMath = JSON.stringify(math) === JSON.stringify(test.math);
  const keptText = !test.textKept || (preview === test.input && liveActivity === test.input);
  return { name: test.name, math, preview, liveActivity, passed: sameMath && keptText };
}

const results = CASES.map(runCase);
const passed = results.every((result) => result.passed);
mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify({ passed, results }, null, 2)}\n`);
for (const result of results) logger.info(`${result.passed ? "PASS" : "FAIL"} ${result.name}`);
logger.info(`chat-math-shell-variables-e2e: ${passed ? "passed" : "failed"} (${resolve(OUT, "report.json")})`);
process.exit(passed ? 0 : 1);
