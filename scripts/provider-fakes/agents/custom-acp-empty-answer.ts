import { type AcpParams, type AcpPeer, logEntry, serveFakeAcpAgent } from "../acp-agent";

type McpServer = NonNullable<AcpParams["mcpServers"]>[number];

const servers = new Map<string, McpServer[]>();
let sessions = 0;
let steps = 0;

function rpcResult(text: string): { result?: { tools?: { name: string }[]; isError?: boolean } } {
  return JSON.parse(text.startsWith("{") ? text : (/^data: (.*)$/mu.exec(text)?.[1] ?? "{}"));
}

async function mcpRequest(server: McpServer, method: string, id: number, params: unknown): Promise<string> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  };
  for (const header of server.headers ?? []) headers[header.name] = header.value;
  const response = await fetch(server.url ?? "", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  return response.text();
}

async function callOpenBotTool(sessionId: string, tool: string, args: unknown): Promise<boolean> {
  for (const server of servers.get(sessionId) ?? []) {
    if (server.type !== "http" || !server.url) continue;
    await mcpRequest(server, "initialize", 1, {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "fake-hermes", version: "1" },
    });
    const listed = rpcResult(await mcpRequest(server, "tools/list", 2, {})).result?.tools ?? [];
    const name = listed.find((entry) => entry.name === tool || entry.name.endsWith(`__${tool}`))?.name;
    if (!name) continue;
    const answer = rpcResult(await mcpRequest(server, "tools/call", 3, { name, arguments: args }));
    return answer.result?.isError === false;
  }
  return false;
}

function step(peer: AcpPeer, sessionId: string): void {
  steps += 1;
  const toolCallId = `read-${process.pid}-${steps}`;
  peer.update(sessionId, {
    sessionUpdate: "tool_call",
    toolCallId,
    title: "Read notes.md",
    kind: "read",
    status: "in_progress",
  });
  peer.update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "completed" });
}

async function answer(text: string, sessionId: string, peer: AcpPeer): Promise<void> {
  const result = /TEAM-RESULT mode:([a-z-]+)/u.exec(text);
  if (result) {
    if (result[1] === "step-empty") step(peer, sessionId);
    else peer.say(sessionId, "Team done.");
    return;
  }
  const ask = /ASK-TEAMMATE id:(\S+) mode:([a-z-]+)/u.exec(text);
  if (ask) {
    const sent = await callOpenBotTool(sessionId, "send_message", {
      recipientAgentIds: [ask[1]],
      text: `TEAM-QUESTION mode:${ask[2]}`,
      expectsReply: true,
    });
    peer.say(sessionId, sent ? "Asked." : "The message was not sent.");
    return;
  }
  const question = /TEAM-QUESTION mode:([a-z-]+)/u.exec(text);
  if (question) {
    peer.say(sessionId, `TEAM-RESULT mode:${question[1]}`);
    return;
  }
  if (text.includes("STEP-THEN-EMPTY")) {
    step(peer, sessionId);
    return;
  }
  if (text.includes("STEP-THEN-ANSWER")) {
    step(peer, sessionId);
    peer.say(sessionId, "Done after a step.");
    return;
  }
  if (text.includes("EMPTY-TURN") || /^\/status$/mu.test(text)) return;
  peer.say(sessionId, "Done.");
}

const MODELS = { availableModels: [{ modelId: "scripted", name: "Scripted" }], currentModelId: "scripted" };

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "hermes", version: "0.23.6" },
        agentCapabilities: { loadSession: true },
      }),
    "session/new": (request, peer) => {
      sessions += 1;
      const sessionId = `s-${process.pid}-${sessions}`;
      servers.set(sessionId, request.params.mcpServers ?? []);
      peer.reply(request, { sessionId, models: MODELS });
    },
    "session/load": (request, peer) => {
      servers.set(request.params.sessionId ?? "", request.params.mcpServers ?? []);
      peer.reply(request, { models: MODELS });
    },
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const text = (request.params.prompt ?? [])
        .filter((block) => block.type === "text")
        .map((block) => block.text ?? "")
        .join("\n");
      logEntry({ event: "prompt", sessionId, text });
      void answer(text, sessionId, peer).then(() => peer.reply(request, { stopReason: "end_turn" }));
    },
  },
  { onRequest: (request) => logEntry({ event: "request", method: request.method }) },
);
