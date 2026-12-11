import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { CAPABILITY_SESSION_CAPABILITY } from "@openbot/contracts/team-protocol/capability-session-v1";
import { teamCapabilitiesForProtocol, teamCapabilityLists } from "@openbot/contracts/team-protocol/current";
import { FRAME_DEFLATE_CAPABILITY } from "@openbot/contracts/team-protocol/frame-deflate-v1";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import {
  encodeTeamProtocolV2Frame,
  FILE_REQUEST_ID_CAPABILITY,
  TEAM_PROTOCOL_V2_MAX_BINARY_FRAME_BYTES,
} from "@openbot/contracts/team-protocol/webrtc-framing";
import { encodeTeamWebRtcPayload, TeamWebRtcPayloadDecoder } from "@openbot/team-client/webrtc-framing";
import { TEAM_API_WEBSOCKET_COMPRESSION } from "../src/main/team-api/websocket-compression";

const OUT = resolve(import.meta.dirname, "../.openbot-build/wire-bwr-bench");
const WEBSOCKET_HELPER = resolve(import.meta.dirname, "wire-bwr-websocket.mjs");
const REQUIRED_REDUCTION = 0.5;
const SESSION_REQUESTS = 40;
const WIRE_SAVINGS = new Set<string>([CAPABILITY_SESSION_CAPABILITY, FRAME_DEFLATE_CAPABILITY]);

const WORDS =
  "agent channel server message reply task routine browser file folder workspace model provider token context window queue thread memory tool search result page link image video audio screen user owner member invite session update release version build check error warning retry timeout limit budget credit usage report summary detail status state event change sync snapshot cursor offset sequence the a an of to in for on with from by and or but not when then after before each every some many few more less first last next new old open close start stop send read write delete move copy keep show hide select clear set get make find give take run wait ask tell use add remove fix test review plan step note list table row column key value name title text label color size time date day week month hour minute second fast slow small large high low good bad ready done failed pending active paused".split(
    " ",
  );

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

class Fixture {
  readonly #next: () => number;
  #clock = Date.UTC(2026, 11, 1, 9, 0, 0);

  constructor(seed: number) {
    this.#next = random(seed);
  }

