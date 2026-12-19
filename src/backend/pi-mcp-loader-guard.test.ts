import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Effect } from "effect";
import { afterEach, describe, expect, it } from "vitest";
import type { LocalMcpSession, LocalMcpTrace } from "./local-mcp-bridge";
import type { ClaudeMcpServer } from "./mcp-provider-shapes";
import { OPENBOT_DYNAMIC_TOOLS } from "./openbot-tools";
import { createPiMcpExtension } from "./pi-mcp";
import { piMcpServerName } from "./pi-mcp-names";

const MCP_SLOT = Symbol.for("openbot.pi.mcpServers");
const BRIDGE_NAME = `mcp__${piMcpServerName("local", OPENBOT_DYNAMIC_TOOLS.name)}__tool_search`;
const LOADER_DESCRIPTION_START = "Load external MCP tools. Call exactly tool_search";
const CATALOG_PREFIX = "OpenBot and browser catalog only. For external servers use bare tool_search. ";

interface ProviderPayload {
  tool_choice?: string;
  tools?: unknown[];
  input?: unknown[];
}

type GuardHandler = (event: { payload: ProviderPayload }) => ProviderPayload | undefined;

interface ChatTool {
  type: "function";
  function: { name: string; description?: string };
}

interface ResponsesTool {
  type: "function";
  name: string;
  description?: string;
  parameters?: unknown;
}

interface BuiltinLoader {
  name: string;
  label: string;
  description: string;
  parameters: unknown;
  sourceInfo: { path: string };
}

function emptyLocal(): LocalMcpSession {
  const trace: LocalMcpTrace = {
    port: null,
    connections: 0,
    connectionsWithoutRequest: 0,
    closedWithoutRequest: 0,
    refusedWithoutHeader: 0,
    refusedNotBearer: 0,
    refusedWrongToken: 0,
    servers: [],
  };
  return {
    servers: [],
    setThreadId: () => {},
    reached: () => false,
    dropped: () => false,
    listedWithin: () => false,
    calledSince: () => false,
    renew: () => [],
    trace: () => trace,
    close: () => {},
  };
}

const BUILTIN_LOADER: BuiltinLoader = {
  name: "tool_search",
  label: "Load tools",
  description: "Load deferred tools by query.",
  parameters: { type: "object", properties: { query: { type: "string" } } },
  sourceInfo: { path: "builtin:tool-search" },
};

function chatTool(entry: unknown): ChatTool {
  if (typeof entry !== "object" || entry === null || !("function" in entry))
    throw new Error("expected a chat-format tool entry");
  const fn = entry.function;
  if (typeof fn !== "object" || fn === null || !("name" in fn) || typeof fn.name !== "string")
    throw new Error("expected entry.function.name");
  const description = "description" in fn && typeof fn.description === "string" ? fn.description : undefined;
  return { type: "function", function: { name: fn.name, description } };
}

function responsesTool(entry: unknown): ResponsesTool {
  if (typeof entry !== "object" || entry === null || !("name" in entry) || typeof entry.name !== "string")
    throw new Error("expected a Responses-format tool entry");
  const description = "description" in entry && typeof entry.description === "string" ? entry.description : undefined;
  return { type: "function", name: entry.name, description };
}

async function loadGuard(options: {
  servers: Record<string, ClaudeMcpServer>;
  loader?: BuiltinLoader | null;
  activeTools?: string[];
}) {
  const directory = await mkdtemp(join(tmpdir(), "openbot-pi-loader-test-"));
  const extension = await Effect.runPromise(createPiMcpExtension(options.servers, emptyLocal(), directory));
  const source = await readFile(extension.path, "utf8");
  Reflect.deleteProperty(globalThis, MCP_SLOT);
  const previousEnv = process.env.OPENBOT_PI_MCP_SERVERS;
  process.env.OPENBOT_PI_MCP_SERVERS = extension.environment.OPENBOT_PI_MCP_SERVERS ?? "[]";
  try {
    const module: { default: (pi: unknown) => void } = await import(pathToFileURL(extension.path).href);
    let handler: GuardHandler | undefined;
    const pi = {
      registerTool: () => {},
      appendEntry: () => {},
      registerCommand: () => {},
      registerMcpServer: () => {},
      on: (event: string, callback: GuardHandler) => {
        if (event === "before_provider_request") handler = callback;
      },
      getActiveTools: () => options.activeTools ?? ["tool_search"],
      getAllTools: () => (options.loader === null ? [] : [options.loader ?? BUILTIN_LOADER]),
    };
    module.default(pi);
    if (!handler) throw new Error("the generated extension must install a before_provider_request guard");
    expect(source).toContain("OpenBot Pi MCP loader guard");
    return handler;
  } finally {
    if (previousEnv === undefined) delete process.env.OPENBOT_PI_MCP_SERVERS;
    else process.env.OPENBOT_PI_MCP_SERVERS = previousEnv;
    await rm(directory, { recursive: true, force: true });
  }
}

