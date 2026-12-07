import { spawn } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { ReadBuffer, serializeMessage } from "@modelcontextprotocol/sdk/shared/stdio.js";
import {
  CallToolResultSchema,
  ErrorCode,
  isJSONRPCErrorResponse,
  isJSONRPCNotification,
  isJSONRPCRequest,
  isJSONRPCResultResponse,
  type JSONRPCErrorResponse,
  type JSONRPCRequest,
  type JSONRPCResultResponse,
  type RequestId,
} from "@modelcontextprotocol/sdk/types.js";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { cliSpawnTarget } from "./cli";
import {
  extractInputElicitationRequest,
  extractInputRequired,
  MAX_INPUT_REQUIRED_ROUNDS,
  MCP_ELICITATION_CLIENT_CAPABILITY,
  type McpElicitationHandler,
  type McpElicitationResponse,
  toMcpElicitationRequest,
} from "./mcp-elicitation";
import {
  boundedError,
  MCP_STDIO_PROBE_TIMEOUT_MS,
  MCP_TOOL_CALL_TIMEOUT_MS,
  type McpToolArguments,
  type McpToolCallResult,
} from "./mcp-probe";
import type { SpawnTarget } from "./process-confinement";
import { type ProcessLaunch, type StreamedProcess, stopUnspawned } from "./process-launch";
import { type ProviderClientOperationError, providerCall, providerFailure } from "./provider-client-effects";
import { endProcessGroupOnExit, PROVIDER_PROCESS_GROUP } from "./provider-process-group";
import { stopWindowsProcessTree } from "./windows-process-tree";

export interface StdioMcpLaunch {
  command: string;
  args: readonly string[];
  env: Record<string, string>;
  cwd: string;
  onStartAbandoned?: () => void;
  launchProcess?: ProcessLaunch | undefined;
  onElicitation?: McpElicitationHandler | undefined;
}

export type RelayedMcpToolOutcome = { result: McpToolCallResult } | { error: string };

export interface StdioMcpRelay {
  url: string;
  token: string;
  close: () => Effect.Effect<void, ProviderClientOperationError>;
  callTool: (
    name: string,
    args: McpToolArguments,
    elicit?: McpElicitationHandler,
  ) => Effect.Effect<RelayedMcpToolOutcome | null>;
}

type OwnAnswer = (answer: JSONRPCResultResponse | JSONRPCErrorResponse | null) => void;

type ServerAnswer = JSONRPCResultResponse | JSONRPCErrorResponse;

interface Handshake {
  request: RequestId;
  reply: RequestId;
  client: string;
  answer: ServerAnswer | null;
}

interface ServerOutput {
  transport: StreamableHTTPServerTransport | null;
  pending: Set<RequestId>;
  own: Map<RequestId, OwnAnswer>;
  elicitations: Map<RequestId, AbortController>;
  ownElicit: McpElicitationHandler | undefined;
  proxyElicitation: boolean;
  handshake: Handshake | null;
  kept: boolean;
  startSettled: boolean;
}

interface ServerProcess {
  readonly child: StreamedProcess;
  readonly forceStop: () => void;
}

interface RunningServer {
  child: StreamedProcess;
  server: ServerProcess;
  initialized: boolean;
  output: ServerOutput;
  keptUntil: ReturnType<typeof setTimeout> | null;
}

const STOP_GRACE_MS = 2_000;

const OUTPUT_DRAIN_MS = 1_000;

