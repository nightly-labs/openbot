import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { AgentProviderId } from "@openbot/contracts/agent-providers";
import { discoverTools } from "../src/backend/agent/tool-catalog";
import type { DynamicToolCallParams } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/tool-search-ranking-e2e");
const PROVIDERS: readonly AgentProviderId[] = ["claude", "pi"];

const SEND_TO_CHAT_APP_QUERIES = [
  "WhatsApp group PDF sending",
  "whatsapp send document",
  "send pdf to whatsapp group",
  "send file to whatsapp group",
  "send a message to whatsapp",
  "send message slack",
  "send discord message",
  "posting to telegram",
];

const KEPT_FIRST: readonly (readonly [string, string])[] = [
  ["send email", "openbot.email_send"],
  ["send feedback", "openbot.send_feedback"],
  ["send gmail draft", "openbot.send_gmail_draft"],
  ["send message to agent", "openbot.send_message"],
  ["send to channel", "openbot.send_to_channel"],
  ["attach files", "openbot.attach_files_to_response"],
  ["list places", "openbot.messaging_list_places"],
  ["post report to slack", "openbot.messaging_post"],
  ["open website", "openbot_browser.open"],
  ["take screenshot", "openbot_browser.screenshot"],
  ["create agent", "openbot.create_agent"],
  ["adding member", "openbot.channel_add_member"],
  ["react to message", "openbot.react_to_user_message"],
  ["openbot.send_message", "openbot.send_message"],
];

const KEPT_IN_RESULTS: readonly (readonly [string, string])[] = [
  ["schedule routine", "openbot.create_routine"],
  ["sending files", "openbot.attach_files_to_response"],
  ["send pdf to user", "openbot.attach_files_to_response"],
  ["send file to user", "openbot.attach_files_to_response"],
  ["post message in channel", "openbot.send_to_channel"],
  ["agent settings", "openbot.show_setting"],
  ["read discord messages", "openbot.messaging_history"],
  ["email the report", "openbot.email_send"],
  ["create a canvas", "openbot.edit_workflow"],
];

interface Report {
  checks: string[];
  results: Record<string, Record<string, string[]>>;
  passed: boolean;
  failure?: string;
}

const report: Report = { checks: [], results: {}, passed: false };
const check = (name: string, ok: boolean, detail?: unknown) => {
  assert.ok(ok, `${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  report.checks.push(name);
};

const params = (tool: string, args: unknown): DynamicToolCallParams => ({
  threadId: "thread-e2e",
  turnId: "turn-e2e",
  callId: crypto.randomUUID(),
  namespace: "openbot",
  tool,
  arguments: args,
});

function search(provider: AgentProviderId, query: string): string[] {
  const names = discoverTools(params("tool_search", { query }), provider).tools.map((tool) => tool.name);
  const results = report.results[provider] ?? {};
  results[query] = names;
  report.results[provider] = results;
  return names;
}

try {
  for (const provider of PROVIDERS) {
    for (const query of SEND_TO_CHAT_APP_QUERIES) {
      const names = search(provider, query);
      check(`${provider}: "${query}" finds openbot.messaging_post`, names.includes("openbot.messaging_post"), names);
    }
    for (const [query, first] of KEPT_FIRST) {
      const names = search(provider, query);
      check(`${provider}: "${query}" still gives ${first} first`, names[0] === first, names);
    }
    for (const [query, name] of KEPT_IN_RESULTS) {
      const names = search(provider, query);
      check(`${provider}: "${query}" still finds ${name}`, names.includes(name), names);
    }
    const described = discoverTools(params("tool_describe", { names: ["openbot.messaging_post"] }), provider);
    check(
      `${provider}: openbot.messaging_post names openbot.messaging_list_places for the place ids`,
      (described.guidance ?? []).some((text) => text.includes("messaging_list_places")),
      described.guidance,
    );
  }
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "FAILED"}: ${report.checks.length} checks; ${OUT}/report.json\n`);
  if (report.failure) process.stderr.write(`${report.failure}\n`);
  process.exitCode = report.passed ? 0 : 1;
}