function chatPayload(): ProviderPayload {
  return {
    tool_choice: "auto",
    tools: [
      { type: "function", function: { name: "tool_search", description: "original search description" } },
      { type: "function", function: { name: BRIDGE_NAME, description: "deferred server search" } },
      { type: "function", function: { name: "some_other_tool", description: "unrelated" } },
    ],
  };
}

const DEFERRED_SERVERS: Record<string, ClaudeMcpServer> = {
  "ext-test": { type: "http", url: "http://127.0.0.1:9/mcp", headers: {} },
};

describe("Pi MCP loader guard", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, MCP_SLOT);
  });

  it("restores the built-in loader and disambiguates the search tools in a chat payload", async () => {
    const handler = await loadGuard({ servers: DEFERRED_SERVERS });
    const result = handler({ payload: chatPayload() });
    expect(result).toBeDefined();
    const tools = (result?.tools ?? []).map(chatTool);
    expect(tools).toHaveLength(3);
    expect(tools[0]?.function.name).toBe("tool_search");
    expect(tools[0]?.function.description?.startsWith(LOADER_DESCRIPTION_START)).toBe(true);
    const bridge = tools.find((tool) => tool.function.name === BRIDGE_NAME);
    expect(bridge?.function.description?.startsWith(CATALOG_PREFIX)).toBe(true);
    const original = tools.find((tool) => tool.function.name === "some_other_tool");
    expect(original?.function.description).toBe("unrelated");
  });

  it("appends the built-in loader when the payload has no tool_search entry", async () => {
    const handler = await loadGuard({ servers: DEFERRED_SERVERS });
    const result = handler({
      payload: {
        tool_choice: "auto",
        tools: [{ type: "function", function: { name: "some_other_tool", description: "unrelated" } }],
      },
    });
    const tools = (result?.tools ?? []).map(chatTool);
    expect(tools).toHaveLength(2);
    expect(tools[0]?.function.name).toBe("tool_search");
    expect(tools[0]?.function.description?.startsWith(LOADER_DESCRIPTION_START)).toBe(true);
  });

  it("restores the built-in loader for a Responses payload", async () => {
    const handler = await loadGuard({ servers: DEFERRED_SERVERS });
    const result = handler({
      payload: {
        tool_choice: "auto",
        input: [{ type: "message_response_format" }],
        tools: [
          { type: "function", name: "tool_search", parameters: { type: "object" }, description: "original" },
          {
            type: "function",
            name: BRIDGE_NAME,
            parameters: { type: "object" },
            description: "deferred server search",
          },
          { type: "function", name: "some_other_tool", parameters: { type: "object" } },
        ],
      },
    });
    const tools = (result?.tools ?? []).map(responsesTool);
    expect(tools).toHaveLength(3);
    expect(tools[0]?.name).toBe("tool_search");
    expect(tools[0]?.description?.startsWith(LOADER_DESCRIPTION_START)).toBe(true);
    const bridge = tools.find((tool) => tool.name === BRIDGE_NAME);
    expect(bridge?.description?.startsWith(CATALOG_PREFIX)).toBe(true);
  });

  it("leaves the payload alone when no deferred server is registered", async () => {
    const handler = await loadGuard({ servers: {} });
    const result = handler({ payload: chatPayload() });
    expect(result).toBeUndefined();
  });

  it("leaves tool_choice none alone", async () => {
    const handler = await loadGuard({ servers: DEFERRED_SERVERS });
    const result = handler({ payload: { ...chatPayload(), tool_choice: "none" } });
    expect(result).toBeUndefined();
  });

  it("leaves the payload alone when the built-in loader is not active", async () => {
    const handler = await loadGuard({ servers: DEFERRED_SERVERS, loader: null });
    const result = handler({ payload: chatPayload() });
    expect(result).toBeUndefined();
  });

  it("leaves the payload alone when tool_search is not an active tool", async () => {
    const handler = await loadGuard({ servers: DEFERRED_SERVERS, activeTools: [] });
    const result = handler({ payload: chatPayload() });
    expect(result).toBeUndefined();
  });
});