export const startStdioMcpRelay = Effect.fn("StdioMcpRelay.start")(function* (launch: StdioMcpLaunch) {
  const token = randomBytes(32).toString("base64url");
  const expected = Buffer.from(`Bearer ${token}`);
  const transports = new Set<StreamableHTTPServerTransport>();
  const sessions = new Map<string, StreamableHTTPServerTransport>();
  const children = new Set<ServerProcess>();
  const running: RunningServer[] = [];
  const abandoned = new WeakSet<StreamableHTTPServerTransport>();
  let starting: RunningServer | null = null;
  let closing = false;

  const authorized = (request: IncomingMessage) => {
    const header = Buffer.from(request.headers.authorization ?? "");
    return header.length === expected.length && timingSafeEqual(header, expected);
  };

  const launchServer = (transport: StreamableHTTPServerTransport) => {
    const output: ServerOutput = {
      transport,
      pending: new Set(),
      own: new Map(),
      elicitations: new Map(),
      ownElicit: undefined,
      proxyElicitation: false,
      handshake: null,
      kept: false,
      startSettled: false,
    };
    const server = startServer(launch, output);
    const { child } = server;
    const entry: RunningServer = { child, server, initialized: false, output, keptUntil: null };
    const forget = () => {
      children.delete(server);
      if (entry.keptUntil) clearTimeout(entry.keptUntil);
      if (starting === entry) starting = null;
      const index = running.indexOf(entry);
      if (index >= 0) running.splice(index, 1);
    };
    children.add(server);
    running.push(entry);
    child.once("exit", forget);
    child.once("error", forget);
    return entry;
  };

  const adoptStartingServer = (transport: StreamableHTTPServerTransport, request: JSONRPCRequest) => {
    const entry = starting;
    const handshake = entry?.output.handshake;
    if (!entry || !handshake || handshake.client !== handshakeClient(request)) return null;
    starting = null;
    if (handshake.answer && isJSONRPCErrorResponse(handshake.answer)) {
      void stopServer(entry.server);
      return null;
    }
    entry.output.transport = transport;
    handshake.reply = request.id;
    if (handshake.answer) void transport.send({ ...handshake.answer, id: request.id }).catch(() => undefined);
    else entry.output.pending.add(request.id);
    return entry;
  };

  const keepStarting = (entry: RunningServer) => {
    if (starting || !entry.output.handshake || !running.includes(entry)) return false;
    entry.output.transport = null;
    entry.output.pending.clear();
    entry.output.kept = true;
    starting = entry;
    entry.keptUntil ??= setTimeout(() => giveUpUnansweredStart(entry), MCP_STDIO_PROBE_TIMEOUT_MS);
    return true;
  };

  const giveUpUnansweredStart = (entry: RunningServer) => {
    if (closing || entry.output.handshake?.answer) return;
    if (starting === entry) starting = null;
    reportFailedStart(launch, entry.output);
    void stopServer(entry.server);
  };

  const open = () => {
    let live: RunningServer | null = null;
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomBytes(16).toString("hex"),
      onsessioninitialized: (id) => {
        sessions.set(id, transport);
      },
    });
    transports.add(transport);
    transport.onmessage = (message) => {
      const initialize = isJSONRPCRequest(message) && message.method === "initialize" ? message : null;
      if (!live && initialize) {
        live = adoptStartingServer(transport, initialize);
        if (live) return;
      }
      live ??= launchServer(transport);
      const output = live.output;
      if (isJSONRPCRequest(message)) output.pending.add(message.id);
      if (initialize && !output.handshake)
        output.handshake = {
          request: initialize.id,
          reply: initialize.id,
          client: handshakeClient(initialize),
          answer: null,
        };
      if (isJSONRPCNotification(message) && message.method === "notifications/initialized") live.initialized = true;
      let outbound = message;
      if (initialize && launch.onElicitation && !hasElicitationCapability(initialize)) {
        output.proxyElicitation = true;
        outbound = withInitializeElicitationCapability(initialize);
      }
      live.child.stdin?.write(serializeMessage(outbound));
    };
    transport.onclose = () => {
      transports.delete(transport);
      if (transport.sessionId) sessions.delete(transport.sessionId);
      if (!live || live.output.transport !== transport) return;
      if (abandoned.has(transport)) {
        if (keepStarting(live)) return;
        live.output.kept = true;
        reportFailedStart(launch, live.output);
      }
      live.output.startSettled = true;
      void stopServer(live.server);
    };
    return transport;
  };

  const handle = (request: IncomingMessage, response: ServerResponse) => {
    if (!authorized(request)) {
      response.writeHead(401).end();
      return;
    }
    const id = request.headers["mcp-session-id"];
    const existing = typeof id === "string" ? sessions.get(id) : undefined;
    if (typeof id === "string" && !existing) {
      response.writeHead(404, { "content-type": "application/json" });
      response.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Session not found" } }));
      return;
    }
    const transport = existing ?? open();
    if (!existing)
      response.once("close", () => {
        if (response.writableFinished || closing) return;
        abandoned.add(transport);
        void transport.close().catch(() => undefined);
      });
    void transport
      .handleRequest(request, response)
      .catch(() => {
        if (!response.headersSent) response.writeHead(500).end();
      })
      .finally(() => {
        if (!existing && !transport.sessionId) void transport.close();
      });
  };

  const sendOwnRpc = (
    target: RunningServer,
    params: {
      name: string;
      arguments: McpToolArguments;
      inputResponses?: Record<string, McpElicitationResponse>;
      requestState?: string;
    },
  ) =>
    Effect.callback<ServerAnswer | null>((resume, signal) => {
      if (closing || !target.initialized || target.child.stdin?.writable !== true) return resume(Effect.succeed(null));
      const id = `openbot-${randomBytes(12).toString("hex")}`;
      target.output.own.set(id, (answer) => {
        target.output.own.delete(id);
        resume(Effect.succeed(answer));
      });
      target.child.stdin.write(serializeMessage({ jsonrpc: "2.0", id, method: "tools/call", params }));
      signal.addEventListener(
        "abort",
        () => {
          if (!target.output.own.delete(id)) return;
          if (target.output.own.size === 0 && target.output.pending.size === 0) {
            for (const controller of target.output.elicitations.values()) controller.abort();
          }
          target.child.stdin?.write(
            serializeMessage({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: id } }),
          );
        },
        { once: true },
      );
    });

  const callTool = Effect.fn("StdioMcpRelay.callTool")(function* (
    name: string,
    args: McpToolArguments,
    elicit?: McpElicitationHandler,
  ): Effect.fn.Return<RelayedMcpToolOutcome | null> {
    const target = running.findLast((entry) => entry.initialized && entry.child.stdin?.writable === true);
    if (closing || !target) return null;
    if (elicit) target.output.ownElicit = elicit;
    let params: {
      name: string;
      arguments: McpToolArguments;
      inputResponses?: Record<string, McpElicitationResponse>;
      requestState?: string;
    } = { name, arguments: args };
    return yield* Effect.gen(function* () {
      for (let round = 0; ; round += 1) {
        const answer = yield* sendOwnRpc(target, params);
        if (answer === null || !isJSONRPCResultResponse(answer)) return relayedOutcome(answer);
        const required = extractInputRequired(answer.result);
        if (!required) return relayedOutcome(answer);
        const handler = elicit ?? launch.onElicitation;
        if (!handler) {
          return {
            error: "Action could not be completed. This action requires user confirmation via MCP elicitation.",
          };
        }
        if (round >= MAX_INPUT_REQUIRED_ROUNDS) {
          return {
            error: `Multi-round-trip tool call '${name}' exceeded ${MAX_INPUT_REQUIRED_ROUNDS} elicitation rounds.`,
          };
        }
        const inputResponses: Record<string, McpElicitationResponse> = {};
        for (const [key, entry] of Object.entries(required.inputRequests)) {
          const ask = extractInputElicitationRequest(entry);
          if (!ask) return { error: `Unsupported input_required request '${key}' for '${name}'.` };
          inputResponses[key] = yield* handler(ask);
        }
        params = {
          name,
          arguments: args,
          ...(Object.keys(inputResponses).length > 0 ? { inputResponses } : {}),
          ...(required.requestState !== undefined ? { requestState: required.requestState } : {}),
        };
      }
    }).pipe(
      Effect.timeoutOrElse({
        duration: MCP_TOOL_CALL_TIMEOUT_MS,
        orElse: () =>
          Effect.succeed({
            error: sourceText("error.backend.mcpServerNoAnswer", { seconds: MCP_TOOL_CALL_TIMEOUT_MS / 1000 }),
          }),
      }),
      Effect.ensuring(
        Effect.sync(() => {
          if (target.output.own.size === 0) target.output.ownElicit = undefined;
        }),
      ),
    );
  });

  const server = createServer(handle);
  yield* providerCall(
    () =>
      new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
          server.off("error", reject);
          resolve();
        });
      }),
  );
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    return yield* Effect.fail(providerFailure(new Error("The MCP server relay has no port.")));
  }
  return {
    url: `http://127.0.0.1:${address.port}/mcp`,
    token,
    close: () =>
      providerCall(async () => {
        closing = true;
        for (const entry of running) entry.output.startSettled = true;
        const closed = new Promise<void>((resolve) => server.close(() => resolve()));
        server.closeAllConnections();
        await Promise.all([...transports].map((transport) => transport.close().catch(() => undefined)));
        await Promise.all([...children].map(stopServer));
        await closed;
      }),
    callTool,
  } satisfies StdioMcpRelay;
});

