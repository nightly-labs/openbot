import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  deflateTeamFrame,
  FRAME_DEFLATE_MAX_INFLATED_BYTES,
  FRAME_DEFLATE_MIN_BYTES,
  inflateTeamFrame,
} from "@openbot/contracts/team-protocol/frame-deflate-v1";
import { encodeTeamWebRtcPayload, TeamWebRtcPayloadDecoder } from "@openbot/team-client/webrtc-framing";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/team-webrtc-wire-parity-e2e");
const beforeRef = process.argv.find((argument) => argument.startsWith("--before="))?.slice("--before=".length);

type Outcome = { ok: unknown } | { error: string };
type ModuleExports = ReadonlyMap<string, unknown>;

const CODEC_MODULES = [
  "v2-adapter",
  "v3-webrtc-adapter",
  "v4-webrtc-adapter",
  "v5-webrtc-adapter",
  "v6-webrtc-adapter",
  "v7-webrtc-adapter",
  "v8-webrtc-adapter",
  "v9-webrtc-adapter",
  "v10-webrtc-adapter",
];
const CODEC_NAME = /^(?:encode|decode)TeamProtocolV\d+(?:WebRtc|Current)Http(?:Request|Response)$/u;

const NO_BODY_GET_PATHS = [
  "/v1/compatibility",
  "/v1/identity",
  "/v1/me",
  "/v1/team/presence",
  "/v1/remote-screen/capabilities",
  "/v1/direct/threads",
  "/v1/messages/search?query=hello",
  "/v1/browser/tabs",
  "/v1/browser/control",
  "/v1/team/members",
  "/v1/team/invites",
  "/v1/team/sessions",
  "/v1/agents/status",
  "/v1/sidebar-layout",
  "/v1/agents/usage",
  "/v1/agents/models",
  "/v1/agents",
  "/v1/agents/conversation-reads",
  "/v1/attachments/att-1",
  "/v1/shared-files",
  "/v1/workspace-files",
  "/v1/direct/conversations/conv-1",
  "/v1/direct/conversations/conv-1/page?before=10",
  "/v1/agents/agent-1/avatar",
  "/v1/agents/agent-1/skills",
  "/v1/agents/agent-1/memories",
  "/v1/agents/agent-1/routines",
  "/v1/agents/agent-1/routines/routine-1/runs",
  "/v1/agents/agent-1/conversation?limit=20",
  "/v1/agents/agent-1/conversation-page?before=msg-1",
  "/v1/agents/agent-1/queue",
];
const REQUEST_ROUTES: ReadonlyArray<readonly [string, string]> = [
  ...NO_BODY_GET_PATHS.map((path) => ["GET", path] as const),
  ["GET", "/v1/agents/agent-1/analytics"],
  ["GET", "/v1/analytics?range=7d"],
  ["GET", "/v1/agents/agent-1/usage"],
  ["GET", "/v1/channels"],
  ["GET", "/v1/agents/agent-1/unknown"],
  ["GET", "/v1/remote-screen/sessions/session-1/viewer-state"],
  ["DELETE", "/v1/attachments/att-1"],
  ["DELETE", "/v1/remote-screen/sessions/session-1"],
  ["DELETE", "/v1/agents/agent-1"],
  ["DELETE", "/v1/agents/agent-1/avatar"],
  ["DELETE", "/v1/agents/agent-1/memories"],
  ["DELETE", "/v1/agents/agent-1/memories/memory-1"],
  ["DELETE", "/v1/agents/agent-1/routines/routine-1"],
  ["DELETE", "/v1/channels/channel-1"],
  ["POST", "/v1/agents/agent-1/routines/routine-1/test"],
  ["POST", "/v1/remote-screen/sessions/session-1/viewer"],
  ["POST", "/v1/remote-screen/sessions/session-1/authorize"],
  ["POST", "/v1/remote-screen/sessions/session-1/moonlight/pair"],
  ["POST", "/v1/agents/agent-1/conversation/unread"],
  ["POST", "/v1/agents/agent-1/duplicate"],
  ["POST", "/v1/agents/agent-1/queue/edit"],
  ["POST", "/v1/agents/agent-1/messages"],
];
const REQUEST_VALUES: ReadonlyArray<readonly [string, unknown]> = [
  ["undefined", undefined],
  ["null", null],
  ["empty", {}],
  ["field", { a: 1 }],
  ["botId", { botId: "agent-1" }],
  ["agentId", { agentId: "agent-1" }],
  ["array", []],
  ["string", "text"],
  ["number", 0],
  ["function", () => 1],
  ["message", { text: "hello", attachments: [] }],
  ["queue-edit", { deliveryId: "delivery-1", editId: "edit-1" }],
];
const OPTIONS: ReadonlyArray<readonly [string, Record<string, boolean>]> = [
  ["default", {}],
  ["semantic-tags", { preserveSemanticTags: true }],
];
const RESPONSE_STATUSES = [200, 204, 404];
const RESPONSE_VALUES: ReadonlyArray<readonly [string, unknown]> = [
  ["undefined", undefined],
  ["null", null],
  ["empty", {}],
  ["ok", { ok: true }],
  ["error", { error: "Not found." }],
  ["coded-error", { error: "Not found.", code: "not_found" }],
  ["viewer", { url: "https://viewer.invalid/", token: "viewer-token" }],
];

