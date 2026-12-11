import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  MARKDOWN_PREVIEW_SOURCE_LIMIT,
  markdownPreviewSource,
  markdownPreviewText,
} from "@openbot/contracts/markdown-preview-text";

const OUT = resolve(import.meta.dirname, "../.openbot-build/thinking-step-long-text-e2e");
const REPORTED_ROW_CHARACTERS = 655_000;
const PREVIEW_DEADLINE_MS = 2_000;

const repeated = (unit: string) => unit.repeat(Math.ceil(REPORTED_ROW_CHARACTERS / unit.length));

const longThoughts: Record<string, string> = {
  closingTagLines: `I will call the tool now.\n<tool_call>\n${repeated("</tool_call>\n")}`,
  closingTagsInline: `I will call the tool now.\n${repeated("</｜DSML｜invoke>")}`,
  chatTags: repeated("@[Research](agent:research) "),
  mathOpeners: repeated("$ x \\( "),
};

const shortThoughts = [
  "Ask @[Research](agent:research) about $x^2$ and @[chart.png](attachment:abc/chart.png).",
  "Check \\(y\\) and \\[z\\] with **bold** and `code`.",
];

interface CaseReport {
  name: string;
  sourceCharacters: number;
  previewCharacters: number;
  milliseconds: number;
  endsWithEllipsis: boolean;
}

const report: { limit: number; long: CaseReport[]; short: { text: string; preview: string }[]; passed: boolean } = {
  limit: MARKDOWN_PREVIEW_SOURCE_LIMIT,
  long: [],
  short: [],
  passed: false,
};

try {
  for (const [name, thought] of Object.entries(longThoughts)) {
    const started = performance.now();
    const source = markdownPreviewSource(thought);
    const preview = markdownPreviewText(source);
    const milliseconds = Math.round(performance.now() - started);
    const result = {
      name,
      sourceCharacters: thought.length,
      previewCharacters: preview.length,
      milliseconds,
      endsWithEllipsis: preview.endsWith("…"),
    };
    report.long.push(result);
    assert.ok(source.length <= MARKDOWN_PREVIEW_SOURCE_LIMIT + 1, `${name}: the step source is not limited`);
    assert.ok(result.endsWithEllipsis, `${name}: the cut thinking step does not end with an ellipsis`);
    assert.ok(milliseconds < PREVIEW_DEADLINE_MS, `${name}: the thinking step preview took ${milliseconds} ms`);
  }
  for (const thought of shortThoughts) {
    assert.equal(markdownPreviewSource(thought), thought, "a short thinking step changed");
    report.short.push({ text: thought, preview: markdownPreviewText(thought) });
  }
  assert.equal(report.short[0]?.preview, "Ask @Research about x^2 and chart.png.");
  assert.equal(report.short[1]?.preview, "Check y and z with bold and code.");
  report.passed = true;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