function relayedOutcome(answer: JSONRPCResultResponse | JSONRPCErrorResponse | null): RelayedMcpToolOutcome {
  if (answer === null) return { error: sourceText("error.backend.mcpServerStoppedDuringCall") };
  if (!isJSONRPCResultResponse(answer)) return { error: boundedError(answer.error.message) };
  const decoded = CallToolResultSchema.safeParse(answer.result);
  return decoded.success ? { result: decoded.data } : { error: boundedError(decoded.error.message) };
}

function reportFailedStart(launch: StdioMcpLaunch, output: ServerOutput): void {
  const answer = output.handshake?.answer;
  if (!output.kept || output.startSettled || (answer && isJSONRPCResultResponse(answer))) return;
  output.startSettled = true;
  launch.onStartAbandoned?.();
}

function hasElicitationCapability(request: JSONRPCRequest): boolean {
  const caps = isDynamicRecord(request.params?.capabilities) ? request.params.capabilities : null;
  return caps !== null && "elicitation" in caps;
}

function withInitializeElicitationCapability(request: JSONRPCRequest): JSONRPCRequest {
  const params = isDynamicRecord(request.params) ? request.params : {};
  const capabilities = isDynamicRecord(params.capabilities) ? params.capabilities : {};
  return {
    ...request,
    params: {
      ...params,
      capabilities: {
        ...capabilities,
        ...MCP_ELICITATION_CLIENT_CAPABILITY,
      },
    },
  };
}