const SYNC_VERSION = "AAAAAAAAAAAAAAAA";
const SYNC_LOG_META = { agentId: "agent-1", revision: 3, readState: { lastReadMessageId: "msg-1" } };

function logChangesWithMeta(meta: unknown) {
  return {
    type: "sync-log-changes",
    log: "messages.v1:agent-1",
    rows: [],
    deletes: [],
    cursor: "12.abc",
    reset: false,
    olderCursor: null,
    synced: true,
    meta,
  };
}
const SYNC_CLIENT_MESSAGES: ReadonlyArray<readonly [string, unknown]> = [
  ["subscribe", { type: "sync-subscribe", collection: "agents.v1", have: [["agent-1", SYNC_VERSION]], more: false }],
  ["subscribe-no-more", { type: "sync-subscribe", collection: "agents.v1", have: [] }],
  ["subscribe-param", { type: "sync-subscribe", collection: "messages.v1:agent-1", have: [], more: true }],
  ["unsubscribe", { type: "sync-unsubscribe", collection: "agents.v1" }],
  ["barrier", { type: "sync-barrier", id: "barrier-1" }],
  ["log-subscribe", { type: "sync-log-subscribe", log: "messages.v1:agent-1", after: "12.abc", limit: 50 }],
  ["log-subscribe-start", { type: "sync-log-subscribe", log: "messages.v1:agent-1", limit: 50 }],
  ["log-older", { type: "sync-log-older", log: "messages.v1:agent-1", id: "page-1", before: "12.abc", limit: 50 }],
  ["bad-collection", { type: "sync-subscribe", collection: "Agents V1", have: [], more: false }],
  ["bad-have", { type: "sync-subscribe", collection: "agents.v1", have: [["agent-1"]], more: false }],
  ["bad-barrier-id", { type: "sync-barrier", id: "a b" }],
  ["bad-limit", { type: "sync-log-subscribe", log: "messages.v1:agent-1", after: null, limit: 0 }],
  ["unknown-type", { type: "sync-replace", collection: "agents.v1" }],
];
const SYNC_SERVER_MESSAGES: ReadonlyArray<readonly [string, unknown]> = [
  [
    "changes",
    {
      type: "sync-changes",
      collection: "agents.v1",
      upserts: [{ key: "agent-1", version: SYNC_VERSION, value: { name: "Agent" } }],
      deletes: ["agent-2"],
      synced: true,
    },
  ],
  ["barrier", { type: "sync-barrier", id: "barrier-1" }],
  ["unavailable", { type: "sync-unavailable", collection: "agents.v1" }],
  [
    "log-changes",
    {
      type: "sync-log-changes",
      log: "messages.v1:agent-1",
      rows: [{ key: "msg-1", order: "0000000001", value: { text: "hello" } }],
      deletes: [],
      cursor: "12.abc",
      reset: false,
      olderCursor: null,
      synced: true,
      references: [{ key: "att-1", value: { name: "a.txt" } }],
    },
  ],
  ["log-changes-meta", logChangesWithMeta(SYNC_LOG_META)],
  ["bad-log-changes-meta-size", logChangesWithMeta({ text: "x".repeat(1_024 * 1_024) })],
  ["bad-log-changes-meta-list", logChangesWithMeta([SYNC_LOG_META])],
  [
    "log-page",
    {
      type: "sync-log-page",
      log: "messages.v1:agent-1",
      id: "page-1",
      rows: [],
      olderCursor: null,
      done: true,
    },
  ],
  ["bad-changes", { type: "sync-changes", collection: "agents.v1", upserts: [{ key: "agent-1" }], deletes: [] }],
];

