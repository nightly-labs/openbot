import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import type { Token } from "marked";
import {
  parseChatMarkdownDocument,
  walkChatMarkdown,
} from "../apps/mobile/src/features/chat/model/chat-markdown-parser";
import { liveActivityMarkdown } from "../packages/team-client/src/live-activity-text";

const OUT = resolve(import.meta.dirname, "../.openbot-build/chat-math-currency-e2e");

interface Case {
  name: string;
  input: string;
  math: string[];
  links: string[];
  preview: string;
  liveActivity: string;
}

const CASES: Case[] = [
  {
    name: "french-amounts-with-link",
    input:
      "Le total est de 1 287,13 $, soit une hausse de 12 % par rapport à [la source](https://example.com) et le marché vaut 7 Md$ cette année.",
    math: [],
    links: ["https://example.com"],
    preview:
      "Le total est de 1 287,13 $, soit une hausse de 12 % par rapport à la source et le marché vaut 7 Md$ cette année.",
    liveActivity:
      "Le total est de 1 287,13 $, soit une hausse de 12 % par rapport à la source et le marché vaut 7 Md$ cette année.",
  },
  {
    name: "amount-with-no-break-space-then-formulas",
    input: "Prix\u00a0: 45\u00a0$. Puis $x^2$ et $\\alpha$.",
    math: ["x^2", "\\alpha"],
    links: [],
    preview: "Prix : 45 $. Puis x^2 et \\alpha.",
    liveActivity: "Prix : 45 $. Puis x² et α.",
  },
  {
    name: "formulas-after-numbers",
    input: "On a 3 $\\times$ 4 et 100 $\\mu$m, puis 2 $x^2$.",
    math: ["\\times", "\\mu", "x^2"],
    links: [],
    preview: "On a 3 \\times 4 et 100 \\mum, puis 2 x^2.",
    liveActivity: "On a 3 × 4 et 100 μm, puis 2 x².",
  },
  {
    name: "amounts-before-number",
    input: "It costs $5 and $10.",
    math: [],
    links: [],
    preview: "It costs $5 and $10.",
    liveActivity: "It costs $5 and $10.",
  },
  {
    name: "formulas-that-start-with-symbols",
    input: "Soit $x = 13$, donc $(a+b)^2$ et $-x$ et $|x|$.",
    math: ["x = 13", "(a+b)^2", "-x", "|x|"],
    links: [],
    preview: "Soit x = 13, donc (a+b)^2 et -x et |x|.",
    liveActivity: "Soit x = 13, donc (a+b)² et -x et |x|.",
  },
  {
    name: "amount-after-bold-then-formula",
    input: "**Total :** 12 $, puis $y$.",
    math: ["y"],
    links: [],
    preview: "Total : 12 $, puis y.",
    liveActivity: "**Total :** 12 $, puis y.",
  },
  {
    name: "one-digit-amount-at-paragraph-start",
    input: "5 $, soit 7 Md$ cette année.",
    math: [],
    links: [],
    preview: "5 $, soit 7 Md$ cette année.",
    liveActivity: "5 $, soit 7 Md$ cette année.",
  },
  {
    name: "one-digit-amount-in-list-item",
    input: "- 5 $, puis 7 Md$ ici.\n- Et $x^2$.",
    math: ["x^2"],
    links: [],
    preview: "5 $, puis 7 Md$ ici. Et x^2.",
    liveActivity: "• 5 $, puis 7 Md$ ici. • Et x².",
  },
];

interface CaseResult {
  name: string;
  math: string[];
  links: string[];
  preview: string;
  liveActivity: string;
  passed: boolean;
  error: string | null;
}

function chatTokens(input: string): { math: string[]; links: string[] } {
  const math: string[] = [];
  const links: string[] = [];
  walkChatMarkdown([...parseChatMarkdownDocument(input)], (token: Token) => {
    if (token.type === "inlineMath" && typeof token.text === "string") math.push(token.text);
    if (token.type === "link") links.push(token.href);
  });
  return { math, links };
}

function runCase(test: Case): CaseResult {
  const { math, links } = chatTokens(test.input);
  const result: CaseResult = {
    name: test.name,
    math,
    links,
    preview: markdownPreviewText(test.input),
    liveActivity: liveActivityMarkdown(test.input, 400),
    passed: false,
    error: null,
  };
  try {
    assert.deepEqual(result.math, test.math, `${test.name}: formulas`);
    assert.deepEqual(result.links, test.links, `${test.name}: links`);
    assert.equal(result.preview, test.preview, `${test.name}: preview text`);
    assert.equal(result.liveActivity, test.liveActivity, `${test.name}: Live Activity text`);
    result.passed = true;
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  return result;
}

const results = CASES.map(runCase);
const passed = results.every((result) => result.passed);
mkdirSync(OUT, { recursive: true });
const reportPath = resolve(OUT, "report.json");
writeFileSync(reportPath, `${JSON.stringify({ passed, cases: results }, null, 2)}\n`);
process.stdout.write(`${passed ? "PASS" : "FAIL"} ${reportPath}\n`);
for (const result of results.filter((item) => !item.passed)) process.stderr.write(`${result.error}\n`);
if (!passed) process.exitCode = 1;
