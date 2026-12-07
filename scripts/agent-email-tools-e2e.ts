import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  type ChannelEmail,
  type EmailAccount,
  type EmailApplyResult,
  type EmailChange,
  type EmailFolder,
  type EmailListInput,
  type EmailMessage,
  type EmailSendInput,
  type EmailThreadInput,
  type EmailThreadSummary,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { z } from "zod";
import type { AgentEmailOperations, emailToolSchema } from "../src/backend/agent/email-tools";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-email-tools-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-email-tools-"));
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

const CALL_MARK = "EMAIL-CALL";
const PERSON = { id: "local", name: "Alex" };
const ACCOUNT_ID = "a1";
const MAILBOX_ID = "11111111-1111-4111-8111-111111111111";
const MISSING_MAILBOX_ID = "11111111-1111-4111-8111-111111111112";
const FOLDER_INBOX = "INBOX";
const REF = { folderPath: FOLDER_INBOX, uid: 7 };
const LONG_TEXT = "The report is ready.\n".repeat(1_000);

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
      const match = calls.at(-1);
      if (!match) return setTimeout(() => finish(params.threadId, turnId), 20);
      const id = "tool-" + turnId;
      waiting.set(id, { threadId: params.threadId, turnId });
      const { __tool, ...args } = JSON.parse(match[1].replace(/\\\\"/g, '"'));
      return write({
        id,
        method: "item/tool/call",
        params: {
          threadId: params.threadId,
          turnId,
          callId: "call-" + turnId,
          namespace: "openbot",
          tool: "tool_call",
          arguments: { name: "openbot." + __tool, arguments: args },
        },
      });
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
        finish(turn.threadId, turn.turnId);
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

function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const check = () => {
      const value = read();
      if (value) return resolve(value);
      if (Date.now() > deadline) return reject(new Error(`Timed out waiting for ${label}.`));
      setTimeout(check, 25);
    };
    check();
  });
}

