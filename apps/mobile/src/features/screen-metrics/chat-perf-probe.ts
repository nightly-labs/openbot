import type { AttachmentSummary } from "@openbot/contracts/ipc";
import { Directory, File, Paths } from "expo-file-system";
import { router } from "expo-router";
import { downloadMediaFile, mediaFile } from "@/features/chat/components/use-media-file";
import { supportLog } from "@/features/support/model/support-log";
import type { MobileWorkspaceContextValue } from "@/features/workspace/model/workspace-types";
import { type PerfChatKind, setPerfMarkSink } from "./perf-marks";
import { type ControlHandler, workloadProbe } from "./workload-probe";

type WorkspaceReader = () => MobileWorkspaceContextValue;
type ChatKind = PerfChatKind;

const WAIT_MS = 20_000;
const STREAM_STEP_MS = 100;
const SETTLE_FRAMES = 20;

interface ReplyReport {
  id: string;
  visible: number;
  total: number;
  at: number;
}

function afterFrames(count: number): Promise<number> {
  return new Promise((resolve) => {
    const step = (left: number) =>
      requestAnimationFrame(() => (left <= 1 ? resolve(performance.now()) : step(left - 1)));
    step(count);
  });
}

function within<T>(promise: Promise<T>, ms = WAIT_MS): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

function watchOpenFrames() {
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
  return () => {
    watching = false;
    return { longestFrameMs: Math.round(longest), blockedMs: Math.round(blocked) };
  };
}

const round = (value: number | null) => (value === null ? null : Math.round(value));