const NONCES = { clientNonce: "c".repeat(22), hostNonce: "h".repeat(22) };
const COMPATIBILITY_REQUEST = { capabilities: ["sync.v1", "large-agent-lists.v1"], client: "desktop" };
const INLINE_SYNC = [
  { type: "sync-subscribe", collection: "agents.v1", have: [["agent-1", SYNC_VERSION]], more: false },
];
const INLINE_COMPATIBILITY = { status: 200, body: { appVersion: "1.0.0", protocol: { minimum: 1, maximum: 10 } } };
const INLINE_AUTH_FRAMES: ReadonlyArray<readonly [string, unknown, "ok" | "error"]> = [
  [
    "complete-compatibility",
    { version: 2, type: "auth-complete", ...NONCES, compatibilityRequest: COMPATIBILITY_REQUEST },
    "ok",
  ],
  [
    "complete-sync",
    {
      version: 2,
      type: "auth-complete",
      ...NONCES,
      compatibilityRequest: {
        capabilities: COMPATIBILITY_REQUEST.capabilities,
        absent: ["file-request-id.v1"],
        client: COMPATIBILITY_REQUEST.client,
      },
      sync: INLINE_SYNC,
    },
    "ok",
  ],
  [
    "confirmed-compatibility",
    { version: 2, type: "auth-confirmed", ...NONCES, compatibility: INLINE_COMPATIBILITY },
    "ok",
  ],
  [
    "confirmed-sync",
    {
      version: 2,
      type: "auth-confirmed",
      ...NONCES,
      compatibility: INLINE_COMPATIBILITY,
      initialSyncAccepted: true,
    },
    "ok",
  ],
  ["bad-sync-without-request", { version: 2, type: "auth-complete", ...NONCES, sync: INLINE_SYNC }, "error"],
  [
    "bad-sync-not-list",
    { version: 2, type: "auth-complete", ...NONCES, compatibilityRequest: COMPATIBILITY_REQUEST, sync: {} },
    "error",
  ],
  [
    "bad-sync-message",
    {
      version: 2,
      type: "auth-complete",
      ...NONCES,
      compatibilityRequest: COMPATIBILITY_REQUEST,
      sync: [{ type: "sync-subscribe", collection: "Agents V1", have: [] }],
    },
    "error",
  ],
  [
    "bad-sync-unknown-message",
    {
      version: 2,
      type: "auth-complete",
      ...NONCES,
      compatibilityRequest: COMPATIBILITY_REQUEST,
      sync: [{ type: "sync-replace", collection: "agents.v1" }],
    },
    "error",
  ],
  [
    "bad-sync-too-long",
    {
      version: 2,
      type: "auth-complete",
      ...NONCES,
      compatibilityRequest: COMPATIBILITY_REQUEST,
      sync: Array.from({ length: 257 }, () => INLINE_SYNC[0]),
    },
    "error",
  ],
  ["bad-request-not-object", { version: 2, type: "auth-complete", ...NONCES, compatibilityRequest: [] }, "error"],
  [
    "bad-request-capability",
    { version: 2, type: "auth-complete", ...NONCES, compatibilityRequest: { capabilities: [1] } },
    "error",
  ],
  [
    "bad-request-too-many",
    {
      version: 2,
      type: "auth-complete",
      ...NONCES,
      compatibilityRequest: { capabilities: Array.from({ length: 257 }, (_, index) => `capability-${index}`) },
    },
    "error",
  ],
  [
    "bad-request-client",
    {
      version: 2,
      type: "auth-complete",
      ...NONCES,
      compatibilityRequest: { ...COMPATIBILITY_REQUEST, client: "a b" },
    },
    "error",
  ],
  ["bad-status", { version: 2, type: "auth-confirmed", ...NONCES, compatibility: { status: 99, body: {} } }, "error"],
  [
    "bad-status-fraction",
    { version: 2, type: "auth-confirmed", ...NONCES, compatibility: { status: 200.5, body: {} } },
    "error",
  ],
  ["bad-no-body", { version: 2, type: "auth-confirmed", ...NONCES, compatibility: { status: 200 } }, "error"],
  [
    "bad-accepted-false",
    {
      version: 2,
      type: "auth-confirmed",
      ...NONCES,
      compatibility: INLINE_COMPATIBILITY,
      initialSyncAccepted: false,
    },
    "error",
  ],
  ["bad-accepted-alone", { version: 2, type: "auth-confirmed", ...NONCES, initialSyncAccepted: true }, "error"],
];