function handshakeClient(request: JSONRPCRequest): string {
  return JSON.stringify([request.params?.protocolVersion, request.params?.capabilities]);
}

function spawnServer(launch: StdioMcpLaunch, target: SpawnTarget): ServerProcess {
  const launchProcess = launch.launchProcess;
  if (launchProcess) {
    const child = launchProcess({
      command: target.command,
      args: target.args,
      ...(launch.cwd ? { cwd: launch.cwd } : {}),
      env: launch.env,
      windowsVerbatimArguments: target.windowsVerbatimArguments,
    });
    return { child, forceStop: () => child.kill("SIGKILL") };
  }
  const child = spawn(target.command, target.args, {
    ...(launch.cwd ? { cwd: launch.cwd } : {}),
    env: launch.env,
    stdio: ["pipe", "pipe", "pipe"],
    detached: PROVIDER_PROCESS_GROUP,
    windowsVerbatimArguments: target.windowsVerbatimArguments,
    windowsHide: true,
  });
  endProcessGroupOnExit(child);
  const pid = child.pid;
  return {
    child,
    forceStop: () => {
      if (pid === undefined) return;
      try {
        process.kill(PROVIDER_PROCESS_GROUP ? -pid : pid, "SIGKILL");
      } catch {}
    },
  };
}