function createChatPerfProbe() {
  let workspace: WorkspaceReader | null = null;
  const shownListeners = new Set<(at: number) => void>();
  const freshListeners = new Set<(kind: ChatKind, id: string, at: number) => void>();
  const replyListeners = new Set<(report: ReplyReport) => void>();
  const bootAt = Date.now();
  let onlineAt: number | null = null;
  const watchOnline = setInterval(() => {
    if (workspace?.().activeServer.state !== "online") return;
    onlineAt = Date.now();
    clearInterval(watchOnline);
  }, 25);
  const replyIds = new Map<string, number>();
  let stages: Record<string, number> | null = null;
  let stagesFrom = 0;

  const read = () => {
    const current = workspace?.();
    if (!current) throw new Error("The workspace is not ready.");
    return current;
  };

  const nextShown = () =>
    new Promise<number>((resolve) => {
      const listener = (at: number) => {
        shownListeners.delete(listener);
        resolve(at);
      };
      shownListeners.add(listener);
    });

  const nextFresh = (kind: ChatKind, id: string) =>
    new Promise<number>((resolve) => {
      const listener = (doneKind: ChatKind, doneId: string, at: number) => {
        if (doneKind !== kind || doneId !== id) return;
        freshListeners.delete(listener);
        resolve(at);
      };
      freshListeners.add(listener);
    });

  const nextReply = (test: (report: ReplyReport) => boolean) =>
    new Promise<number>((resolve) => {
      const listener = (report: ReplyReport) => {
        if (!test(report)) return;
        replyListeners.delete(listener);
        resolve(report.at);
      };
      replyListeners.add(listener);
    });

  const rows = (kind: ChatKind, id: string, serverId: string) => {
    const current = read();
    if (kind === "agent") return current.conversationStore.get(id)?.messages.length ?? 0;
    return current.channelStore.peek(serverId)?.pages.get(id)?.messages.length ?? 0;
  };

  const home = async () => {
    if (router.canDismiss()) router.dismissAll();
    await afterFrames(SETTLE_FRAMES);
  };

  const open = async (kind: ChatKind, id: string, serverId: string) => {
    await home();
    const cachedRows = rows(kind, id, serverId);
    const startedAt = performance.now();
    stages = {};
    stagesFrom = startedAt;
    const stopFrames = watchOpenFrames();
    const shown = nextShown();
    const alreadyFresh = kind === "agent" && read().conversationStore.isUpToDate(id);
    const fresh = alreadyFresh ? Promise.resolve(startedAt) : nextFresh(kind, id);
    router.push(
      kind === "agent"
        ? { pathname: "/chat/[agentId]", params: { agentId: id, serverId } }
        : { pathname: "/channel/[channelId]", params: { channelId: id, serverId } },
    );
    const shownAt = await within(shown);
    const shownRows = rows(kind, id, serverId);
    await afterFrames(SETTLE_FRAMES);
    const frames = stopFrames();
    const openStages = stages;
    stages = null;
    const freshAt = await within(fresh);
    return {
      kind,
      id,
      cachedRows,
      shownRows,
      stages: openStages,
      frames,
      shownMs: round(shownAt === null ? null : shownAt - startedAt),
      freshMs: round(freshAt === null ? null : freshAt - startedAt),
    };
  };

  const findAttachment = (serverId: string, attachmentId: string): AttachmentSummary => {
    const current = read();
    for (const agent of current.agents) {
      if (agent.serverId !== serverId) continue;
      for (const message of current.conversationStore.get(agent.id)?.messages ?? []) {
        const found = message.attachments?.find((attachment) => attachment.id === attachmentId);
        if (found) return found;
      }
    }
    throw new Error(`Attachment ${attachmentId} is not in a loaded chat.`);
  };

  const attachments = (agentId: string) =>
    (read().conversationStore.get(agentId)?.messages ?? []).flatMap((message) =>
      (message.attachments ?? []).map(({ id, name, size, mimeType }) => ({ id, name, size, mimeType })),
    );

  const download = async (serverId: string, attachmentId: string) => {
    const attachment = findAttachment(serverId, attachmentId);
    const file = mediaFile(serverId, attachment);
    if (file.exists) file.delete();
    const startedAt = performance.now();
    await downloadMediaFile(serverId, attachment, read().downloadAttachment, { tapped: true, wanted: () => true });
    const ms = performance.now() - startedAt;
    return {
      id: attachmentId,
      name: attachment.name,
      bytes: attachment.size,
      ms: Math.round(ms),
      mbPerSecond: Math.round((attachment.size / 1024 / 1024 / (ms / 1000)) * 100) / 100,
    };
  };

  const stream = async (agentId: string, serverId: string, words: number, wordsPerSecond: number) => {
    const opened = await open("agent", agentId, serverId);
    await read().loadLatestMessages(agentId, serverId);
    const conversation = read().conversationStore.get(agentId);
    if (!conversation?.threadId) throw new Error("The chat has no thread.");
    await afterFrames(SETTLE_FRAMES);
    const threadId = conversation.threadId;
    const turnId = `perf-turn-${Date.now()}`;
    const messageId = `${turnId}:reply`;
    const createdAt = new Date().toISOString();
    let revision = conversation.revision;
    const perStep = Math.max(1, Math.round((wordsPerSecond * STREAM_STEP_MS) / 1000));
    replyIds.clear();
    const firstWord = nextReply((report) => report.id === messageId && report.visible > 0);
    workloadProbe?.dispatch(serverId, { type: "turn-started", agentId, threadId, turnId, origin: "user" });
    const firstAt = performance.now();
    let sent = 0;
    let lastAt = firstAt;
    while (sent < words) {
      const count = Math.min(perStep, words - sent);
      const delta = Array.from({ length: count }, (_, index) => `word${sent + index + 1} `).join("");
      sent += count;
      revision += 1;
      lastAt = performance.now();
      workloadProbe?.dispatch(serverId, {
        type: "conversation-delta",
        agentId,
        threadId,
        turnId,
        messageId,
        delta,
        createdAt,
        revision,
        itemType: "assistant",
      });
      if (sent < words) await new Promise((resolve) => setTimeout(resolve, STREAM_STEP_MS));
    }
    const allShown = nextReply(
      (report) => report.id === messageId && report.total >= words && report.visible >= report.total,
    );
    const firstShownAt = await within(firstWord, 60_000);
    const doneAt = await within(allShown, 120_000);
    workloadProbe?.dispatch(serverId, {
      type: "turn-completed",
      agentId,
      threadId,
      turnId,
      status: "completed",
    });
    const stored = read()
      .conversationStore.get(agentId)
      ?.messages.find((message) => message.id === messageId);
    return {
      stored: stored ? { length: stored.text.length, status: stored.status } : null,
      reports: [...replyIds].slice(-5),
      openShownMs: opened.shownMs,
      words,
      wordsPerSecond,
      streamMs: Math.round(lastAt - firstAt),
      firstWordMs: round(firstShownAt === null ? null : firstShownAt - firstAt),
      endLagMs: round(doneAt === null ? null : doneAt - lastAt),
    };
  };

  const urlDownload = async (url: string, mode: string) => {
    const folder = new Directory(Paths.cache, "perf-url-download");
    folder.create({ intermediates: true, idempotent: true });
    const destination = new File(folder, `file-${Date.now()}`);
    const startedAt = performance.now();
    if (mode === "file") await File.downloadFileAsync(url, destination, { idempotent: true });
    else
      await File.createDownloadTask(url, destination, {
        sessionType: mode === "background" ? "background" : "foreground",
      }).downloadAsync();
    const ms = performance.now() - startedAt;
    const bytes = destination.size;
    folder.delete();
    return {
      mode,
      bytes,
      ms: Math.round(ms),
      mbPerSecond: Math.round((bytes / 1024 / 1024 / (ms / 1000)) * 100) / 100,
    };
  };

  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const number = (value: unknown, fallback: number) => (typeof value === "number" ? value : fallback);

  const calls: Record<string, ControlHandler> = {
    "chat.targets": async () => {
      const current = read();
      const serverId = current.activeServer.id;
      return JSON.stringify({
        serverId,
        onlineAfterBootMs: onlineAt === null ? null : onlineAt - bootAt,
        agents: current.agents.filter((agent) => agent.serverId === serverId).map((agent) => agent.id),
        channels: (current.channelStore.peek(serverId)?.channels ?? []).map((channel) => channel.id),
      });
    },
    "chat.open": async (args) =>
      JSON.stringify(await open(args[0] === "channel" ? "channel" : "agent", text(args[1]), text(args[2]))),
    "chat.home": async () => {
      await home();
      return "{}";
    },
    "chat.messages": async (args) =>
      JSON.stringify({
        items: (read().conversationStore.get(text(args[0]))?.messages ?? []).slice(-6).map((message) => ({
          id: message.id,
          createdAt: message.createdAt,
          attachments: message.attachments?.length ?? 0,
        })),
      }),
    "chat.attachments": async (args) => {
      await read().loadLatestMessages(text(args[0]), text(args[1]));
      return JSON.stringify({ items: attachments(text(args[0])) });
    },
    "chat.download": async (args) => JSON.stringify(await download(text(args[0]), text(args[1]))),
    "chat.urlDownload": async (args) => JSON.stringify(await urlDownload(text(args[0]), text(args[1]))),
    "chat.log": async (args) =>
      JSON.stringify({
        items: supportLog
          .entries()
          .filter((entry) => entry.message.includes(text(args[0])))
          .slice(-12)
          .map((entry) => `${entry.time} ${entry.message.slice(0, 240)}`),
      }),
    "chat.stream": async (args) =>
      JSON.stringify(await stream(text(args[0]), text(args[1]), number(args[2], 300), number(args[3], 50))),
  };
  workloadProbe?.registerCalls(calls);

  setPerfMarkSink({
    stage: (name) => {
      if (stages && !(name in stages)) stages[name] = Math.round(performance.now() - stagesFrom);
    },
    historyShown: () => {
      const at = performance.now();
      for (const listener of [...shownListeners]) listener(at);
    },
    fresh: (kind, id) => {
      const at = performance.now();
      for (const listener of [...freshListeners]) listener(kind, id, at);
    },
    replyVisible: (id, visible, total) => {
      if (replyListeners.size === 0) return;
      replyIds.set(id, visible);
      const report = { id, visible, total, at: performance.now() };
      for (const listener of [...replyListeners]) listener(report);
    },
  });

  return {
    readWorkspace: (reader: WorkspaceReader) => {
      workspace = reader;
      return () => {
        if (workspace === reader) workspace = null;
      };
    },
  };
}

export const chatPerfProbe = workloadProbe ? createChatPerfProbe() : null;
