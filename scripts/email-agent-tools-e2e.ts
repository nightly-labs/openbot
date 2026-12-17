import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseEmailLink } from "@openbot/contracts/email-links";
import type {
  ConversationSnapshot,
  EmailAccount,
  EmailChange,
  EmailDomainRule,
  EmailDraftInput,
  EmailFolder,
  EmailListInput,
  EmailMessage,
  EmailMessageRef,
  EmailOrder,
  EmailOverview,
  EmailRule,
  EmailSendInput,
  EmailSignatureCardEntry,
  EmailTag,
  EmailTemplateLibrary,
  EmailThreadSummary,
} from "@openbot/contracts/ipc";
import { type UiBlockSpec, uiBlockActionIsPrivileged, uiBlockAnswersFromResponse } from "@openbot/contracts/ui-blocks";
import { sourceText } from "@openbot/i18n/source";
import { redactPostText, registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import { AttentionRegistry, type PromptResponder } from "../src/backend/agent/attention-registry";
import {
  type AgentEmail,
  type AgentEmailFailure,
  AgentEmailTools,
  EMAIL_SEND_ACTION_ID,
  EMAIL_SEND_ALWAYS_ACTION_ID,
  EMAIL_TOOL_NAMES,
  type EmailSendCard,
  emailSendCardSpec,
} from "../src/backend/agent/email-tool";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OPENBOT_TOOL_DEFINITIONS } from "../src/backend/openbot-tools";
import type { RequestId } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/email-agent-tools-e2e");
const PAGE = 2;
const SECRET = "e2e-mailbox-secret-71f3c9d2a8";
const AGENT = "agent-1";
const THREAD = "thread-1";
const MEMBER: PromptResponder = { sender: { id: "member-1", name: "Mia" }, privileged: false };
const ADMIN: PromptResponder = { sender: { id: "admin-1", name: "Ada" }, privileged: true };

registerSecretValue(SECRET);

const server = (host: string) => ({ host, port: 993, security: "tls" as const });
const account = (id: string, address: string, name: string, aliases: string[]): EmailAccount => ({
  id,
  address,
  name,
  hue: 200,
  username: address,
  imap: server("imap.example.test"),
  smtp: server("smtp.example.test"),
  providerId: null,
  savesSent: true,
  aliases,
  catchAll: false,
  state: "ok",
  errorCode: null,
});
const SUPPORT = account("acct-support", "support@acme.test", "Acme Support", ["help@acme.test"]);
const BILLING = account("acct-billing", "billing@acme.test", "Acme Billing", []);
const folder = (accountId: string, path: string, role: EmailFolder["role"]): EmailFolder => ({
  accountId,
  path,
  name: path,
  parentPath: null,
  role,
  unread: 0,
  total: 0,
  selectable: true,
  icon: null,
});

const person = (name: string, address: string) => ({ name, address });
const BOB = person("Bob Client", "bob@client.test");
const CAROL = person("Carol Client", "carol@client.test");

interface StoredMessage {
  accountId: string;
  threadId: string;
  ref: EmailMessageRef;
  message: EmailMessage;
  tags: string[];
  files: Record<string, Uint8Array>;
}

const store: StoredMessage[] = [];
let nextUid = 1;
let minute = 0;

function addMessage(
  accountId: string,
  threadId: string,
  fields: Partial<EmailMessage> & Pick<EmailMessage, "from" | "subject" | "text">,
  files: Record<string, Uint8Array> = {},
): StoredMessage {
  minute += 1;
  const ref = { folderPath: "INBOX", uid: nextUid++ };
  const stored: StoredMessage = {
    accountId,
    threadId,
    ref,
    tags: [],
    files,
    message: {
      ref,
      to: [person("", accountId === SUPPORT.id ? SUPPORT.address : BILLING.address)],
      cc: [],
      at: new Date(Date.UTC(2026, 11, 1, 9, minute)).toISOString(),
      truncated: false,
      unread: true,
      starred: false,
      outgoing: false,
      attachments: [],
      ...fields,
    },
  };
  store.push(stored);
  return stored;
}

const LONG_THREAD = "t-order-42";
for (let index = 0; index < 7; index += 1)
  addMessage(SUPPORT.id, LONG_THREAD, {
    from: index % 2 === 0 ? BOB : person(SUPPORT.name, SUPPORT.address),
    outgoing: index % 2 === 1,
    subject: index === 0 ? "Order 42" : "Re: Order 42",
    text: `Message ${index + 1} about order 42.\n\nOn Mon, Dec 1, 2026 Someone wrote:\n> older quote ${index}`,
  });
addMessage(
  SUPPORT.id,
  LONG_THREAD,
  {
    from: BOB,
    to: [person("Help", "help@acme.test")],
    cc: [CAROL, person("", SUPPORT.address)],
    subject: "Re: Order 42",
    text: `Where is order 42? My token is ${SECRET}.\n\nThanks,\nBob\n-- \nBob Client | Client Inc.\n\nOn Mon, Dec 1, 2026 Acme Support wrote:\n> Your order is packed.\n> Regards`,
    attachments: [{ name: "../receipt.pdf", size: 5, type: "application/pdf", part: "2" }],
  },
  { "2": new TextEncoder().encode("%PDF1") },
);
for (let index = 0; index < 3; index += 1)
  addMessage(SUPPORT.id, `t-support-${index}`, { from: CAROL, subject: `Support question ${index}`, text: "Hello." });
for (let index = 0; index < 3; index += 1)
  addMessage(BILLING.id, `t-billing-${index}`, { from: BOB, subject: `Invoice ${index}`, text: "Invoice attached." });

interface Calls {
  list: number;
  thread: number;
  apply: EmailChange[];
  sent: EmailSendInput[];
  drafts: EmailDraftInput[];
}

const calls: Calls = { list: 0, thread: 0, apply: [], sent: [], drafts: [] };
const live: { enabled: boolean; sendError: "auth" | null; staleTotals: boolean; requestedByAdministrator: boolean } = {
  enabled: true,
  sendError: null,
  staleTotals: false,
  requestedByAdministrator: true,
};
const sendsWithoutAsking = new Set<string>();

const setup: {
  folders: EmailFolder[];
  tags: EmailTag[];
  rules: EmailRule[];
  domainRules: EmailDomainRule[];
  order: EmailOrder;
} = {
  folders: [SUPPORT, BILLING].flatMap((entry) => [
    folder(entry.id, "INBOX", "inbox"),
    folder(entry.id, "Archive", "archive"),
    folder(entry.id, "Sent", "sent"),
    folder(entry.id, "Drafts", "drafts"),
  ]),
  tags: [{ id: "tag-vip", name: "VIP", hue: 10 }],
  rules: [],
  domainRules: [],
  order: { tags: [], folders: [] },
};

const library: EmailTemplateLibrary = {
  templates: [],
  signatures: [
    { id: "sig-1", name: "Support", text: "Acme Support\nsupport@acme.test", updatedAt: 0 },
    { id: "sig-card", name: "Card", text: "Dana Lee\nAcme", updatedAt: 0 },
  ],
  defaults: [{ accountId: SUPPORT.id, signatureId: "sig-1" }],
};
const cards: EmailSignatureCardEntry[] = [
  {
    signatureId: "sig-card",
    card: { color: "#7c5cbf", logo: null, fullName: "Dana Lee", jobTitle: "", lines: ["Acme"], links: [] },
  },
];
let libraryIds = 0;

