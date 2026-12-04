import type { SessionUpdate } from "@agentclientprotocol/sdk";
import { serveFakeAcpAgent } from "../acp-agent";

const MODELS = { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" };
const STEPS_TITLE = "Run update_steps";

const steps = (...entries: [string, string][]) => ({
  steps: entries.map(([title, status]) => ({ title, status })),
});

const UPDATES: SessionUpdate[] = [
  {
    sessionUpdate: "tool_call",
    toolCallId: "steps-1",
    title: STEPS_TITLE,
    kind: "other",
    status: "pending",
    rawInput: steps(["Read notes", "done"], ["Write summary", "in_progress"], ["Check result", "pending"]),
  },
  { sessionUpdate: "tool_call_update", toolCallId: "steps-1", status: "completed", rawOutput: "OK" },
  { sessionUpdate: "tool_call", toolCallId: "steps-2", title: STEPS_TITLE, kind: "other", status: "in_progress" },
  {
    sessionUpdate: "tool_call_update",
    toolCallId: "steps-2",
    status: "completed",
    rawInput: steps(["Read notes", "done"], ["Write summary", "skipped"], ["Check result", "failed"]),
    rawOutput: "OK",
  },
  { sessionUpdate: "tool_call", toolCallId: "steps-3", title: STEPS_TITLE, kind: "other", status: "in_progress" },
  {
    sessionUpdate: "tool_call_update",
    toolCallId: "steps-3",
    status: "failed",
    rawInput: steps(["Rejected list", "pending"]),
  },
  {
    sessionUpdate: "tool_call",
    toolCallId: "steps-5",
    title: STEPS_TITLE,
    kind: "other",
    status: "pending",
    rawInput: steps(["Refused list", "pending"]),
  },
  { sessionUpdate: "tool_call_update", toolCallId: "steps-5", status: "failed" },
  {
    sessionUpdate: "tool_call",
    toolCallId: "steps-4",
    title: STEPS_TITLE,
    kind: "other",
    status: "completed",
    rawInput: { steps: "Malformed list" },
  },
  {
    sessionUpdate: "tool_call",
    toolCallId: "read-1",
    title: "Run read_file",
    kind: "read",
    status: "completed",
    rawInput: steps(["Not a plan", "pending"]),
  },
];

let sessions = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "Antigravity ACP Server", version: "1.5.24" },
      agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, { sessionId: `agy-${process.pid}-${sessions}`, models: MODELS });
  },
  "session/resume": (request, peer) => peer.reply(request, { models: MODELS }),
  "session/prompt": (request, peer) => {
    const sessionId = request.params.sessionId;
    for (const update of UPDATES) peer.update(sessionId, update);
    peer.say(sessionId, "All steps are done.");
    peer.reply(request, { stopReason: "end_turn" });
  },
});