const FRAMES: ReadonlyArray<readonly [string, unknown]> = [
  ["request", { version: 2, type: "request", requestId: "r-1", operation: "http.request", payload: { method: "GET" } }],
  ["response", { version: 2, type: "response", requestId: "r-1", result: { status: 200, body: {} } }],
  [
    "response-error",
    {
      version: 2,
      type: "response",
      requestId: "r-1",
      error: { code: "client_update_required", message: "Update.", retryable: false, status: 426 },
    },
  ],
  [
    "auth-init",
    {
      version: 2,
      type: "auth-init",
      ticket: "ticket-1",
      clientPublicKey: "key",
      clientNonce: "nonce",
      signature: "sig",
    },
  ],
  ["auth-ready", { version: 2, type: "auth-ready", clientNonce: "c", hostNonce: "h", signature: "s" }],
  ["auth-complete", { version: 2, type: "auth-complete", clientNonce: "c", hostNonce: "h" }],
  ["auth-confirmed", { version: 2, type: "auth-confirmed", clientNonce: "c", hostNonce: "h" }],
  ["event", { version: 2, type: "event", sequence: 3, payload: { type: "agent.status" } }],
  ["event-ack", { version: 2, type: "event-ack", throughSequence: 3 }],
  ["event-reset", { version: 2, type: "event-reset", nextSequence: 4 }],
  [
    "event-control",
    { version: 2, type: "event-control", control: { type: "team-typing", botId: "agent-1", typing: true } },
  ],
  [
    "file-open",
    {
      version: 2,
      type: "file-open",
      transferId: "t-1",
      name: "a.txt",
      size: 3,
      mimeType: "text/plain",
      sha256: "a".repeat(64),
    },
  ],
  ["file-ack", { version: 2, type: "file-ack", transferId: "t-1", receivedThrough: 3 }],
  ["file-complete", { version: 2, type: "file-complete", transferId: "t-1" }],
  ["file-cancel", { version: 2, type: "file-cancel", transferId: "t-1", reason: "cancelled" }],
  ["wrong-version", { version: 3, type: "request", requestId: "r-1", operation: "x", payload: null }],
  ["no-request-id", { version: 2, type: "request", operation: "http.request", payload: null }],
  ...SYNC_CLIENT_MESSAGES.map(
    ([label, control]) => [`sync-control ${label}`, { version: 2, type: "event-control", control }] as const,
  ),
  ...SYNC_SERVER_MESSAGES.map(
    ([label, payload]) => [`sync-event ${label}`, { version: 2, type: "event", sequence: 5, payload }] as const,
  ),
  ...INLINE_AUTH_FRAMES.map(([label, frame]) => [`inline-auth ${label}`, frame] as const),
  ["legacy auth-complete", { version: 2, type: "auth-complete", ...NONCES }],
  ["legacy auth-confirmed", { version: 2, type: "auth-confirmed", ...NONCES }],
];

function outcome(run: () => unknown): Outcome {
  try {
    const value = run();
    return { ok: value instanceof Uint8Array ? Buffer.from(value).toString("hex") : value };
  } catch (error) {
    return { error: error instanceof Error ? `${error.name}: ${error.message}` : String(error) };
  }
}

async function loadModule(source: string, name: string): Promise<ModuleExports> {
  return new Map(Object.entries(await import(join(source, "team-protocol", `${name}.ts`))));
}

function exported(module: ModuleExports, name: string): (...input: unknown[]) => unknown {
  const fn = module.get(name);
  if (typeof fn !== "function") throw new Error(`${name} is not exported.`);
  return (...input) => fn(...input);
}

function call(module: ModuleExports, name: string, ...input: unknown[]): Outcome {
  return outcome(() => exported(module, name)(...input));
}

