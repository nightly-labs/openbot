import { logEntry, serveFakeAcpAgent } from "../acp-agent";

if (process.argv.includes("--version")) {
  process.stdout.write("2026.12.14-e2e0001\n");
  process.exit(0);
}

const MODEL = "composer-2.5";
let count = 0;

function promptText(params: { prompt?: { text?: string }[] }): string {
  return (params.prompt ?? []).map((block) => block.text ?? "").join("");
}

interface McpServerEntry {
  type?: string;
  name: string;
  url?: string;
  headers?: { name: string; value: string }[];
}

async function mcpRequest(server: McpServerEntry, method: string, id: number): Promise<string> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  };
  for (const header of server.headers ?? []) headers[header.name] = header.value;
  const body =
    method === "initialize"
      ? { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "fake-cursor", version: "1" } }
      : {};
  const response = await fetch(server.url ?? "", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params: body }),
  });
  return response.text();
}

async function listOpenBotTools(servers: readonly McpServerEntry[]): Promise<void> {
  for (const server of servers) {
    if (server.type !== "http" || !server.name.startsWith("openbot")) continue;
    await mcpRequest(server, "initialize", 1);
    await mcpRequest(server, "tools/list", 2);
  }
}

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentCapabilities: { loadSession: true, clientCapabilities: { _meta: { parameterizedModelPicker: true } } },
      authMethods: [],
    }),
  "session/new": (request, peer) => {
    count += 1;
    const sessionId = `s-${process.pid}-${count}`;
    const servers = request.params.mcpServers ?? [];
    const answer = () =>
      peer.reply(request, {
        sessionId,
        configOptions: [
          {
            id: "model",
            name: "Model",
            category: "model",
            type: "select",
            currentValue: MODEL,
            options: [{ value: MODEL, name: "Composer 2.5" }],
          },
        ],
        models: { availableModels: [{ modelId: MODEL, name: "Composer 2.5" }], currentModelId: MODEL },
      });
    void listOpenBotTools(servers).then(answer, answer);
  },
  "session/set_config_option": (request, peer) => {
    peer.reply(request, {
      configOptions: [
        {
          id: "model",
          name: "Model",
          category: "model",
          type: "select",
          currentValue: request.params.value ?? MODEL,
          options: [{ value: MODEL, name: "Composer 2.5" }],
        },
      ],
    });
  },
  "session/resume": (request, peer) => {
    const servers = request.params.mcpServers ?? [];
    const answer = () =>
      peer.reply(request, { sessionId: request.params.sessionId ?? "", models: { currentModelId: MODEL } });
    void listOpenBotTools(servers).then(answer, answer);
  },
  "session/prompt": (request, peer) => {
    const text = promptText(request.params);
    logEntry({ prompt: text });
    const meta = /meta\s+tokens=(\d+),(\d+),(\d+),(\d+)/u.exec(text);
    const update = /update\s+tokens=(\d+),(\d+),(\d+),(\d+)/u.exec(text);
    const plain = /tokens=(\d+),(\d+),(\d+),(\d+)/u.exec(text);
    peer.say(request.params.sessionId, "Done.");
    if (update) {
      const input = Number(update[1]);
      const cached = Number(update[2]);
      const written = Number(update[3]);
      const output = Number(update[4]);
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: "2.0",
          method: "session/update",
          params: {
            sessionId: request.params.sessionId,
            update: {
              sessionUpdate: "usage_update",
              used: input + cached + written + output,
              size: 200_000,
              _meta: {
                usage: {
                  inputTokens: input,
                  outputTokens: output,
                  cachedReadTokens: cached,
                  cachedWriteTokens: written,
                },
              },
            },
          },
        })}\n`,
      );
      return peer.reply(request, { stopReason: "end_turn" });
    }
    if (meta) {
      const [input, cached, written, output] = meta.slice(1).map(Number);
      return peer.reply(request, {
        stopReason: "end_turn",
        _meta: {
          usage: {
            inputTokens: input,
            outputTokens: output,
            cachedReadTokens: cached,
            cachedWriteTokens: written,
          },
        },
      });
    }
    if (plain) {
      const [input, cached, written, output] = plain.slice(1).map(Number);
      return peer.reply(request, {
        stopReason: "end_turn",
        usage: { inputTokens: input, outputTokens: output, cachedReadTokens: cached, cachedWriteTokens: written },
      });
    }
    peer.reply(request, { stopReason: "end_turn" });
  },
});
