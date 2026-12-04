import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { type AcpHandler, type AcpParams, logEntry, serveFakeAcpAgent } from "../acp-agent";

type SessionServer = NonNullable<AcpParams["mcpServers"]>[number];

const SURFACE = "incident";
const CATALOG = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";
const card = (component: string) => [
  {
    version: "1.0",
    createSurface: {
      surfaceId: SURFACE,
      catalogId: CATALOG,
      dataModel: { status: "Open", severity: ["1"] },
      components: [
        { id: "root", component: "Column", children: ["title", "status", "severity", "acknowledge"] },
        { id: "title", component: "Text", text: "### Checkout API returns 502" },
        { id: "status", component, text: { "@path": "/status" } },
        {
          id: "severity",
          component: "ChoicePicker",
          label: "Severity",
          variant: "mutuallyExclusive",
          options: ["1", "2", "3"].map((value) => ({ label: `SEV ${value}`, value })),
          value: { "@path": "/severity" },
        },
        { id: "label", component: "Text", text: "Acknowledge" },
        {
          id: "acknowledge",
          component: "Button",
          variant: "primary",
          child: "label",
          action: { event: { name: "acknowledge", context: { severity: { "@path": "/severity" } } } },
        },
      ],
    },
  },
];

let server: SessionServer | undefined;
let messageId: string | undefined;

function asTransport(inner: StreamableHTTPClientTransport): Transport {
  const transport: Transport = {
    start: () => {
      inner.onclose = () => transport.onclose?.();
      inner.onerror = (error) => transport.onerror?.(error);
      inner.onmessage = (message) => transport.onmessage?.(message);
      return inner.start();
    },
    send: (message, options) => inner.send(message, options),
    close: () => inner.close(),
    setProtocolVersion: (version) => inner.setProtocolVersion(version),
  };
  return transport;
}

async function render(args: { messageId?: string | undefined; messages: object[] }): Promise<string> {
  const client = new Client({ name: "fake-a2ui", version: "1.0.0" });
  const headers = Object.fromEntries((server?.headers ?? []).map(({ name, value }) => [name, value]));
  await client.connect(
    asTransport(new StreamableHTTPClientTransport(new URL(server?.url ?? ""), { requestInit: { headers } })),
  );
  try {
    const result = await client.callTool({
      name: "tool_call",
      arguments: { name: "openbot.a2ui_render", arguments: { title: "Checkout incident", ...args } },
    });
    const text = JSON.stringify(result.content);
    logEntry({ event: "a2ui_render", text });
    return text;
  } finally {
    await client.close();
  }
}

async function answer(prompt: string): Promise<string> {
  if (!prompt.includes("acknowledge")) {
    const refused = await render({ messages: card("Image") });
    const shown = await render({ messages: card("Text") });
    messageId = /visual-reply:[0-9a-f]+/u.exec(shown)?.[0];
    return refused.includes("Image") && messageId ? "Card shown." : `Failed: ${refused} ${shown}`;
  }
  const severity = /"severity":\["(\d)"\]/u.exec(prompt)?.[1];
  await render({
    messageId,
    messages: [
      {
        version: "1.0",
        updateDataModel: { surfaceId: SURFACE, path: "/status", value: `Acknowledged, SEV ${severity}` },
      },
    ],
  });
  return "Card updated.";
}

const session: AcpHandler = (request, peer) => {
  server = request.params.mcpServers?.find(({ name, type }) => type === "http" && name === "openbot");
  logEntry({
    event: request.method,
    servers: (request.params.mcpServers ?? []).map(({ name, type }) => `${name}:${type}`),
  });
  peer.reply(request, request.method === "session/new" ? { sessionId: `a2ui-${process.pid}` } : {});
};

serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "fake-a2ui", version: "1.0.0" },
      agentCapabilities: { loadSession: true, mcpCapabilities: { http: true, sse: true } },
      authMethods: [],
    }),
  "session/new": session,
  "session/load": session,
  "session/prompt": (request, peer) => {
    const prompt = (request.params.prompt ?? []).map((block) => block.text ?? "").join(" ");
    void answer(prompt.slice(-400))
      .catch((error: unknown) => `Failed: ${String(error)}`)
      .then((text) => {
        peer.say(request.params.sessionId, text);
        peer.reply(request, { stopReason: "end_turn" });
      });
  },
});