async function runCorpus(source: string): Promise<Record<string, Outcome>> {
  const results: Record<string, Outcome> = {};
  for (const moduleName of CODEC_MODULES) {
    const module = await loadModule(source, moduleName);
    for (const name of [...module.keys()].filter((key) => CODEC_NAME.test(key)).sort()) {
      const isResponse = name.endsWith("Response");
      for (const [method, path] of REQUEST_ROUTES) {
        if (isResponse) {
          for (const status of RESPONSE_STATUSES)
            for (const [label, value] of RESPONSE_VALUES)
              results[`${moduleName}.${name} ${method} ${path} ${status} ${label}`] = call(
                module,
                name,
                method,
                path,
                status,
                value,
              );
          continue;
        }
        for (const [label, value] of REQUEST_VALUES)
          for (const [optionLabel, options] of OPTIONS)
            results[`${moduleName}.${name} ${method} ${path} ${label} ${optionLabel}`] = call(
              module,
              name,
              method,
              path,
              value,
              options,
            );
      }
    }
  }
  const adapter = await loadModule(source, "v2-adapter");
  for (const [method, path] of REQUEST_ROUTES)
    for (const [label, value] of REQUEST_VALUES)
      results[`v2-adapter.createTeamProtocolV2Request ${method} ${path} ${label}`] = call(
        adapter,
        "createTeamProtocolV2Request",
        "request-1",
        "http.request",
        { method, path, body: value },
      );
  for (const [label, value] of RESPONSE_VALUES)
    results[`v2-adapter.createTeamProtocolV2Response ${label}`] = call(
      adapter,
      "createTeamProtocolV2Response",
      "request-1",
      { status: 200, body: value },
    );

  const framing = await loadModule(source, "v2");
  for (const name of [
    "TEAM_PROTOCOL_V2",
    "TEAM_PROTOCOL_V2_CHANNELS",
    "TEAM_PROTOCOL_V2_MAX_FILE_BYTES",
    "TEAM_PROTOCOL_V2_MAX_FILE_SET_BYTES",
    "TEAM_PROTOCOL_V2_MAX_BINARY_FRAME_BYTES",
    "TEAM_PROTOCOL_V2_MAX_JSON_FRAME_BYTES",
    "TEAM_PROTOCOL_V2_BUFFERED_AMOUNT_HIGH_WATER",
    "TEAM_PROTOCOL_V2_BUFFERED_AMOUNT_LOW_WATER",
  ])
    results[`framing.${name}`] = { ok: framing.get(name) };
  for (const [label, frame] of FRAMES) {
    results[`framing.encodeTeamProtocolV2Frame ${label}`] = call(framing, "encodeTeamProtocolV2Frame", frame);
    for (const decoder of [
      "decodeTeamProtocolV2RpcFrame",
      "decodeTeamProtocolV2AuthFrame",
      "decodeTeamProtocolV2EventFrame",
      "decodeTeamProtocolV2FileControlFrame",
    ])
      results[`framing.${decoder} ${label}`] = call(framing, decoder, JSON.stringify(frame));
  }
  results["framing.encodeTeamProtocolV2Frame oversize"] = call(framing, "encodeTeamProtocolV2Frame", {
    version: 2,
    type: "response",
    requestId: "r-1",
    result: "x".repeat(2 * 1024 * 1024),
  });
  const chunk = { transferId: "t-1", offset: 65_536, bytes: new Uint8Array([1, 2, 3, 250]) };
  results["framing.encodeTeamProtocolV2FileChunk"] = call(framing, "encodeTeamProtocolV2FileChunk", chunk);
  results["framing.encodeTeamProtocolV2FileChunk limit"] = call(framing, "encodeTeamProtocolV2FileChunk", chunk, 8);
  results["framing.decodeTeamProtocolV2FileChunk"] = outcome(() => {
    const encoded = exported(framing, "encodeTeamProtocolV2FileChunk")(chunk);
    const decoded = exported(framing, "decodeTeamProtocolV2FileChunk")(encoded);
    return JSON.parse(
      JSON.stringify(decoded, (_key, value) =>
        value instanceof Uint8Array ? Buffer.from(value).toString("hex") : value,
      ),
    );
  });
  results["framing.decodeTeamProtocolV2FileChunk bad"] = call(
    framing,
    "decodeTeamProtocolV2FileChunk",
    new Uint8Array([3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 97, 1]),
  );
  results["framing.teamProtocolV2AuthenticationTranscript"] = call(framing, "teamProtocolV2AuthenticationTranscript", {
    hostId: "host-1",
    sessionId: "session-1",
    ticket: "ticket-1",
    clientPublicKey: "key",
    clientNonce: "c",
    hostNonce: "h",
    clientFingerprint: "cf",
    hostFingerprint: "hf",
  });
  results["framing.decodeTeamProtocolV2Json nested"] = call(framing, "decodeTeamProtocolV2Json", {
    a: [1, "b", null, { c: true }],
  });
  results["framing.decodeTeamProtocolV2Json NaN"] = call(framing, "decodeTeamProtocolV2Json", Number.NaN);
  if (!existsSync(join(source, "team-protocol", "sync-v1.ts"))) return results;
  const sync = await loadModule(source, "sync-v1");
  for (const [label, message] of SYNC_CLIENT_MESSAGES)
    results[`sync-v1.decodeSyncClientMessage ${label}`] = call(sync, "decodeSyncClientMessage", message);
  for (const [label, message] of SYNC_SERVER_MESSAGES)
    results[`sync-v1.decodeSyncServerMessage ${label}`] = call(sync, "decodeSyncServerMessage", message);
  return results;
}

function isBodylessRoute(method: string, path: string): boolean {
  const pathname = new URL(path, "http://openbot.invalid").pathname;
  return (
    method === "GET" ||
    method === "DELETE" ||
    (method === "POST" && /^\/v1\/agents\/[^/]+\/routines\/[^/]+\/test$/u.test(pathname)) ||
    /^\/v1\/remote-screen\/sessions\/[^/]+\/(?:viewer|authorize|viewer-state|moonlight(?:\/.*)?)$/u.test(pathname)
  );
}

