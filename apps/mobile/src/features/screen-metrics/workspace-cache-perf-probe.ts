import type { ChannelPage, ChannelSummary, ConversationMessage, ConversationPage } from "@openbot/contracts/ipc";
import type { RemoteTeamHost } from "@openbot/team-client";
import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";
import * as LegacyFileSystem from "expo-file-system/legacy";
import { decodeConversationPage } from "@/features/workspace/model/conversation";
import { trustedHostKeys } from "@/features/workspace/model/trusted-host-keys";
import { createWorkspaceCache, openWorkspaceCache } from "@/features/workspace/model/workspace-cache";
import type { RemoteAgent } from "@/features/workspace/model/workspace-records";
import * as LockedKeychain from "@/shared/lib/locked-keychain";
import { setCacheStageSink } from "./perf-marks";
import { type ControlHandler, workloadProbe } from "./workload-probe";

const SCOPE = "https://perf.openbot.test:workspace-cache-perf";
const SESSION_KEY = "openbot.mobile.session.v1";
const OFFLINE_API_URL = "http://127.0.0.1:9";
const PERF_USER_ID = "workspace-cache-perf-user";
const SERVER_ID = "8f0c2c4e-6b1f-4f0e-9d55-perf00000001";
const TAIL = " zażółć gęślą jaźń 漢字 😀";

interface Workload {
  agents: number;
  conversations: number;
  channels: number;
  messages: number;
  textLength: number;
}

const WORKLOADS: Record<string, Workload> = {
  light: { agents: 20, conversations: 10, channels: 4, messages: 30, textLength: 400 },
  heavy: { agents: 60, conversations: 30, channels: 12, messages: 50, textLength: 1_100 },
};

interface FrameWatch {
  stop: () => { longestFrameMs: number; blockedMs: number };
}