function toolLogs(): ToolLog[] {
  let text = "";
  try {
    text = readFileSync(fakeLog, "utf8");
  } catch {
    return [];
  }
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const report: {
  calls: { name: string; turnId: string; success: boolean | null; text: string }[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { calls: [], checks: [], passed: false };

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

const ACCOUNT: EmailAccount = {
  id: ACCOUNT_ID,
  address: "jobs@example.com",
  name: "Jobs",
  hue: 155,
  username: "jobs@example.com",
  imap: { host: "imap.example.com", port: 993, security: "tls" },
  smtp: { host: "smtp.example.com", port: 465, security: "tls" },
  providerId: null,
  savesSent: true,
  aliases: [],
  catchAll: false,
  state: "ok",
  errorCode: null,
};

const MAILBOX_ACCOUNT: EmailAccount = {
  ...ACCOUNT,
  id: MAILBOX_ID,
  address: "desk@example.com",
  name: "Desk",
  hue: 240,
};

const FOLDERS: EmailFolder[] = [
  {
    accountId: ACCOUNT_ID,
    path: FOLDER_INBOX,
    name: "Inbox",
    parentPath: null,
    role: "inbox",
    unread: 1,
    total: 1,
    selectable: true,
    icon: null,
  },
  {
    accountId: ACCOUNT_ID,
    path: "Sent",
    name: "Sent",
    parentPath: null,
    role: "sent",
    unread: 0,
    total: 0,
    selectable: true,
    icon: null,
  },
  {
    accountId: ACCOUNT_ID,
    path: "Archive",
    name: "Archive",
    parentPath: null,
    role: "archive",
    unread: 0,
    total: 0,
    selectable: true,
    icon: null,
  },
];

const MAILBOX_FOLDERS: EmailFolder[] = FOLDERS.map((folder) => ({ ...folder, accountId: MAILBOX_ID }));

const THREAD: EmailThreadSummary = {
  id: "thread-1",
  accountId: ACCOUNT_ID,
  folderPath: FOLDER_INBOX,
  subject: "Report",
  from: { name: "Maya", address: "maya@example.com" },
  preview: "The report is ready.",
  at: "2026-12-05T09:00:00.000Z",
  unread: true,
  starred: false,
  attachments: false,
  noReply: false,
  tagIds: [],
  count: 1,
  refs: [REF],
};

const MESSAGE: EmailMessage = {
  ref: REF,
  from: { name: "Maya", address: "maya@example.com" },
  to: [{ name: "Jobs", address: ACCOUNT.address }],
  cc: [],
  subject: "Report",
  at: "2026-12-05T09:00:00.000Z",
  text: LONG_TEXT,
  truncated: false,
  unread: true,
  starred: false,
  outgoing: false,
  attachments: [{ name: "report.pdf", size: 2048, type: "application/pdf", part: "2" }],
};

const listed: EmailListInput[] = [];
const read: EmailThreadInput[] = [];
const sent: EmailSendInput[] = [];
const applied: EmailChange[] = [];
let defaultAccountId = ACCOUNT_ID;

const email: AgentEmailOperations = {
  settings: () => Effect.succeed({ enabled: true }),
  overview: () =>
    Effect.succeed({
      accounts: [ACCOUNT, MAILBOX_ACCOUNT],
      defaultAccountId,
      folders: [...FOLDERS, ...MAILBOX_FOLDERS],
      tags: [],
      rules: [],
      sync: [
        { accountId: ACCOUNT_ID, loaded: 1, total: 1, retryAt: null },
        { accountId: MAILBOX_ID, loaded: 1, total: 1, retryAt: null },
      ],
    }),
  list: (input) => {
    listed.push(input);
    return Effect.succeed({ threads: [{ ...THREAD, accountId: input.accountId }], next: null });
  },
  thread: (input) => {
    read.push(input);
    return Effect.succeed({ messages: [MESSAGE] });
  },
  send: (input) => {
    sent.push(input);
    return Effect.succeed({ ok: true });
  },
  apply: (change) => {
    applied.push(change);
    return Effect.succeed({ ok: true, id: null, refs: [REF] } satisfies EmailApplyResult);
  },
};

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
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
  channelPersonAgentLevel: () => "manage",
  channelRemotePerson: () => false,
  email: () => email,
  approvalAutomation: {
    autoApproves: () => false,
    set: () => Effect.succeed({ defaultAutoApprove: false, autoApproveOverrides: {} }),
  },
});

const channels = () => agents.channels;
const approvals: { requestId: string | number; reason: string | null; command: string | null }[] = [];
agents.on("event", (event) => {
  if (event.type === "approval")
    approvals.push({
      requestId: event.approval.requestId,
      reason: event.approval.reason,
      command: event.approval.command,
    });
});

function idle(agentId: string) {
  return waitFor("the chat turn to end", () =>
    agents
      .listQueue(agentId)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
}

async function logged(name: string, before: number) {
  const entry = await waitFor(`${name} tool result`, () => toolLogs()[before]);
  const text = entry.result?.contentItems.map((item) => item.text).join("\n") ?? JSON.stringify(entry.error);
  report.calls.push({
    name,
    turnId: entry.turnId,
    success: entry.result?.success === true,
    text: text.slice(0, 2_000),
  });
  return { success: entry.result?.success === true, text };
}

type EmailCallInput = z.input<typeof emailToolSchema>;

const callText = (args: EmailCallInput) => `${CALL_MARK} <<ARGS${JSON.stringify({ __tool: "email", ...args })}ARGS>>`;

async function call(name: string, agentId: string, args: EmailCallInput) {
  const before = toolLogs().length;
  await runCauseEffect(agents.sendMessage({ agentId, text: callText(args) }, PERSON));
  const result = await logged(name, before);
  await idle(agentId);
  return result;
}

async function callWithApproval(name: string, agentId: string, args: EmailCallInput, decision: "accept" | "decline") {
  const before = toolLogs().length;
  const first = approvals.length;
  await runCauseEffect(agents.sendMessage({ agentId, text: callText(args) }, PERSON));
  const approval = await waitFor("the email approval", () => approvals[first]);
  pass(`${name} shows a localized approval reason`, approval.reason?.includes("Send this email") === true);
  pass(`${name} shows the recipient`, approval.command?.includes("To: maya@example.com") === true);
  await runCauseEffect(agents.respondToApproval({ requestId: approval.requestId, decision }));
  const result = await logged(name, before);
  await idle(agentId);
  return result;
}

async function settled(channelId: string) {
  await waitFor("the channel tasks to end", () =>
    channels()
      .store.tasks(channelId)
      .every((task) => !["queued", "running", "waiting"].includes(task.state)),
  );
}

async function saveEmailPolicy(channelId: string, email: ChannelEmail) {
  const current = channels().store.get(channelId);
  await runCauseEffect(
    channels().command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        update: true,
        draft: {
          name: current.name,
          title: current.title,
          instructions: current.instructions,
          members: current.members,
          leadAgentId: current.leadAgentId,
          email,
        },
      },
      PERSON,
    ),
  );
}