function bodylessMismatches(results: Record<string, Outcome>): string[] {
  const mismatches: string[] = [];
  let compared = 0;
  for (const [key, value] of Object.entries(results)) {
    const match = /^v(\d+)-webrtc-adapter\.(encode|decode)TeamProtocolV\d+WebRtcHttpRequest (\S+) (\S+) (.+)$/u.exec(
      key,
    );
    if (!match) continue;
    const [, version, direction, method, path, rest] = match;
    if (Number(version) < 4 || !method || !path || !isBodylessRoute(method, path)) continue;
    if (path.startsWith("/v1/browser/display") || path.includes("/browser/view")) continue;
    const v3 = results[`v3-webrtc-adapter.${direction}TeamProtocolV3WebRtcHttpRequest ${method} ${path} ${rest}`];
    compared += 1;
    if (JSON.stringify(value) !== JSON.stringify(v3)) mismatches.push(key);
  }
  if (compared === 0) throw new Error("No bodyless request was compared.");
  process.stdout.write(`bodyless frames compared with the v3 codec: ${compared}\n`);
  return mismatches;
}

function syncExpectations(): ReadonlyArray<readonly [string, "ok" | "null" | "error"]> {
  const refused = (label: string) => label.startsWith("bad-");
  return [
    ...SYNC_CLIENT_MESSAGES.flatMap(([label]) => [
      [
        `framing.decodeTeamProtocolV2EventFrame sync-control ${label}`,
        refused(label) || label === "unknown-type" ? "error" : "ok",
      ] as const,
      [
        `sync-v1.decodeSyncClientMessage ${label}`,
        refused(label) ? "error" : label === "unknown-type" ? "null" : "ok",
      ] as const,
    ]),
    ...SYNC_SERVER_MESSAGES.flatMap(([label]) => [
      [`framing.decodeTeamProtocolV2EventFrame sync-event ${label}`, "ok"] as const,
      [`sync-v1.decodeSyncServerMessage ${label}`, refused(label) ? "error" : "ok"] as const,
    ]),
  ];
}

function inlineAuthMismatches(results: Record<string, Outcome>): string[] {
  const mismatches: string[] = [];
  for (const [label, frame, expected] of INLINE_AUTH_FRAMES) {
    const key = `framing.decodeTeamProtocolV2AuthFrame inline-auth ${label}`;
    const result = results[key];
    if (!result) {
      mismatches.push(key);
      continue;
    }
    if (expected === "error") {
      if (!("error" in result)) mismatches.push(key);
      const encoded = results[`framing.encodeTeamProtocolV2Frame inline-auth ${label}`];
      if (!encoded || !("error" in encoded)) mismatches.push(`framing.encodeTeamProtocolV2Frame inline-auth ${label}`);
      continue;
    }
    if (!("ok" in result) || JSON.stringify(result.ok) !== JSON.stringify(frame)) mismatches.push(key);
  }
  for (const label of ["auth-complete", "auth-confirmed"]) {
    const key = `framing.decodeTeamProtocolV2AuthFrame legacy ${label}`;
    const result = results[key];
    if (
      !result ||
      !("ok" in result) ||
      JSON.stringify(result.ok) !== JSON.stringify({ version: 2, type: label, ...NONCES })
    )
      mismatches.push(key);
  }
  return mismatches;
}

function legacyInlineAuthMismatches(results: Record<string, Outcome>): string[] {
  return INLINE_AUTH_FRAMES.filter(([, , expected]) => expected === "ok")
    .map(([label, frame]) => {
      const key = `framing.decodeTeamProtocolV2AuthFrame inline-auth ${label}`;
      const type = frame !== null && typeof frame === "object" && "type" in frame ? frame.type : "";
      const result = results[key];
      return result && "ok" in result && JSON.stringify(result.ok) === JSON.stringify({ version: 2, type, ...NONCES })
        ? null
        : key;
    })
    .filter((key) => key !== null);
}

function syncMismatches(results: Record<string, Outcome>): string[] {
  const mismatches = syncExpectations()
    .filter(([key, expected]) => {
      const result = results[key];
      if (!result) return true;
      if ("error" in result) return expected !== "error";
      return expected !== (result.ok === null ? "null" : "ok");
    })
    .map(([key]) => key);
  const metaKey = "sync-v1.decodeSyncServerMessage log-changes-meta";
  const decoded = results[metaKey];
  const kept = decoded && "ok" in decoded && isDynamicRecord(decoded.ok) ? decoded.ok.meta : undefined;
  if (JSON.stringify(kept) !== JSON.stringify(SYNC_LOG_META)) mismatches.push(`${metaKey} meta`);
  return mismatches;
}

const FRAME_HEADER_BYTES = 17;

function chunkFrame(messageId: number, total: number, offset: number, type: number, chunk: Uint8Array): ArrayBuffer {
  const frame = new Uint8Array(FRAME_HEADER_BYTES + chunk.byteLength);
  const view = new DataView(frame.buffer);
  view.setUint32(0, 0x4f425732);
  view.setUint32(4, messageId);
  view.setUint32(8, total);
  view.setUint32(12, offset);
  frame[16] = type;
  frame.set(chunk, FRAME_HEADER_BYTES);
  return frame.buffer;
}