  integer(minimum: number, maximum: number): number {
    return minimum + Math.floor(this.#next() * (maximum - minimum + 1));
  }

  pick<T>(values: readonly T[]): T {
    const value = values[this.integer(0, values.length - 1)];
    assert.ok(value !== undefined);
    return value;
  }

  id(): string {
    const hex = Array.from({ length: 32 }, () => this.integer(0, 15).toString(16)).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
  }

  time(): string {
    this.#clock += this.integer(400, 90_000);
    return new Date(this.#clock).toISOString();
  }

  prose(minimum: number, maximum: number): string {
    const count = this.integer(minimum, maximum);
    const words = Array.from({ length: count }, () => this.pick(WORDS));
    return words.join(" ").replace(/^./u, (first) => first.toUpperCase());
  }

  markdown(): string {
    const blocks = Array.from({ length: this.integer(1, 4) }, () => {
      const kind = this.integer(0, 3);
      if (kind === 0)
        return `\`\`\`ts\nconst ${this.pick(WORDS)} = await ${this.pick(WORDS)}(${this.integer(1, 999)});\n\`\`\``;
      if (kind === 1) return Array.from({ length: this.integer(2, 5) }, () => `- ${this.prose(4, 14)}`).join("\n");
      return this.prose(20, 90);
    });
    return blocks.join("\n\n");
  }
}

function modelsResponse(fixture: Fixture): TeamProtocolV2Json {
  const providers = ["anthropic", "openai", "google", "xai", "mistral", "deepseek", "openrouter", "ollama"];
  return {
    models: Array.from({ length: 160 }, (_, index) => {
      const provider = fixture.pick(providers);
      return {
        id: `${provider}/${fixture.pick(WORDS)}-${fixture.integer(1, 9)}-${index}`,
        label: `${fixture.pick(WORDS)} ${fixture.integer(1, 9)}.${fixture.integer(0, 9)}`,
        provider,
        contextWindow: fixture.pick([128_000, 200_000, 400_000, 1_000_000]),
        maxOutputTokens: fixture.pick([8_192, 32_000, 64_000, 128_000]),
        reasoning: fixture.integer(0, 1) === 1,
        input: fixture.integer(0, 1) === 1 ? ["text", "image"] : ["text"],
        pricing: { input: fixture.integer(1, 3000) / 100, output: fixture.integer(1, 9000) / 100 },
        description: fixture.prose(10, 30),
        available: fixture.integer(0, 5) > 0,
      };
    }),
  };
}

function conversationPage(fixture: Fixture, agentId: string): TeamProtocolV2Json {
  return {
    agentId,
    messages: Array.from({ length: 50 }, () => {
      const role = fixture.pick(["user", "assistant", "assistant"]);
      return {
        id: fixture.id(),
        role,
        createdAt: fixture.time(),
        author: { kind: role === "user" ? "member" : "agent", id: role === "user" ? fixture.id() : agentId },
        text: fixture.markdown(),
        attachments:
          fixture.integer(0, 5) === 0
            ? [
                {
                  id: fixture.id(),
                  name: `${fixture.pick(WORDS)}.png`,
                  mimeType: "image/png",
                  size: fixture.integer(1, 9e6),
                },
              ]
            : [],
        tools:
          role === "assistant"
            ? Array.from({ length: fixture.integer(0, 3) }, () => ({
                id: fixture.id(),
                name: fixture.pick(["read_file", "search", "browser_open", "shell", "write_file"]),
                status: fixture.pick(["done", "done", "failed"]),
                input: {
                  path: `/workspace/${fixture.pick(WORDS)}/${fixture.pick(WORDS)}.ts`,
                  query: fixture.prose(2, 6),
                },
                output: fixture.prose(10, 60),
              }))
            : [],
      };
    }),
    nextCursor: fixture.id(),
  };
}

function syncChanges(fixture: Fixture, agentIds: readonly string[], version: number): TeamProtocolV2Json {
  return {
    type: "sync-changes",
    collection: "channels.v1",
    fromVersion: version,
    toVersion: version + 1,
    upserts: Array.from({ length: 40 }, () => {
      const id = fixture.id();
      return {
        key: id,
        version: version + 1,
        value: {
          id,
          name: fixture.prose(1, 3),
          title: fixture.prose(2, 6),
          instructions: fixture.prose(10, 60),
          members: Array.from({ length: fixture.integer(1, 5) }, () => ({ agentId: fixture.pick(agentIds) })),
          leadAgentId: fixture.pick(agentIds),
          updatedAt: fixture.time(),
          unread: fixture.integer(0, 9),
        },
      };
    }),
    deletes: [],
  };
}

function agentSnapshot(fixture: Fixture, agentIds: readonly string[]): TeamProtocolV2Json {
  return {
    type: "snapshot",
    agents: agentIds.map((id) => ({
      id,
      name: `${fixture.pick(WORDS)} ${fixture.pick(WORDS)}`,
      description: fixture.prose(6, 24),
      status: fixture.pick(["idle", "working", "waiting", "paused"]),
      provider: fixture.pick(["claude", "codex", "gemini", "pi"]),
      model: fixture.pick(["opus", "sonnet", "gpt", "flash"]),
      avatar: { seed: fixture.id(), hue: fixture.integer(0, 359) },
      updatedAt: fixture.time(),
      lastReply: fixture.prose(8, 30),
      queue: { pending: fixture.integer(0, 4), held: fixture.integer(0, 1) === 1 },
    })),
  };
}

function smallEvent(fixture: Fixture, agentIds: readonly string[]): TeamProtocolV2Json {
  return {
    type: "agent-status",
    agentId: fixture.pick(agentIds),
    status: fixture.pick(["idle", "working", "waiting"]),
    at: fixture.time(),
  };
}

function requestFrame(requestId: string, path: string, capabilities: boolean, released: boolean): string {
  const lists = teamCapabilityLists(
    TEAM_PROTOCOL_V10,
    teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10).filter(
      (capability) => capability !== FILE_REQUEST_ID_CAPABILITY && (!released || !WIRE_SAVINGS.has(capability)),
    ),
  );
  return encodeTeamProtocolV2Frame({
    version: 2,
    type: "request",
    requestId,
    operation: "http.request",
    payload: {
      method: "GET",
      path,
      body: null,
      ...(capabilities ? lists : {}),
      client: "desktop",
    },
  });
}

function responseFrame(requestId: string, body: TeamProtocolV2Json): string {
  return encodeTeamProtocolV2Frame({ version: 2, type: "response", requestId, result: { status: 200, body } });
}

function eventFrame(sequence: number, payload: TeamProtocolV2Json): string {
  return encodeTeamProtocolV2Frame({ version: 2, type: "event", sequence, payload });
}

interface WireCost {
  messages: number;
  plainBytes: number;
  wireBytes: number;
  deflateFrames: number;
  encodeMs: number;
  decodeMs: number;
}

interface Comparison {
  before: WireCost;
  after: WireCost;
  reduction: number;
}

function emptyCost(): WireCost {
  return { messages: 0, plainBytes: 0, wireBytes: 0, deflateFrames: 0, encodeMs: 0, decodeMs: 0 };
}

function byteLength(data: string | ArrayBuffer): number {
  return typeof data === "string" ? Buffer.byteLength(data, "utf8") : data.byteLength;
}

function carry(cost: WireCost, data: string, deflate: boolean): void {
  const encodeStart = performance.now();
  const frames = encodeTeamWebRtcPayload(data, TEAM_PROTOCOL_V2_MAX_BINARY_FRAME_BYTES, undefined, { deflate });
  cost.encodeMs += performance.now() - encodeStart;
  const decoder = new TeamWebRtcPayloadDecoder();
  const decodeStart = performance.now();
  const delivered = frames.map((frame) => decoder.push(frame)).find((value) => value !== undefined);
  cost.decodeMs += performance.now() - decodeStart;
  assert.equal(delivered, data, "The WebRTC payload changed on the wire.");
  cost.messages += 1;
  cost.plainBytes += byteLength(data);
  cost.wireBytes += frames.reduce((total, frame) => total + byteLength(frame), 0);
  cost.deflateFrames += frames.filter((frame) => typeof frame !== "string" && new Uint8Array(frame)[16] === 3).length;
}

function compare(run: (cost: WireCost, savings: boolean) => void): Comparison {
  const before = emptyCost();
  const after = emptyCost();
  run(before, false);
  run(after, true);
  return { before, after, reduction: 1 - after.wireBytes / before.wireBytes };
}

function rounded(comparison: Comparison): Comparison {
  const round = (cost: WireCost): WireCost => ({
    ...cost,
    encodeMs: Math.round(cost.encodeMs * 100) / 100,
    decodeMs: Math.round(cost.decodeMs * 100) / 100,
  });
  return {
    before: round(comparison.before),
    after: round(comparison.after),
    reduction: Math.round(comparison.reduction * 1000) / 1000,
  };
}

const fixture = new Fixture(20261211);
const agentIds = Array.from({ length: 60 }, () => fixture.id());
const paths = ["/v1/agents", "/v1/agents/status", "/v1/channels", "/v1/me", `/v1/agents/${agentIds[0]}/queue`];
const models = modelsResponse(fixture);
const pages = Array.from({ length: 5 }, (_, index) => conversationPage(fixture, agentIds[index] ?? ""));
const changes = Array.from({ length: 20 }, (_, index) => syncChanges(fixture, agentIds, 100 + index));
const snapshot = agentSnapshot(fixture, agentIds);
const events = Array.from({ length: 200 }, () => smallEvent(fixture, agentIds));

const rpcRequests = compare((cost, savings) => {
  for (let index = 0; index < SESSION_REQUESTS; index += 1) {
    const path = paths[index % paths.length] ?? "/v1/agents";
    carry(cost, requestFrame(`request-${index}`, path, !savings || index === 0, !savings), savings);
  }
});
const modelResponses = compare((cost, savings) => {
  for (let index = 0; index < 3; index += 1) carry(cost, responseFrame(`models-${index}`, models), savings);
});
const conversationPages = compare((cost, savings) => {
  pages.forEach((page, index) => {
    carry(cost, responseFrame(`page-${index}`, page), savings);
  });
});
const syncChangeEvents = compare((cost, savings) => {
  changes.forEach((change, index) => {
    carry(cost, eventFrame(index + 1, change), savings);
  });
});
const smallEvents = compare((cost, savings) => {
  events.forEach((event, index) => {
    carry(cost, eventFrame(index + 1, event), savings);
  });
});

function total(parts: readonly Comparison[]): Comparison {
  const sum = (pick: (part: Comparison) => WireCost): WireCost =>
    parts.map(pick).reduce(
      (all, cost) => ({
        messages: all.messages + cost.messages,
        plainBytes: all.plainBytes + cost.plainBytes,
        wireBytes: all.wireBytes + cost.wireBytes,
        deflateFrames: all.deflateFrames + cost.deflateFrames,
        encodeMs: all.encodeMs + cost.encodeMs,
        decodeMs: all.decodeMs + cost.decodeMs,
      }),
      emptyCost(),
    );
  const before = sum((part) => part.before);
  const after = sum((part) => part.after);
  return { before, after, reduction: 1 - after.wireBytes / before.wireBytes };
}

const webRtcSession = total([rpcRequests, modelResponses, conversationPages, syncChangeEvents, smallEvents]);

interface SocketCost {
  messages: number;
  plainBytes: number;
  wireBytes: number;
  extension: string;
}

function socketCost(compression: boolean, messages: readonly string[]): SocketCost {
  const run = spawnSync("node", [WEBSOCKET_HELPER], {
    input: JSON.stringify({
      compression: compression ? TEAM_API_WEBSOCKET_COMPRESSION : false,
      maxPayload: 256 * 1024,
      messages,
    }),
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  assert.equal(run.status, 0, `The WebSocket helper failed: ${run.stderr}`);
  const result = JSON.parse(run.stdout);
  assert.ok(isDynamicRecord(result), "The WebSocket helper returned no result.");
  assert.equal(result.received, messages.length, "The WebSocket did not deliver every message.");
  assert.equal(result.matching, messages.length, "The WebSocket message changed on the wire.");
  assert.ok(isNumber(result.wireBytes) && isString(result.extension), "The WebSocket helper result is invalid.");
  return {
    messages: messages.length,
    plainBytes: messages.reduce((sum, message) => sum + Buffer.byteLength(message, "utf8"), 0),
    wireBytes: result.wireBytes,
    extension: result.extension,
  };
}

const socketMessages = [
  JSON.stringify(snapshot),
  ...changes.map((change) => JSON.stringify(change)),
  ...events.map((event) => JSON.stringify(event)),
];
const socketBefore = socketCost(false, socketMessages);
const socketAfter = socketCost(true, socketMessages);
const webSocketSession = {
  before: socketBefore,
  after: socketAfter,
  reduction: Math.round((1 - socketAfter.wireBytes / socketBefore.wireBytes) * 1000) / 1000,
};

const largeJson = total([modelResponses, conversationPages, syncChangeEvents]);
const checks = {
  rpcRequests: rpcRequests.reduction >= REQUIRED_REDUCTION,
  largeJson: largeJson.reduction >= REQUIRED_REDUCTION,
  webRtcSession: webRtcSession.reduction >= REQUIRED_REDUCTION,
  webSocketSession: webSocketSession.reduction >= REQUIRED_REDUCTION,
  webSocketNegotiated: socketAfter.extension.includes("permessage-deflate") && socketBefore.extension === "",
};
const report = {
  passed: Object.values(checks).every(Boolean),
  requiredReduction: REQUIRED_REDUCTION,
  method:
    "Deterministic payloads (seed 20261211) in the production frame encoders. Before: the released client sends its capability list in every request and the frames are not compressed. After: capability-session-v1 and frame-deflate-v1 for WebRTC, and the Team API permessage-deflate options for the WebSocket. The WebSocket runs the ws library in Node, as the desktop host does, and the bytes from the host to the client are counted on a TCP proxy and include the handshake and the frame headers.",
  unverified: [
    "The payloads are synthetic. Real prose, code and identifiers can compress more or less.",
    "SCTP, DTLS and TCP overhead below the data channel frames is not counted.",
  ],
  checks,
  webRtc: {
    rpcRequests: rounded(rpcRequests),
    modelResponses: rounded(modelResponses),
    conversationPages: rounded(conversationPages),
    syncChangeEvents: rounded(syncChangeEvents),
    smallEvents: rounded(smallEvents),
    largeJson: rounded(largeJson),
    session: rounded(webRtcSession),
  },
  webSocket: webSocketSession,
};

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `${JSON.stringify(
    {
      passed: report.passed,
      rpcRequests: report.webRtc.rpcRequests.reduction,
      largeJson: report.webRtc.largeJson.reduction,
      smallEvents: report.webRtc.smallEvents.reduction,
      webRtcSession: report.webRtc.session.reduction,
      webSocketSession: report.webSocket.reduction,
    },
    null,
    2,
  )}\nReport: ${join(OUT, "report.json")}\n`,
);
if (!report.passed) process.exitCode = 1;