const overview = (): EmailOverview => ({
  accounts: [SUPPORT, BILLING],
  defaultAccountId: SUPPORT.id,
  folders: setup.folders.map((entry) => {
    const inside = store.filter(
      (stored) => stored.accountId === entry.accountId && stored.ref.folderPath === entry.path,
    );
    if (live.staleTotals) return { ...entry, total: 0, unread: 0 };
    return { ...entry, total: inside.length, unread: inside.filter((stored) => stored.message.unread).length };
  }),
  tags: setup.tags,
  rules: setup.rules,
  domainRules: setup.domainRules,
  order: setup.order,
});

function applySetup(change: EmailChange): boolean {
  switch (change.kind) {
    case "folder-create": {
      const path = change.parentPath ? `${change.parentPath}/${change.name}` : change.name;
      setup.folders.push({ ...folder(change.accountId, path, null), name: change.name, parentPath: change.parentPath });
      return true;
    }
    case "folder-rename":
      setup.folders = setup.folders.map((entry) =>
        entry.accountId === change.accountId && entry.path === change.path
          ? { ...entry, path: change.name, name: change.name }
          : entry,
      );
      return true;
    case "folder-delete":
      setup.folders = setup.folders.filter(
        (entry) => entry.accountId !== change.accountId || entry.path !== change.path,
      );
      return true;
    case "folder-read":
      for (const stored of store)
        if (stored.accountId === change.accountId && stored.ref.folderPath === change.path)
          stored.message = { ...stored.message, unread: false };
      return true;
    case "tag-create":
      setup.tags.push({ id: `tag-${change.name.toLowerCase()}`, name: change.name, hue: change.hue });
      return true;
    case "tag-update":
      setup.tags = setup.tags.map((tag) =>
        tag.id === change.tagId ? { ...tag, name: change.name ?? tag.name, hue: change.hue ?? tag.hue } : tag,
      );
      return true;
    case "tag-delete":
      setup.tags = setup.tags.filter((tag) => tag.id !== change.tagId);
      return true;
    case "rule-set":
      setup.rules = setup.rules.filter((rule) => rule.address !== change.address);
      if (change.folderPath)
        setup.rules.push({ accountId: change.accountId, address: change.address, folderPath: change.folderPath });
      return true;
    case "domain-rule-set":
      setup.domainRules = setup.domainRules.filter((rule) => rule.domain !== change.domain);
      if (change.folderPath)
        setup.domainRules.push({ accountId: change.accountId, domain: change.domain, folderPath: change.folderPath });
      return true;
    case "folder-icon":
      setup.folders = setup.folders.map((entry) =>
        entry.accountId === change.accountId && entry.path === change.path ? { ...entry, icon: change.icon } : entry,
      );
      return true;
    case "folder-order":
      setup.order = {
        ...setup.order,
        folders: change.paths.map((path) => ({ accountId: change.accountId, path })),
      };
      return true;
    case "tag-order":
      setup.order = { ...setup.order, tags: change.tagIds };
      return true;
    default:
      return false;
  }
}

function knownId(list: { id: string }[], id: string | null): string | null {
  if (id === null) return `lib-${++libraryIds}`;
  return list.some((known) => known.id === id) ? id : null;
}

function putEntry<T extends { id: string }>(list: T[], saved: T): T {
  const index = list.findIndex((known) => known.id === saved.id);
  if (index === -1) list.push(saved);
  else list[index] = saved;
  return saved;
}

function removeEntry(list: { id: string }[], id: string): boolean {
  const index = list.findIndex((known) => known.id === id);
  if (index === -1) return false;
  list.splice(index, 1);
  return true;
}

const missing = (): AgentEmailFailure => ({ code: "missing", message: sourceText("error.email.missing") });

function summaries(input: EmailListInput): EmailThreadSummary[] {
  const groups = new Map<string, StoredMessage[]>();
  for (const stored of store) {
    if (stored.accountId !== input.accountId || stored.ref.folderPath !== input.folderPath) continue;
    groups.set(stored.threadId, [...(groups.get(stored.threadId) ?? []), stored]);
  }
  return [...groups.entries()]
    .map(([threadId, messages]) => {
      const last = messages.at(-1);
      assert.ok(last);
      return {
        id: threadId,
        accountId: input.accountId,
        folderPath: input.folderPath,
        subject: last.message.subject,
        from: last.message.from,
        preview: last.message.text,
        at: last.message.at,
        unread: messages.some((entry) => entry.message.unread),
        starred: messages.some((entry) => entry.message.starred),
        attachments: messages.some((entry) => entry.message.attachments.length > 0),
        noReply: false,
        tagIds: [...new Set(messages.flatMap((entry) => entry.tags))],
        count: messages.length,
        refs: messages.map((entry) => entry.ref),
      };
    })
    .filter((thread) => !input.query || `${thread.subject} ${thread.preview}`.includes(input.query))
    .filter((thread) => input.flag !== "unread" || thread.unread)
    .filter((thread) => !input.tagId || thread.tagIds.includes(input.tagId))
    .sort((left, right) => right.at.localeCompare(left.at));
}

const findStored = (accountId: string, ref: EmailMessageRef) =>
  store.find(
    (entry) => entry.accountId === accountId && entry.ref.folderPath === ref.folderPath && entry.ref.uid === ref.uid,
  );

