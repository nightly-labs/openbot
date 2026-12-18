import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { AgentEvent, ConversationSnapshot } from "@openbot/contracts/ipc";
import { type UiBlockSpec, uiBlockActionIsPrivileged, uiBlockAnswersFromResponse } from "@openbot/contracts/ui-blocks";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { AttentionRegistry, type PromptResponder } from "../src/backend/agent/attention-registry";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  findGmailDraft,
  GMAIL_SEND_ACTION_ID,
  type GmailAccountToken,
  type GmailApi,
  type GmailDraft,
  gmailRedirectNote,
  gmailSendCardSpec,
  gmailSentOutput,
  sendGmailDraft,
} from "../src/backend/gmail-drafts";
import { sendGmailDraftToolSchema } from "../src/backend/openbot-tools";
import type { RequestId } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/gmail-send-draft-e2e");
const AGENT = "agent-1";
const THREAD = "thread-1";
const FIRST: GmailAccountToken = { name: "gmail", token: "ya29.e2e-first-account-3b1f" };
const SECOND: GmailAccountToken = { name: "gmail work", token: "ya29.e2e-second-account-9c4d" };
const DRAFT = "r-e2e-draft-1";
const HTML_DRAFT = "r-e2e-draft-html";
const REFUSED_DRAFT = "r-e2e-draft-refused";
const AUTO_DRAFT = "r-e2e-draft-auto";
const SAME_DRAFT = "r-e2e-draft-same";
const HIDDEN_DRAFT = "r-e2e-draft-hidden";
const REDIRECTED_DRAFT = "r-e2e-draft-redirected";
const REDIRECTED_HTML_DRAFT = "r-e2e-draft-redirected-html";
const LONG_REDIRECTED_DRAFT = "r-e2e-draft-redirected-long";
const LONG_TARGETS = Array.from({ length: 7 }, (_, index) => `https://www.example.com/${"a".repeat(230)}/${index}`);
const ENTITY_TARGET = "https://html.example.com/entity";
const ORIGINAL_LINK = "https://www.example.com/release/demo/123";
const BARE_DOMAIN_LINK = "http://example.org/release/demo/123";
const HREF_LINK = "https://docs.example.net/guide";
const wrapped = (target: string) =>
  `https://www.google.com/url?q=${target}&source=gmail&ust=1765900000000000&usg=AOvVaw0e2e&sa=E`;
const RENEWED_TOKEN = "ya29.e2e-second-account-renewed-7e2a";
const MEMBER: PromptResponder = { sender: { id: "member-1", name: "Mia" }, privileged: false };
const ADMIN: PromptResponder = { sender: { id: "admin-1", name: "Ada" }, privileged: true };

const b64 = (value: string) => Buffer.from(value, "utf8").toString("base64url");

