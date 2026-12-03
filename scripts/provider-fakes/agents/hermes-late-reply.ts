import type { SessionUpdate } from "@agentclientprotocol/sdk";
import { type AcpPeer, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "fake/model";
const AGENT_NAME = process.env.FAKE_AGENT_NAME ?? "hermes-agent";
let sessions = 0;
let prompts = 0;

function chunk(messageId: string, text: string): SessionUpdate {
  return { sessionUpdate: "agent_message_chunk", messageId, content: { type: "text", text } };
}

function delegate(peer: AcpPeer, sessionId: string | undefined, turn: number): string {
  const toolCallId = `call_delegate_${turn}`;
  peer.update(sessionId, {
    sessionUpdate: "tool_call",
    toolCallId,
    title: "delegate_task: Count the files",
    kind: "other",
    status: "pending",
    rawInput: { goal: "Count the files" },
  });
  peer.update(sessionId, {
    sessionUpdate: "tool_call_update",
    toolCallId,
    status: "completed",
    rawOutput: { status: "dispatched" },
  });
  const messageId = `msg_started_${turn}`;
  peer.update(sessionId, chunk(messageId, "I started a subagent."));
  return messageId;
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentCapabilities: { loadSession: true, sessionCapabilities: { list: {} } },
      agentInfo: { name: AGENT_NAME, version: "0.23.5" },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, {
      sessionId: `ses_${process.pid}_${sessions}`,
      models: { availableModels: [{ modelId: MODEL, name: "Fake" }], currentModelId: MODEL },
    });
  },
  "session/list": (request, peer) => peer.reply(request, { sessions: [] }),
  "session/prompt": (request, peer) => {
    prompts += 1;
    const turn = prompts;
    const sessionId = request.params.sessionId;
    const prompt = request.params.prompt?.map((part) => part.text ?? "").join("") ?? "";
    const delegated = prompt.includes("delegate");
    const lastMessageId = delegated ? delegate(peer, sessionId, turn) : `msg_pong_${turn}`;
    if (!delegated) peer.update(sessionId, chunk(lastMessageId, "pong"));
    peer.reply(request, { stopReason: "end_turn" });
    setTimeout(() => peer.update(sessionId, chunk(lastMessageId, " TRAILING")), 300);
    const late = delegated ? ["SUBAGENT RESULT:", " 42 files."] : ["STRAY"];
    setTimeout(() => peer.update(sessionId, chunk(`msg_late_${turn}`, late[0] ?? "")), 1_000);
    setTimeout(() => {
      for (const text of late.slice(1)) peer.update(sessionId, chunk(`msg_late_${turn}`, text));
      logEntry({ event: "late-sent", turn });
    }, 1_300);
  },
});