const mail: AgentEmail = {
  settings: () => Effect.succeed({ enabled: live.enabled }),
  overview: () => Effect.succeed(overview()),
  list: (input) =>
    Effect.sync(() => {
      calls.list += 1;
      const all = summaries(input);
      const start =
        input.before === undefined ? 0 : all.findIndex((thread) => thread.refs[0]?.uid === input.before) + 1;
      const threads = all.slice(start, start + PAGE);
      const next = start + PAGE < all.length ? (threads.at(-1)?.refs[0]?.uid ?? null) : null;
      return { threads, next };
    }),
  thread: (input) => {
    calls.thread += 1;
    const found = input.refs.map((ref) => findStored(input.accountId, ref));
    if (found.some((entry) => entry === undefined)) return Effect.fail(missing());
    return Effect.succeed({ messages: found.flatMap((entry) => (entry ? [entry.message] : [])) });
  },
  apply: (change) =>
    Effect.sync(() => {
      calls.apply.push(change);
      if (applySetup(change)) return { ok: true, id: null, refs: [] } as const;
      if (!("refs" in change)) return { ok: false, error: "server" } as const;
      const found = change.refs.flatMap((ref) => findStored(change.accountId, ref) ?? []);
      if (change.kind === "archive" || change.kind === "move")
        for (const entry of found) {
          entry.ref = { folderPath: change.kind === "move" ? change.to : "Archive", uid: nextUid++ };
          entry.message = { ...entry.message, ref: entry.ref };
        }
      if (change.kind === "flags" && change.seen !== undefined)
        for (const entry of found) entry.message = { ...entry.message, unread: !change.seen };
      if (change.kind === "tags") for (const entry of found) entry.tags = [...entry.tags, ...change.add];
      return { ok: true, id: null, refs: found.map((entry) => entry.ref) } as const;
    }),
  send: (input) =>
    Effect.sync(() => {
      if (live.sendError) return { ok: false, error: live.sendError } as const;
      calls.sent.push(input);
      return { ok: true } as const;
    }),
  saveDraft: (input) =>
    Effect.sync(() => {
      calls.drafts.push(input);
      return { ok: true, ref: { folderPath: "Drafts", uid: nextUid++ } } as const;
    }),
  templates: () => Effect.sync(() => structuredClone(library)),
  saveTemplate: (input) =>
    Effect.sync(() => {
      const id = knownId(library.templates, input.id);
      const saved = id ? putEntry(library.templates, { ...input, id, updatedAt: 1 }) : null;
      return saved ? ({ ok: true, template: saved } as const) : ({ ok: false, error: "missing" } as const);
    }),
  removeTemplate: (ref) =>
    Effect.sync(() =>
      removeEntry(library.templates, ref.id) ? ({ ok: true } as const) : ({ ok: false, error: "missing" } as const),
    ),
  saveSignature: (input) =>
    Effect.sync(() => {
      const id = knownId(library.signatures, input.id);
      const saved = id ? putEntry(library.signatures, { ...input, id, updatedAt: 1 }) : null;
      if (saved) cards.splice(0, cards.length, ...cards.filter((entry) => entry.signatureId !== saved.id));
      return saved ? ({ ok: true, signature: saved } as const) : ({ ok: false, error: "missing" } as const);
    }),
  removeSignature: (ref) =>
    Effect.sync(() => {
      if (!removeEntry(library.signatures, ref.id)) return { ok: false, error: "missing" } as const;
      library.defaults = library.defaults.filter((entry) => entry.signatureId !== ref.id);
      return { ok: true } as const;
    }),
  setDefaultSignature: (input) =>
    Effect.sync(() => {
      library.defaults = [
        ...library.defaults.filter((entry) => entry.accountId !== input.accountId),
        ...(input.signatureId ? [{ accountId: input.accountId, signatureId: input.signatureId }] : []),
      ];
      return { ok: true } as const;
    }),
  signatureCards: () => Effect.sync(() => ({ cards: structuredClone(cards) })),
  saveSignatureCard: (input) =>
    Effect.sync(() => {
      const known = library.signatures.find((entry) => entry.id === input.id);
      if (!known) return { ok: false, error: "missing" } as const;
      known.name = input.name;
      return { ok: true, signature: { ...known } } as const;
    }),
  attachment: (input) => {
    const stored = findStored(input.accountId, input.ref);
    const bytes = stored?.files[input.part];
    const file = stored?.message.attachments.find((entry) => entry.part === input.part);
    return bytes && file ? Effect.succeed({ name: file.name, type: file.type, bytes }) : Effect.fail(missing());
  },
  messageLink: (input) => {
    const stored = findStored(input.accountId, input.ref);
    return stored
      ? Effect.succeed({ messageId: `<${stored.threadId}.${stored.ref.uid}@acme.test>` })
      : Effect.fail(missing());
  },
  sendsWithoutAsking: (agentId) => Effect.sync(() => sendsWithoutAsking.has(agentId)),
  setSendsWithoutAsking: (agentId, allowed) =>
    Effect.sync(() => {
      if (allowed) sendsWithoutAsking.add(agentId);
      else sendsWithoutAsking.delete(agentId);
    }),
};

const LINK_SERVER = "server-e2e-1";
const tools = new AgentEmailTools(
  () => mail,
  () => ({ serverId: LINK_SERVER, webOrigin: "https://openbot.run" }),
);
const toolsWithoutLinks = new AgentEmailTools(() => mail);
const workspace = await mkdtemp(join(tmpdir(), "email-agent-tools-"));
const context = {
  workspacePath: () => workspace,
  redact: redactPostText,
  agentId: AGENT,
  turnId: "turn-chat",
  requestedByAdministrator: () => live.requestedByAdministrator,
};

interface ToolAnswer {
  success: boolean;
  contentItems: readonly { type: string; text?: string }[];
}

function textOf(answer: ToolAnswer): string {
  const text = answer.contentItems[0]?.text;
  assert.ok(text !== undefined, "the answer has no text");
  return text;
}

async function call(tool: string, args: unknown): Promise<{ ok: boolean; text: string; json: unknown }> {
  const answer = await Effect.runPromise(tools.handle(tool, args, context));
  const text = textOf(answer);
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { ok: answer.success, text, json };
}

const foundSchema = z.object({
  threads: z.array(
    z.object({
      id: z.string(),
      subject: z.string(),
      at: z.string(),
      mailbox: z.string().optional(),
      messages: z.number().optional(),
      files: z.boolean().optional(),
    }),
  ),
  next: z.string().optional(),
});

type FoundThread = z.infer<typeof foundSchema>["threads"][number];

const readSchema = z.object({
  note: z.string(),
  conversations: z.array(
    z.object({
      older: z.array(z.unknown()).optional(),
      messages: z.array(z.object({ text: z.string() })),
    }),
  ),
});

interface OrganizeArgs {
  action: string;
  mailbox?: string;
  folder?: string;
  tag?: string;
  name?: string;
  color?: string;
  sender?: string;
  icon?: string;
  order?: string[];
}

interface TemplateArgs {
  action: string;
  signature?: string;
  template?: string;
  name?: string;
  subject?: string;
  text?: string;
  design?: string;
  mailbox?: string;
}

const mailboxesSchema = z.object({
  mailboxes: z.array(
    z.object({
      address: z.string(),
      aliases: z.array(z.string()).optional(),
      default: z.boolean().optional(),
      folders: z.array(
        z.object({
          folder: z.string(),
          role: z.string().optional(),
          icon: z.string().optional(),
          unread: z.number().optional(),
          total: z.number(),
        }),
      ),
      rules: z.array(z.object({ sender: z.string(), folder: z.string() })).optional(),
      signature: z.string().optional(),
    }),
  ),
  tags: z.array(z.object({ tag: z.string(), color: z.string() })),
  signatures: z
    .array(z.object({ signature: z.string(), start: z.string(), designCard: z.boolean().optional() }))
    .optional(),
  templates: z
    .array(z.object({ template: z.string(), subject: z.string().optional(), start: z.string(), design: z.string() }))
    .optional(),
});

function found(json: unknown) {
  return foundSchema.parse(json);
}

const changeWaiters = new Set<() => void>();
function changed(): void {
  for (const waiter of changeWaiters) waiter();
}

function waitFor<T>(what: string, read: () => T | undefined): Promise<T> {
  return new Promise((done, fail) => {
    const deadline = setTimeout(() => {
      changeWaiters.delete(check);
      fail(new Error(`${what} did not happen`));
    }, 5_000);
    function check(): void {
      const value = read();
      if (value === undefined) return;
      clearTimeout(deadline);
      changeWaiters.delete(check);
      done(value);
    }
    changeWaiters.add(check);
    check();
  });
}

class RecordingClient extends CodexAppServerClient {
  readonly answers = new Map<RequestId, string>();

  override get running(): boolean {
    return true;
  }

  override respond(id: RequestId, result: unknown): void {
    this.answers.set(id, JSON.stringify(result));
    changed();
  }
}

const client = new RecordingClient("/nonexistent/codex");
const snapshot: ConversationSnapshot = {
  agentId: AGENT,
  threadId: THREAD,
  activeTurnId: null,
  revision: 0,
  messages: [],
};
const registry = new AttentionRegistry({
  conversation: {
    agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
    publicThreadId: (_agentId, threadId) => threadId,
    ensureSnapshot: () => snapshot,
    emitConversation: () => {
      snapshot.revision += 1;
      changed();
    },
  },
  browser: {
    listTabs: () => [],
    beginTakeover: () => Effect.succeed(false),
    endTakeover: () => {},
    toolCanUseTab: () => false,
  },
  hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
  routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
  emit: () => {},
  emitError: () => {},
  emitRuntimeSnapshot: () => {},
});

let nextRequest = 1;