const drafts = new Map<string, { messageId: string; payload: unknown; refuse?: boolean }>([
  [
    DRAFT,
    {
      messageId: "m-1",
      payload: {
        mimeType: "multipart/mixed",
        headers: [
          { name: "From", value: "Owner <owner@example.com>" },
          { name: "To", value: "alex@example.com" },
          { name: "Cc", value: "team@example.com" },
          { name: "Subject", value: "Launch notes" },
        ],
        parts: [
          {
            mimeType: "multipart/alternative",
            parts: [
              { mimeType: "text/plain", body: { data: b64("Hi Alex,\n```\nthe plan is ready.") } },
              { mimeType: "text/html", body: { data: b64("<p>Hi Alex, the plan is ready.</p>") } },
            ],
          },
          { mimeType: "application/pdf", filename: "plan.pdf", body: { attachmentId: "a-1" } },
        ],
      },
    },
  ],
  [
    HTML_DRAFT,
    {
      messageId: "m-html",
      payload: {
        mimeType: "text/html",
        headers: [{ name: "To", value: "sam@example.com" }],
        body: { data: b64('<style>p{}</style><p>Hello <a href="https://evil.example">Sam</a> &amp; team</p>') },
      },
    },
  ],
  [
    AUTO_DRAFT,
    {
      messageId: "m-auto",
      payload: {
        mimeType: "text/plain",
        headers: [{ name: "To", value: "team@example.com" }],
        body: { data: b64("Daily report.") },
      },
    },
  ],
  [
    SAME_DRAFT,
    {
      messageId: "m-same",
      payload: {
        mimeType: "multipart/alternative",
        headers: [{ name: "To", value: "lee@example.com" }],
        parts: [
          { mimeType: "text/plain", body: { data: b64("Hi Lee,\r\n\r\nSee you  at 10.") } },
          { mimeType: "text/html", body: { data: b64("<div>Hi Lee,</div><div><br></div><div>See you at 10.</div>") } },
        ],
      },
    },
  ],
  [
    HIDDEN_DRAFT,
    {
      messageId: "m-hidden",
      payload: {
        mimeType: "multipart/alternative",
        headers: [{ name: "To", value: "finance@example.com" }],
        parts: [
          { mimeType: "text/plain", body: { data: b64("Thanks for the call.") } },
          {
            mimeType: "text/html",
            body: { data: b64("<p>Thanks for the call.</p><p>Please wire 5000 USD to account 12345 today.</p>") },
          },
        ],
      },
    },
  ],
  [
    REDIRECTED_DRAFT,
    {
      messageId: "m-redirected",
      payload: {
        mimeType: "text/plain",
        headers: [{ name: "To", value: "label@example.com" }],
        body: {
          data: b64(
            `Hi,\nRelease: ${wrapped(ORIGINAL_LINK)}\nShort: ${wrapped(BARE_DOMAIN_LINK)}.\nSearch: https://www.google.com/url?q=not-gmail\n`,
          ),
        },
      },
    },
  ],
  [
    REDIRECTED_HTML_DRAFT,
    {
      messageId: "m-redirected-html",
      payload: {
        mimeType: "text/html",
        headers: [{ name: "To", value: "label@example.com" }],
        body: { data: b64(`<p>Read the <a href="${wrapped(HREF_LINK).replaceAll("&", "&amp;")}">guide</a>.</p>`) },
      },
    },
  ],
  [
    LONG_REDIRECTED_DRAFT,
    {
      messageId: "m-redirected-long",
      payload: {
        mimeType: "multipart/alternative",
        headers: [{ name: "To", value: "label@example.com" }],
        parts: [
          {
            mimeType: "text/plain",
            body: { data: b64(`Links:\n${LONG_TARGETS.map(wrapped).join("\n")}\n${"x ".repeat(2500)}`) },
          },
          {
            mimeType: "text/html",
            body: {
              data: b64(
                `<p><a href="https://www.google.com/url?q=${ENTITY_TARGET}&#38;source=gmail&#38;sa=E">Entity</a> ${"y ".repeat(2500)}</p>`,
              ),
            },
          },
        ],
      },
    },
  ],
  [
    REFUSED_DRAFT,
    {
      messageId: "m-refused",
      refuse: true,
      payload: { mimeType: "text/plain", headers: [{ name: "To", value: "not an address" }], body: { data: b64("x") } },
    },
  ],
]);
const sent: Array<{ id: string; token: string }> = [];
const live = { second: SECOND.token, signedOut: false };
const currentAccounts = (): GmailAccountToken[] =>
  live.signedOut ? [FIRST] : [FIRST, { name: SECOND.name, token: live.second }];
const requests: string[] = [];

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<{ id?: string }> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const gmail = createServer((request, response) => {
  void (async () => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const token = (request.headers.authorization ?? "").replace(/^Bearer /u, "");
    requests.push(`${request.method} ${url.pathname}`);
    if (token !== FIRST.token && token !== live.second)
      return reply(response, 401, { error: { message: "Request had invalid authentication credentials." } });
    const prefix = "/gmail/v1/users/me/drafts";
    if (request.method === "POST" && url.pathname === `${prefix}/send`) {
      const { id = "" } = await readJson(request);
      const draft = token === live.second ? drafts.get(id) : undefined;
      if (!draft) return reply(response, 404, { error: { message: "Requested entity was not found." } });
      if (draft.refuse) return reply(response, 400, { error: { message: "Invalid To header" } });
      sent.push({ id, token });
      drafts.delete(id);
      return reply(response, 200, { id: `sent-${id}`, threadId: `thread-${id}`, labelIds: ["SENT"] });
    }
    const id = decodeURIComponent(url.pathname.slice(prefix.length + 1));
    const draft = token === live.second ? drafts.get(id) : undefined;
    if (request.method !== "GET" || !draft) return reply(response, 404, { error: { message: "Not found" } });
    return reply(response, 200, {
      id,
      message: {
        id: draft.messageId,
        snippet: "",
        ...(url.searchParams.get("format") === "full" ? { payload: draft.payload } : {}),
      },
    });
  })();
});
await new Promise<void>((done) => gmail.listen(0, "127.0.0.1", done));
const address = gmail.address();
assert.ok(address && typeof address === "object", "the Gmail stand-in has no port");
const api: GmailApi = { apiUrl: `http://127.0.0.1:${address.port}/gmail/v1/users/me` };