function startServer(launch: StdioMcpLaunch, output: ServerOutput): ServerProcess {
  const server = spawnServer(launch, cliSpawnTarget(launch.command, launch.args));
  const { child } = server;
  child.stderr.resume();
  const buffer = new ReadBuffer();
  const end = () => {
    reportFailedStart(launch, output);
    for (const controller of output.elicitations.values()) controller.abort();
    output.elicitations.clear();
    for (const answer of [...output.own.values()]) answer(null);
    const { transport, pending } = output;
    const ids = [...pending];
    pending.clear();
    if (!transport) return;
    const message = sourceText("error.backend.mcpServerStoppedDuringCall");
    const answers = ids.map((id) =>
      transport.send({ jsonrpc: "2.0", id, error: { code: ErrorCode.InternalError, message } }).catch(() => undefined),
    );
    void Promise.all(answers)
      .then(() => transport.close())
      .catch(() => undefined);
  };
  child.stdout?.on("data", (chunk: Buffer) => {
    try {
      buffer.append(chunk);
    } catch {
      end();
      return;
    }
    for (;;) {
      let message: ReturnType<ReadBuffer["readMessage"]>;
      try {
        message = buffer.readMessage();
      } catch {
        continue;
      }
      if (!message) break;
      if ((isJSONRPCResultResponse(message) || isJSONRPCErrorResponse(message)) && message.id !== undefined) {
        const ownAnswer = output.own.get(message.id);
        if (ownAnswer) {
          ownAnswer(message);
          continue;
        }
        output.pending.delete(message.id);
        const handshake = output.handshake;
        if (handshake && !handshake.answer && message.id === handshake.request) {
          handshake.answer = message;
          if (isJSONRPCErrorResponse(message)) reportFailedStart(launch, output);
          output.pending.delete(handshake.reply);
          void output.transport?.send({ ...message, id: handshake.reply }).catch(() => undefined);
          continue;
        }
      }
      if (isJSONRPCNotification(message) && message.method === "notifications/cancelled") {
        const cancelledId = isDynamicRecord(message.params) ? message.params.requestId : undefined;
        if (typeof cancelledId === "string" || typeof cancelledId === "number") {
          const controller = output.elicitations.get(cancelledId);
          if (controller) {
            output.elicitations.delete(cancelledId);
            controller.abort();
            continue;
          }
        }
      }
      if (isJSONRPCRequest(message) && message.method === "elicitation/create") {
        const ownOnly = output.own.size > 0 && output.pending.size === 0;
        const handler =
          (ownOnly ? output.ownElicit : undefined) ?? (output.proxyElicitation ? launch.onElicitation : undefined);
        if (handler) {
          const ask = toMcpElicitationRequest(message.params);
          if (!ask) {
            child.stdin?.write(serializeMessage({ jsonrpc: "2.0", id: message.id, result: { action: "decline" } }));
            continue;
          }
          const controller = new AbortController();
          output.elicitations.set(message.id, controller);
          void Effect.runPromise(handler(ask, controller.signal))
            .then(
              (result) => result,
              () => ({ action: "cancel" }) satisfies McpElicitationResponse,
            )
            .then((result) => {
              output.elicitations.delete(message.id);
              if (controller.signal.aborted || child.stdin?.writable !== true) return;
              child.stdin.write(serializeMessage({ jsonrpc: "2.0", id: message.id, result }));
            });
          continue;
        }
      }
      void output.transport?.send(message).catch(() => undefined);
    }
  });
  child.stdin?.on("error", () => undefined);
  child.once("error", end);
  child.once("exit", () => {
    const stdout = child.stdout;
    if (!stdout || stdout.readableEnded || stdout.destroyed) return end();
    const drained = () => {
      clearTimeout(limit);
      end();
    };
    const limit = setTimeout(drained, OUTPUT_DRAIN_MS);
    stdout.once("end", drained);
    stdout.once("close", drained);
  });
  return server;
}

function stopServer({ child, forceStop }: ServerProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  if (process.platform === "win32") return Effect.runPromise(stopWindowsServerTree(child));
  return new Promise((resolve) => {
    const kill = setTimeout(forceStop, STOP_GRACE_MS);
    const stopped = () => {
      clearTimeout(kill);
      child.off("exit", stopped);
      child.off("error", stopped);
      resolve();
    };
    child.once("exit", stopped);
    child.once("error", stopped);
    child.stdin.end();
    if (!child.kill("SIGTERM")) stopped();
  });
}

const stopWindowsServerTree = (child: StreamedProcess): Effect.Effect<void> =>
  stopUnspawned(child) ? Effect.void : stopWindowsProcessTree(child).pipe(Effect.ignore);
