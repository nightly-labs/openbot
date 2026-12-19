import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  bugReportPlatform,
  type Feedback,
  type FeedbackPhone,
  feedbackIssue,
  parseFeedback,
} from "@openbot/contracts/feedback";
import { AGENT_PROVIDERS, settingLinkEvent } from "@openbot/contracts/ipc";
import { TRANSLATED_LOCALES, translateFor } from "@openbot/i18n";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-owner-card-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-messaging-owner-card-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const { projectChatMessages } = await import("../apps/mobile/src/features/chat/model/chat-messages");

const CALL_MARK = "FEEDBACK-CALL";
const PERSON = { id: "local", name: "Alex" };
const REFUSAL = "Only a person's message";
const TURN_MS = 20_000;

const FAKE_CODEX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const calls = text.includes(${JSON.stringify(CALL_MARK)}) ? [...text.matchAll(/<<ARGS([\\s\\S]*?)ARGS>>/g)] : [];
      if (!calls.length) return setTimeout(() => finish(params.threadId, turnId), 20);
      const call = (index) => {
        if (index >= calls.length) return finish(params.threadId, turnId);
        const match = calls[index];
        const id = "tool-" + turnId + "-" + index;
        const { __tool, ...args } = JSON.parse(match[1].replace(/\\\\"/g, '"'));
        waiting.set(id, { turnId, next: () => call(index + 1) });
        return write({
          id,
          method: "item/tool/call",
          params: {
            threadId: params.threadId,
            turnId,
            callId: "call-" + id,
            namespace: "openbot",
            tool: "tool_call",
            arguments: { name: "openbot." + __tool, arguments: args },
          },
        });
      };
      return call(0);
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      if (message.method && message.id !== undefined) answer(message);
      else if (!message.method && waiting.has(message.id)) {
        const turn = waiting.get(message.id);
        waiting.delete(message.id);
        log({ turnId: turn.turnId, result: message.result ?? null, error: message.error ?? null });
        turn.next();
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface ToolLog {
  turnId: string;
  result: { success: boolean; contentItems: { type: string; text: string }[] } | null;
  error: unknown;
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = TURN_MS): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function toolLogs(): ToolLog[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

const report: {
  calls: { name: string; turnId: string; success: boolean | null; text: string }[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { calls: [], checks: [], passed: false };

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const sent: Feedback[] = [];
const questionReady = Promise.withResolvers<void>();
const checkedIssues: number[] = [];
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
  timezone: () => "UTC",
  feedbackFacts: { platform: bugReportPlatform(process.platform), version: "0.0.0-e2e", os: "e2e (arm64)" },
  feedback: {
    signedIn: () => true,
    similar: (title) => Effect.succeed(title === "Search unavailable" ? null : []),
    followUp: (number) =>
      Effect.promise(async () => {
        checkedIssues.push(number);
        await questionReady.promise;
        return number === 9001 ? { id: 901, question: "frequency" as const } : null;
      }),
    send: (feedback) =>
      Effect.sync(() => {
        sent.push(feedback);
        return {
          status: "sent" as const,
          url: "https://github.com/openbot-hub/openbot/issues/9001",
          number: 9001,
          comment: feedback.sameAs !== null,
        };
      }),
    withdraw: () => Effect.die(new Error("No report is removed in this check.")),
  },
});

const approvals: { requestId: string | number; threadId: string; reason: string | null; command: string | null }[] = [];
agents.on("event", (event) => {
  if (event.type === "approval")
    approvals.push({
      requestId: event.approval.requestId,
      threadId: event.approval.threadId,
      reason: event.approval.reason,
      command: event.approval.command,
    });
});

async function logged(name: string, index: number) {
  const entry = await waitFor(`${name} tool result`, () => toolLogs()[index]);
  const text = entry.result?.contentItems.map((item) => item.text).join("\n") ?? JSON.stringify(entry.error);
  report.calls.push({ name, turnId: entry.turnId, success: entry.result?.success === true, text });
  return { success: entry.result?.success === true, text };
}

const callText = (title: string) =>
  `${CALL_MARK} <<ARGS${JSON.stringify({ __tool: "send_feedback", kind: "idea", title, text: "Let me pick an agent from the Android share sheet." })}ARGS>>`;

const openDeliveries = (linkId: string) => mailbox.unresolvedMessagingDeliveries(linkId);

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Helper",
      description: "Helper answers a Discord server.",
      avatarSeed: "helper",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor("the first turn to end", () =>
    agents
      .listQueue(agent.id)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );

  const connection = agents.messaging.store.ensureConnection("discord", "guild-e2e", "OpenBot e2e");
  const receive = (id: string, text: string) =>
    runCauseEffect(
      agents.messaging.receive({
        connectionId: connection.connectionId,
        agentId: agent.id,
        platformChannelId: "channel-e2e",
        threadKey: "channel-e2e",
        isDirect: false,
        title: "#general · feedback",
        text,
        sourcePaths: [],
        origin: { authorId: "author-e2e", authorName: "Norbert", platformMessageId: id },
        idempotencyKey: `messaging:${connection.connectionId}:${id}`,
      }),
    );
  const first = await receive("message-1", callText("Android share target"));
  assert.ok(first.status === "queued", `The first message was not queued: ${first.status}`);
  const linkId = first.link.linkId;
  const fromDiscord = await logged("send_feedback from Discord", 0);
  pass(
    "A Discord message cannot send feedback, and the router says so at once",
    !fromDiscord.success && fromDiscord.text.includes(REFUSAL),
    fromDiscord.text,
  );
  pass("No owner card showed for the Discord turn", approvals.length === 0, JSON.stringify(approvals));
  await waitFor("the Discord turn to end", () => openDeliveries(linkId).length === 0);

  const second = await receive("message-2", "Thanks.");
  const third = await receive("message-3", "One more thing.");
  pass(
    "The author's next messages are queued, not refused as busy",
    second.status === "queued" && third.status === "queued",
    `${second.status} ${third.status}`,
  );
  await waitFor("the Discord queue to drain", () => openDeliveries(linkId).length === 0);

  const ownIndex = toolLogs().length;
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: callText("From the owner") }, PERSON));
  const card = await waitFor("the owner's feedback card", () => approvals[0]);
  pass("The person's own chat shows the feedback card", card.reason !== null, JSON.stringify(card));
  await runCauseEffect(agents.respondToApproval({ requestId: card.requestId, decision: "decline" }));
  const fromOwner = await logged("send_feedback from the own chat", ownIndex);
  pass("A declined card sends nothing", fromOwner.text.includes('"declined"') && sent.length === 0, fromOwner.text);

  const phoneIndex = toolLogs().length;
  const phoneCall = `${CALL_MARK} <<ARGS${JSON.stringify({ __tool: "send_feedback", kind: "bug", title: "The phone app stays on Reconnecting", text: "The phone app never connects while the VPN is on.", surface: "Phone app", occurrences: 2, frequency: "Every time" })}ARGS>>`;
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: phoneCall }, PERSON));
  const phoneCard = await waitFor("the card of the phone report", () => approvals[1]);
  pass(
    "A bug in the phone app shows the card with the notice of a phone report",
    phoneCard.reason === sourceText("status.agent.reportPhoneProblem"),
    JSON.stringify(phoneCard),
  );
  const plain = await runCauseEffect(
    agents.respondToApproval({ requestId: phoneCard.requestId, decision: "accept" }),
  ).then(
    () => "accepted",
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  const member = await runCauseEffect(
    agents.respondToApproval({ requestId: phoneCard.requestId, decision: "accept" }, { owner: true }),
  ).then(
    () => "accepted",
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  pass(
    "An accept without the phone's data is refused, the card still waits, and nothing is sent",
    plain === sourceText("error.backend.feedbackNeedsPhone") &&
      member === sourceText("error.backend.feedbackNeedsPhone") &&
      agents.pendingApproval(phoneCard.requestId) !== undefined &&
      sent.length === 0 &&
      toolLogs().length === phoneIndex,
    `${plain} | ${member}`,
  );

  const secret = ["sk", "live", "abcdefghijklmnopqrstuvwx"].join("_");
  const userHost = "team.kowalska.example.com";
  const serverId = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const userAddress = "203.0.113.77";
  const phone: FeedbackPhone = {
    platform: "Android",
    appVersion: "1.4.9 (212) · a1b2c3d4",
    system: "Android 16, Xiaomi 14 (23127PN0CC)",
    network: "Wi-Fi · VPN: Tailscale",
    log: `2026-11-13T10:00:00.000Z WARN  connection host-1 offline (ice_failed)\n2026-11-13T10:00:01.000Z WARN  console Authorization: Bearer ${secret}\n2026-11-13T10:00:02.000Z WARN  network GET https://${userHost}/v1/hosts/${serverId}/state -> failed from ${userAddress}`,
  };
  await runCauseEffect(
    agents.respondToApproval({ requestId: phoneCard.requestId, decision: "accept" }, { owner: true, phone }),
  );
  const fromPhone = await logged("send_feedback for the phone app", phoneIndex);
  const report0 = sent[0];
  const decoded = parseFeedback(report0);
  pass(
    "Two failures with no attempt total do not become Every time in the preview or public report",
    phoneCard.command?.includes("Frequency: 2 occurrences") === true &&
      !phoneCard.command.includes("Every time") &&
      decoded?.kind === "bug" &&
      decoded.occurrences === 2 &&
      decoded.frequency === null &&
      feedbackIssue(decoded).body.includes("### Frequency\n\n2 occurrences") &&
      !feedbackIssue(decoded).body.includes("Every time"),
  );
  const sentPhone = report0?.kind === "bug" ? report0.phone : null;
  pass(
    "The phone's accept sends the report with the phone's system, version, device, network and log",
    fromPhone.text.includes('"sent"') &&
      sent.length === 1 &&
      report0?.surface === "Phone app" &&
      sentPhone?.platform === "Android" &&
      sentPhone.appVersion === phone.appVersion &&
      sentPhone.system === phone.system &&
      sentPhone.network === phone.network &&
      sentPhone.log.includes("host-1 offline (ice_failed)"),
    `${fromPhone.text} ${JSON.stringify(report0)}`,
  );
  pass("A secret in the phone's log does not leave the host", sentPhone !== null && !sentPhone.log.includes(secret));
  pass(
    "A host name, a server ID and a network address in the phone's log do not leave the host",
    sentPhone !== null &&
      !sentPhone.log.includes(userHost) &&
      !sentPhone.log.includes(serverId) &&
      !sentPhone.log.includes(userAddress) &&
      sentPhone.log.includes("GET https://[host]/v1/hosts/[id]/state -> failed from [public-ip]"),
  );

  await waitFor(
    "the phone turn to end",
    () => !agents.listQueue(agent.id).deliveries.some((item) => item.status === "running"),
  );
  const notice = sourceText("status.agent.feedbackFrequency", { issue: "9001" });
  const original = await runCauseEffect(agents.readConversation(agent.id));
  await runCauseEffect(agents.readConversationFor(agent.id, PERSON.id));
  await runCauseEffect(agents.readConversationPageFor(agent.id, PERSON.id, { type: "latest" }, 20));
  pass("Background conversation reads do not contact GitHub", checkedIssues.length === 0);
  await runCauseEffect(agents.readConversationPageFor(agent.id, PERSON.id, { type: "latest" }, 20, undefined, "chat"));
  await waitFor("a check when the user opens the chat", () => checkedIssues.includes(9001));
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "Continue with a different task." }, PERSON));
  await waitFor("the later turn to finish", () => {
    const rows = database.readConversation(agent.id, original.threadId).messages;
    return (
      rows.some((row) => row.text === "Continue with a different task.") &&
      rows.at(-1)?.author === "assistant" &&
      !agents.listQueue(agent.id).deliveries.some((item) => item.status === "running")
    );
  });
  questionReady.resolve();
  await waitFor("the maintainer question in the original chat", () =>
    database.readConversation(agent.id, original.threadId).messages.some((message) => message.text === notice),
  );
  const conversation = await runCauseEffect(agents.readConversationFor(agent.id, PERSON.id));
  const last = projectChatMessages(conversation.messages).at(-1);
  pass(
    "The phone shows the question after the latest reply",
    last?.kind === "notice" && last.notice === "feedback-request" && last.text === notice,
  );
  pass("The user and background reads share one check per report", checkedIssues.length === 1);
  pass(
    "The original chat receives the question once",
    conversation.messages.filter((message) => message.text === notice).length === 1,
  );
  const answerIndex = toolLogs().length;
  const answer = {
    __tool: "send_feedback",
    kind: "bug",
    title: "Chat loading fails",
    text: "A chat does not load.",
    details: "Open the chat twice.",
    frequency: "Every time",
    regression: "Yes",
    found_by: "agent",
    verification: "observed",
    surface: "Desktop app",
    same_as: 9001,
  };
  await runCauseEffect(
    agents.sendMessage({ agentId: agent.id, text: `${CALL_MARK} <<ARGS${JSON.stringify(answer)}ARGS>>` }, PERSON),
  );
  const replyCard = await waitFor("a fresh approval for the follow-up", () => approvals[2]);
  pass("The follow-up waits for consent", sent.length === 1);
  await runCauseEffect(agents.respondToApproval({ requestId: replyCard.requestId, decision: "accept" }));
  const replied = await logged("follow-up comment", answerIndex);
  const reply = sent[1];
  pass(
    "The approved comment adds observed facts to the original issue",
    replied.success &&
      reply?.kind === "bug" &&
      reply.sameAs === 9001 &&
      reply.frequency === "Every time" &&
      reply.regression === "Yes" &&
      reply.foundBy === "agent",
  );
  const searchIndex = toolLogs().length;
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: callText("Search unavailable") }, PERSON));
  const unavailable = await logged("search unavailable", searchIndex);
  pass(
    "A failed search does not create an issue or ask for approval",
    unavailable.text.includes("search_unavailable") && approvals.length === 3 && sent.length === 2,
  );
  for (const [title, verification] of [
    ["Provider returned HTTP 503", "external"],
    ["A DNS warning appeared near a failed reply", "uncertain"],
    ["Missing verification", undefined],
  ] as const) {
    const index = toolLogs().length;
    const discovery = { __tool: "send_feedback", kind: "bug", title, text: title, found_by: "agent", verification };
    await runCauseEffect(
      agents.sendMessage({ agentId: agent.id, text: `${CALL_MARK} <<ARGS${JSON.stringify(discovery)}ARGS>>` }, PERSON),
    );
    const result = await logged(title, index);
    pass(
      `${title} does not prompt the user or send a report`,
      result.text.includes("needs_evidence") && approvals.length === 3 && sent.length === 2,
    );
  }
  const failureIndex = toolLogs().length;
  const image = { __tool: "read_image", path: "missing.png" };
  const proposal = {
    __tool: "send_feedback",
    kind: "bug",
    title: "Image preview unavailable",
    text: "Cannot open the attachment.",
    operation: "read_image",
    found_by: "agent",
    verification: "reproduced",
  };
  const calls = [image, image, proposal].map((args) => `<<ARGS${JSON.stringify(args)}ARGS>>`).join(" ");
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: `${CALL_MARK} ${calls}` }, PERSON));
  const once = await logged("first failure", failureIndex);
  const twice = await logged("second failure", failureIndex + 1);
  pass(
    "Only a repeated failure prompts a safe check",
    !once.success &&
      !twice.success &&
      !once.text.includes("Do not retry unchanged") &&
      twice.text.includes("Do not retry unchanged"),
  );
  const evidence = await waitFor("the image report preview", () => approvals[3]);
  pass(
    "The preview includes the repeated failure count",
    evidence.command?.includes("openbot.read_image (2 failed)") === true,
  );
  await runCauseEffect(agents.respondToApproval({ requestId: evidence.requestId, decision: "decline" }));
  await logged("declined image report", failureIndex + 2);
  const unrelatedIndex = toolLogs().length;
  const unrelated = {
    ...proposal,
    title: "Calendar sync is unavailable",
    text: "No updates.",
    operation: "sync_calendar",
  };
  await runCauseEffect(
    agents.sendMessage({ agentId: agent.id, text: `${CALL_MARK} <<ARGS${JSON.stringify(unrelated)}ARGS>>` }, PERSON),
  );
  const distinct = await waitFor("a different report", () => approvals[4]);
  pass("An unrelated report excludes the image failure", !distinct.command?.includes("read_image"));
  await runCauseEffect(agents.respondToApproval({ requestId: distinct.requestId, decision: "decline" }));
  await logged("declined unrelated report", unrelatedIndex);
  pass("The declined reports sent no data", sent.length === 2);
  const searchStart = toolLogs().length;
  const settings = [
    ...new Set(
      TRANSLATED_LOCALES.flatMap((locale) => {
        const t = translateFor(locale);
        return [t("followUps.title"), t("followUps.list")];
      }),
    ),
    "proactive mode",
    "proactivity",
    "proactivité",
    "follow ups",
    "如何设置主动性",
  ];
  const settingCalls = [...settings, "proactivity.enabled"].map(
    (setting) => `<<ARGS${JSON.stringify({ __tool: "show_setting", setting })}ARGS>>`,
  );
  await runCauseEffect(
    agents.sendMessage({ agentId: agent.id, text: `${CALL_MARK} ${settingCalls.join(" ")}` }, PERSON),
  );
  for (const [index, setting] of settings.entries()) {
    const match = await logged(setting, searchStart + index);
    assert.ok(match.success, setting);
    const result = JSON.parse(match.text);
    assert.equal(result.status, "matches", setting);
    assert.equal(result.matches[0]?.id, "proactivity.enabled", setting);
  }
  const shown = await logged("show Proactivity", searchStart + settings.length);
  assert.ok(shown.success);
  assert.equal(JSON.parse(shown.text).status, "shown");
  const updated = await runCauseEffect(agents.readConversationFor(agent.id, PERSON.id));
  const cards = updated.messages.filter((message) => settingLinkEvent(message)?.settingId === "proactivity.enabled");
  pass("The localized names of Proactivity and Follow-ups find one setting and show one card", cards.length === 1);
  const mobile = projectChatMessages(updated.messages);
  pass(
    "The phone offers the same settings link",
    mobile.some((row) => row.id === cards[0]?.id && row.kind === "proactivity-setting"),
  );
  const analyticsQueries = ["link analytics to my account", "privacy usage data sharing"];
  const usageQueries = ["usage by agent", "usage tokens cost", "usage", "tokens", "cost"];
  const lookups = [...analyticsQueries, ...usageQueries, "credits", "api token", "usage limit", "general.analytics"];
  const lookupStart = toolLogs().length;
  const callsForLookup = lookups.map((setting) => `<<ARGS${JSON.stringify({ __tool: "show_setting", setting })}ARGS>>`);
  await runCauseEffect(
    agents.sendMessage({ agentId: agent.id, text: `${CALL_MARK} ${callsForLookup.join(" ")}` }, PERSON),
  );
  for (const [index, query] of lookups.entries()) {
    const result = await logged(query, lookupStart + index);
    assert.ok(result.success, query);
    const answer = JSON.parse(result.text);
    if (analyticsQueries.includes(query)) {
      assert.equal(answer.matches[0]?.id, "general.analytics", query);
      assert.equal(answer.serverPlaces, undefined, query);
    } else if (usageQueries.includes(query)) {
      assert.equal(answer.serverPlaces?.[0]?.title, "Usage", query);
      assert.match(answer.serverPlaces[0].place, /More > Usage/);
      assert.equal(answer.matches.length, 0, query);
    } else if (query === "credits") {
      assert.equal(answer.matches[0]?.id, "credits.explainer");
    } else if (query === "api token") {
      assert.equal(answer.serverPlaces?.[0]?.title, "Vault");
    } else if (query === "usage limit") {
      assert.equal(answer.matches[0]?.id, "agent.backup-models");
    } else {
      assert.equal(answer.status, "shown");
      assert.match(answer.setting.place, /General > Permissions/);
      assert.match(answer.setting.place, /Settings > Preferences/);
      assert.match(answer.setting.place, /Settings > Privacy/);
      assert.match(answer.setting.about, /random install ID/);
    }
  }
  const afterLookup = await runCauseEffect(agents.readConversationFor(agent.id, PERSON.id));
  const newCards = afterLookup.messages.slice(updated.messages.length).map(settingLinkEvent).filter(Boolean);
  pass("Only analytics shows a card", newCards.length === 1 && newCards[0]?.settingId === "general.analytics");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