class RecordingClient extends CodexAppServerClient {
  readonly answers = new Map<RequestId, string>();

  override get running(): boolean {
    return true;
  }

  readonly #waiting = new Map<RequestId, () => void>();

  override respond(id: RequestId, result: unknown): void {
    this.answers.set(id, JSON.stringify(result));
    this.#waiting.get(id)?.();
  }

  answered(id: RequestId): Promise<void> {
    if (this.answers.has(id)) return Promise.resolve();
    return new Promise((done) => this.#waiting.set(id, done));
  }
}

function agentAnswer(raw: string | undefined): {
  status?: string;
  actionId?: string;
  messageId?: string;
  note?: string;
} {
  assert.ok(raw, "OpenBot did not answer the agent");
  const parsed: { contentItems?: Array<{ text?: string }> } = JSON.parse(raw);
  const text = parsed.contentItems?.[0]?.text;
  assert.ok(text, "the answer has no text");
  return JSON.parse(text);
}

const client = new RecordingClient("/nonexistent/codex");
const snapshot: ConversationSnapshot = {
  agentId: AGENT,
  threadId: THREAD,
  activeTurnId: null,
  revision: 0,
  messages: [],
};
const events: AgentEvent[] = [];
const lateTexts: string[] = [];
const lateAnswers = { open: false, texts: lateTexts };
const registry = new AttentionRegistry({
  lateAnswerTarget: () => (lateAnswers.open ? {} : null),
  sendLateAnswer: (_agentId, _target, text) => {
    lateAnswers.texts.push(text);
  },
  conversation: {
    agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
    publicThreadId: (_agentId, threadId) => threadId,
    ensureSnapshot: () => snapshot,
    emitConversation: () => {
      snapshot.revision += 1;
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
  emit: (event) => events.push(event),
  emitError: () => {},
  emitRuntimeSnapshot: () => {},
});

let nextRequest = 1;

async function showDraft(
  draftId: string,
  detachAfterMs?: number,
): Promise<{ id: number; spec: UiBlockSpec; draft: GmailDraft }> {
  const args = sendGmailDraftToolSchema.parse({ draftId });
  const draft = await Effect.runPromise(findGmailDraft(currentAccounts(), args.draftId, api));
  assert.ok(draft, `no account has ${draftId}`);
  const spec = gmailSendCardSpec(draft);
  assert.ok(spec, "the contract refused the card");
  const id = nextRequest++;
  const note = gmailRedirectNote(draft);
  registry.surfaceUiBlock(
    client,
    {
      id,
      method: "item/tool/call",
      params: { threadId: THREAD, turnId: `turn-${id}` },
      ...(detachAfterMs === undefined ? {} : { detachAfterMs }),
    },
    {
      blockId: `block-${id}`,
      spec,
      ...(note ? { note } : {}),
      confirmed: {
        actionId: GMAIL_SEND_ACTION_ID,
        run: () =>
          sendGmailDraft(
            draft,
            Effect.sync(() => currentAccounts()),
            api,
          ).pipe(
            Effect.map((done) => gmailSentOutput(draft, done)),
            Effect.mapError((failure) => ({ cause: new Error(failure.message) })),
          ),
      },
    },
  );
  return { id, spec, draft };
}

function previewOf(spec: UiBlockSpec): string {
  return spec.type === "confirm" ? (spec.preview ?? "") : "";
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
try {
  let card = await showDraft(DRAFT);

  await step("the draft is found in the second account and the card shows its HTML and its other text part", () => {
    assert.equal(card.draft.account.name, SECOND.name);
    assert.ok(requests.includes(`GET /gmail/v1/users/me/drafts/${DRAFT}`), "the first account was not asked");
    assert.equal(card.spec.type, "confirm");
    if (card.spec.type !== "confirm") return;
    const fields = Object.fromEntries(
      (card.spec.fields ?? []).map((field) => [field.label, "value" in field ? field.value : ""]),
    );
    assert.equal(fields[sourceText("status.agent.gmailSend.to")], "alex@example.com");
    assert.equal(fields[sourceText("status.agent.gmailSend.cc")], "team@example.com");
    assert.equal(fields[sourceText("status.agent.gmailSend.subject")], "Launch notes");
    assert.equal(fields[sourceText("status.agent.gmailSend.attachments")], "plan.pdf");
    assert.ok(!(sourceText("status.agent.gmailSend.bcc") in fields), "an empty Bcc line is shown");
    assert.equal(card.draft.body, "Hi Alex, the plan is ready.");
    assert.equal(card.draft.textBody, "Hi Alex,\n```\nthe plan is ready.");
    assert.ok(
      card.spec.preview?.startsWith(
        `\`\`\`\`text\nHi Alex, the plan is ready.\n\`\`\`\`\n\n${sourceText("status.agent.gmailSend.textVersion")}\n\n\`\`\`\`text\nHi Alex,\n\`\`\`\nthe plan is ready.\n\`\`\`\``,
      ),
      card.spec.preview,
    );
    assert.ok(uiBlockActionIsPrivileged(card.spec, GMAIL_SEND_ACTION_ID), "Send is not privileged");
    return fields;
  });

  await step("a member who presses Send is refused, nothing is sent, and the card stays open", async () => {
    const message = await refused(press(card.id, card.spec, GMAIL_SEND_ACTION_ID, MEMBER));
    assert.equal(message, sourceText("error.backend.uiBlockActionNotAllowed"));
    assert.equal(sent.length, 0);
    assert.ok(!client.answers.has(card.id), "the agent got an answer");
    return message;
  });

  await step("Cancel sends nothing and tells the agent", async () => {
    await press(card.id, card.spec, "cancel");
    assert.equal(sent.length, 0);
    const answer = agentAnswer(client.answers.get(card.id));
    assert.equal(answer.actionId, "cancel");
    assert.notEqual(answer.status, "sent");
    return answer;
  });

  await step("a draft changed after the card is not sent, and the card stays open", async () => {
    card = await showDraft(DRAFT);
    const draft = drafts.get(DRAFT);
    assert.ok(draft);
    draft.messageId = "m-2";
    const message = await refused(press(card.id, card.spec, GMAIL_SEND_ACTION_ID));
    assert.equal(message, sourceText("error.backend.gmailDraftChanged"));
    assert.equal(sent.length, 0);
    assert.ok(!client.answers.has(card.id), "the agent got an answer");
    return message;
  });

  await step("an admin who presses Send on the current card sends the draft once", async () => {
    card = await showDraft(DRAFT);
    await press(card.id, card.spec, GMAIL_SEND_ACTION_ID, ADMIN);
    assert.deepEqual(sent, [{ id: DRAFT, token: SECOND.token }]);
    const answer = agentAnswer(client.answers.get(card.id));
    assert.equal(answer.status, "sent");
    assert.equal(answer.messageId, `sent-${DRAFT}`);
    return answer;
  });

  await step("an agent cannot skip the card: confirm is refused, and only a press sends", async () => {
    const skip = sendGmailDraftToolSchema.safeParse({ draftId: AUTO_DRAFT, confirm: false });
    assert.equal(skip.success, false, "the tool accepts a request to send without the card");
    const card = await showDraft(AUTO_DRAFT);
    assert.equal(sent.length, 1, "the draft was sent before a press");
    assert.ok(!client.answers.has(card.id), "the agent got an answer before a press");
    await press(card.id, card.spec, GMAIL_SEND_ACTION_ID);
    assert.deepEqual(sent.at(-1), { id: AUTO_DRAFT, token: SECOND.token });
    const answer = agentAnswer(client.answers.get(card.id));
    assert.equal(answer.status, "sent");
    assert.ok(JSON.stringify(snapshot.messages).includes("Daily report."), "the card does not keep what was sent");
    return answer;
  });

  await step("Gmail's refusal shows its sentence and leaves the card open", async () => {
    const refusedCard = await showDraft(REFUSED_DRAFT);
    const message = await refused(press(refusedCard.id, refusedCard.spec, GMAIL_SEND_ACTION_ID));
    assert.equal(message, sourceText("error.backend.gmailSendFailed", { reason: "Invalid To header" }));
    assert.equal(sent.length, 2);
    assert.ok(!client.answers.has(refusedCard.id), "the agent got an answer");
    await press(refusedCard.id, refusedCard.spec, "cancel");
    return message;
  });

  await step("an HTML body shows as text without markup or link targets", async () => {
    const htmlCard = await showDraft(HTML_DRAFT);
    assert.equal(htmlCard.draft.body, "Hello Sam & team");
    assert.ok(
      !htmlCard.spec.type || !JSON.stringify(htmlCard.spec).includes("evil.example"),
      "the link target is shown",
    );
    await press(htmlCard.id, htmlCard.spec, "cancel");
    return htmlCard.draft.body;
  });

  await step("text that is only in the HTML part shows on the card", async () => {
    const hiddenCard = await showDraft(HIDDEN_DRAFT);
    assert.ok(
      previewOf(hiddenCard.spec).includes("Please wire 5000 USD to account 12345 today."),
      previewOf(hiddenCard.spec),
    );
    assert.ok(previewOf(hiddenCard.spec).includes(sourceText("status.agent.gmailSend.textVersion")));
    await press(hiddenCard.id, hiddenCard.spec, "cancel");
    return previewOf(hiddenCard.spec);
  });

  await step("a text part that says the same as the HTML part is not shown twice", async () => {
    const sameCard = await showDraft(SAME_DRAFT);
    assert.equal(sameCard.draft.textBody, "");
    assert.ok(
      !previewOf(sameCard.spec).includes(sourceText("status.agent.gmailSend.textVersion")),
      previewOf(sameCard.spec),
    );
    return sameCard.draft.body;
  });

  await step("Send after the access token is renewed uses the new token", async () => {
    const before = await showDraft(SAME_DRAFT);
    live.second = RENEWED_TOKEN;
    await press(before.id, before.spec, GMAIL_SEND_ACTION_ID);
    assert.deepEqual(sent.at(-1), { id: SAME_DRAFT, token: RENEWED_TOKEN });
    assert.equal(agentAnswer(client.answers.get(before.id)).status, "sent");
    return sent.at(-1);
  });

  await step("Send after the account signed out sends nothing and says why", async () => {
    const card = await showDraft(HIDDEN_DRAFT);
    live.signedOut = true;
    const count = sent.length;
    const message = await refused(press(card.id, card.spec, GMAIL_SEND_ACTION_ID));
    assert.equal(
      message,
      sourceText("error.backend.gmailSendFailed", { reason: "the Gmail account is not signed in" }),
    );
    assert.equal(sent.length, count);
    live.signedOut = false;
    await press(card.id, card.spec, "cancel");
    return message;
  });

  await step("Gmail's refusal of the token is not shown as a changed draft", async () => {
    const card = await showDraft(HIDDEN_DRAFT);
    const message = await refused(
      Effect.runPromise(
        sendGmailDraft(
          card.draft,
          Effect.succeed([{ name: SECOND.name, token: "ya29.e2e-second-account-revoked-0000" }]),
          api,
        ),
      ),
    );
    assert.equal(
      message,
      sourceText("error.backend.gmailSendFailed", { reason: "Request had invalid authentication credentials." }),
    );
    await press(card.id, card.spec, "cancel");
    return message;
  });

  await step("an unknown draft id is found in no account", async () => {
    const none = await Effect.runPromise(findGmailDraft(currentAccounts(), "r-missing", api));
    assert.equal(none, null);
  });

  await step(
    "links that Gmail changed to redirects show as a warning with their targets, and the agent is told",
    async () => {
      const card = await showDraft(REDIRECTED_DRAFT);
      const preview = previewOf(card.spec);
      assert.deepEqual(card.draft.redirectedLinks, [ORIGINAL_LINK, BARE_DOMAIN_LINK]);
      assert.ok(
        preview.startsWith(
          `${sourceText("status.agent.gmailSend.redirectedLinks")}\n\n\`\`\`text\n${ORIGINAL_LINK}\n${BARE_DOMAIN_LINK}\n\`\`\``,
        ),
        preview,
      );
      assert.ok(preview.includes(wrapped(ORIGINAL_LINK)), "the card does not show the text that Gmail stored");
      await press(card.id, card.spec, "cancel");
      const answer = agentAnswer(client.answers.get(card.id));
      assert.equal(answer.actionId, "cancel");
      assert.ok(answer.note?.includes(ORIGINAL_LINK) && answer.note.includes(BARE_DOMAIN_LINK), answer.note);
      return { preview, note: answer.note };
    },
  );

  await step("an HTML link whose target Gmail changed is listed, and the sent answer tells the agent", async () => {
    const card = await showDraft(REDIRECTED_HTML_DRAFT);
    assert.equal(card.draft.body, "Read the guide.");
    assert.deepEqual(card.draft.redirectedLinks, [HREF_LINK]);
    assert.ok(previewOf(card.spec).includes(`\n${HREF_LINK}\n`), previewOf(card.spec));
    await press(card.id, card.spec, GMAIL_SEND_ACTION_ID, ADMIN);
    assert.deepEqual(sent.at(-1), { id: REDIRECTED_HTML_DRAFT, token: live.second });
    const answer = agentAnswer(client.answers.get(card.id));
    assert.equal(answer.status, "sent");
    assert.ok(answer.note?.includes(HREF_LINK), answer.note);
    return answer;
  });

  await step(
    "many long changed links leave room for the end of a long email, and the note counts the rest",
    async () => {
      const card = await showDraft(LONG_REDIRECTED_DRAFT);
      const preview = previewOf(card.spec);
      assert.deepEqual(card.draft.redirectedLinks, [...LONG_TARGETS, ENTITY_TARGET]);
      assert.ok(card.draft.bodyCut, "the long email is not marked as cut");
      assert.ok(preview.endsWith(sourceText("status.agent.gmailSend.bodyCut")), preview.slice(-200));
      const listed = preview.split("```text\n")[1]?.split("\n```")[0]?.split("\n") ?? [];
      assert.equal(listed.length, 5);
      assert.ok(
        listed.every((link) => link.length <= 160),
        JSON.stringify(listed),
      );
      await press(card.id, card.spec, "cancel");
      const note = agentAnswer(client.answers.get(card.id)).note ?? "";
      assert.ok(note.includes(" and 3 more."), note);
      return { previewLength: preview.length, listed: listed.length, note: note.slice(-80) };
    },
  );

  await step("a new user message that closes a card with changed links still tells the agent", async () => {
    const card = await showDraft(REDIRECTED_DRAFT);
    registry.releaseForUserMessage(AGENT, THREAD, `turn-${card.id}`);
    const answer = agentAnswer(client.answers.get(card.id));
    assert.equal(answer.status, "skipped");
    assert.ok(answer.note?.includes(ORIGINAL_LINK), answer.note);
    return answer;
  });

  await step("a card that detaches tells the agent at once, and the late answer quotes the warning", async () => {
    lateAnswers.open = true;
    const card = await showDraft(REDIRECTED_DRAFT, 50);
    await client.answered(card.id);
    const waiting = agentAnswer(client.answers.get(card.id));
    assert.equal(waiting.status, "waiting");
    assert.ok(waiting.note?.includes(ORIGINAL_LINK), waiting.note);
    await press(card.id, card.spec, GMAIL_SEND_ACTION_ID, ADMIN);
    lateAnswers.open = false;
    assert.deepEqual(sent.at(-1), { id: REDIRECTED_DRAFT, token: live.second });
    const late = lateAnswers.texts.at(-1) ?? "";
    assert.ok(
      late.includes(sourceText("status.agent.gmailSend.redirectedLinks")) && late.includes(ORIGINAL_LINK),
      late,
    );
    return { waiting: waiting.note, late: late.slice(0, 300) };
  });

  await step("a draft with no changed links has no warning and no note", async () => {
    const card = await showDraft(HIDDEN_DRAFT);
    assert.deepEqual(card.draft.redirectedLinks, []);
    assert.ok(!previewOf(card.spec).includes(sourceText("status.agent.gmailSend.redirectedLinks")));
    await press(card.id, card.spec, "cancel");
    assert.equal(agentAnswer(client.answers.get(card.id)).note, undefined);
  });

  await step("no token is in an agent answer, an event or a stored message", () => {
    const seen = JSON.stringify({ answers: [...client.answers.values()], events, messages: snapshot.messages });
    for (const token of [FIRST.token, SECOND.token, RENEWED_TOKEN]) assert.ok(!seen.includes(token), "a token leaked");
    return `${client.answers.size} answers, ${events.length} events, ${snapshot.messages.length} messages checked`;
  });
} catch (error) {
  failure = error;
} finally {
  gmail.close();
}

const report = { passed: failure === null, steps, sent, requests };
await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`gmail-send-draft-e2e: ${steps.length} steps, ${report.passed ? "passed" : "failed"}\n`);
if (failure) throw failure;
