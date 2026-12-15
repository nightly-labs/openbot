import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { connect, createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { CuaDriverActionTap } from "../src/main/cua-driver-action-tap";
import { parseAnswerLine } from "../src/main/cua-driver-structured-text";

const OUT = resolve(".openbot-build/cua-driver-unconfirmed-press-e2e");
const PRINT_PRESS = "AX action failed: AXUIElementPerformAction(AXPress) returned -25205";
const CANNOT_COMPLETE_PRESS = "AX action failed: AXUIElementPerformAction(AXPress) returned -25204";
const STALE_PRESS = "AX action failed: AXUIElementPerformAction(AXPress) returned -25202";
const UNCONFIRMED_NOTE = "may already have taken effect";

interface Case {
  name: string;
  tool: string;
  driverAnswer: DynamicRecord;
  check: (result: DynamicRecord) => void;
}

interface CaseReport {
  name: string;
  tool: string;
  driverAnswer: DynamicRecord;
  agentAnswer: DynamicRecord | null;
  passed: boolean;
  error: string | null;
}

function toolError(text: string): DynamicRecord {
  return { ok: true, result: { content: [{ type: "text", text }], isError: true } };
}

function failedRunSteps(message: string): DynamicRecord {
  return {
    ok: true,
    result: {
      content: [
        {
          type: "text",
          text: `run_steps: step 1 of 2 failed; 0 step(s) ran before it, 1 not run\n1. click ERROR (action): ${message}`,
        },
      ],
      isError: true,
      structuredContent: {
        ok: false,
        total: 2,
        executed: 1,
        failed_step: 0,
        steps: [{ index: 0, tool: "click", ok: false, message, phase: "action" }],
      },
    },
  };
}

function structuredOf(result: DynamicRecord): DynamicRecord {
  assert.ok(isDynamicRecord(result.structuredContent), "the answer has structuredContent");
  return result.structuredContent;
}

function firstText(result: DynamicRecord): string {
  const content = Array.isArray(result.content) ? result.content : [];
  const first = content.find((item) => isDynamicRecord(item) && item.type === "text");
  assert.ok(isDynamicRecord(first) && typeof first.text === "string", "the answer has text");
  return first.text;
}

function expectUnconfirmedClick(driverText: string, axError: number): (result: DynamicRecord) => void {
  return (result) => {
    assert.equal(result.isError, true, "the answer stays an error");
    const structured = structuredOf(result);
    assert.equal(structured.code, "effect_unconfirmed");
    assert.equal(structured.ax_error, axError);
    assert.ok(typeof structured.message === "string" && structured.message.startsWith(driverText));
    assert.ok(structured.message.includes(UNCONFIRMED_NOTE));
    assert.ok(firstText(result).startsWith(driverText), "the text keeps the driver error");
    assert.ok(firstText(result).includes(UNCONFIRMED_NOTE), "the text says that the press may have worked");
  };
}

function expectFailedAsBefore(driverText: string): (result: DynamicRecord) => void {
  return (result) => {
    assert.equal(result.isError, true);
    const structured = structuredOf(result);
    assert.equal(structured.code, "tool_invocation_failed");
    assert.equal(structured.message, driverText);
    assert.ok(!firstText(result).includes(UNCONFIRMED_NOTE));
  };
}

const CASES: readonly Case[] = [
  {
    name: "Print press with -25205 is unconfirmed",
    tool: "click",
    driverAnswer: toolError(PRINT_PRESS),
    check: expectUnconfirmedClick(PRINT_PRESS, -25205),
  },
  {
    name: "Press with -25204 is unconfirmed",
    tool: "click",
    driverAnswer: toolError(CANNOT_COMPLETE_PRESS),
    check: expectUnconfirmedClick(CANNOT_COMPLETE_PRESS, -25204),
  },
  {
    name: "run_steps click step with -25205 is unconfirmed",
    tool: "run_steps",
    driverAnswer: failedRunSteps(PRINT_PRESS),
    check: (result) => {
      assert.equal(result.isError, true);
      const structured = structuredOf(result);
      assert.equal(structured.code, "effect_unconfirmed");
      assert.equal(structured.ok, false);
      const [step] = Array.isArray(structured.steps) ? structured.steps : [];
      assert.ok(isDynamicRecord(step));
      assert.equal(step.code, "effect_unconfirmed");
      assert.equal(step.ax_error, -25205);
      assert.ok(typeof step.message === "string" && step.message.startsWith(PRINT_PRESS));
      assert.ok(step.message.includes(UNCONFIRMED_NOTE));
      assert.ok(firstText(result).includes(`1. click ERROR (action): ${PRINT_PRESS}. `));
      assert.ok(firstText(result).includes(UNCONFIRMED_NOTE));
    },
  },
  {
    name: "Stale element press stays a failure",
    tool: "click",
    driverAnswer: toolError(STALE_PRESS),
    check: expectFailedAsBefore(STALE_PRESS),
  },
  {
    name: "The same text from another tool stays a failure",
    tool: "get_window_state",
    driverAnswer: toolError(PRINT_PRESS),
    check: expectFailedAsBefore(PRINT_PRESS),
  },
];

function fakeDriver(path: string, answers: Map<string, DynamicRecord>): Promise<Server> {
  const server = createServer((socket) => {
    let pending = "";
    socket.on("data", (chunk) => {
      pending += chunk.toString("utf8");
      let newline = pending.indexOf("\n");
      while (newline >= 0) {
        const request = parseAnswerLine(pending.slice(0, newline));
        pending = pending.slice(newline + 1);
        const answer = typeof request?.name === "string" ? answers.get(request.name) : undefined;
        socket.write(`${JSON.stringify(answer ?? { ok: false, error: "unknown tool", exit_code: 64 })}\n`);
        newline = pending.indexOf("\n");
      }
    });
  });
  return new Promise((ready, fail) => {
    server.once("error", fail);
    server.listen(path, () => ready(server));
  });
}

function callThroughTap(path: string, tool: string): Promise<DynamicRecord> {
  return new Promise((answered, fail) => {
    const socket = connect(path);
    let pending = "";
    socket.once("error", fail);
    socket.on("data", (chunk) => {
      pending += chunk.toString("utf8");
      const newline = pending.indexOf("\n");
      if (newline < 0) return;
      socket.destroy();
      const answer = parseAnswerLine(pending.slice(0, newline));
      if (answer) answered(answer);
      else fail(new Error(`The tap sent a line that is not JSON: ${pending.slice(0, newline)}`));
    });
    socket.write(
      `${JSON.stringify({ method: "call", name: tool, args: { pid: 1, window_id: 2, element_index: 3 } })}\n`,
    );
  });
}

async function runCase(work: string, index: number, item: Case): Promise<CaseReport> {
  const driverSocket = join(work, `d${index}.sock`);
  const tapSocket = join(work, `t${index}.sock`);
  const driver = await fakeDriver(driverSocket, new Map([[item.tool, item.driverAnswer]]));
  const tap = new CuaDriverActionTap();
  const report: CaseReport = {
    name: item.name,
    tool: item.tool,
    driverAnswer: item.driverAnswer,
    agentAnswer: null,
    passed: false,
    error: null,
  };
  try {
    await Effect.runPromise(tap.listen({ upstream: driverSocket, tap: tapSocket }));
    const answer = await callThroughTap(tapSocket, item.tool);
    report.agentAnswer = answer;
    assert.equal(answer.ok, true);
    assert.ok(isDynamicRecord(answer.result), "the answer has a result");
    item.check(answer.result);
    report.passed = true;
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error);
  } finally {
    await Effect.runPromise(tap.close());
    await new Promise<void>((closed) => driver.close(() => closed()));
  }
  return report;
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const work = await mkdtemp(join(tmpdir(), "obup-"));
  const cases: CaseReport[] = [];
  try {
    for (const [index, item] of CASES.entries()) cases.push(await runCase(work, index, item));
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  const passed = cases.every((item) => item.passed);
  const reportPath = join(OUT, "report.json");
  writeFileSync(reportPath, `${JSON.stringify({ passed, cases }, null, 2)}\n`);
  for (const item of cases)
    process.stdout.write(`${item.passed ? "PASS" : "FAIL"} ${item.name}${item.error ? `: ${item.error}` : ""}\n`);
  process.stdout.write(`Report: ${reportPath}\n`);
  if (!passed) process.exit(1);
}

await main();
