import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_PROVIDERS,
  type AgentTask,
  type ArchivedAgentTasksCursor,
  type ConversationMessage,
  DEFAULT_VOICE_MODEL_ID,
  decodeMeetModelSettings,
  isAgentTasksSnapshot,
  isArchivedAgentTasksPage,
  isConversationSnapshot,
  isQueuedMessageReceipt,
  type MeetModelId,
  type MeetModelRequest,
  type MeetModelSettings,
  type QueuedMessageReceipt,
} from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_ARCHIVED_THREADS_ROUTES } from "@openbot/contracts/team-protocol/agent-archived-threads-v1";
import { AGENT_MEET_MODEL_CAPABILITY, MEET_MODEL_ROUTE } from "@openbot/contracts/team-protocol/agent-meet-model-v1";
import { AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import {
  AGENT_MEET_CAPABILITY,
  AGENT_MEET_RECOVERY_CAPABILITY,
  readTeamHostCompatibility,
  TEAM_CURRENT_CAPABILITIES,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import { teamHttpCodec } from "@openbot/contracts/team-protocol/http-codecs";
import { SPOKEN_MESSAGE_ROUTES } from "@openbot/contracts/team-protocol/spoken-message-v1";
import { TEAM_APP_VERSION_HEADER, TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol/v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { sourceText, sourceTextValues } from "@openbot/i18n/source";
import {
  appendMeetMessage,
  type MeetAction,
  type MeetTranscript,
  meetLine,
} from "@openbot/team-client/meet-transcript";
import { Effect } from "effect";
import type { WebContents } from "electron";
import { strFromU8, unzipSync } from "fflate";
import { projectChatMessages } from "../apps/mobile/src/features/chat/model/chat-messages";
import { conversationMessageId } from "../apps/mobile/src/features/workspace/model/conversation";
import { meetAvatar } from "../src/backend/agent/meet-avatar";
import { makeMeetFile } from "../src/backend/agent/meet-files";
import { savedMeetingContext } from "../src/backend/agent/meet-notes";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import type { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import type { MeetAvatar } from "../src/backend/meet-avatar-stream";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { createMeetModels } from "../src/main/host-voice-model";
import { TeamApiServer } from "../src/main/team-api-server";
import { TeamStore } from "../src/main/team-store";

function testModels(root: string, unavailable = new Set<MeetModelId>()) {
  return createMeetModels(join(root, "meet-model.json"), () => ({
    getModelStatuses: () =>
      Effect.succeed(
        (
          [
            DEFAULT_VOICE_MODEL_ID,
            "groq-whisper-large-v3-turbo",
            "whisper-turbo",
            "elevenlabs-scribe-v2-realtime",
            "bark-3.0-plus",
          ] as const
        )
          .filter((modelId) => !unavailable.has(modelId))
          .map((modelId) => ({
            modelId,
            phase: "ready" as const,
            progress: null,
            message: null,
          })),
      ),
  }));
}

function isTranscript(message: { itemType?: string | undefined }) {
  return message.itemType === "call-transcript" || message.itemType === "call-transcript-speaker";
}

export interface TestChat {
  name: string;
  avatar: (page: WebContents) => Promise<MeetAvatar>;
  messages: string[];
  statuses: string[];
  expectRegularMessage: (text: string, senderId?: string) => Promise<void>;
  checkBrowserRetry: () => Promise<void>;
  calls: () => MeetTranscript<ConversationMessage>[];
  control: (action: MeetAction, callId: string, key?: string) => Promise<string>;
  verifyRemote: (callId: string, fileId?: string, liveModel?: boolean) => Promise<void>;
  models: (input: MeetModelRequest) => Promise<MeetModelSettings>;
  transcribedBy: MeetModelId[];
  holdTranscription: () => () => void;
  unavailableModels: Set<MeetModelId>;
  verifyModels: (callId: string) => Promise<void>;
  taskStatus: (taskId: string) => { state: string; progress: string | null };
  verifyProtected: (taskId: string) => Promise<void>;
  notes: (taskId: string) => string | undefined;
  fillOpenThreads: () => (summaryId: string) => void;
  askAfterCall: (taskId: string) => Promise<() => string | undefined>;
  finishFollowUp: (taskId: string) => Promise<void>;
  queueFollowUp: (taskId: string) => Promise<void>;
  stopTask: (taskId: string) => Promise<void>;
  threadMessages: (taskId: string) => ConversationMessage[];
  verifyDocument: (taskId: string) => Promise<{ id: string; text: string }>;
  verifyWork: (taskId: string) => Promise<void>;
  command: (text: string, clientMessageId?: string) => Promise<string>;
  append: (text: string) => Promise<void>;
}

export function checkMeetingWorkbook() {
  const clean = (text: string) => text.replaceAll("test_secret", "removed");
  const file = makeMeetFile(
    {
      tool: "create_spreadsheet",
      name: "../../launch.xlsx",
      rows: [
        ["Item", "Amount"],
        ["<script>test_secret</script>", 45],
        ["=1+2", true],
      ],
    },
    clean,
  );
  assert.equal(file.name, "launch.xlsx");
  const xml = unzipSync(file.bytes)["xl/worksheets/sheet1.xml"];
  assert(xml);
  const data = strFromU8(xml);
  assert.doesNotMatch(data, /<f[ >]|test_secret|<script>/iu);
  assert.match(data, /=1\+2/u);
  assert.match(data, /<v>45<\/v>/u);
}

async function checkRemoteArchive(
  root: string,
  browser: BrowserHost,
  mailbox: MailboxStore,
  agents: AgentService,
  agentId: string,
  taskId: string,
  fileId: string,
) {
  const team = new TeamStore(join(root, "team.json"));
  await runCauseEffect(team.initialize());
  await runCauseEffect(team.configure("Meet Test", "owner", crypto.randomUUID()));
  const server = new TeamApiServer({ store: team, agents, agentTasks: agents, browser, mailbox, appVersion: "0.43.0" });
  try {
    const port = await runCauseEffect(server.start());
    const session = team.openRemoteSession({
      sessionId: crypto.randomUUID(),
      membershipId: "admin",
      userId: "admin",
      role: "admin",
    });
    const read = async (path: string, input: { before: ArchivedAgentTasksCursor | null } | { taskId: string }) => {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: "POST",
        headers: {
          [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
          [TEAM_APP_VERSION_HEADER]: "0.43.0",
          ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES),
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({ agentId, ...input }),
      });
      assert.equal(response.status, 200, path);
      return response.json();
    };
    const recent = await read(AGENT_ARCHIVED_THREADS_ROUTES.list, { before: null });
    assert(isArchivedAgentTasksPage(recent));
    assert(recent.hasMore && !recent.tasks.some((task) => task.id === taskId));
    const last = recent.tasks.at(-1);
    assert(last);
    const previous = await read(AGENT_ARCHIVED_THREADS_ROUTES.list, {
      before: { updatedAt: last.updatedAt, threadId: last.threadId },
    });
    assert(isArchivedAgentTasksPage(previous));
    assert(previous.tasks.some((task) => task.id === taskId && task.state === "closed"));
    const work = await read(AGENT_TASKS_ROUTES.read, { taskId });
    assert(isConversationSnapshot(work));
    assert.equal(work.threadId, taskId);
    assert.equal(work.messages.find((message) => message.id === fileId)?.attachments?.[0]?.name, "Notes.txt");
  } finally {
    await runCauseEffect(server.stop());
  }
}

export async function checkInterruptedCall(root: string, browser: BrowserHost) {
  const folder = join(root, "restart");
  const home = join(folder, "home");
  const db = new OpenBotDatabase(folder);
  const initial = new AgentStore(folder, home, db);
  await runCauseEffect(initial.initialize());
  const profile = { name: "Notes", description: "Test transcript", avatarSeed: "notes", avatarHue: 245 as const };
  const id = (await runCauseEffect(initial.createAgent(profile))).id;
  const threadId = initial.ensureThreadIdNow(id);
  const time = Date.now() - 3_600_000;
  const history: ConversationMessage[] = [];
  let parent: string | undefined;
  function add(text: string, itemType?: string) {
    const author = itemType ? "system" : "user";
    const index = history.length;
    const message: ConversationMessage = {
      author,
      source: author,
      id: `saved-${index}`,
      status: "completed",
      createdAt: new Date(time + index).toISOString(),
      text,
      ...(itemType ? { itemType } : {}),
      ...(parent ? { replyToMessageId: parent } : {}),
    };
    history.push(message);
    return message.id;
  }
  const invite = add("join here https://meet.google.com/abc-defg-hij");
  const call = add(sourceText("status.agent.meetJoining", { guest: profile.name }), "call-status");
  parent = call;
  add(sourceText("status.agent.meetJoined"), "call-status");
  for (let i = 0; i < 287; i++) add(`Alex\nLine ${i + 1}`, "call-transcript-speaker");
  add(sourceText("status.agent.meetPosted", { text: "I counted 287 lines." }), "call-status");
  const threads = new AgentThreadStore(db);
  const createThread = (title: string) => threads.create({ agentId: id, title, origin: "agent", titleSource: "agent" });
  const unrelated = createThread("Other work");
  const { taskId } = createThread(sourceText("status.agent.meetThreadTitle", { time: "09:15" }));
  const files = new MailboxStore(folder, initial.sharedRoot, db);
  await runCauseEffect(files.initialize());
  const fileId = crypto.randomUUID();
  const reply = "I counted 287 lines.";
  const attachment = await runCauseEffect(
    files.stageGeneratedBytes({
      bytes: Buffer.from(reply),
      name: "Notes.txt",
      mimeType: "text/plain",
      ownerAgentId: id,
      ownerThreadId: taskId,
    }),
  );
  const answerId = crypto.randomUUID();
  db.persistConversationChanges({
    agentId: id,
    threadId: taskId,
    activeTurnId: null,
    changedMessages: [
      {
        id: answerId,
        author: "assistant",
        source: "assistant",
        text: reply,
        createdAt: new Date(time).toISOString(),
        status: "completed",
      },
    ],
    eventType: "thread.meeting",
  });
  files.persistGeneratedAttachmentsWithConversation(
    {
      agentId: id,
      threadId: taskId,
      activeTurnId: null,
      revision: 1,
      messages: [
        {
          id: fileId,
          author: "assistant",
          source: "assistant",
          text: "",
          createdAt: new Date(time + 1).toISOString(),
          status: "completed",
          itemType: "agent_attachment",
          attachments: [attachment],
        },
      ],
    },
    "response.attachments-added",
    { messageId: fileId, attachmentId: attachment.id },
    [attachment.id],
  );
  add(sourceText("status.agent.meetThread", { id: taskId }), "call-status");
  add(sourceText("status.agent.meetFile", { id: fileId, mode: "link", name: "Notes.txt" }), "call-status");
  add(sourceText("status.agent.meetFilePublished", { id: fileId }), "call-status");
  db.persistConversationChanges({
    agentId: id,
    threadId,
    activeTurnId: null,
    changedMessages: history,
    eventType: "conversation.updated",
  });
  db.close();
  const database = new OpenBotDatabase(folder);
  const store = new AgentStore(folder, home, database);
  const mailbox = new MailboxStore(folder, store.sharedRoot, database);
  const service = new AgentService({
    store,
    mailbox,
    browser,
    meet: { browser, models: testModels(root), transcribe: () => Effect.succeed("") },
    preferredProvider: "codex",
    offProviders: [...AGENT_PROVIDERS],
    promptSuggestions: () => false,
    finishCheck: false,
  });
  try {
    await runCauseEffect(service.initialize());
    const owner = store.get(id);
    assert(owner);
    const context = savedMeetingContext(database, owner, taskId, "What did Alex say?");
    assert(context);
    assert(
      context.includes('"text":"Line 1"') &&
        context.includes('"text":"Line 287"') &&
        context.includes("I counted 287 lines."),
    );
    assert(!context.includes("Notes.txt") && !context.includes("meet.google.com"));
    assert.equal(savedMeetingContext(database, owner, unrelated.threadId, "What did Alex say?"), undefined);
    assert.equal(savedMeetingContext(database, { ...owner, id: "other" }, taskId, "What did Alex say?"), undefined);
    const all = () => database.readConversation(id, threadId).messages;
    assert.equal(all().at(-1)?.text, sourceText("status.agent.meetInterrupted"));
    assert.equal(all().at(-1)?.replyToMessageId, call);
    assert.equal(all().filter(isTranscript).length, 287);
    const interrupted = projectChatMessages(all()).filter((message) => message.kind === "meet");
    assert.equal(interrupted.length, 1);
    const transcript = interrupted[0]?.call;
    assert.equal(transcript?.lines.length, 288);
    assert.equal(transcript.taskId, taskId);
    const around = all().slice(23, 45);
    const excerpt = projectChatMessages(around, null, null, undefined, true).find((row) => row.kind === "meet");
    assert.equal(excerpt?.kind, "meet");
    assert.equal(excerpt.call.phase, "partial");
    assert.equal(excerpt.id, call);
    assert.equal(excerpt.call.lines.length, 22);
    const latestMessages = projectChatMessages(around).find((row) => row.kind === "meet");
    assert.equal(latestMessages?.kind, "meet");
    assert.equal(latestMessages.call.phase, "live");
    assert.equal(latestMessages.id, excerpt.id);
    const finished = projectChatMessages(all(), null, null, undefined, true).find((row) => row.kind === "meet");
    assert.equal(finished?.kind, "meet");
    assert.equal(finished.call.phase, "failed");
    const tasks = () => service.listTasks(id).tasks;
    const archived = () => service.listArchivedTasks({ agentId: id, before: null }).tasks;
    assert.equal(tasks().find((task) => task.id === unrelated.taskId)?.state, "idle");
    assert.equal(tasks().find((task) => task.id === taskId)?.state, "closed");
    assert(archived().some((task) => task.id === taskId));
    const work = service.readTask(id, transcript.taskId);
    const document = work.messages.find((message) => message.id === fileId)?.attachments?.[0];
    assert(document);
    const path = mailbox.attachmentPath(document.id);
    assert(path);
    assert.equal(await readFile(path, "utf8"), reply);
    assert.throws(() => service.readTask("other", taskId));
    const page = { agentId: id, taskId, beforeMessageId: fileId };
    assert(service.readTaskPage({ ...page, limit: 0 }).hasOlder);
    assert.equal(service.readTaskPage({ ...page, limit: 1 }).conversation.messages[0]?.id, answerId);
    assert.equal(tasks().find((task) => task.id === taskId)?.state, "closed");
    const saved = new AgentThreadStore(database);
    for (let i = 0; i <= INPUT_LIMITS.agentTasks; i++) {
      const next = saved.create({ agentId: id, title: `Other ${i}`, origin: "agent", titleSource: "agent" });
      saved.close(next.taskId);
    }
    assert(!tasks().some((task) => task.id === taskId));
    await checkRemoteArchive(folder, browser, mailbox, service, id, taskId, fileId);
    assert(saved.task(taskId)?.closedAt);
    service.reopenTask({ agentId: id, taskId });
    assert.equal(tasks().find((task) => task.id === taskId)?.state, "idle");
    assert.equal(service.readTask(id, taskId).messages.at(-1)?.id, fileId);
    assert.equal(transcript.lines.length, 288);
    assert.equal(transcript.ids.length, all().filter((message) => message.author === "system").length);
    await assert.rejects(
      runCauseEffect(service.sendMessage({ agentId: id, replyToMessageId: call, text: `/meet share-link ${fileId}` })),
    );
    const speech = transcript.lines[0];
    const answer = transcript.lines.at(-1);
    assert(speech && answer);
    assert.deepEqual(meetLine(speech.itemType, speech.text, transcript.guest), {
      speaker: "Alex",
      text: "Line 1",
      notice: false,
    });
    assert.deepEqual(meetLine(answer.itemType, answer.text, transcript.guest), {
      speaker: profile.name,
      text: "I counted 287 lines.",
      notice: false,
    });
    assert.equal(interrupted[0]?.call.phase, "failed");
    assert.equal(interrupted[0]?.call.id, call);
    const input = { agentId: id, text: "/meet reconnect", replyToMessageId: call };
    await assert.rejects(runCauseEffect(service.sendQueuedMessage(input)), /cannot start a call/u);
    await assert.rejects(runCauseEffect(service.sendMessage({ ...input, taskId })), /cannot start a call/u);
    await assert.rejects(runCauseEffect(service.sendMessage(input, undefined, undefined, true)));
    await assert.rejects(runCauseEffect(service.sendMessage(input, undefined, undefined, false, false)));
    await assert.rejects(runCauseEffect(service.sendMessage({ ...input, replyToMessageId: invite })));
    const resumed = await runCauseEffect(service.sendMessage(input));
    const start = all().find((message) => message.id === resumed.messageId);
    assert.equal(start?.replyToMessageId, invite);
    assert.equal(start?.text, sourceText("status.agent.meetJoining", { guest: profile.name }));
    await runCauseEffect(service.stopMeet());
    assert.equal(all().at(-1)?.text, sourceText("status.agent.meetEnded"));
    assert.equal(all().filter(isTranscript).length, 287);
    const stopped = projectChatMessages(all()).filter((message) => message.kind === "meet");
    assert.deepEqual(
      stopped.map((message) => message.call.phase),
      ["failed", "ended"],
    );
    assert.equal(stopped[1]?.call.id, conversationMessageId(resumed, id));
    add(sourceText("status.agent.meetEnded"), "call-status");
    parent = add(sourceText("status.agent.meetJoining", { guest: profile.name }), "call-status");
    add(sourceText("status.agent.meetThread", { id: taskId }), "call-status");
    add(sourceText("status.agent.meetFile", { id: fileId, mode: "link", name: "Notes.txt" }), "call-status");
    add(sourceText("status.agent.meetFileShared", { id: fileId }), "call-status");
    const reconnected = projectChatMessages(history).filter((message) => message.kind === "meet");
    assert.deepEqual(
      reconnected.map(({ call }) => call.taskId),
      [taskId, taskId],
    );
    assert.deepEqual(
      reconnected.map(({ call }) => call.lines.length),
      [288, 0],
    );
    assert.equal(
      reconnected.flatMap(({ call }) => call.ids).length,
      history.filter((message) => message.author === "system").length,
    );
    assert.equal(tasks().find((task) => task.id === taskId)?.state, "idle");
    await assert.rejects(runCauseEffect(service.sendMessage(input)));
    await runCauseEffect(service.clearAgentContext(id));
    assert.equal(savedMeetingContext(database, owner, taskId, "What did Alex say?"), undefined);
    assert.equal(all().filter(isTranscript).length, 287);
  } finally {
    await runCauseEffect(service.stop());
    database.close();
  }
}

class MeetingLookupDatabase extends OpenBotDatabase {
  readonly lookedUp: string[] = [];

  override meetingMessages(agentId: string, mainThreadId: string, threadId: string, marker: string) {
    this.lookedUp.push(threadId);
    return super.meetingMessages(agentId, mainThreadId, threadId, marker);
  }
}

export async function checkMeetDelivery(
  root: string,
  browser: BrowserHost,
  waitFor: (check: () => Promise<boolean>) => Promise<boolean>,
) {
  const folder = join(root, "delivery");
  const home = join(folder, "home");
  const database = new MeetingLookupDatabase(folder);
  const store = new AgentStore(folder, home, database);
  const mailbox = new MailboxStore(folder, store.sharedRoot, database);
  const threads = new AgentThreadStore(database);
  const makeService = (enabled: boolean) =>
    new AgentService({
      store,
      mailbox,
      browser,
      ...(enabled ? { meet: { browser, models: testModels(root), transcribe: () => Effect.succeed("") } } : {}),
      preferredProvider: "codex",
      offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
      promptSuggestions: () => false,
      finishCheck: false,
    });
  const delivered = async (receipt: QueuedMessageReceipt, text: string) => {
    const [target] = receipt.deliveries;
    assert(target && receipt.deliveries.length === 1);
    const delivery = () => mailbox.getDelivery(target.id)?.delivery;
    assert.equal(delivery()?.text, text);
    await waitFor(async () => {
      const current = delivery();
      assert.notEqual(current?.status, "failed", current?.error ?? "Delivery failed.");
      return current?.status === "completed";
    });
  };
  let service = makeService(false);
  try {
    await runCauseEffect(service.initialize());
    const profile = { name: "Notes", description: "Test delivery", avatarSeed: "notes", avatarHue: 245 as const };
    const agent = await runCauseEffect(service.createAgentProfile(profile));
    const agentId = agent.id;
    const link = "https://meet.google.com/abc-defg-hij";
    const text = "/meet leave";
    const other = threads.create({ agentId, title: "Other", origin: "agent", titleSource: "agent" });
    const meeting = threads.create({ agentId, title: "Call", origin: "agent", titleSource: "agent" });
    threads.rename(meeting.threadId, "Renamed");
    await delivered(await runCauseEffect(service.sendMessage({ agentId, text: link })), link);
    const chat = await runCauseEffect(service.readConversation(agentId));
    assert(chat.messages.some((item) => item.author === "assistant" && item.text === "Guest call guidance received."));
    await delivered(await runCauseEffect(service.sendQueuedMessage({ agentId, text })), text);
    await delivered(await runCauseEffect(service.sendMessage({ agentId, text, taskId: other.taskId })), text);
    const team = new TeamStore(join(folder, "team.json"));
    await runCauseEffect(team.initialize());
    await runCauseEffect(team.configure("Meet Test", "owner", crypto.randomUUID()));
    const server = new TeamApiServer({
      store: team,
      agents: service,
      agentTasks: service,
      browser,
      mailbox,
      appVersion: "0.43.0",
    });
    try {
      const port = await runCauseEffect(server.start());
      for (const role of ["member", "admin"] as const) {
        const session = team.openRemoteSession({
          sessionId: crypto.randomUUID(),
          membershipId: role,
          userId: role,
          role,
        });
        const message = role === "member" ? link : "/meet";
        const path = TEAM_API_ROUTES.agent.messages(agentId);
        const response = await fetch(`http://127.0.0.1:${port}${path}`, {
          method: "POST",
          headers: {
            [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
            [TEAM_APP_VERSION_HEADER]: "0.43.0",
            ...teamCapabilityHeaders(
              TEAM_PROTOCOL_V10,
              TEAM_CURRENT_CAPABILITIES.filter((cap) => cap !== AGENT_MEET_CAPABILITY),
            ),
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.sessionToken}`,
          },
          body: JSON.stringify({ text: message, clientMessageId: crypto.randomUUID() }),
        });
        assert.equal(response.status, 202);
        const receipt = teamHttpCodec(TEAM_PROTOCOL_V10).decodeResponse(
          "POST",
          path,
          response.status,
          await response.json(),
        );
        assert(isQueuedMessageReceipt(receipt));
        await delivered(receipt, message);
      }
    } finally {
      await runCauseEffect(server.stop());
    }
    const threadId = store.get(agentId)?.threadId;
    assert(threadId);
    assert.deepEqual(database.readConversationMessagesOfItemType(agentId, threadId, "call-status"), []);
    assert.deepEqual(database.lookedUp, []);
    const callId = crypto.randomUUID();
    const lines: ConversationMessage[] = [
      { id: callId, text: sourceText("status.agent.meetJoining", { guest: "Notes" }) },
      { text: sourceText("status.agent.meetThread", { id: meeting.taskId }) },
      { text: "The test room is blue.", itemType: "call-transcript" },
      { text: sourceText("status.agent.meetEnded") },
    ].map((line, index) => ({
      author: "system",
      source: "system",
      id: line.id ?? crypto.randomUUID(),
      itemType: line.itemType ?? "call-status",
      text: line.text,
      status: "completed",
      createdAt: new Date(Date.now() + index).toISOString(),
      ...(index ? { replyToMessageId: callId } : {}),
    }));
    database.persistConversationChanges({
      agentId,
      threadId,
      activeTurnId: null,
      changedMessages: lines,
      eventType: "conversation.updated",
    });
    await runCauseEffect(service.stop());
    service = makeService(true);
    await runCauseEffect(service.initialize());
    const followUp = "What color is the test room?";
    for (const { taskId } of [other, meeting]) {
      await delivered(await runCauseEffect(service.sendMessage({ agentId, text: followUp, taskId })), followUp);
    }
    assert.deepEqual(database.lookedUp, [meeting.threadId]);
    const sent = service.readTask(agentId, meeting.taskId).messages;
    assert(sent.some((message) => message.author === "assistant" && message.text === "The test room is blue."));
    assert(
      !service.readTask(agentId, other.taskId).messages.some((message) => message.text === "The test room is blue."),
    );
  } finally {
    await runCauseEffect(service.stop());
    database.close();
  }
}

interface PendingFollowUp {
  agentId: string;
  taskId: string;
  deliveryId: string;
}

async function checkDeferredArchive(root: string, browser: BrowserHost, followUp: PendingFollowUp) {
  const { agentId, taskId, deliveryId } = followUp;
  const folder = join(root, "agent-data");
  for (const firstRestart of [true, false]) {
    const database = new OpenBotDatabase(folder);
    const store = new AgentStore(folder, join(root, "home"), database);
    const mailbox = new MailboxStore(folder, store.sharedRoot, database);
    const service = new AgentService({
      store,
      mailbox,
      browser,
      offProviders: [...AGENT_PROVIDERS],
      promptSuggestions: () => false,
      finishCheck: false,
    });
    try {
      const state = () => service.listTasks(agentId).tasks.find((task) => task.id === taskId)?.state;
      const beforeProviderStart = Effect.gen(function* () {
        if (!firstRestart) {
          assert.equal(state(), "idle");
          return;
        }
        assert.equal(state(), "queued");
        assert.equal(mailbox.queuedTaskMessages(agentId, taskId)[0]?.deliveryId, deliveryId);
        yield* service.cancelQueuedMessage(agentId, deliveryId).pipe(Effect.orDie);
        assert.equal(state(), "closed");
        assert(service.readTask(agentId, taskId).messages.length > 0);
        service.reopenTask({ agentId, taskId });
        assert.equal(state(), "idle");
      });
      await runCauseEffect(service.initialize({ beforeProviderStart }));
      const link = "https://meet.google.com/abc-defg-hij";
      for (const text of [link, `join here ${link}`, `/meet ${link}`, "/meet leave"]) {
        await assert.rejects(runCauseEffect(service.sendMessage({ agentId, text })), /is off in OpenBot/u);
        await assert.rejects(runCauseEffect(service.sendQueuedMessage({ agentId, text })), /is off in OpenBot/u);
      }
      assert.equal(state(), "idle");
    } finally {
      await runCauseEffect(service.stop());
      database.close();
    }
  }
}

export async function testTranscript(
  root: string,
  browser: BrowserHost,
  transcribe: (audio: ArrayBufferLike) => Promise<string>,
  run: (chat: TestChat) => Promise<void>,
) {
  let followUp: PendingFollowUp | undefined;
  const replies = process.argv.includes("--meet-chat") || process.argv.includes("--corrections");
  const folder = join(root, "agent-data");
  const database = new OpenBotDatabase(folder);
  const store = new AgentStore(folder, join(root, "home"), database);
  const mailbox = new MailboxStore(folder, store.sharedRoot, database);
  const unavailableModels = new Set<MeetModelId>();
  const models = testModels(root, unavailableModels);
  await runCauseEffect(models.load());
  const transcribedBy: MeetModelId[] = [];
  let pendingTranscription: Promise<void> | undefined;
  const agents = new AgentService({
    store,
    mailbox,
    browser,
    meet: {
      browser,
      models,
      transcribe: (pcm, modelId) => {
        transcribedBy.push(modelId);
        if (modelId === "elevenlabs-scribe-v2-realtime") return Effect.fail(new Error("Service unavailable."));
        return Effect.tryPromise(async () => {
          await pendingTranscription;
          return transcribe(pcm.buffer);
        });
      },
    },
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => !replies || provider !== "codex"),
    promptSuggestions: () => false,
    finishCheck: false,
  });
  try {
    await runCauseEffect(agents.initialize());
    const profile = {
      name: "Chief",
      description: "Take meeting notes.",
      avatarSeed: "chief",
      avatarHue: 245 as const,
    };
    const agent = replies
      ? await runCauseEffect(agents.createAgentProfile(profile))
      : await runCauseEffect(store.createAgent(profile));
    const calls = () => {
      const current = store.get(agent.id);
      assert(current?.threadId);
      const history = database.readConversation(agent.id, current.threadId);
      const result: MeetTranscript<ConversationMessage>[] = [];
      for (const message of history.messages) {
        const previous = result.at(-1);
        const next = appendMeetMessage(previous, message, message.text);
        if (next && next !== previous) result.push(next);
      }
      return result;
    };
    const control = async (action: MeetAction, callId: string, key: string = crypto.randomUUID()) => {
      const receipt = await runCauseEffect(
        agents.sendMessage({
          agentId: agent.id,
          text: `/meet ${action}`,
          replyToMessageId: callId,
          clientMessageId: key,
        }),
      );
      assert.equal(receipt.deliveries.length, 0);
      return receipt.messageId;
    };
    const messages: string[] = [];
    const statuses: string[] = [];
    const observed = new Map<string, string>();
    agents.on("event", (event) => {
      if (
        event.type !== "conversation" ||
        event.snapshot.agentId !== agent.id ||
        event.snapshot.threadId !== store.get(agent.id)?.threadId
      )
        return;
      statuses.splice(
        0,
        statuses.length,
        ...event.snapshot.messages.filter((m) => m.itemType === "call-status").map((m) => m.text),
      );
      const lines = event.snapshot.messages.filter(isTranscript);
      for (const line of lines) observed.set(line.id, line.text);
      messages.splice(0, messages.length, ...lines.map((message) => message.text));
    });
    await run({
      name: agent.name,
      calls,
      transcribedBy,
      unavailableModels,
      holdTranscription: () => {
        const { promise, resolve } = Promise.withResolvers<void>();
        pendingTranscription = promise;
        return () => {
          pendingTranscription = undefined;
          resolve();
        };
      },
      models: (input) => runCauseEffect(agents.meetModelSettings(input)),
      verifyModels: async (id) => {
        const settings = (input: MeetModelRequest) => runCauseEffect(agents.meetModelSettings(input));
        const first = await settings({ callId: id });
        assert.equal(first.modelId, DEFAULT_VOICE_MODEL_ID);
        assert.equal(first.defaultModelId, DEFAULT_VOICE_MODEL_ID);
        assert(!first.available.includes("bark-3.0-plus") && !first.available.includes("groq-whisper-large-v3"));
        await assert.rejects(settings({ callId: id, modelId: "groq-whisper-large-v3" }));
        await assert.rejects(settings({ callId: crypto.randomUUID(), modelId: "whisper-turbo" }));
        await settings({ callId: null, modelId: "whisper-turbo" });
        const saved = testModels(root);
        await runCauseEffect(saved.load());
        assert.equal(saved.defaultModel(), "whisper-turbo");
        assert.equal((await settings({ callId: id })).modelId, DEFAULT_VOICE_MODEL_ID);
        const changed = await settings({ callId: id, modelId: "groq-whisper-large-v3-turbo" });
        assert.equal(changed.modelId, "groq-whisper-large-v3-turbo");
        assert.equal(calls().at(-1)?.modelId, changed.modelId);
        assert.equal((await settings({ callId: null })).modelId, "whisper-turbo");
      },
      control,
      taskStatus: (taskId) => {
        let task = agents.listTasks(agent.id).tasks.find((item) => item.id === taskId);
        if (!task) {
          let page = agents.listArchivedTasks({ agentId: agent.id, before: null });
          for (;;) {
            task = page.tasks.find((item) => item.id === taskId);
            const last = page.tasks.at(-1);
            if (task || !page.hasMore || !last) break;
            page = agents.listArchivedTasks({
              agentId: agent.id,
              before: { updatedAt: last.updatedAt, threadId: last.threadId },
            });
          }
        }
        assert(task);
        return { state: task.state, progress: task.progress };
      },
      fillOpenThreads: () => {
        const threads = new AgentThreadStore(database);
        const filled: string[] = [];
        const count = INPUT_LIMITS.agentTasks - threads.openTaskIds(agent.id).length;
        for (let i = 0; i < count; i++) {
          const slot = threads.create({ agentId: agent.id, title: `Busy ${i}`, origin: "user", titleSource: "auto" });
          filled.push(slot.taskId);
        }
        assert.equal(threads.openTaskIds(agent.id).length, INPUT_LIMITS.agentTasks);
        return (summaryId) => {
          assert(threads.task(summaryId)?.closedAt);
          const stillOpen = threads.openTaskIds(agent.id);
          assert.equal(stillOpen.length, INPUT_LIMITS.agentTasks);
          for (const id of filled) {
            assert(stillOpen.includes(id));
            threads.close(id);
          }
        };
      },
      verifyProtected: async (taskId) => {
        const input = { agentId: agent.id, taskId };
        assert.equal(agents.listTasks(agent.id).tasks.find((task) => task.id === taskId)?.liveMeeting, true);
        await assert.rejects(runCauseEffect(agents.closeTask(input)), /Wait until the meeting ends/u);
        await assert.rejects(runCauseEffect(agents.deleteTask(input)), /Wait until the meeting ends/u);
        assert.equal(agents.readTask(agent.id, taskId).threadId, taskId);
      },
      notes: (taskId) => {
        const notes = agents
          .readTask(agent.id, taskId)
          .messages.filter((message) => message.itemType === "meet-summary");
        assert(notes.length <= 1);
        return notes[0]?.text;
      },
      askAfterCall: async (taskId) => {
        const input = { agentId: agent.id, taskId };
        agents.reopenTask(input);
        const before = new Set(agents.readTask(agent.id, taskId).messages.map((item) => item.id));
        const receipt = await runCauseEffect(
          agents.sendMessage({
            ...input,
            text: "From the saved transcript only, what equipment did the speaker say the meeting room has? Answer in one sentence. Do not use any tools.",
          }),
        );
        assert.equal(receipt.deliveries.length, 1);
        return () => {
          const snapshot = agents.readTask(agent.id, taskId);
          if (snapshot.activeTurnId) return;
          return snapshot.messages.findLast(
            (item) => !before.has(item.id) && item.author === "assistant" && item.status === "completed" && item.text,
          )?.text;
        };
      },
      finishFollowUp: async (taskId) => {
        await runCauseEffect(agents.closeTask({ agentId: agent.id, taskId }));
      },
      queueFollowUp: async (taskId) => {
        const receipt = await runCauseEffect(
          mailbox.enqueue({
            sender: { kind: "user" },
            recipientAgentIds: [agent.id],
            text: "Check my notes again.",
            taskId,
          }),
        );
        const delivery = receipt.deliveries[0];
        assert(delivery);
        followUp = { agentId: agent.id, taskId, deliveryId: delivery.id };
      },
      stopTask: async (taskId) => {
        await runCauseEffect(agents.stopTask({ agentId: agent.id, taskId }));
      },
      threadMessages: (taskId) => agents.readTask(agent.id, taskId).messages,
      verifyDocument: async (taskId) => {
        const docs = agents
          .readTask(agent.id, taskId)
          .messages.filter((message) => message.attachments?.some((file) => file.name.endsWith(".txt")));
        assert.equal(docs.length, 1);
        const doc = docs[0];
        const file = doc?.attachments?.[0];
        assert(doc && file);
        assert(file.name.endsWith(".txt") && file.mimeType === "text/plain");
        const path = mailbox.attachmentPath(file.id);
        assert(path);
        const text = await readFile(path, "utf8");
        assert.match(text, /orchid/iu);
        assert.match(text, /blue garden/iu);
        return { id: doc.id, text };
      },
      verifyWork: async (taskId) => {
        const current = store.get(agent.id);
        assert(current?.threadId && taskId !== current.threadId);
        assert.equal(agents.listTasks(agent.id).tasks.filter((item) => item.id === taskId).length, 1);
        const sessions = database.connection
          .prepare(
            "SELECT DISTINCT session_id FROM agent_usage_records WHERE agent_id = ? AND session_id LIKE 'meet-reply:%'",
          )
          .all(agent.id);
        assert(sessions.length > 0);
        if (calls().filter((call) => call.taskId === taskId).length === 1) assert.equal(sessions.length, 1);
        const work = agents.readTask(agent.id, taskId);
        assert.equal(work.threadId, taskId);
        const persisted = database.readConversation(agent.id, taskId);
        assert.deepEqual(
          work.messages.map((item) => item.id),
          persisted.messages.map((item) => item.id),
        );
        const latest = calls().at(-1);
        assert(latest?.id && latest.taskId === taskId);
        const phone = projectChatMessages(database.readConversation(agent.id, current.threadId).messages)
          .filter((item) => item.kind === "meet")
          .at(-1);
        assert(phone?.kind === "meet" && phone.call.taskId === taskId);
        assert.equal(phone.call.lines.length, latest.lines.length);
        assert.equal(phone.call.id, latest.id);
        assert(
          !database
            .readConversation(agent.id, current.threadId)
            .messages.some(
              (item) => item.itemType === "call-status" && sourceTextValues(item.text, "status.agent.meetFile"),
            ),
        );
        const files = persisted.messages.filter((item) => item.attachments?.length);
        assert.equal(files.length, 1);
        const file = files[0]?.attachments?.[0];
        assert(file);
        assert(file.name.endsWith(".xlsx"));
        const path = mailbox.attachmentPath(file.id);
        assert(path);
        const bytes = await readFile(path);
        const xml = unzipSync(bytes)["xl/worksheets/sheet1.xml"];
        assert(xml);
        const data = strFromU8(xml);
        assert.match(data, /Friday/iu);
        assert.match(data, /Lisbon/iu);
        assert.doesNotMatch(data, /<f[ >]/iu);
        assert(persisted.messages.some((item) => sourceTextValues(item.text, "status.agent.meetSources")?.text));
        assert(persisted.messages.some((item) => item.author === "assistant" && /Friday/iu.test(item.text)));
        assert(
          !database.readConversation(agent.id, current.threadId).messages.some((item) => item.attachments?.length),
        );
      },
      verifyRemote: async (id, fileId, liveModel) => {
        const team = new TeamStore(join(root, "team.json"));
        await runCauseEffect(team.initialize());
        await runCauseEffect(team.configure("Meet Test", "owner", crypto.randomUUID()));
        const server = new TeamApiServer({
          store: team,
          agents,
          agentTasks: agents,
          browser,
          mailbox,
          appVersion: "0.43.0",
        });
        try {
          const port = await runCauseEffect(server.start());
          const address = `http://127.0.0.1:${port}`;
          const headers = {
            [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
            [TEAM_APP_VERSION_HEADER]: "0.43.0",
            ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES),
          };
          const { support } = await readTeamHostCompatibility(async () =>
            (await fetch(address + TEAM_API_ROUTES.compatibility, { headers })).json(),
          );
          assert(support.capabilities.includes(AGENT_MEET_CAPABILITY));
          assert(!support.capabilities.some((capability: string) => capability === "agent-meet-work-v1"));
          assert(support.capabilities.includes(AGENT_MEET_RECOVERY_CAPABILITY));
          assert(support.capabilities.includes(AGENT_MEET_MODEL_CAPABILITY));
          const modelRequest = (body: unknown, role: "member" | "admin" = "admin", enabled = true) => {
            const session = team.openRemoteSession({
              sessionId: crypto.randomUUID(),
              membershipId: role,
              userId: role,
              role,
            });
            return fetch(address + MEET_MODEL_ROUTE, {
              method: "POST",
              headers: {
                ...headers,
                ...teamCapabilityHeaders(
                  TEAM_PROTOCOL_V10,
                  TEAM_CURRENT_CAPABILITIES.filter((cap) => enabled || cap !== AGENT_MEET_MODEL_CAPABILITY),
                ),
                "Content-Type": "application/json",
                Authorization: `Bearer ${session.sessionToken}`,
              },
              body: JSON.stringify(body),
            });
          };
          const initial = await modelRequest({ callId: null });
          assert.equal(initial.status, 200);
          const initialValue = decodeMeetModelSettings(await initial.json());
          assert.equal(initialValue.modelId, DEFAULT_VOICE_MODEL_ID);
          assert.equal((await modelRequest({ callId: null, modelId: "whisper-turbo" }, "member")).status, 403);
          assert(!(await modelRequest({ callId: null }, "admin", false)).ok);
          assert.equal((await modelRequest({ modelId: "whisper-turbo" })).status, 400);
          assert.equal((await modelRequest({ callId: null, modelId: "unlisted" })).status, 400);
          assert.equal((await modelRequest({ callId: crypto.randomUUID(), modelId: "whisper-turbo" })).status, 409);
          if (liveModel) {
            const change = { callId: id, modelId: "groq-whisper-large-v3-turbo" };
            assert.equal((await modelRequest(change, "member")).status, 403);
            assert.equal((await modelRequest(change, "admin", false)).status, 400);
            assert.equal(
              decodeMeetModelSettings(await (await modelRequest({ callId: id })).json()).modelId,
              DEFAULT_VOICE_MODEL_ID,
            );
            const updated = decodeMeetModelSettings(await (await modelRequest(change)).json());
            assert.equal(updated.modelId, change.modelId);
            assert.equal(calls().at(-1)?.modelId, change.modelId);
            assert.equal(updated.defaultModelId, DEFAULT_VOICE_MODEL_ID);
            assert.equal((await modelRequest({ callId: id, modelId: DEFAULT_VOICE_MODEL_ID })).status, 200);
            return;
          }
          assert.equal((await modelRequest({ callId: null, modelId: "whisper-turbo" })).status, 200);
          assert.equal(
            decodeMeetModelSettings(await (await modelRequest({ callId: null })).json()).modelId,
            "whisper-turbo",
          );
          assert.equal((await modelRequest({ callId: null, modelId: DEFAULT_VOICE_MODEL_ID })).status, 200);
          const liveTask = calls().at(-1)?.taskId;
          if (liveTask) {
            for (const enabled of [true, false]) {
              const session = team.openRemoteSession({
                sessionId: crypto.randomUUID(),
                membershipId: "admin",
                userId: "admin",
                role: "admin",
              });
              const capabilities = TEAM_CURRENT_CAPABILITIES.filter(
                (cap) => enabled || cap !== AGENT_MEET_RECOVERY_CAPABILITY,
              );
              const response = await fetch(address + AGENT_TASKS_ROUTES.list, {
                method: "POST",
                headers: {
                  ...headers,
                  ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, capabilities),
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${session.sessionToken}`,
                },
                body: JSON.stringify({ agentId: agent.id }),
              });
              assert.equal(response.status, 200);
              const tasks = await response.json();
              assert(isAgentTasksSnapshot(tasks));
              const task: AgentTask | undefined = tasks.tasks.find((item) => item.id === liveTask);
              assert(task);
              assert.equal(task.liveMeeting, enabled ? true : undefined);
            }
          }
          const invite = "https://meet.google.com/abc-defg-hij\nDołącz do tego calla";
          const post = (role: "admin" | "member", enabled: boolean, text = "/meet reconnect", spoken = false) => {
            const session = team.openRemoteSession({
              sessionId: crypto.randomUUID(),
              membershipId: role,
              userId: role,
              role,
            });
            return fetch(address + (spoken ? SPOKEN_MESSAGE_ROUTES.send : TEAM_API_ROUTES.agent.messages(agent.id)), {
              method: "POST",
              headers: {
                ...headers,
                ...(!enabled
                  ? teamCapabilityHeaders(
                      TEAM_PROTOCOL_V10,
                      TEAM_CURRENT_CAPABILITIES.filter(
                        (cap) =>
                          cap !==
                          (text.startsWith("/meet retry ") ? AGENT_MEET_RECOVERY_CAPABILITY : AGENT_MEET_CAPABILITY),
                      ),
                    )
                  : {}),
                "Content-Type": "application/json",
                Authorization: `Bearer ${session.sessionToken}`,
              },
              body: JSON.stringify({
                text,
                ...(spoken ? { agentId: agent.id } : { replyToMessageId: text.startsWith("/meet ") ? id : null }),
                clientMessageId: crypto.randomUUID(),
              }),
            });
          };
          const count = calls().length;
          const attachment = fileId ?? crypto.randomUUID();
          const retry = `/meet retry ${crypto.randomUUID()}`;
          for (const denied of [
            await post("admin", false, invite, true),
            await post("member", true, invite, true),
            await post("member", true, invite),
            await post("admin", false, invite),
            await post("member", true, retry),
            await post("admin", false, retry),
            await post("member", true),
            await post("admin", false),
            await post("member", true, `/meet share-text ${attachment}`),
            await post("admin", true, `/meet share-text ${attachment}`),
            await post("admin", true, `/meet share-link ${attachment}`),
            await post("admin", true, `/meet keep ${attachment}`),
          ]) {
            assert.equal(denied.status, 403);
            await denied.body?.cancel();
          }
          assert.equal(calls().length, count);
          if (fileId) return;
          const accepted = await post("admin", true);
          assert.equal(accepted.status, 202);
          const receipt = await accepted.json();
          assert(isQueuedMessageReceipt(receipt));
          assert.equal(calls().at(-1)?.id, conversationMessageId(receipt, agent.id));
          assert.equal(calls().length, count + 1);
          assert.equal(receipt.deliveries.length, 0);
          while (calls().at(-1)?.phase === "joining")
            await once(agents, "event", { signal: AbortSignal.timeout(5000) });
          assert.equal(calls().at(-1)?.phase, "failed");
          const invited = await post("admin", true, invite);
          assert.equal(invited.status, 202);
          const invitation = await invited.json();
          assert(isQueuedMessageReceipt(invitation));
          assert.equal(invitation.deliveries.length, 0);
          assert.equal(calls().length, count + 2);
        } finally {
          await runCauseEffect(server.stop());
        }
      },
      checkBrowserRetry: async () => {
        assert(!replies);
        const sender = { id: "organizer", name: "Organizer" };
        for (const scenario of ["blocked", "signed-in", "expired", "unrelated", "ended"]) {
          const { id: agentId } = await runCauseEffect(store.createAgent({ ...profile, name: scenario }));
          const threadId = store.ensureThreadIdNow(agentId);
          const start = Date.now() - (scenario === "expired" ? 3600000 : 10000);
          const history: ConversationMessage[] = [];
          function add(author: ConversationMessage["author"], text: string) {
            history.push({
              id: `${scenario}-${history.length}`,
              author,
              text,
              createdAt: new Date(start + history.length).toISOString(),
              status: "completed",
              ...(author === "user" ? { source: "user", senderMember: sender } : {}),
              ...(author === "system" ? { itemType: "call-status" } : {}),
            });
          }
          if (scenario === "signed-in") {
            add("user", "Dołącz do spotkania https://meet.google.com/abc-defg-hij");
            add("assistant", "Nie dołączyłem do rozmowy. Meet pokazuje, że już jesteś w rozmowie.");
          } else {
            add("user", "join here https://meet.google.com/abc-defg-hij");
            add("assistant", "Google Meet blocked my request to join.");
            add("user", "try again");
            add("assistant", "Google Meet blocked my second attempt.");
          }
          if (scenario === "unrelated") {
            add("user", "Check my calendar.");
            add("assistant", "Google Meet blocked calendar access.");
          }
          if (scenario === "ended") add("system", sourceText("status.agent.meetEnded"));
          database.persistConversationChanges({
            agentId,
            threadId,
            activeTurnId: null,
            changedMessages: history,
            eventType: "conversation.updated",
          });
          const text = scenario === "signed-in" ? "Spróbuj ponownie" : "try again now";
          const retry = () => runCauseEffect(agents.sendMessage({ agentId, text }, sender));
          if (scenario !== "blocked" && scenario !== "signed-in") {
            await assert.rejects(retry(), /is off in OpenBot/);
            continue;
          }
          const failed = new Promise<void>((resolve) => {
            function check() {
              const latest = database.readLatestConversation(agentId, threadId).messages.at(-1);
              if (latest?.text !== sourceText("status.agent.meetFailed")) return;
              agents.off("event", check);
              resolve();
            }
            agents.on("event", check);
          });
          assert.equal((await retry()).deliveries.length, 0);
          await failed;
          const attempted = database
            .readConversationMessagesOfItemType(agentId, threadId, "call-status")
            .find((status) => sourceTextValues(status.text, "status.agent.meetJoining"));
          assert.equal(attempted?.replyToMessageId, history[0]?.id);
        }
      },
      expectRegularMessage: async (text, senderId) => {
        assert(!replies);
        const sender = senderId ? { id: senderId, name: "Other member" } : undefined;
        await assert.rejects(
          runCauseEffect(agents.sendMessage({ agentId: agent.id, text }, sender)),
          /is off in OpenBot/,
        );
      },
      avatar: async (page) => {
        const plush = await runCauseEffect(meetAvatar(page, agent, null));
        assert(plush.kind === "plush", "The agent must join with its plush avatar.");
        assert(plush.body && plush.ball && plush.pads.length, "The plush avatar must carry its felt pictures.");
        assert(plush.idle.length && plush.idle.every((eyes) => eyes.length && eyes.every((eye) => eye.pieces.length)));
        assert(new Set(plush.idle.map((eyes) => JSON.stringify(eyes))).size > 1, "The plush eyes must move.");
        assert(
          plush.idle.some((eyes) => eyes.some((eye) => eye.mask?.length)),
          "The plush must blink.",
        );
        assert(
          plush.thinking.every((balls) => balls.length === 3),
          "The plush must show three thinking balls.",
        );
        const flat = await runCauseEffect(meetAvatar(page, { ...agent, avatarSeed: "notes:flat:0" }, null));
        assert(flat.kind === "flat" && flat.idle.every((frame) => frame.body), "The flat avatar must draw its body.");
        assert(new Set(flat.idle.map((frame) => frame.eyes.map((eye) => eye[1]).join())).size > 1);
        const bytes = Buffer.from(plush.body, "base64");
        const updated = await runCauseEffect(store.setAvatar(agent.id, { bytes, mimeType: "image/png" }));
        const uploaded = await runCauseEffect(meetAvatar(page, updated, store.resolveAvatar(agent.id)));
        assert(uploaded.kind === "photo", "The guest must use the uploaded picture.");
        return plush;
      },
      messages,
      statuses,
      command: async (text, clientMessageId) => {
        const receipt = await runCauseEffect(
          agents.sendMessage({ agentId: agent.id, text, ...(clientMessageId ? { clientMessageId } : {}) }),
        );
        assert(!receipt.deliveries.length);
        const sent = (await runCauseEffect(agents.readConversation(agent.id))).messages.find(
          (message) => message.id === receipt.messageId,
        );
        assert(sent?.author === "user" && sent.text === text.trim(), "The chat must keep the sent message.");
        return receipt.messageId;
      },
      append: (text) => runCauseEffect(agents.appendCallTranscript(agent.id, text)),
    });
    const chat = await runCauseEffect(agents.readConversation(agent.id));
    assert(
      !chat.activeTurnId && agents.listQueue(agent.id).deliveries.every((entry) => entry.id === followUp?.deliveryId),
    );
    assert(
      chat.messages.every(
        (message) =>
          message.author === "user" ||
          (message.author === "system" && (isTranscript(message) || message.itemType === "call-status")),
      ),
    );
    const threadId = store.get(agent.id)?.threadId;
    assert(threadId);
    const persisted = database.readConversation(agent.id, threadId).messages.filter(isTranscript);
    assert.deepEqual(
      persisted.map(({ id, text }) => [id, text]),
      [...observed],
    );
    const visible = chat.messages.filter(isTranscript);
    assert.deepEqual(
      visible.map(({ id, text }) => [id, text]),
      persisted.slice(persisted.length - visible.length).map(({ id, text }) => [id, text]),
    );
  } finally {
    try {
      await runCauseEffect(agents.stop());
    } finally {
      database.close();
    }
  }
  if (followUp) await checkDeferredArchive(root, browser, followUp);
}
