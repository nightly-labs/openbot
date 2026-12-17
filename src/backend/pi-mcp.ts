import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COMPUTER_USE_MCP_SERVER_NAME } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { LocalMcpSession } from "./local-mcp-bridge";
import type { ClaudeMcpServer } from "./mcp-provider-shapes";
import { isInheritedProfileValue } from "./mcp-redaction";
import { type StdioMcpRelay, startStdioMcpRelay } from "./mcp-stdio-relay";
import { OPENBOT_DYNAMIC_TOOLS } from "./openbot-tools";
import { COMPUTER_USE_GUIDE_URI, piMcpServerName } from "./pi-mcp-names";
import { providerCall } from "./provider-client-effects";

export const PI_PREPARED_COMPACTION_COMMAND = "openbot-prepared-compaction";

const EXTENSION = String.raw`export default function (pi) {
  pi.on("tool_result", (event) => {
    if (event.toolName !== "tool_search" || event.isError) return undefined;
    return { content: [...event.content, { type: "text", text: ${JSON.stringify(piToolSearchNote())} }] };
  });
  pi.on("tool_call", (event) => {
    const path = event.toolName === "read" && typeof event.input?.path === "string" ? event.input.path : "";
    if (!/^@?skill:\/\//iu.test(path)) return undefined;
    return { block: true, reason: path.replace(/^@/u, "") + ${JSON.stringify(piSkillReadNote())} };
  });
  const slot = Symbol.for("openbot.pi.mcpServers");
  globalThis[slot] ??= JSON.parse(process.env.OPENBOT_PI_MCP_SERVERS || "[]");
  delete process.env.OPENBOT_PI_MCP_SERVERS;
  for (const server of globalThis[slot]) { pi.registerMcpServer(server.name, server.config); }
  // OpenBot Pi MCP loader guard
  pi.on("before_provider_request", ({ payload }) => {
    const tools = payload?.tools;
    if (!Array.isArray(tools) || !tools.length || payload.tool_choice === "none" ||
        !globalThis[slot]?.some(s => s.config?.exposure === "deferred") ||
        !pi.getActiveTools().includes("tool_search")) return;
    const loader = pi.getAllTools().find(t => t.name === "tool_search" &&
      t.sourceInfo?.path === "builtin:tool-search");
    if (!loader?.parameters) return;
    const chat = tools.some(t => t?.type === "function" && t.function?.name);
    if (!chat && !(Array.isArray(payload.input) &&
      tools.some(t => t?.type === "function" && t.name && t.parameters))) return;
    const description = "Load external MCP tools. Call exactly tool_search with a query such as upwork. Use native tool calls only. Never print XML or prefix this loader with a server name. Call only returned names after loading.";
    const bridge = ${JSON.stringify(`mcp__${piMcpServerName("local", OPENBOT_DYNAMIC_TOOLS.name)}__tool_search`)};
    const nameOf = t => t?.function?.name ?? t?.name;
    const next = tools.map(t => {
      const name = nameOf(t);
      if (name !== "tool_search" && name !== bridge) return t;
      const text = name === bridge ? "OpenBot and browser catalog only. For external servers use bare tool_search. " + ((t.function ?? t).description ?? "") : description;
      return t.function ? { ...t, function: { ...t.function, description: text } } : { ...t, description: text };
    });
    const i = next.findIndex(t => nameOf(t) === "tool_search");
    if (i < 0) {
      const spec = { name: loader.name, description, parameters: loader.parameters };
      next.unshift(chat ? { type: "function", function: spec } : { type: "function", ...spec });
    } else next.unshift(...next.splice(i, 1));
    return { ...payload, tools: next };
  });
  const workspace = Symbol.for("openbot.pi.workspace");
  pi.on("project_trust", (event) => {
    globalThis[workspace] ??= event.cwd;
    return { trusted: event.cwd === globalThis[workspace] ? "yes" : "undecided" };
  });
  const piDocs = (message) =>
    message.role === "system" && message.sections?.docs?.startsWith?.("<docs>\nPi documentation (read only when ");
  pi.on("context_with_system", (event) => {
    if (!event.messages.some(piDocs)) return undefined;
    const messages = event.messages.flatMap((message, index) => {
      if (!piDocs(message)) return [message];
      const { docs, ...sections } = message.sections;
      const empty = Object.keys(sections).length === 0 && !message.content?.length && !message.toolsAdded && !message.toolsRemoved;
      return index > 0 && empty ? [] : [{ ...message, sections }];
    });
    return { messages };
  });
  let prepared;
  const forgetPrepared = () => {
    prepared = undefined;
  };
  pi.registerCommand(${JSON.stringify(PI_PREPARED_COMPACTION_COMMAND)}, {
    description: "Keep a compaction that OpenBot prepared on a copy of this session",
    handler: async (args) => {
      const encoded = args.trim();
      prepared = encoded ? JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) : undefined;
    },
  });
  pi.on("session_compact", forgetPrepared);
  pi.on("model_select", (event) => {
    if (prepared && event.model?.provider + "/" + event.model?.id !== prepared.model) forgetPrepared();
  });
  pi.on("session_shutdown", forgetPrepared);
  pi.on("session_before_compact", (event, ctx) => {
    const ready = prepared;
    if (!ready || event.customInstructions) return undefined;
    if (ctx.model?.provider + "/" + ctx.model?.id !== ready.model) return undefined;
    if (ctx.sessionManager?.getSessionFile?.() !== ready.sessionFile) return undefined;
    const entries = event.branchEntries ?? [];
    const leaf = entries.findIndex((entry) => entry.id === ready.leafId);
    const kept = entries.findIndex((entry) => entry.id === ready.firstKeptEntryId);
    if (leaf < 0 || kept < 0 || kept > leaf) return undefined;
    if (entries.slice(leaf + 1).some((entry) => entry.type === "compaction" || entry.type === "context_edit")) return undefined;
    const tokensBefore = event.preparation?.tokensBefore;
    if (!Number.isFinite(tokensBefore)) return undefined;
    const after = ready.estimatedTokensAfter + Math.max(0, tokensBefore - ready.tokensBefore);
    if (!(after < ready.limitTokens)) return undefined;
    return {
      compaction: {
        summary: ready.summary,
        firstKeptEntryId: ready.firstKeptEntryId,
        tokensBefore,
        usage: ready.usage,
        details: ready.details,
      },
    };
  });
}
`;

