#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";

if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\n");
  process.exit(0);
}

function write(value: unknown) {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

const log = `${process.argv[1]}.queries`;

function hold(task: string) {
  appendFileSync(log, `${task}\n`);
  process.on("exit", () => appendFileSync(log, `stopped ${task}\n`));
  process.on("SIGTERM", () => process.exit(0));
}

const forecastQuery = /^(?:Paris|Berlin|Warsaw|Rome|Lisbon|London|Madrid)(?: today| tomorrow| on Friday)?$/iu;

function action(prompt: string) {
  if (prompt.includes("Prepare private notes"))
    return { summary: "The updated request was answered.", decisions: [], actions: [], questions: [] };
  const last = JSON.parse(prompt.trim().split("\n").at(-1) ?? "{}");
  if (last.query === "weather madrid") return hold("reading madrid");
  if (last.findings) return { reply: last.findings };
  const text: string = last.question?.text ?? "";
  if (/weather/iu.test(text)) {
    const forecast = /(?:in|for) (.+?)[.?!]*$/iu.exec(text)?.[1];
    if (forecast && forecastQuery.test(forecast)) return { tool: "search_web", query: `weather ${forecast}` };
  }
  if (/document about the launch/iu.test(text)) {
    hold("document");
    return;
  }
  if (/spreadsheet about the launch/iu.test(text))
    return { tool: "create_spreadsheet", name: "Launch", rows: [["Deadline"], ["Friday"]] };
  if (/document/iu.test(text)) return { tool: "create_document", name: "Notes", text: "Meeting notes." };
  if (/launch/iu.test(text)) return { reply: "The launch is on Friday." };
  return { reply: "Please repeat the question." };
}

let searching = false;
function answer(prompt: string, input: string) {
  if (
    input.includes("https://meet.google.com/abc-defg-hij") &&
    input.includes("signed-in browser") &&
    input.includes("/meet")
  )
    return "Guest call guidance received.";
  if (input.includes("What color is the test room?"))
    return input.includes("The test room is blue.") ? "The test room is blue." : "Unknown.";
  if (!searching && !prompt.includes("Return exactly one JSON object") && !prompt.includes("Prepare private notes"))
    return "Received.";
  if (!searching) return JSON.stringify(action(prompt));
  const forecast = /^weather (.+)$/iu.exec(prompt.trim())?.[1]?.toLowerCase();
  if (!forecast || !forecastQuery.test(forecast)) return "Unknown place.";
  if (/^(?:paris|rome)\b/u.test(forecast)) return hold(forecast);
  appendFileSync(log, `${forecast}\n`);
  return `Test forecast for ${forecast}.`;
}

const input = createInterface({ input: process.stdin });
input.on("line", (line) => {
  const { method, params, id } = JSON.parse(line);
  if (!method || id === undefined) return;
  const result = (value: unknown) => write({ id, result: value });
  switch (method) {
    case "account/read":
      return result({ account: { type: "chatgpt", email: "meet@example.test" } });
    case "account/rateLimits/read":
      return result({ rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null });
    case "config/read":
      return result({ config: { mcp_servers: {} }, layers: [] });
    case "model/list":
      return result({ data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] });
    case "plugin/list":
      return result({ marketplaces: [] });
    case "thread/start":
      searching = params.config?.web_search === "live";
      return result({ thread: { id: randomUUID(), turns: [] } });
    case "thread/resume":
    case "thread/read":
      return result({ thread: { id: params.threadId, turns: [] } });
    case "thread/turns/list":
    case "thread/items/list":
      return result({ data: [], nextCursor: null });
    case "turn/start": {
      const turnId = randomUUID();
      const threadId = params.threadId;
      result({ turn: { id: turnId } });
      const text = answer(params.input[0].text, JSON.stringify(params.input));
      if (!text) return;
      const item = { type: "agentMessage", id: randomUUID(), text, phase: "final_answer" };
      write({ method: "item/completed", params: { threadId, turnId, item } });
      write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
      return;
    }
    default:
      return result({});
  }
});