function decodeAll(frames: ReadonlyArray<string | ArrayBuffer>): string | ArrayBuffer | undefined {
  const decoder = new TeamWebRtcPayloadDecoder();
  let result: string | ArrayBuffer | undefined;
  for (const frame of frames) result = decoder.push(frame);
  return result;
}

function wireBytes(frames: ReadonlyArray<string | ArrayBuffer>): number {
  return frames.reduce(
    (total, frame) => total + (typeof frame === "string" ? Buffer.byteLength(frame) : frame.byteLength),
    0,
  );
}

function frameTypes(frames: ReadonlyArray<string | ArrayBuffer>): number[] {
  return [...new Set(frames.map((frame) => (typeof frame === "string" ? 0 : (new Uint8Array(frame)[16] ?? -1))))];
}

function rejects(run: () => unknown, pattern: RegExp): boolean {
  try {
    run();
    return false;
  } catch (error) {
    return error instanceof Error && pattern.test(error.message);
  }
}

function realisticJson(items: number): string {
  return JSON.stringify({
    version: 2,
    type: "response",
    requestId: "r-1",
    result: {
      status: 200,
      body: {
        messages: Array.from({ length: items }, (_, index) => ({
          id: `msg-${index}`,
          role: index % 2 === 0 ? "user" : "assistant",
          text: `Message ${index}: the agent read the workspace files and wrote a short summary of the changes.`,
          createdAt: 1_765_000_000_000 + index * 1_000,
          attachments: [],
        })),
      },
    },
  });
}

function frameDeflateCases(): Record<string, boolean> {
  const large = realisticJson(2_000);
  const small = JSON.stringify({ version: 2, type: "event-ack", throughSequence: 12 });
  const random = randomBytes(48 * 1024).toString("base64");
  const results: Record<string, boolean> = {};
  for (const maximum of [16 * 1024, 64 * 1024, 256 * 1024]) {
    const plain = encodeTeamWebRtcPayload(large, maximum, 7);
    const compressed = encodeTeamWebRtcPayload(large, maximum, 7, { deflate: true });
    results[`round trip of a large JSON frame at ${maximum} bytes`] =
      decodeAll(compressed) === large && frameTypes(compressed).join() === "3";
    results[`deflate sends fewer bytes at ${maximum} bytes`] = wireBytes(compressed) < wireBytes(plain) / 4;
    results[`deflate off keeps the released frames at ${maximum} bytes`] =
      JSON.stringify(frameTypes(plain)) === JSON.stringify(maximum >= Buffer.byteLength(large) ? [0] : [1]) &&
      decodeAll(plain) === large;
  }
  results["a frame under the threshold stays a raw string"] =
    JSON.stringify(encodeTeamWebRtcPayload(small, 256 * 1024, 1, { deflate: true })) === JSON.stringify([small]) &&
    Buffer.byteLength(small) < FRAME_DEFLATE_MIN_BYTES;
  const randomFrames = encodeTeamWebRtcPayload(random, 256 * 1024, 1, { deflate: true });
  results["base64 file text round trips and gets smaller"] =
    decodeAll(randomFrames) === random && wireBytes(randomFrames) < Buffer.byteLength(random);
  const binary = randomBytes(4096).buffer;
  const binaryFrames = encodeTeamWebRtcPayload(binary, 1024, 1, { deflate: true });
  results["binary payloads are not compressed"] = frameTypes(binaryFrames).join() === "2";
  const bytes = new TextEncoder().encode(large);
  results["fflate output inflates with node:zlib"] =
    Buffer.from(inflateRawSync(deflateTeamFrame(bytes))).toString("utf8") === large;
  results["node:zlib output inflates with the frame decoder"] =
    new TextDecoder().decode(inflateTeamFrame(deflateRawSync(bytes, { level: 3 }))) === large;
  const valid = deflateTeamFrame(bytes);
  const corrupted = new Uint8Array(valid);
  for (let index = 2; index < corrupted.byteLength; index += 7) corrupted[index] = (corrupted[index] ?? 0) ^ 0xff;
  results["a corrupted compressed frame is refused"] = rejects(
    () => decodeAll([chunkFrame(9, corrupted.byteLength, 0, 3, corrupted)]),
    /invalid|larger/u,
  );
  const truncated = valid.subarray(0, Math.floor(valid.byteLength / 2));
  results["a truncated compressed frame is refused"] = rejects(
    () => decodeAll([chunkFrame(9, truncated.byteLength, 0, 3, truncated)]),
    /invalid/u,
  );
  const bomb = deflateTeamFrame(new Uint8Array(64 * 1024 * 1024));
  results["a compressed frame over 2 MiB is refused"] =
    bomb.byteLength < 128 * 1024 &&
    rejects(() => decodeAll([chunkFrame(9, bomb.byteLength, 0, 3, bomb)]), /larger than the protocol limit/u);
  const limit = new Uint8Array(FRAME_DEFLATE_MAX_INFLATED_BYTES).fill(0x20);
  const atLimit = deflateTeamFrame(limit);
  const decodedAtLimit = decodeAll([chunkFrame(9, atLimit.byteLength, 0, 3, atLimit)]);
  results["a compressed frame of exactly 2 MiB is accepted"] =
    typeof decodedAtLimit === "string" && decodedAtLimit.length === FRAME_DEFLATE_MAX_INFLATED_BYTES;
  const overLimit = deflateTeamFrame(new Uint8Array(FRAME_DEFLATE_MAX_INFLATED_BYTES + 1).fill(0x20));
  results["a compressed frame of 2 MiB and one byte is refused"] = rejects(
    () => decodeAll([chunkFrame(9, overLimit.byteLength, 0, 3, overLimit)]),
    /larger than the protocol limit/u,
  );
  const invalidText = deflateTeamFrame(new Uint8Array([0xc3, 0x28, 0xa0, 0xa1]));
  results["compressed text that is not UTF-8 is refused"] = rejects(
    () => decodeAll([chunkFrame(9, invalidText.byteLength, 0, 3, invalidText)]),
    /./u,
  );
  results["an unknown frame type is refused"] = rejects(
    () => decodeAll([chunkFrame(9, valid.byteLength, 0, 4, valid)]),
    /invalid/u,
  );
  const split = encodeTeamWebRtcPayload(large, 4 * 1024, 11, { deflate: true });
  results["fragments of a compressed frame must be contiguous"] =
    split.length > 2 &&
    rejects(() => {
      const decoder = new TeamWebRtcPayloadDecoder();
      decoder.push(split[0] ?? "");
      decoder.push(split[2] ?? "");
    }, /contiguous/u);
  return results;
}