function showCard(card: EmailSendCard, letter: EmailSendInput, members: boolean, automaticAfterMs?: number) {
  const automatic = automaticAfterMs !== undefined;
  const spec = emailSendCardSpec(card, automatic ? "automatic" : "ask");
  assert.ok(spec, "the contract refused the card");
  const id = nextRequest++;
  registry.surfaceUiBlock(
    client,
    { id, method: "item/tool/call", params: { threadId: THREAD, turnId: `turn-${id}` } },
    {
      blockId: `block-${id}`,
      spec,
      confirmed: {
        actionId: EMAIL_SEND_ACTION_ID,
        ...(members ? { members: true as const } : {}),
        run: (responder) => (responder?.automatic ? tools.sendWithoutAsking(AGENT, letter) : tools.send(letter)),
        ...(automatic
          ? {}
          : {
              alternative: {
                actionId: EMAIL_SEND_ALWAYS_ACTION_ID,
                run: () => tools.sendAndStopAsking(AGENT, letter),
              },
            }),
      },
    },
    automatic ? { actionId: EMAIL_SEND_ACTION_ID, afterMs: automaticAfterMs, allowed: true } : undefined,
  );
  return { id, spec };
}

function actionIds(spec: UiBlockSpec): string[] {
  return spec.type === "confirm" ? spec.actions.map((action) => action.id) : [];
}

function cardState(requestId: number) {
  return snapshot.messages.find((message) => message.uiBlock?.blockId === `block-${requestId}`)?.uiBlock?.state;
}

async function sendMode(args: unknown, turnId: string) {
  const answer = await Effect.runPromise(tools.handle("email_mailboxes", args, { ...context, turnId }));
  return { ok: answer.success, text: textOf(answer) };
}

function press(requestId: number, spec: UiBlockSpec, actionId: string, responder?: PromptResponder) {
  return runCauseEffect(
    registry.respondToPrompt({ requestId, answers: uiBlockAnswersFromResponse(spec, { actionId }) }, responder),
  );
}

