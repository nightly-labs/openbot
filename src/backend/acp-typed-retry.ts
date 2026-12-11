import type { AnyMessage, AnyRequest, Stream } from "@agentclientprotocol/sdk";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { RequestId } from "./protocol";

const INVALID_PARAMS = -32602;
const SESSION_SETUP_METHODS: ReadonlySet<string> = new Set(["session/new", "session/load", "session/resume"]);

interface PendingRetry {
  typed: AnyRequest;
  refusal: AnyMessage | null;
}

export function retryRefusedRequestsTyped(stream: Stream): Stream {
  let typedAccepted = false;
  let send: TransformStreamDefaultController<AnyMessage> | null = null;
  const pending = new Map<RequestId, PendingRetry>();
  const outgoing = new TransformStream<AnyMessage, AnyMessage>({
    start(controller) {
      send = controller;
    },
    transform(message, controller) {
      const typed = typedRequest(message);
      if (typed && typedAccepted) {
        controller.enqueue(typed);
        return;
      }
      if (typed && typed.id !== null) pending.set(typed.id, { typed, refusal: null });
      controller.enqueue(message);
    },
  });
  outgoing.readable.pipeTo(stream.writable).catch(() => undefined);
  const resend = (request: AnyRequest): boolean => {
    try {
      send?.enqueue(request);
      return send !== null;
    } catch {
      return false;
    }
  };
  const incoming = stream.readable.pipeThrough(
    new TransformStream<AnyMessage, AnyMessage>({
      transform(message, controller) {
        const id = "method" in message || !("id" in message) ? null : message.id;
        const retry = id === null ? undefined : pending.get(id);
        if (id === null || !retry) {
          controller.enqueue(message);
          return;
        }
        if (!retry.refusal && "error" in message && message.error.code === INVALID_PARAMS && resend(retry.typed)) {
          retry.refusal = message;
          return;
        }
        pending.delete(id);
        if (retry.refusal && "error" in message && message.error.code === INVALID_PARAMS) {
          controller.enqueue(retry.refusal);
          return;
        }
        if (retry.refusal) typedAccepted = true;
        controller.enqueue(message);
      },
    }),
  );
  return { writable: outgoing.writable, readable: incoming };
}

function typedRequest(message: AnyMessage): AnyRequest | null {
  if (!("method" in message) || !("id" in message) || !isDynamicRecord(message.params)) return null;
  const params = typedParams(message.method, message.params);
  return params ? { ...message, params } : null;
}

function typedParams(method: string, params: DynamicRecord): DynamicRecord | null {
  if (method === "session/set_config_option")
    return params.type === undefined && typeof params.value === "string" ? { ...params, type: "id" } : null;
  const servers = params.mcpServers;
  if (!SESSION_SETUP_METHODS.has(method) || !Array.isArray(servers) || !servers.some(untypedStdio)) return null;
  return {
    ...params,
    mcpServers: servers.map((server) => (untypedStdio(server) ? { ...server, type: "stdio" } : server)),
  };
}

function untypedStdio(server: unknown): server is DynamicRecord {
  return isDynamicRecord(server) && server.type === undefined && typeof server.command === "string";
}