mkdirSync(OUT, { recursive: true });
const frameDeflate = frameDeflateCases();
const frameDeflateFailures = Object.entries(frameDeflate)
  .filter(([, passed]) => !passed)
  .map(([name]) => name);
writeFileSync(join(OUT, "frame-deflate.json"), `${JSON.stringify(frameDeflate, null, 2)}\n`);
const after = await runCorpus(join(ROOT, "packages/contracts/src"));
writeFileSync(join(OUT, "after.json"), `${JSON.stringify(after, null, 2)}\n`);
const bodyless = bodylessMismatches(after);
const sync = syncMismatches(after);
const inlineAuth = inlineAuthMismatches(after);

let before: {
  ref: string;
  commit: string;
  compared: number;
  mismatches: string[];
  legacyInlineAuthMismatches: string[];
} | null = null;
if (beforeRef) {
  const commit = execFileSync("git", ["rev-parse", "--verify", `${beforeRef}^{commit}`], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim();
  const tree = join(OUT, "before-tree");
  rmSync(tree, { recursive: true, force: true });
  mkdirSync(tree, { recursive: true });
  const archive = join(OUT, "before-tree.tar");
  execFileSync("git", ["archive", `--output=${archive}`, commit, "packages/contracts/src"], { cwd: ROOT });
  execFileSync("tar", ["-x", "-f", archive, "-C", tree]);
  rmSync(archive);
  const source = join(tree, "packages/contracts/src");
  if (!existsSync(join(source, "team-protocol/v2.ts"))) throw new Error(`No contracts tree at ${commit}.`);
  const results = await runCorpus(source);
  writeFileSync(join(OUT, "before.json"), `${JSON.stringify(results, null, 2)}\n`);
  const keys = [...new Set([...Object.keys(results), ...Object.keys(after)])].sort();
  before = {
    ref: beforeRef,
    commit,
    compared: keys.length,
    mismatches: keys.filter(
      (key) => !key.includes(" inline-auth ") && JSON.stringify(results[key]) !== JSON.stringify(after[key]),
    ),
    legacyInlineAuthMismatches: legacyInlineAuthMismatches(results),
  };
  rmSync(tree, { recursive: true, force: true });
}

const report = {
  cases: Object.keys(after).length,
  errors: Object.values(after).filter((value) => "error" in value).length,
  bodylessMismatches: bodyless,
  syncMismatches: sync,
  inlineAuthMismatches: inlineAuth,
  frameDeflateCases: Object.keys(frameDeflate).length,
  frameDeflateFailures,
  before,
};
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
const summary = { ...report, before: before && { ...before, mismatches: before.mismatches.slice(0, 20) } };
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
if (
  bodyless.length > 0 ||
  sync.length > 0 ||
  inlineAuth.length > 0 ||
  frameDeflateFailures.length > 0 ||
  (before && (before.mismatches.length > 0 || before.legacyInlineAuthMismatches.length > 0))
)
  process.exit(1);