const PI_SEARCH_ONLY_OPENBOT_TOOLS = ["request_api_key", "suggest_marketplace_app", "show_setting"] as const;

function piToolSearchNote(): string {
  const openbot = `mcp__${piMcpServerName("local", OPENBOT_DYNAMIC_TOOLS.name)}`;
  return `This search loads only the tools of the servers in <mcp_servers>. It never finds OpenBot or browser tools: find them with ${openbot}__tool_search, and run them with ${openbot}__tool_call.`;
}

function piSkillReadNote(): string {
  return ` is an MCP resource, not a file, so read cannot open it. Load read_mcp_resource with tool_search, then call it with this uri and the server that lists it. The Computer Use guide ${COMPUTER_USE_GUIDE_URI} is on server ${piMcpServerName("external", COMPUTER_USE_MCP_SERVER_NAME)}.`;
}

const PI_MCP_ATTENTION = "MCP servers need attention:";
const PI_MCP_ATTENTION_LINE = /^\s+(\S+): (?:failed(?:: (.*))?|(needs sign-in))$/u;

export interface PiMcpStartFailure {
  name: string;
  status: "failed";
  error: string;
  failureReason?: "reauthenticationRequired";
}

export function piMcpServerKeys(servers: Readonly<Record<string, ClaudeMcpServer>>): ReadonlyMap<string, string> {
  return new Map(Object.keys(servers).map((name) => [piMcpServerName("external", name), name]));
}