function watchFrames(): FrameWatch {
  let last = performance.now();
  let longest = 0;
  let blocked = 0;
  let watching = true;
  const tick = (now: number) => {
    if (!watching) return;
    const gap = now - last;
    last = now;
    longest = Math.max(longest, gap);
    blocked += Math.max(0, gap - 25);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return {
    stop: () => {
      watching = false;
      const gap = performance.now() - last;
      return {
        longestFrameMs: Math.round(Math.max(longest, gap)),
        blockedMs: Math.round(blocked + Math.max(0, gap - 25)),
      };
    },
  };
}

async function measured<T>(operation: () => Promise<T>) {
  const frames = watchFrames();
  const startedAt = performance.now();
  const value = await operation();
  const ms = performance.now() - startedAt;
  return { value, ms: Math.round(ms * 10) / 10, ...frames.stop() };
}

function message(owner: string, index: number, textLength: number): ConversationMessage {
  return {
    id: `${owner}-m${index}`,
    author: index % 2 ? "assistant" : "user",
    text: `${owner} message ${index} `.padEnd(Math.max(0, textLength - TAIL.length), "x") + TAIL,
    createdAt: new Date(Date.UTC(2026, 10, 1, 0, index)).toISOString(),
    status: "completed",
  };
}

function channelSummary(index: number): ChannelSummary {
  return {
    id: `perf-channel-${index}`,
    name: `Channel ${index}`,
    title: "Team",
    instructions: "",
    members: [{ agentId: "perf-agent-0" }, { agentId: "perf-agent-1" }],
    leadAgentId: "perf-agent-0",
    unreadCount: 0,
    activeTasks: 0,
    lastMessage: null,
    archived: false,
    revision: 1,
    createdAt: "2026-11-01T00:00:00.000Z",
  };
}

function workspaceValue(workload: Workload) {
  const agents: RemoteAgent[] = Array.from({ length: workload.agents }, (_, index) => ({
    id: `perf-agent-${index}`,
    name: `Agent ${index}`,
    title: "Helper",
    description: "An agent for the cache measurement.",
    preview: "Last reply",
    updatedAt: "2026-11-27T10:00:00.000Z",
    avatarSeed: `seed-${index}`,
    avatarHue: null,
    avatarUrl: null,
  }));
  const conversations: ConversationPage[] = agents.slice(0, workload.conversations).map((agent, index) => ({
    agentId: agent.id,
    threadId: `thread-${index}`,
    activeTurnId: null,
    revision: 3,
    messages: Array.from({ length: workload.messages }, (_, item) => message(agent.id, item, workload.textLength)),
    pageInfo: { hasOlder: true, olderCursor: `cursor-${index}` },
    references: {},
  }));
  const channels = Array.from({ length: workload.channels }, (_, index) => channelSummary(index));
  const pages: ChannelPage[] = channels.map((summary) => ({
    channel: summary,
    messages: Array.from({ length: workload.messages }, (_, item) => ({
      id: `${summary.id}-cm${item}`,
      channelId: summary.id,
      sequence: item + 1,
      author: { kind: "agent" as const, id: "perf-agent-0", name: "Agent 0" },
      taskId: null,
      superseded: false,
      message: message(summary.id, item, workload.textLength),
    })),
    tasks: [],
    olderCursor: null,
    throughSequence: workload.messages,
  }));
  return {
    agents,
    hidden: ["perf-agent-3"],
    colors: [{ agentId: "perf-agent-1", color: "#3b82f6" as const }],
    sidebar: null,
    conversations,
    capabilities: ["chat-channels"],
    drawer: null,
    channels: { channels, pages },
  };
}

const HOSTS: RemoteTeamHost[] = Array.from({ length: 3 }, (_, index) => ({
  hostId: index === 0 ? SERVER_ID : `perf-host-${index}`,
  name: `Perf server ${index}`,
  logoKey: null,
  devicePublicKey: `perf-device-key-${index}`,
  membershipId: `membership-${index}`,
  role: "owner",
}));

function workloadOf(value: unknown): Workload {
  const workload = typeof value === "string" ? WORKLOADS[value] : undefined;
  if (!workload) throw new Error(`Unknown workload ${String(value)}.`);
  return workload;
}

function changedOne(value: ReturnType<typeof workspaceValue>, round: number, workload: Workload) {
  const conversations = [...value.conversations];
  const index = round % conversations.length;
  const page = conversations[index];
  if (!page) return value;
  const added = message(page.agentId, workload.messages + round, workload.textLength);
  conversations[index] = { ...page, revision: page.revision + 1, messages: [...page.messages.slice(1), added] };
  return { ...value, conversations };
}

function createWorkspaceCachePerfProbe() {
  const stages: Record<string, number> = {};
  setCacheStageSink((name) => {
    if (!(name in stages)) stages[name] = Math.round(performance.now() * 10) / 10;
  });
  const kept = new Map<string, { value: ReturnType<typeof workspaceValue>; round: number }>();
  const open = () => {
    const cache = createWorkspaceCache(SCOPE);
    if (!cache) throw new Error("The phone has no cache directory.");
    return cache;
  };
  let writer: ReturnType<typeof open> | null = null;

  const start = async () => {
    const current = open();
    const hosts = await measured(() => current.readHosts());
    const workspace = await measured(() => current.read(SERVER_ID));
    if (!workspace.value) throw new Error("The workspace cache is empty.");
    const readPages = workspace.value.readPages;
    const pages = await measured(() => readPages());
    const total = hosts.ms + workspace.ms + pages.ms;
    return {
      totalMs: Math.round(total * 10) / 10,
      headMs: Math.round((hosts.ms + workspace.ms) * 10) / 10,
      hosts: { ms: hosts.ms, longestFrameMs: hosts.longestFrameMs, count: hosts.value?.length ?? 0 },
      workspace: {
        ms: workspace.ms,
        longestFrameMs: workspace.longestFrameMs,
        agents: workspace.value.agents.length,
      },
      pages: {
        ms: pages.ms,
        longestFrameMs: pages.longestFrameMs,
        conversations: pages.value?.conversations.length ?? 0,
        channelPages: pages.value?.channelPages.length ?? 0,
        messages: (pages.value?.conversations ?? []).reduce((sum, page) => sum + page.messages.length, 0),
      },
    };
  };

  const background = async (name: string, workload: Workload, mode: "full" | "change") => {
    const previous = kept.get(name);
    if (mode === "full" || !previous || !writer) writer = open();
    const round = (previous?.round ?? 0) + 1;
    const value =
      mode === "change" && previous ? changedOne(previous.value, round, workload) : workspaceValue(workload);
    kept.set(name, { value, round });
    const warmed = {
      conversations: new Set(value.conversations.slice(-5).map((page) => page.agentId)),
      channels: new Set(value.channels.pages.slice(-2).map((page) => page.channel.id)),
    };
    const current = writer;
    const write = await measured(() => current.write(SERVER_ID, value, warmed));
    const hosts = await measured(() => current.writeHosts(HOSTS));
    return {
      mode,
      totalMs: Math.round((write.ms + hosts.ms) * 10) / 10,
      write: { ms: write.ms, longestFrameMs: write.longestFrameMs, blockedMs: write.blockedMs, written: write.value },
      hosts: { ms: hosts.ms, longestFrameMs: hosts.longestFrameMs },
    };
  };

  const seedSession = async (workload: Workload) => {
    const stored = await LockedKeychain.getItemAsync(SESSION_KEY);
    if (stored && !stored.includes(`"apiUrl":"${OFFLINE_API_URL}"`))
      throw new Error("The phone has a signed-in session. Sign out before the measurement.");
    const session = {
      apiUrl: OFFLINE_API_URL,
      sessionToken: "workspace-cache-perf-session",
      user: { id: PERF_USER_ID, email: "perf@openbot.test", name: "Perf", avatarUrl: null, analyticsEnabled: false },
      signIn: "email",
    };
    const cache = openWorkspaceCache(`${OFFLINE_API_URL}:${PERF_USER_ID}`);
    if (!cache) throw new Error("The phone has no cache directory.");
    const hostKeys = trustedHostKeys(OFFLINE_API_URL, PERF_USER_ID);
    for (const host of HOSTS) await hostKeys.set(host.hostId, host.devicePublicKey);
    await cache.writeHosts(HOSTS);
    const value = workspaceValue(workload);
    const written = await cache.write(SERVER_ID, value, {
      conversations: new Set(value.conversations.slice(-5).map((page) => page.agentId)),
      channels: new Set(value.channels.pages.slice(-2).map((page) => page.channel.id)),
    });
    await LockedKeychain.setItemAsync(SESSION_KEY, JSON.stringify(session));
    return { written };
  };

  const breakdown = async (workload: Workload) => {
    const value = workspaceValue(workload);
    const steps: Record<string, number> = {};
    const step = async <T>(name: string, operation: () => T | Promise<T>): Promise<T> => {
      const startedAt = performance.now();
      const result = await operation();
      steps[name] = Math.round((performance.now() - startedAt) * 10) / 10;
      return result;
    };
    const json = await step("stringify", () => JSON.stringify(value));
    const ascii = await step("asciiEscape", () =>
      json.replace(/[\u007f-\uffff]/g, (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`),
    );
    const encoder = new TextEncoder();
    const bytes = await step("textEncode", () => encoder.encode(ascii));
    const key = await step("keyGenerate", () => Crypto.AESEncryptionKey.generate(Crypto.AESKeySize.AES256));
    const sealed = await step("encrypt", () =>
      Crypto.aesEncryptAsync(bytes, key, { additionalData: bytes.subarray(0, 64) }),
    );
    const base64 = await step("combinedBase64", () => sealed.combined("base64"));
    const combined = await step("combinedBytes", () => sealed.combined("bytes"));
    const legacyUri = `${Paths.cache.uri}workspace-cache-perf-legacy.bin`;
    const file = new File(Paths.cache, "workspace-cache-perf-bytes.bin");
    await step("writeBase64Legacy", () => LegacyFileSystem.writeAsStringAsync(legacyUri, base64));
    await step("writeBytesFile", () => file.write(combined));
    await step("infoLegacy", () => LegacyFileSystem.getInfoAsync(legacyUri));
    await step("existsFile", () => file.exists);
    const readBase64 = await step("readBase64Legacy", () => LegacyFileSystem.readAsStringAsync(legacyUri));
    const readBytes = await step("readBytesFile", () => file.bytes());
    const fromBase64 = await step("fromCombinedBase64", () => Crypto.AESSealedData.fromCombined(readBase64));
    await step("fromCombinedBytes", () => Crypto.AESSealedData.fromCombined(readBytes));
    const plain = await step("decrypt", () =>
      Crypto.aesDecryptAsync(fromBase64, key, { output: "bytes", additionalData: bytes.subarray(0, 64) }),
    );
    const decoderSource = typeof TextDecoder === "function" ? String(TextDecoder).slice(0, 80) : "none";
    const text = await step("textDecode", () => new TextDecoder().decode(plain));
    await step("fromCharCodeChunks", () => {
      let out = "";
      for (let index = 0; index < plain.length; index += 8192)
        out += String.fromCharCode(...plain.subarray(index, index + 8192));
      return out;
    });
    const parsed = await step("parse", () => JSON.parse(text));
    await step("parseUnescaped", () => JSON.parse(json));
    await step("validatePages", () => parsed.conversations.map(decodeConversationPage));
    const utf8 = await step("utf8Encode", () => encoder.encode(json));
    await step("utf8Decode", () => new TextDecoder().decode(utf8));
    const pageTexts = value.conversations.map((page) => encoder.encode(JSON.stringify(page)));
    const sealedPages = await step("pageEncryptAll", () =>
      Promise.all(
        pageTexts.map((page) => Crypto.aesEncryptAsync(page, key, { additionalData: bytes.subarray(0, 64) })),
      ),
    );
    const pageBytes = await step("pageCombinedAll", () =>
      Promise.all(sealedPages.map((sealedPage) => sealedPage.combined("bytes"))),
    );
    await step("pageWriteSyncAll", () =>
      pageBytes.map((page, index) => {
        new File(Paths.cache, `workspace-cache-perf-page-${index}.bin`).writeSync(page);
        return index;
      }),
    );
    const readPages = await step("pageReadSyncAll", () =>
      pageBytes.map((_page, index) => new File(Paths.cache, `workspace-cache-perf-page-${index}.bin`).bytesSync()),
    );
    const plainPages = await step("pageDecryptAll", () =>
      Promise.all(
        readPages.map((page) =>
          Crypto.aesDecryptAsync(Crypto.AESSealedData.fromCombined(page), key, {
            output: "bytes",
            additionalData: bytes.subarray(0, 64),
          }),
        ),
      ),
    );
    const pageJsons = await step("pageDecodeAll", () => plainPages.map((page) => new TextDecoder().decode(page)));
    const parsedPages = await step("pageParseAll", () => pageJsons.map((page) => JSON.parse(page)));
    await step("pageValidateAll", () => parsedPages.map(decodeConversationPage));
    for (const index of pageBytes.keys()) new File(Paths.cache, `workspace-cache-perf-page-${index}.bin`).delete();
    file.delete();
    await LegacyFileSystem.deleteAsync(legacyUri, { idempotent: true });
    return { jsonLength: json.length, bytes: bytes.length, decoderSource, steps };
  };

  const calls: Record<string, ControlHandler> = {
    "cache.breakdown": async (args) => JSON.stringify(await breakdown(workloadOf(args[0]))),
    "cache.background": async (args) =>
      JSON.stringify(await background(String(args[0]), workloadOf(args[0]), args[1] === "change" ? "change" : "full")),
    "cache.start": async () => JSON.stringify(await start()),
    "cache.clear": async () => {
      await open().remove(SERVER_ID);
      kept.clear();
      return JSON.stringify({ cleared: true });
    },
    "cache.seedSession": async (args) => JSON.stringify(await seedSession(workloadOf(args[0]))),
    "cache.stages": async (args) => {
      const wanted = String(args[0]);
      const deadline = performance.now() + 30_000;
      while (!(wanted in stages) && performance.now() < deadline)
        await new Promise((resolve) => setTimeout(resolve, 20));
      return JSON.stringify({ stages });
    },
    "cache.clock": async () => JSON.stringify({ performanceNow: performance.now(), dateNow: Date.now() }),
  };
  workloadProbe?.registerCalls(calls);
  return { scope: SCOPE };
}

export const workspaceCachePerfProbe = workloadProbe ? createWorkspaceCachePerfProbe() : null;
