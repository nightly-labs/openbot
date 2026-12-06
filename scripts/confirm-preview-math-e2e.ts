import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Token } from "marked";
import {
  parseChatMarkdownDocument,
  parseFinishedChatMarkdown,
  parseInlineChatMarkdown,
  walkChatMarkdown,
} from "../apps/mobile/src/features/chat/model/chat-markdown-parser";
import { markdownPreviewSeries } from "../apps/mobile/src/features/chat/model/markdown-preview-parts";

const OUT = resolve(import.meta.dirname, "../.openbot-build/confirm-preview-math-e2e");

const SHELL_PREVIEW = [
  "Change to `scripts/sign-in.sh`:",
  "",
  `rm -f "\${PENDING_AUTH_FILE:?use this task's pending state}"`,
  'cp "$SRC" "$DST"',
  `echo "$A" "\${B}"`,
  "",
  "**Approve** to apply it.",
].join("\n");

const FORMULA = "Energy is $E=mc^2$.\n\n$$\na^2+b^2=c^2\n$$\n\n```math\nx^2\n```";

function tokenTypes(tokens: Token[]): string[] {
  const types: string[] = [];
  walkChatMarkdown(tokens, (token) => {
    types.push(token.type);
  });
  return types;
}

function mathTokens(tokens: Token[]): string[] {
  const found: string[] = [];
  walkChatMarkdown(tokens, (token) => {
    if (token.type === "inlineMath" || token.type === "blockMath") found.push(token.raw);
  });
  return found;
}

function textOf(tokens: Token[]): string {
  const parts: string[] = [];
  walkChatMarkdown(tokens, (token) => {
    if (token.type === "text" && !("tokens" in token && token.tokens?.length)) parts.push(token.raw);
  });
  return parts.join("");
}

const chatTokens = parseFinishedChatMarkdown(SHELL_PREVIEW);
const previewTokens = parseFinishedChatMarkdown(SHELL_PREVIEW, false);
const previewDocument = parseChatMarkdownDocument(SHELL_PREVIEW, false);
const previewInline = parseInlineChatMarkdown(SHELL_PREVIEW, false);
const previewParts = markdownPreviewSeries(SHELL_PREVIEW, 0, {}, false);
const formulaInChat = parseFinishedChatMarkdown(FORMULA);
const formulaInPreview = parseFinishedChatMarkdown(FORMULA, false);

const report = {
  chat: { math: mathTokens(chatTokens) },
  preview: {
    math: mathTokens(previewTokens),
    documentMath: mathTokens(previewDocument),
    inlineMath: mathTokens(previewInline),
    partsMath: previewParts.parts.flatMap((part) =>
      "source" in part ? mathTokens(parseChatMarkdownDocument(part.source, false)) : [],
    ),
    text: textOf(previewTokens),
    types: [...new Set(tokenTypes(previewTokens))],
  },
  formula: { chat: mathTokens(formulaInChat), preview: mathTokens(formulaInPreview) },
};

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);

assert.ok(report.chat.math.length > 0, "Chat messages no longer read the shell dollar pairs as math.");
assert.deepEqual(report.preview.math, [], "The confirm preview still reads shell text as math.");
assert.deepEqual(report.preview.documentMath, [], "The confirm preview document still reads shell text as math.");
assert.deepEqual(report.preview.inlineMath, [], "The inline confirm preview still reads shell text as math.");
assert.deepEqual(report.preview.partsMath, [], "Show all still reads shell text as math.");
assert.ok(report.preview.text.includes(`\${PENDING_AUTH_FILE:?use this task's pending state}`));
assert.ok(report.preview.text.includes('cp "$SRC" "$DST"'));
assert.ok(report.preview.types.includes("strong"), "The confirm preview lost its Markdown formatting.");
assert.ok(report.preview.types.includes("codespan"), "The confirm preview lost its code spans.");
assert.equal(report.formula.chat.length, 2, "Chat messages no longer show formulas.");
assert.deepEqual(report.formula.preview, [], "The confirm preview still typesets formulas.");

process.stdout.write(`Confirm preview math E2E passed. Report: ${resolve(OUT, "report.json")}\n`);