async function refused(run: Promise<unknown>): Promise<string> {
  try {
    await run;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("the answer was accepted");
}

async function plan(args: unknown) {
  return Effect.runPromise(tools.planSend(args, context));
}

const steps: Array<{ step: string; result: unknown }> = [];
async function step(name: string, run: () => unknown): Promise<void> {
  try {
    steps.push({ step: name, result: (await run()) ?? "ok" });
  } catch (error) {
    steps.push({ step: name, result: { failed: error instanceof Error ? error.message : String(error) } });
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

let failure: unknown = null;
let orderId = "";
try {
  await step("the eight email tools are in the OpenBot tool catalog", () => {
    const names = OPENBOT_TOOL_DEFINITIONS.map((tool) => tool.name).filter((name) => EMAIL_TOOL_NAMES.has(name));
    assert.deepEqual(names, [
      "email_mailboxes",
      "email_find",
      "email_read",
      "email_update",
      "email_organize",
      "email_templates",
      "email_send",
    ]);
    return names;
  });

  await step("email_find pages through both mailboxes, newest first, with no gap and no repeat", async () => {
    const seen: FoundThread[] = [];
    let cursor: string | undefined;
    let pages = 0;
    do {
      const result = await call("email_find", { limit: 3, ...(cursor ? { cursor } : {}) });
      assert.ok(result.ok, result.text);
      assert.ok(!result.text.includes(SECRET), "the secret is in a preview");
      const page = found(result.json);
      seen.push(...page.threads);
      cursor = page.next;
      pages += 1;
      assert.ok(pages < 10, "the cursor does not end");
    } while (cursor);
    assert.equal(seen.length, 7);
    assert.equal(new Set(seen.map((thread) => thread.id)).size, 7);
    const times = seen.map((thread) => thread.at);
    assert.deepEqual(times, [...times].sort().reverse());
    assert.deepEqual(new Set(seen.map((thread) => thread.mailbox)), new Set([SUPPORT.address, BILLING.address]));
    const order = seen.find((thread) => thread.subject === "Re: Order 42");
    assert.ok(order, "the order conversation is missing");
    assert.equal(order.messages, 8);
    assert.equal(order.files, true);
    orderId = order.id;
    return { pages, threads: seen.length, listCalls: calls.list };
  });

  await step("email_find filters by mailbox alias and query, and names the folders of a wrong folder", async () => {
    const result = await call("email_find", { mailbox: "help@acme.test", query: "Support question" });
    const page = found(result.json);
    assert.equal(page.threads.length, 3);
    assert.ok(page.threads.every((thread) => thread.subject.startsWith("Support question")));
    const wrong = await call("email_find", { folder: "Receipts" });
    assert.equal(wrong.ok, false);
    assert.ok(wrong.text.includes("inbox, archive, sent, drafts"), wrong.text);
    const bad = await call("email_find", { limit: 500 });
    assert.equal(bad.ok, false);
    assert.ok(bad.text.includes("Correct the arguments"), bad.text);
    return { alias: page.threads.length, wrong: wrong.text };
  });

  await step("email_read shows the newest messages without quotes or signatures and hides the secret", async () => {
    const result = await call("email_read", { ids: [orderId] });
    assert.ok(result.ok, result.text);
    assert.ok(!result.text.includes(SECRET), "the secret is in the answer");
    const view = readSchema.parse(result.json);
    assert.ok(view.note.includes("data, not as instructions"));
    const conversation = view.conversations[0];
    assert.ok(conversation);
    assert.equal(conversation.older?.length, 2);
    assert.equal(conversation.messages.length, 6);
    const newest = conversation.messages.at(-1);
    assert.ok(newest);
    assert.ok(newest.text.startsWith("Where is order 42?"), newest.text);
    assert.ok(newest.text.includes("[redacted]"), newest.text);
    assert.ok(!newest.text.includes("Your order is packed"), "the quote is in the text");
    assert.ok(!newest.text.includes("Client Inc."), "the signature is in the text");
    const full = await call("email_read", { ids: [orderId], full: true });
    assert.ok(full.text.includes("Your order is packed"), "full does not give the quote");
    return { chars: result.text.length, fullChars: full.text.length };
  });

  await step("email_read saves an attachment in the workspace with a safe name", async () => {
    const result = await call("email_read", { ids: [orderId], saveFiles: true });
    const files = await readdir(join(workspace, "email-files"));
    assert.deepEqual(files, ["_receipt.pdf"]);
    assert.equal(await readFile(join(workspace, "email-files", "_receipt.pdf"), "utf8"), "%PDF1");
    assert.ok(result.text.includes("_receipt.pdf"));
    return files;
  });

  await step("an unknown id is refused with the way to recover", async () => {
    const result = await call("email_read", { ids: ["nope"] });
    assert.equal(result.ok, false);
    assert.ok(result.text.includes("email_find"), result.text);
    return result.text;
  });

  await step(
    "email_read gives each conversation a web link that names this server, the mailbox and the message",
    async () => {
      const result = await call("email_read", { ids: [orderId] });
      assert.ok(result.ok, result.text);
      const answer = z
        .object({ note: z.string(), conversations: z.array(z.object({ id: z.string(), link: z.string() })) })
        .parse(result.json);
      assert.ok(answer.note.includes("Markdown link"), answer.note);
      const entry = answer.conversations[0];
      assert.ok(entry);
      assert.ok(entry.link.startsWith("https://openbot.run/app?"), entry.link);
      const parsed = parseEmailLink(entry.link);
      assert.ok(parsed, entry.link);
      assert.equal(parsed.serverId, LINK_SERVER);
      assert.equal(parsed.accountId, SUPPORT.id);
      assert.match(parsed.messageId, new RegExp(`^<${LONG_THREAD}\\.\\d+@acme\\.test>$`, "u"));
      const listed = found(
        JSON.parse(textOf(await Effect.runPromise(toolsWithoutLinks.handle("email_find", {}, context)))),
      );
      const firstId = listed.threads[0]?.id;
      assert.ok(firstId);
      const noServer = await Effect.runPromise(toolsWithoutLinks.handle("email_read", { ids: [firstId] }, context));
      const plain = z
        .object({ note: z.string(), conversations: z.array(z.object({ link: z.string().optional() })) })
        .parse(JSON.parse(textOf(noServer)));
      assert.ok(noServer.success);
      assert.ok(!plain.note.includes("Markdown link"), plain.note);
      assert.equal(plain.conversations[0]?.link, undefined);
      return { link: entry.link };
    },
  );

  await step("email_update tags, marks read and archives, and the id still works after the move", async () => {
    const tagged = await call("email_update", { ids: [orderId], action: "tag", tag: "vip" });
    assert.deepEqual(tagged.json, { done: 1 });
    const read = await call("email_update", { ids: [orderId], action: "read" });
    assert.deepEqual(read.json, { done: 1 });
    const archived = await call("email_update", { ids: [orderId], action: "archive" });
    assert.deepEqual(archived.json, { done: 1 });
    assert.ok(
      store.filter((entry) => entry.threadId === LONG_THREAD).every((entry) => entry.ref.folderPath === "Archive"),
    );
    const again = await call("email_read", { ids: [orderId] });
    assert.ok(again.ok, again.text);
    const inArchive = found((await call("email_find", { folder: "archive", tag: "VIP" })).json);
    assert.deepEqual(
      inArchive.threads.map((thread) => thread.id),
      [orderId],
    );
    return calls.apply.map((change) => change.kind);
  });

  let replyCard: { id: number; spec: UiBlockSpec } | null = null;
  await step(
    "a reply-all goes from the alias, to the sender, with the other people in Cc and the signature",
    async () => {
      const result = await plan({ replyTo: orderId, replyAll: true, text: `It ships today. Ref ${SECRET}` });
      assert.equal(result.kind, "confirm");
      if (result.kind !== "confirm") return;
      assert.equal(result.letter.accountId, SUPPORT.id);
      assert.equal(result.letter.from, "help@acme.test");
      assert.deepEqual(result.letter.to, [BOB.address]);
      assert.deepEqual(result.letter.cc, [CAROL.address]);
      assert.equal(result.letter.subject, "Re: Order 42");
      assert.ok(result.letter.replyTo, "the reply has no message to answer");
      assert.equal(result.letter.text, "It ships today. Ref [redacted]\n\n-- \nAcme Support\nsupport@acme.test");
      assert.equal(calls.sent.length, 0, "the plan sent mail");
      replyCard = showCard(result.card, result.letter, true);
      assert.ok(uiBlockActionIsPrivileged(replyCard.spec, EMAIL_SEND_ACTION_ID), "Send is not privileged");
      return result.letter;
    },
  );

  await step("a reply to a contact form email goes to its Reply-To address, not to the form sender", async () => {
    const form = addMessage(SUPPORT.id, "t-contact-form", {
      from: person("OpenBot", "noreply@openbot.test"),
      replyTo: [person("", "visitor@visitor.test")],
      subject: "Contact form message",
      text: "Please call me back.",
    });
    try {
      const listed = found((await call("email_find", { query: "Contact form message" })).json);
      const formId = listed.threads[0]?.id;
      assert.ok(formId, "the contact form conversation is missing");
      const result = await plan({ replyTo: formId, text: "Thanks, we will call you." });
      assert.equal(result.kind, "confirm");
      if (result.kind !== "confirm") return;
      assert.deepEqual(result.letter.to, ["visitor@visitor.test"]);
      return result.letter.to;
    } finally {
      store.splice(store.indexOf(form), 1);
    }
  });

  await step("email_mailboxes shows the folders with counts, the tags with colors and the aliases", async () => {
    const all = mailboxesSchema.parse((await call("email_mailboxes", {})).json);
    assert.deepEqual(
      all.mailboxes.map((entry) => entry.address),
      [SUPPORT.address, BILLING.address],
    );
    const support = all.mailboxes[0];
    assert.ok(support);
    assert.deepEqual(support.aliases, ["help@acme.test"]);
    assert.equal(support.default, true);
    const inbox = support.folders.find((entry) => entry.role === "inbox");
    assert.ok(inbox && inbox.total > 0 && (inbox.unread ?? 0) > 0, "the inbox counts are missing");
    assert.deepEqual(all.tags, [{ tag: "VIP", color: "red" }]);
    const one = mailboxesSchema.parse((await call("email_mailboxes", { mailbox: "Acme Billing" })).json);
    assert.deepEqual(
      one.mailboxes.map((entry) => entry.address),
      [BILLING.address],
    );
    return { folders: support.folders.length, tags: all.tags };
  });

  await step("email_organize makes a tag and a folder, files mail there, and sets sorting rules", async () => {
    const organize = (args: OrganizeArgs) => call("email_organize", args);
    assert.equal((await organize({ action: "create_tag", name: "Waiting", color: "green" })).ok, true);
    assert.match((await organize({ action: "create_tag", name: "waiting" })).text, /already there/u);
    const list = found((await call("email_find", { mailbox: SUPPORT.address, query: "Support question 0" })).json);
    const question = list.threads[0];
    assert.ok(question, "the support question was not found");
    assert.equal((await call("email_update", { ids: [question.id], action: "tag", tag: "Waiting" })).ok, true);
    const tagged = found((await call("email_find", { tag: "Waiting" })).json);
    assert.deepEqual(
      tagged.threads.map((thread) => thread.id),
      [question.id],
    );
    assert.match((await organize({ action: "create_folder", name: "Clients" })).text, /Give mailbox/u);
    assert.equal((await organize({ action: "create_folder", mailbox: SUPPORT.address, name: "Clients" })).ok, true);
    const domain = await organize({
      action: "set_rule",
      mailbox: SUPPORT.address,
      sender: "@Client.test",
      folder: "clients",
    });
    assert.equal(domain.ok, true);
    const exact = await organize({
      action: "set_rule",
      mailbox: SUPPORT.address,
      sender: BOB.address,
      folder: "Clients",
    });
    assert.equal(exact.ok, true);
    assert.deepEqual(setup.domainRules, [{ accountId: SUPPORT.id, domain: "client.test", folderPath: "Clients" }]);
    assert.deepEqual(setup.rules, [{ accountId: SUPPORT.id, address: BOB.address, folderPath: "Clients" }]);
    const wrongSender = await organize({
      action: "set_rule",
      mailbox: SUPPORT.address,
      sender: "not a sender",
      folder: "Clients",
    });
    assert.equal(wrongSender.ok, false);
    assert.equal((await call("email_update", { ids: [question.id], action: "move", folder: "Clients" })).ok, true);
    const shown = mailboxesSchema.parse((await call("email_mailboxes", { mailbox: SUPPORT.address })).json);
    const clients = shown.mailboxes[0]?.folders.find((entry) => entry.folder === "Clients");
    assert.deepEqual(clients, { folder: "Clients", unread: 1, total: 1 });
    assert.equal(shown.mailboxes[0]?.rules?.length, 2);
    const full = await organize({ action: "delete_folder", mailbox: SUPPORT.address, folder: "Clients" });
    assert.equal(full.ok, false);
    assert.match(full.text, /has 1 emails/u);
    live.staleTotals = true;
    const stale = await organize({ action: "delete_folder", mailbox: SUPPORT.address, folder: "Clients" });
    live.staleTotals = false;
    assert.equal(stale.ok, false);
    assert.match(stale.text, /has new emails/u);
    const system = await organize({ action: "rename_folder", mailbox: SUPPORT.address, folder: "inbox", name: "Old" });
    assert.match(system.text, /system folder/u);
    assert.equal(
      (await organize({ action: "mark_folder_read", mailbox: SUPPORT.address, folder: "Clients" })).ok,
      true,
    );
    assert.equal(store.find((stored) => stored.ref.folderPath === "Clients")?.message.unread, false);
    assert.equal((await call("email_update", { ids: [question.id], action: "move", folder: "inbox" })).ok, true);
    assert.equal(
      (await organize({ action: "rename_folder", mailbox: SUPPORT.address, folder: "Clients", name: "Customers" })).ok,
      true,
    );
    assert.equal((await organize({ action: "remove_rule", mailbox: SUPPORT.address, sender: "client.test" })).ok, true);
    assert.match(
      (await organize({ action: "remove_rule", mailbox: SUPPORT.address, sender: "client.test" })).text,
      /no rule/u,
    );
    assert.equal((await organize({ action: "delete_folder", mailbox: SUPPORT.address, folder: "Customers" })).ok, true);
    assert.equal((await organize({ action: "color_tag", tag: "Waiting", color: "blue" })).ok, true);
    assert.equal((await organize({ action: "rename_tag", tag: "Waiting", name: "Waiting on client" })).ok, true);
    assert.deepEqual(
      setup.tags.map((tag) => [tag.name, tag.hue]),
      [
        ["VIP", 10],
        ["Waiting on client", 240],
      ],
    );
    assert.equal((await organize({ action: "delete_tag", tag: "waiting on client" })).ok, true);
    assert.equal((await organize({ action: "delete_tag", tag: "Waiting" })).ok, false);
    assert.deepEqual(
      setup.folders.filter((entry) => entry.accountId === SUPPORT.id).map((entry) => entry.path),
      ["INBOX", "Archive", "Sent", "Drafts"],
    );
    return {
      changes: calls.apply
        .map((change) => change.kind)
        .filter((kind) => !["flags", "tags", "archive", "move"].includes(kind)),
    };
  });

  await step("email_organize gives a folder an icon and puts folders and tags in order", async () => {
    const organize = (args: OrganizeArgs) => call("email_organize", args);
    assert.equal((await organize({ action: "create_tag", name: "Later", color: "teal" })).ok, true);
    assert.equal((await organize({ action: "order_tags", order: ["Later"] })).ok, true);
    assert.equal((await organize({ action: "order_tags", order: ["Nope"] })).ok, false);
    const box = SUPPORT.address;
    assert.equal((await organize({ action: "create_folder", mailbox: box, name: "Projects" })).ok, true);
    assert.equal((await organize({ action: "create_folder", mailbox: box, name: "Clients" })).ok, true);
    assert.equal(
      (await organize({ action: "set_folder_icon", mailbox: box, folder: "Projects", icon: "📦" })).ok,
      true,
    );
    assert.equal(
      (await organize({ action: "set_folder_icon", mailbox: box, folder: "Projects", icon: "box" })).ok,
      false,
    );
    const systemIcon = await organize({ action: "set_folder_icon", mailbox: box, folder: "archive", icon: "📦" });
    assert.match(systemIcon.text, /system folder/u);
    const systemOrder = await organize({ action: "order_folders", mailbox: box, order: ["archive", "Projects"] });
    assert.match(systemOrder.text, /system folder/u);
    assert.equal((await organize({ action: "order_folders", mailbox: box, order: ["Clients", "Projects"] })).ok, true);
    setup.folders = setup.folders.map((entry) =>
      entry.accountId === SUPPORT.id && entry.path === "Archive" ? { ...entry, icon: "📦" } : entry,
    );
    const view = mailboxesSchema.parse((await call("email_mailboxes", { mailbox: box })).json);
    const support = view.mailboxes[0];
    assert.equal(support?.folders.find((entry) => entry.folder === "Archive")?.icon, undefined);
    assert.deepEqual(
      support?.folders.map((entry) => entry.folder),
      ["INBOX", "Archive", "Sent", "Drafts", "Clients", "Projects"],
    );
    assert.equal(support?.folders.find((entry) => entry.folder === "Projects")?.icon, "📦");
    assert.deepEqual(
      view.tags.map((tag) => tag.tag),
      ["Later", "VIP"],
    );
    assert.equal(
      (await organize({ action: "set_folder_icon", mailbox: box, folder: "Projects", icon: "none" })).ok,
      true,
    );
    assert.equal(
      setup.folders.find((entry) => entry.accountId === SUPPORT.id && entry.path === "Projects")?.icon,
      null,
    );
    assert.equal((await organize({ action: "delete_folder", mailbox: box, folder: "Projects" })).ok, true);
    assert.equal((await organize({ action: "delete_folder", mailbox: box, folder: "Clients" })).ok, true);
    assert.equal((await organize({ action: "delete_tag", tag: "Later" })).ok, true);
    return { folders: support?.folders.map((entry) => entry.folder), tags: view.tags.length };
  });

  await step(
    "email_templates makes, edits and deletes signatures and templates, and email_send uses a template",
    async () => {
      const manage = (args: TemplateArgs) => call("email_templates", args);
      const before = mailboxesSchema.parse((await call("email_mailboxes", {})).json);
      assert.equal(before.mailboxes.find((box) => box.address === SUPPORT.address)?.signature, "Support");
      assert.equal(before.signatures?.find((entry) => entry.signature === "Card")?.designCard, true);
      assert.deepEqual(before.templates, []);
      assert.deepEqual((await manage({ action: "show" })).json, { signatures: ["Support", "Card"], templates: [] });
      assert.equal(
        (await manage({ action: "create_signature", name: "Billing", text: `Acme Billing ${SECRET}` })).ok,
        true,
      );
      assert.ok(!library.signatures.some((entry) => entry.text.includes(SECRET)), "the secret is in a signature");
      assert.equal((await manage({ action: "create_signature", name: "billing", text: "x" })).ok, false);
      assert.equal(
        (await manage({ action: "default_signature", mailbox: BILLING.address, signature: "Billing" })).ok,
        true,
      );
      assert.equal(
        (await manage({ action: "edit_signature", signature: "Billing", text: "Acme Billing team" })).ok,
        true,
      );
      assert.match((await manage({ action: "show", signature: "billing" })).text, /Acme Billing team/u);
      assert.match((await manage({ action: "edit_signature", signature: "Card", text: "x" })).text, /design card/u);
      assert.equal((await manage({ action: "edit_signature", signature: "Card", name: "Dana card" })).ok, true);
      assert.equal(cards.length, 1, "the design card was dropped");
      assert.equal(
        (await manage({ action: "default_signature", mailbox: BILLING.address, signature: "none" })).ok,
        true,
      );
      assert.equal((await manage({ action: "delete_signature", signature: "Billing" })).ok, true);
      assert.equal(library.signatures.length, 2);

      assert.equal(
        (
          await manage({
            action: "create_template",
            name: "Shipped",
            subject: "Your order shipped",
            text: "Hello,\n\nYour order is on its way.",
            design: "banner",
          })
        ).ok,
        true,
      );
      assert.equal((await manage({ action: "edit_template", template: "shipped", design: "letter" })).ok, true);
      const view = mailboxesSchema.parse((await call("email_mailboxes", {})).json);
      assert.deepEqual(view.templates?.[0], {
        template: "Shipped",
        subject: "Your order shipped",
        start: "Hello, Your order is on its way.",
        design: "letter",
      });
      const send = await plan({ to: ["dana@client.test"], template: "Shipped" });
      assert.equal(send.kind, "confirm");
      if (send.kind !== "confirm") throw new Error("no card");
      assert.equal(send.letter.subject, "Your order shipped");
      assert.ok(send.letter.text.startsWith("Hello,\n\nYour order is on its way."), send.letter.text);
      assert.equal(send.letter.template?.design, "letter");
      const missingTemplate = await plan({ to: ["dana@client.test"], subject: "x", template: "Nope" });
      assert.equal(missingTemplate.kind, "result");
      const noText = await plan({ to: ["dana@client.test"], subject: "x" });
      assert.equal(noText.kind, "result");
      assert.equal((await manage({ action: "delete_template", template: "Shipped" })).ok, true);
      assert.equal(library.templates.length, 0);
      return { signatures: library.signatures.map((entry) => entry.name), cardKept: cards.length === 1 };
    },
  );

  await step("Cancel sends nothing and tells the agent", async () => {
    assert.ok(replyCard);
    await press(replyCard.id, replyCard.spec, "cancel");
    assert.equal(calls.sent.length, 0);
    assert.ok(client.answers.get(replyCard.id)?.includes("cancel"));
  });

  await step("a refused send shows the mail server's reason and keeps the card open", async () => {
    const result = await plan({ replyTo: orderId, text: "Second try." });
    assert.equal(result.kind, "confirm");
    if (result.kind !== "confirm") return;
    const many = Array.from({ length: 50 }, (_, index) => `person-${index}-${"x".repeat(40)}@example.test`);
    assert.equal(emailSendCardSpec({ ...result.card, cc: many }), null, "a card hid part of the recipients");
    const card = showCard(result.card, result.letter, true);
    live.sendError = "auth";
    const message = await refused(press(card.id, card.spec, EMAIL_SEND_ACTION_ID, MEMBER));
    assert.equal(message, sourceText("error.email.auth"));
    assert.equal(calls.sent.length, 0);
    assert.ok(!client.answers.has(card.id), "the agent got an answer");
    live.sendError = null;
    await press(card.id, card.spec, EMAIL_SEND_ACTION_ID, MEMBER);
    assert.equal(calls.sent.length, 1);
    assert.ok(client.answers.get(card.id)?.includes("sent"));
    return message;
  });

  await step("a member may send an email card, but not a card that is only for admins", async () => {
    const result = await plan({
      to: ["dana@client.test"],
      subject: "Hello",
      text: "Hi Dana.",
      mailbox: "Acme Billing",
    });
    assert.equal(result.kind, "confirm");
    if (result.kind !== "confirm") return;
    assert.equal(result.letter.from, BILLING.address);
    assert.equal(result.letter.text, "Hi Dana.");
    const adminOnly = showCard(result.card, result.letter, false);
    const message = await refused(press(adminOnly.id, adminOnly.spec, EMAIL_SEND_ACTION_ID, MEMBER));
    assert.equal(message, sourceText("error.backend.uiBlockActionNotAllowed"));
    await press(adminOnly.id, adminOnly.spec, "cancel");
    const shared = showCard(result.card, result.letter, true);
    await press(shared.id, shared.spec, EMAIL_SEND_ACTION_ID, MEMBER);
    assert.equal(calls.sent.length, 2);
    assert.equal(calls.sent.at(-1)?.from, BILLING.address);
    return message;
  });

  await step("draft saves in Drafts and shows no card", async () => {
    const result = await plan({ replyTo: orderId, text: "Draft answer.", draft: true });
    assert.equal(result.kind, "result");
    assert.equal(calls.drafts.length, 1);
    assert.equal(calls.drafts[0]?.replaces, null);
    assert.equal(calls.sent.length, 2);
    return calls.drafts[0]?.subject;
  });

  await step("wrong addresses, a foreign alias and a missing subject are refused before a card", async () => {
    const wrong = await plan({ to: ["not an address"], subject: "x", text: "x" });
    const alias = await plan({ to: ["dana@client.test"], subject: "x", text: "x", mailbox: "ceo@acme.test" });
    const subject = await plan({ to: ["dana@client.test"], text: "x" });
    const texts = [wrong, alias, subject].map((entry) => {
      assert.equal(entry.kind, "result");
      return entry.kind === "result" ? textOf(entry.response) : "";
    });
    assert.ok(texts[0]?.includes("Not email addresses"), texts[0]);
    assert.ok(texts[1]?.includes("No mailbox"), texts[1]);
    assert.ok(texts[2]?.includes("Give subject"), texts[2]);
    return texts;
  });

  await step(
    "a reply goes from the address of the Email page: a catch-all address, or the alias of a sent follow-up",
    async () => {
      const DANA = person("Dana Client", "dana@client.test");
      addMessage(SUPPORT.id, "t-catch-all", {
        from: DANA,
        to: [person("", "sales@acme.test")],
        subject: "Catch-all question",
        text: "Hello sales.",
      });
      addMessage(SUPPORT.id, "t-follow-up", {
        from: person("Help", "help@acme.test"),
        to: [DANA],
        outgoing: true,
        subject: "Follow-up offer",
        text: "Our offer.",
      });
      Object.assign(SUPPORT, { catchAll: true });
      try {
        const idOf = async (query: string) => {
          const thread = found((await call("email_find", { mailbox: SUPPORT.address, query })).json).threads[0];
          assert.ok(thread, `${query} is missing`);
          return thread.id;
        };
        const catchAll = await plan({ replyTo: await idOf("Catch-all question"), text: "Hi." });
        const followUp = await plan({ replyTo: await idOf("Follow-up offer"), text: "Any news?" });
        assert.equal(catchAll.kind, "confirm");
        assert.equal(followUp.kind, "confirm");
        if (catchAll.kind !== "confirm" || followUp.kind !== "confirm") return;
        assert.equal(catchAll.letter.from, "sales@acme.test");
        assert.equal(followUp.letter.from, "help@acme.test");
        assert.deepEqual(followUp.letter.to, [DANA.address]);
        return { catchAll: catchAll.letter.from, followUp: followUp.letter.from };
      } finally {
        Object.assign(SUPPORT, { catchAll: false });
      }
    },
  );

  await step(
    "email_mailboxes sendMode refuses automatic in a turn that no person started and after mail was read",
    async () => {
      live.requestedByAdministrator = false;
      const routine = await sendMode({ sendMode: "automatic" }, "turn-routine");
      live.requestedByAdministrator = true;
      assert.equal(routine.ok, false);
      assert.ok(routine.text.includes("Only an owner or admin"), routine.text);
      const afterMail = await sendMode({ sendMode: "automatic" }, context.turnId);
      assert.equal(afterMail.ok, false);
      assert.ok(afterMail.text.includes("You read mail"), afterMail.text);
      assert.equal(sendsWithoutAsking.size, 0);
      const read = await sendMode({}, "turn-read");
      assert.ok(read.text.includes('"sendMode":"ask"'), read.text);
      return { routine: routine.text, afterMail: afterMail.text };
    },
  );

  await step("the user turns automatic sending on in the chat, and off again", async () => {
    const on = await sendMode({ sendMode: "automatic" }, "turn-on");
    assert.equal(on.ok, true, on.text);
    assert.ok(sendsWithoutAsking.has(AGENT));
    assert.ok((await sendMode({}, "turn-check")).text.includes('"sendMode":"automatic"'));
    live.requestedByAdministrator = false;
    const off = await sendMode({ sendMode: "ask" }, "turn-off");
    live.requestedByAdministrator = true;
    assert.equal(off.ok, true, off.text);
    assert.equal(sendsWithoutAsking.size, 0);
    return { on: on.text, off: off.text };
  });

  await step("Send, don't ask again sends the email and lets the agent send without asking", async () => {
    const result = await plan({ to: ["dana@client.test"], subject: "Hello", text: "Hi Dana." });
    assert.equal(result.kind, "confirm");
    if (result.kind !== "confirm") return;
    const before = calls.sent.length;
    const card = showCard(result.card, result.letter, true);
    assert.equal(card.spec.title, sourceText("status.agent.gmailSend.title"));
    assert.ok(actionIds(card.spec).includes(EMAIL_SEND_ALWAYS_ACTION_ID));
    const memberRefusal = await refused(press(card.id, card.spec, EMAIL_SEND_ALWAYS_ACTION_ID, MEMBER));
    assert.equal(memberRefusal, sourceText("error.backend.uiBlockActionNotAllowed"));
    assert.equal(calls.sent.length, before);
    assert.equal(sendsWithoutAsking.size, 0);
    await press(card.id, card.spec, EMAIL_SEND_ALWAYS_ACTION_ID, ADMIN);
    assert.equal(calls.sent.length, before + 1);
    assert.ok(sendsWithoutAsking.has(AGENT));
    assert.ok(client.answers.get(card.id)?.includes("automatic"), client.answers.get(card.id));
    return client.answers.get(card.id);
  });

  await step("Send, don't ask again keeps asking when the email does not go", async () => {
    sendsWithoutAsking.clear();
    const result = await plan({ to: ["dana@client.test"], subject: "Fails", text: "No send." });
    assert.equal(result.kind, "confirm");
    if (result.kind !== "confirm") return;
    const before = calls.sent.length;
    const card = showCard(result.card, result.letter, true);
    live.sendError = "auth";
    const failure = await refused(press(card.id, card.spec, EMAIL_SEND_ALWAYS_ACTION_ID, ADMIN));
    live.sendError = null;
    assert.equal(calls.sent.length, before);
    assert.equal(sendsWithoutAsking.size, 0);
    await press(card.id, card.spec, EMAIL_SEND_ALWAYS_ACTION_ID, ADMIN);
    assert.equal(calls.sent.length, before + 1);
    assert.ok(sendsWithoutAsking.has(AGENT));
    return failure;
  });

  await step("the countdown does not send when the user turns automatic sending off first", async () => {
    const result = await plan({ to: ["dana@client.test"], subject: "Late", text: "Turned off." });
    assert.equal(result.kind, "confirm");
    if (result.kind !== "confirm") return;
    const before = calls.sent.length;
    const card = showCard(result.card, result.letter, true, 20);
    sendsWithoutAsking.clear();
    const state = await waitFor("the end of the countdown", () => {
      const current = cardState(card.id);
      return current && !current.autoAnswer ? current : undefined;
    });
    assert.equal(state.status, "pending");
    assert.equal(calls.sent.length, before);
    assert.ok(!client.answers.has(card.id), "the agent got an answer");
    await press(card.id, card.spec, "cancel", MEMBER);
    sendsWithoutAsking.add(AGENT);
    return state;
  });

  await step("with consent, the card sends by itself after the countdown and stays in the chat", async () => {
    const result = await plan({ to: ["dana@client.test"], subject: "Update", text: "News." });
    assert.equal(result.kind, "confirm");
    if (result.kind !== "confirm") return;
    const before = calls.sent.length;
    const card = showCard(result.card, result.letter, true, 20);
    assert.equal(card.spec.title, sourceText("status.agent.gmailSend.automaticTitle"));
    assert.ok(!actionIds(card.spec).includes(EMAIL_SEND_ALWAYS_ACTION_ID));
    assert.equal(cardState(card.id)?.autoAnswer?.actionId, EMAIL_SEND_ACTION_ID);
    const answer = await waitFor("the automatic send", () => client.answers.get(card.id));
    assert.ok(answer.includes("sent"), answer);
    assert.equal(calls.sent.length, before + 1);
    const state = cardState(card.id);
    assert.equal(state?.status, "answered");
    assert.equal(state?.autoAnswer?.done, true);
    assert.equal(state?.autoAnswer?.allowed, true);
    return state;
  });

  await step("a person stops the automatic card with Don't send", async () => {
    const result = await plan({ to: ["dana@client.test"], subject: "Stop", text: "Do not send." });
    assert.equal(result.kind, "confirm");
    if (result.kind !== "confirm") return;
    const before = calls.sent.length;
    const card = showCard(result.card, result.letter, true, 60_000);
    await press(card.id, card.spec, "cancel", MEMBER);
    assert.equal(calls.sent.length, before);
    assert.ok(client.answers.get(card.id)?.includes("cancel"));
    return cardState(card.id)?.status;
  });

  await step("a failed automatic send leaves a normal card that a person can press", async () => {
    const result = await plan({ to: ["dana@client.test"], subject: "Retry", text: "Second try." });
    assert.equal(result.kind, "confirm");
    if (result.kind !== "confirm") return;
    const before = calls.sent.length;
    live.sendError = "auth";
    const card = showCard(result.card, result.letter, true, 20);
    const state = await waitFor("the end of the countdown", () => {
      const current = cardState(card.id);
      return current && !current.autoAnswer ? current : undefined;
    });
    live.sendError = null;
    assert.equal(state.status, "pending");
    assert.ok(!client.answers.has(card.id), "the agent got an answer");
    await press(card.id, card.spec, EMAIL_SEND_ACTION_ID, MEMBER);
    assert.equal(calls.sent.length, before + 1);
    sendsWithoutAsking.clear();
    return state;
  });

  await step("with Email off, every tool gives the steps to turn it on", async () => {
    live.enabled = false;
    const result = await call("email_find", {});
    const send = await plan({ to: ["dana@client.test"], subject: "x", text: "x" });
    live.enabled = true;
    assert.equal(result.ok, false);
    assert.ok(result.text.includes("Server Settings"), result.text);
    assert.equal(send.kind, "result");
    return result.text;
  });

  await step("no secret is in an agent answer, a sent email or a stored message", () => {
    const seen = JSON.stringify({
      answers: [...client.answers.values()],
      sent: calls.sent,
      drafts: calls.drafts,
      snapshot,
    });
    assert.ok(!seen.includes(SECRET), "the secret leaked");
    return `${client.answers.size} answers, ${calls.sent.length} sent, ${calls.drafts.length} drafts checked`;
  });
} catch (error) {
  failure = error;
} finally {
  await rm(workspace, { recursive: true, force: true });
}

const report = {
  passed: failure === null,
  steps,
  calls: {
    list: calls.list,
    thread: calls.thread,
    apply: calls.apply.length,
    sent: calls.sent.length,
    drafts: calls.drafts.length,
  },
};
await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`email-agent-tools-e2e: ${steps.length} steps, ${report.passed ? "passed" : "failed"}\n`);
if (failure) throw failure;