async function callChannel(name: string, channelId: string, agentId: string, args: EmailCallInput) {
  const before = toolLogs().length;
  await runCauseEffect(
    channels().command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text: callText(args),
        recipientAgentId: agentId,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      PERSON,
    ),
  );
  const result = await logged(name, before);
  await settled(channelId);
  return result;
}

async function callChannelWithApproval(
  name: string,
  channelId: string,
  agentId: string,
  args: EmailCallInput,
  decision: "accept" | "decline",
) {
  const before = toolLogs().length;
  const first = approvals.length;
  await runCauseEffect(
    channels().command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text: callText(args),
        recipientAgentId: agentId,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      PERSON,
    ),
  );
  const approval = await waitFor("the channel email approval", () => approvals[first]);
  pass(`${name} shows a localized approval reason`, approval.reason?.includes("Send this email") === true);
  await runCauseEffect(agents.respondToApproval({ requestId: approval.requestId, decision }));
  const result = await logged(name, before);
  await settled(channelId);
  return result;
}

try {
  await mkdir(OUT, { recursive: true });
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Mailer",
      description: "Reads and sends mail.",
      avatarSeed: "mailer",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await idle(agent.id);

  const accounts = await call("accounts", agent.id, { action: "accounts" });
  const accountResult = JSON.parse(accounts.text);
  pass("accounts returns the default mailbox", accounts.success && accountResult.defaultAccountId === ACCOUNT_ID);
  pass("accounts does not return mail server settings", !accounts.text.includes("imap.example.com"));

  const list = await call("list", agent.id, { action: "list", folder: "inbox" });
  const listResult = JSON.parse(list.text);
  pass("list returns the thread and its refs", list.success && listResult.threads[0].refs[0].uid === REF.uid);
  pass("list uses the inbox folder", listed.at(-1)?.folderPath === FOLDER_INBOX);

  const readResult = await call("read", agent.id, { action: "read", refs: [REF] });
  const thread = JSON.parse(readResult.text);
  pass("read returns the message", readResult.success && thread.messages[0].subject === "Report");
  pass("read bounds the body", thread.messages[0].text.length === 20_000 && thread.messages[0].truncated === true);
  pass("read returns attachment metadata only", thread.messages[0].attachments[0].name === "report.pdf");

  const appliedResult = await call("apply", agent.id, { action: "apply", refs: [REF], seen: true });
  pass("apply sets the flag", appliedResult.success && applied.at(-1)?.kind === "flags");

  const denied = await callWithApproval(
    "send-declined",
    agent.id,
    {
      action: "send",
      to: ["maya@example.com"],
      subject: "Hello",
      text: "The report is ready.",
    },
    "decline",
  );
  pass("a declined send does not send mail", denied.success && JSON.parse(denied.text).status === "declined");
  pass("a declined send records no message", sent.length === 0);

  const accepted = await callWithApproval(
    "send-accepted",
    agent.id,
    {
      action: "send",
      to: ["maya@example.com"],
      subject: "Hello",
      text: "The report is ready.",
    },
    "accept",
  );
  pass("an accepted send sends mail", accepted.success && JSON.parse(accepted.text).status === "sent");
  pass("the accepted send uses the default mailbox", sent.at(-1)?.from === ACCOUNT.address);

  const refused = await call("list-wrong-account", agent.id, {
    action: "list",
    accountId: "a2",
    folder: "inbox",
  });
  pass("a different mailbox is refused", !refused.success && refused.text.includes("not available"));

  await runCauseEffect(agents.updateAgent({ agentId: agent.id, emailAccountId: MAILBOX_ID }));
  const agentMailbox = await call("agent-mailbox", agent.id, { action: "list", folder: "inbox" });
  pass(
    "the agent uses its selected mailbox",
    agentMailbox.success && JSON.parse(agentMailbox.text).accountId === MAILBOX_ID,
  );
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, emailAccountId: null }));
  const agentDefault = await call("agent-default-mailbox", agent.id, { action: "list", folder: "inbox" });
  pass(
    "the agent uses the server default when no mailbox is set",
    agentDefault.success && JSON.parse(agentDefault.text).accountId === ACCOUNT_ID,
  );
  defaultAccountId = MAILBOX_ID;
  const chosenDefault = await call("agent-chosen-default-mailbox", agent.id, { action: "list", folder: "inbox" });
  pass(
    "the agent uses the chosen server default mailbox",
    chosenDefault.success && JSON.parse(chosenDefault.text).accountId === MAILBOX_ID,
  );
  defaultAccountId = ACCOUNT_ID;
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, emailAccountId: MISSING_MAILBOX_ID }));
  const agentMissing = await call("agent-missing-mailbox", agent.id, { action: "list", folder: "inbox" });
  pass(
    "a removed agent mailbox is refused",
    !agentMissing.success && agentMissing.text.includes("no longer available"),
  );
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, emailAccountId: null }));

  const channelId = randomUUID();
  await runCauseEffect(
    channels().command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: "mail",
          title: "",
          instructions: "Use the mailbox.",
          members: [{ agentId: agent.id }],
          leadAgentId: agent.id,
        },
      },
      PERSON,
    ),
  );

  const channelOff = await callChannel("channel-off", channelId, agent.id, { action: "list", folder: "inbox" });
  pass(
    "channel email is off by default",
    !channelOff.success && channelOff.text.includes("Email is off in this channel"),
  );

  await saveEmailPolicy(channelId, { kind: "account", accountId: ACCOUNT_ID });
  const channelAccount = await callChannel("channel-account", channelId, agent.id, {
    action: "list",
    folder: "inbox",
  });
  pass(
    "the channel uses the selected mailbox",
    channelAccount.success && JSON.parse(channelAccount.text).accountId === ACCOUNT_ID,
  );

  const channelSent = await callChannelWithApproval(
    "channel-send",
    channelId,
    agent.id,
    {
      action: "send",
      to: ["maya@example.com"],
      subject: "Channel report",
      text: "The report is ready.",
    },
    "accept",
  );
  pass("a channel send uses the approval card", channelSent.success && JSON.parse(channelSent.text).status === "sent");
  pass("the channel send uses the selected mailbox", sent.at(-1)?.from === ACCOUNT.address);

  await saveEmailPolicy(channelId, { kind: "account", accountId: "a2" });
  const channelMissing = await callChannel("channel-missing", channelId, agent.id, {
    action: "list",
    folder: "inbox",
  });
  pass(
    "a removed channel mailbox is refused",
    !channelMissing.success && channelMissing.text.includes("no longer available"),
  );

  await saveEmailPolicy(channelId, { kind: "default" });
  const channelDefault = await callChannel("channel-default", channelId, agent.id, {
    action: "list",
    folder: "inbox",
  });
  pass("the server default works in the channel", channelDefault.success);

  await saveEmailPolicy(channelId, { kind: "agent", agentId: agent.id });
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, emailAccountId: MAILBOX_ID }));
  const channelAgent = await callChannel("channel-agent", channelId, agent.id, {
    action: "list",
    folder: "inbox",
  });
  pass(
    "the channel uses the selected member agent mailbox",
    channelAgent.success && JSON.parse(channelAgent.text).accountId === MAILBOX_ID,
  );
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, emailAccountId: null }));
  const channelAgentDefault = await callChannel("channel-agent-default", channelId, agent.id, {
    action: "list",
    folder: "inbox",
  });
  pass(
    "the channel member agent uses the server default when no mailbox is set",
    channelAgentDefault.success && JSON.parse(channelAgentDefault.text).accountId === ACCOUNT_ID,
  );
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, emailAccountId: MISSING_MAILBOX_ID }));
  const channelAgentMissing = await callChannel("channel-agent-missing", channelId, agent.id, {
    action: "list",
    folder: "inbox",
  });
  pass(
    "a removed channel member agent mailbox is refused",
    !channelAgentMissing.success && channelAgentMissing.text.includes("no longer available"),
  );
  await runCauseEffect(agents.updateAgent({ agentId: agent.id, emailAccountId: null }));
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => undefined);
  report.passed = report.checks.length > 0 && report.checks.every((check) => check.passed) && !report.error;
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), JSON.stringify(report, null, 2));
  await rm(root, { recursive: true, force: true }).catch(() => undefined);
}

process.exit(report.passed ? 0 : 1);