export function piMcpStartFailures(message: string, keys: ReadonlyMap<string, string>): PiMcpStartFailure[] {
  if (!message.startsWith(PI_MCP_ATTENTION)) return [];
  return message.split("\n").flatMap((line): PiMcpStartFailure[] => {
    const match = PI_MCP_ATTENTION_LINE.exec(line);
    const name = match?.[1] ? keys.get(match[1]) : undefined;
    if (!match || !name) return [];
    if (match[3]) return [{ name, status: "failed", error: "", failureReason: "reauthenticationRequired" }];
    return [{ name, status: "failed", error: match[2] ?? "" }];
  });
}

export interface PiMcpExtension {
  path: string;
  environment: Record<string, string>;
  secrets: string[];
  close: () => Effect.Effect<void, import("./provider-client-effects").ProviderClientOperationError>;
}

export interface PiStdioRelayOptions {
  environment: Record<string, string>;
  cwd: string;
}

export const createPiMcpExtension = Effect.fn("PiMcp.createExtension")(function* (
  servers: Record<string, ClaudeMcpServer>,
  local: LocalMcpSession,
  directory?: string,
  relay?: PiStdioRelayOptions,
) {
  const root = directory ?? tmpdir();
  yield* providerCall(() => mkdir(root, { recursive: true, mode: 0o700 }));
  const folder = yield* providerCall(() => mkdtemp(join(root, "openbot-pi-")));
  const path = join(folder, "mcp.mjs");
  const environment: Record<string, string> = {};
  const secrets: string[] = [];
  let count = 0;
  const values = (pairs: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(pairs).map(([key, value]) => {
        if (value === "") return [key, ""];
        const variable = `OPENBOT_PI_MCP_VALUE_${count++}`;
        if (!isInheritedProfileValue(key, value)) secrets.push(value);
        environment[variable] = value;
        return [key, `\${${variable}}`];
      }),
    );
  const relays: StdioMcpRelay[] = [];
  const closeRelays = Effect.suspend(() => Effect.forEach(relays, (started) => started.close(), { discard: true }));
  const entries = yield* Effect.forEach(Object.entries(servers), ([name, server]) =>
    Effect.gen(function* () {
      if (server.type === "http")
        return {
          name: piMcpServerName("external", name),
          config: { ...server, headers: values(server.headers), exposure: "deferred", description: name },
        };
      if (!relay)
        return {
          name: piMcpServerName("external", name),
          config: { ...server, env: values(server.env), exposure: "deferred", description: name },
        };
      const started = yield* startStdioMcpRelay({
        command: server.command,
        args: server.args,
        env: { ...relay.environment, ...server.env },
        cwd: server.cwd ?? relay.cwd,
      });
      relays.push(started);
      return {
        name: piMcpServerName("external", name),
        config: {
          type: "http",
          url: started.url,
          headers: values({ Authorization: `Bearer ${started.token}` }),
          exposure: "deferred",
          description: name,
        },
      };
    }),
  ).pipe(Effect.onError(() => closeRelays.pipe(Effect.orDie)));
  const bridge = local.servers.map((server) => ({
    name: piMcpServerName("local", server.name),
    config: {
      url: server.url,
      headers: values(Object.fromEntries(server.headers.map(({ name, value }) => [name, value]))),
      exposure: "direct",
      ...(server.name === OPENBOT_DYNAMIC_TOOLS.name
        ? { toolExposure: Object.fromEntries(PI_SEARCH_ONLY_OPENBOT_TOOLS.map((tool) => [tool, "hidden"])) }
        : {}),
    },
  }));
  environment.OPENBOT_PI_MCP_SERVERS = JSON.stringify([...entries, ...bridge]);
  yield* providerCall(() => writeFile(path, EXTENSION, { mode: 0o600 })).pipe(
    Effect.onError(() =>
      Effect.andThen(
        closeRelays,
        providerCall(() => rm(folder, { recursive: true, force: true })),
      ).pipe(Effect.orDie),
    ),
  );
  return {
    path,
    environment,
    secrets,
    close: () =>
      Effect.andThen(
        closeRelays,
        providerCall(() => rm(folder, { recursive: true, force: true })),
      ),
  } satisfies PiMcpExtension;
});
