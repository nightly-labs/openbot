import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { defaultFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import { type AgentSummary, type ConversationMessage, SIGNED_OUT_CHANNEL_MEMBER_ID } from "@openbot/contracts/ipc";
import {
  defaultFollowUpSettings,
  FOLLOW_UP_LIMITS,
  type FollowUpSettings,
  type FollowUpsEvent,
  isFollowUpSnapshot,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import { createFormat, translateFor } from "@openbot/i18n";
import { mobileTranslateFor } from "@openbot/i18n/mobile";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import {
  followUpCoverage,
  followUpDueText,
  followUpHours,
  followUpInstant,
  followUpLocalDate,
  followUpMailboxes,
  followUpMove,
  followUpOverview,
  followUpRows,
  followUpScope,
  followUpSourceStatus,
  followUpSummary,
  followUpTopics,
  followUpTopicTime,
  movedFollowUp,
  snoozeUntil,
  withFollowUpTopic,
} from "@openbot/team-client/follow-ups";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { DAY, HOUR, iso, MINUTE } from "../src/backend/follow-ups/policy";
import type { ReviewInput, ReviewResult } from "../src/backend/follow-ups/review";
import { FollowUps } from "../src/backend/follow-ups/service";
import type { MailCheck, PullCheck } from "../src/backend/follow-ups/sources";
import { FollowUpStore } from "../src/backend/follow-ups/store";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const output = resolve(import.meta.dirname, "../.openbot-build/proactive-follow-ups-e2e");
mkdirSync(output, { recursive: true });
const home = mkdtempSync(join(output, "state-"));
const database = new OpenBotDatabase(home);
const checks: string[] = [];
const events: { owner: string; event: FollowUpsEvent }[] = [];
const requests: ReviewInput[] = [];
const agents = ["ada", "lee"].map(
  (id): AgentSummary => ({
    id,
    name: id,
    title: "",
    description: "",
    notifications: true,
    provider: "codex",
    model: "gpt-5",
    reasoningEffort: "medium",
    threadId: `main-${id}`,
    workspacePath: home,
    preview: "",
    updatedAt: null,
    avatarSeed: id,
    avatarHue: null,
    avatarUrl: null,
  }),
);
const owner = "casey";
const localMember = "local-user:account-sam";
let linkedMember: string | null = null;
const other = "sam";
const failures: string[] = [];
let now = Date.parse("2027-01-04T06:59:00.000Z");
let serial = 0;
let permitted = true;
let ownerActive = true;
let spare = true;
let chatSenders: string[] = [];
let mailbox = true;
let mailFails = false;
let mail: MailCheck = { kind: "pending", text: "Can you send a quote?" };
const messagesByUid = new Map<number, MailCheck>();
let pull: PullCheck = { kind: "failed", sha: "a".repeat(40) };
let githubCalls = 0;
let checkPull: ((number: number) => Effect.Effect<PullCheck, unknown>) | undefined;
let reviewHook: (input: ReviewInput) => void = () => {};
let reviewResult: (input: ReviewInput) => ReviewResult | undefined = () => undefined;
let due: string | null = "2027-01-04T11:00";
let failing = false;
const secret = "synthetic-private-value";
const redact = (value: string) => redactText(value.replaceAll(secret, "[redacted]"));
const promise = "I will send the quote by 11:00 today.";

function open(storage = database, local = true, chatQueue?: MailboxStore) {
  const service = new FollowUps({
    database: storage,
    agents: () => agents,
    timezone: () => "UTC",
    agent: (id) => agents.find((agent) => agent.id === id),
    now: () => now,
    spare: () => spare,
    chatSenders: (agentId) => chatQueue?.mainChatSenders(agentId) ?? chatSenders,
    redact,
    arm: () => {},
    failed: () => failures.push("internal"),
    sources: {
      active: (member) =>
        (member === owner && ownerActive) ||
        member === other ||
        member === SIGNED_OUT_CHANNEL_MEMBER_ID ||
        (member === localMember && !linkedMember),
      memberAccountId: (member) => (member === linkedMember ? "account-sam" : null),
      canStart: () => local,
      canChat: () => permitted,
      canUseConnectors: (member) => member === owner,
      mailboxes: () =>
        mailbox
          ? [
              { id: "sales", address: "sales@example.test" },
              { id: "savings", address: "savings@example.test" },
              { id: "support", address: "support@example.test" },
            ]
          : [],
      githubAvailable: () => true,
      readMail: ({ uid }) => (mailFails ? Effect.fail("unavailable") : Effect.succeed(messagesByUid.get(uid) ?? mail)),
      readPull: (repo, number) => {
        assert.equal(repo, "example/project");
        if (checkPull) return checkPull(number);
        assert.equal(number, 14);
        githubCalls++;
        return Effect.succeed(pull);
      },
    },
    review: (input) => {
      requests.push(input);
      assert.ok(input.current());
      reviewHook(input);
      if (failing) return Effect.fail("provider");
      const custom = reviewResult(input);
      if (custom) return Effect.succeed(custom);
      const items = input.sources.map(({ signal, text }, source): ReviewResult["items"][number] => ({
        source,
        evidence: text.startsWith("Invent") ? "Absent from input" : (text.split(" / ")[0] ?? ""),
        title: `Follow up ${text.slice(0, 65)}`,
        reason: `Review ${secret}`,
        draft: `A draft ${secret}`,
        due,
        dateQuote:
          text.split(" @ ")[1] ?? text.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}|Friday|11:00 today/)?.[0] ?? "today",
        topic: signal.mail ? "waiting" : "commitment",
        replaces: null,
      }));
      if (input.sources[0]?.text === "I sent the quote." && input.open[0])
        return Effect.succeed({
          items: [],
          resolved: [{ id: input.open[0].id, source: 0, evidence: "I sent the quote.", outcome: "done" }],
        });
      return Effect.succeed({ items, resolved: [] });
    },
  });
  service.subscribe((id, event) => events.push({ owner: id, event }));
  return service;
}

let service = open();
function snapshot(id = owner) {
  const value = service.list(id);
  assert.ok(isFollowUpSnapshot(value));
  return value;
}
function configure(patch: Partial<FollowUpSettings> = {}, member = owner, recent = false) {
  const { revision, settings } = snapshot(member);
  return service.change(member, { kind: "settings", revision, settings: { ...settings, ...patch }, recent });
}
function append(text: string, member = owner, agentId = "ada", overrides: Partial<ConversationMessage> = {}) {
  const message: ConversationMessage = {
    id: `m${++serial}`,
    author: "user",
    source: "user",
    status: "completed",
    createdAt: iso(now),
    text,
    senderMember: { id: member, name: member },
    ...overrides,
  };
  database.appendConversationMessage({
    agentId,
    threadId: `main-${agentId}`,
    message,
    activeTurnId: null,
    eventType: "message.created",
  });
  service.completed(agentId, [message]);
  return message;
}
async function fire(advance = 0) {
  now += advance;
  await runCauseEffect(service.processDue(new Date(now), () => true));
  assert.deepEqual(failures, []);
}
function pass(name: string) {
  checks.push(name);
  process.stdout.write(`PASS ${name}\n`);
}
const settings = { ...defaultFollowUpSettings("UTC"), enabled: true, agentIds: ["ada", "lee"], alerts: true };
const alerts = () => events.filter(({ event }) => event.alert).length;
try {
  await runCauseEffect(database.initialize());
  database.replaceAgents("roster", agents, "agents.created");
  const english = translateFor("en");
  const display = createFormat("en");
  const statusLine = (at = now + 8 * MINUTE) =>
    followUpSourceStatus(
      { id: "local", name: "Local", online: true, snapshot: snapshot(), failed: false },
      english,
      display,
      at,
    );
  assert.equal(statusLine(), english("followUps.readyForMessages"));
  append("¿Cuál es la capital de Italia?");
  append("世界で一番高い山は？");
  await fire(MINUTE);
  assert.equal(snapshot().pending, 0);
  assert.equal(requests.length, 0);
  pass("Simple questions in a new chat use no background review");
  assert.equal(statusLine(now), "Just checked · Nothing for today.");
  assert.equal(statusLine(), "Last check 8 minutes ago · Nothing for today.");
  const boxes = snapshot().mailboxes;
  assert.equal(boxes.length, 3);
  assert.equal(new Set(boxes.map((box) => box.address)).size, 3);
  assert.ok(boxes.every((box) => !box.address.includes("@") && redactText(box.address) === box.address));
  const oldHost = {
    ...snapshot(),
    mailboxes: boxes.map((box) => ({ ...box, address: redactText("sales@example.test") })),
  };
  assert.equal(
    followUpSourceStatus(
      { id: "old", name: "Old host", online: true, snapshot: { ...oldHost, issue: "budget" }, failed: false },
      english,
      display,
      now,
    ),
    english("followUps.budget"),
  );
  const labels = followUpMailboxes(oldHost, english, display);
  assert.equal(new Set(labels.map(({ name }) => name)).size, 3);
  assert.deepEqual(
    followUpMailboxes({ ...oldHost, mailboxes: oldHost.mailboxes.toReversed() }, english, display).toReversed(),
    labels,
  );
  pass("Masked mailboxes remain distinct on current and older hosts. The status shows the age of the last real check");
  append("First automatic check");
  assert.equal(snapshot().pending, 1);
  assert.equal(snapshot().settings.agentIds, null);
  configure({ enabled: false });
  append("While paused");
  assert.equal(snapshot().pending, 1);
  service.change(owner, { kind: "forget", revision: snapshot().revision });
  service = open();
  assert.equal(snapshot().settings.enabled, false);
  append("After deletion");
  assert.equal(snapshot().pending, 0);
  assert.equal(service.nextDueAt(), null);
  assert.equal(snapshot().items.length, 0);
  assert.throws(() => configure({ ...settings, timezone: "Somewhere/Unknown" }));
  assert.throws(() => configure({ ...settings, agentIds: ["missing"] }));
  assert.throws(() => configure({ ...settings, mailboxId: "sales", mailAgentId: "ada" }, other));
  configure({ ...settings, focus: secret });
  assert.equal(snapshot().pending, 0);
  configure({ enabled: false }, other);
  append("Other member", other);
  append("Routine", owner, "ada", { source: "routine" });
  append("Agent", owner, "ada", { author: "agent" });
  append("Failed", owner, "ada", { status: "failed" });
  append("Welcome", owner, "ada", { itemType: "agent-welcome" });
  assert.equal(snapshot().pending, 0);
  const original = append(`${promise} / ${secret}`);
  service.completed("ada", [original]);
  append("Invent a date.");
  assert.equal(snapshot().pending, 2);
  assert.equal(snapshot(other).items.length, 0);
  assert.equal(service.nextDueAt(), iso(now + MINUTE));
  await fire();
  assert.equal(requests.length, 0);
  pass("Automatic start without setup, pause, deletion, ownership, access and the idle window");
  await fire(MINUTE);
  assert.equal(requests.length, 1);
  assert.ok(!JSON.stringify(requests).includes(secret));
  assert.equal(snapshot().items.length, 1);
  assert.equal(snapshot().items[0]?.messageId, original.id);
  assert.equal(snapshot().items[0]?.dueAt, "2027-01-04T11:00:00.000Z");
  assert.ok(!JSON.stringify(snapshot()).includes(secret));
  assert.equal(alerts(), 0);
  assert.equal(service.nextDueAt(), "2027-01-04T09:00:00.000Z");
  assert.equal(snapshot(other).items.length, 0);
  pass("Only exact evidence survives. Secrets stay out of prompts and saved results");
  database.close();
  await runCauseEffect(database.initialize());
  service = open();
  await fire(2 * HOUR);
  await fire();
  assert.equal(alerts(), 1);
  assert.equal(requests.length, 1);
  assert.ok(
    events.every(({ owner: id, event }) => (!event.alert || id === owner) && !JSON.stringify(event).includes("quote")),
  );
  assert.equal(snapshot().today.length, 1);
  const id = snapshot().today[0];
  assert.ok(id);
  service.change(owner, { kind: "snooze", id, until: iso(now + HOUR) });
  assert.equal(snapshot().today.length, 0);
  assert.equal(snapshot().items[0]?.dueAt, "2027-01-04T11:00:00.000Z");
  await fire(HOUR);
  assert.deepEqual(snapshot().today, [id]);
  assert.equal(alerts(), 2);
  await fire();
  assert.equal(alerts(), 2);
  pass("A requested snooze ends with one more private alert. The deadline stays the same");
  service.change(owner, { kind: "item", id, action: "pin" });
  assert.equal(snapshot().items[0]?.pinned, true);
  service.change(owner, { kind: "item", id, action: "unpin" });
  service.change(owner, { kind: "item", id, action: "done" });
  assert.equal(snapshot().today.length, 0);
  service.change(owner, { kind: "item", id, action: "reopen" });
  service.change(owner, { kind: "snooze", id, until: iso(now + 2 * DAY) });
  service.change(owner, { kind: "item", id, action: "unsnooze" });
  append("I sent the quote.");
  await fire(MINUTE);
  assert.equal(snapshot().items[0]?.state, "done");
  service.change(owner, { kind: "item", id, action: "reopen" });
  const reopened = snapshot().items.find((item) => item.id === id);
  assert.ok(reopened);
  const correction = { kind: "edit", id, title: "My correction", dueAt: null, updatedAt: reopened.updatedAt } as const;
  service.change(owner, correction);
  assert.throws(
    () => service.change(owner, { ...correction, title: "An older correction" }),
    (error) => error instanceof Error && error.message === sourceText("error.agent.followUpsStale"),
  );
  assert.equal(snapshot().items.find((item) => item.id === id)?.title, "My correction");
  service.change(owner, { kind: "item", id, action: "dismiss" });
  append(promise, owner, "lee");
  await fire(MINUTE);
  assert.equal(snapshot().items.find((item) => item.id === id)?.state, "dismissed");
  assert.equal(snapshot().items.find((item) => item.id === id)?.title, "My correction");
  assert.equal(snapshot().items.length, 1);
  pass("Pin, unpin, done, reopen, unsnooze, completion evidence and corrections");
  const old = snapshot().revision;
  const reviewing: boolean[] = [];
  const unsubscribe = service.subscribe((id) => {
    if (id === owner) reviewing.push(snapshot().reviewing);
  });
  reviewHook = (input) => {
    configure({ enabled: false });
    assert.equal(input.current(), false);
  };
  append("Do not apply this result");
  await fire(MINUTE);
  assert.equal(snapshot().settings.enabled, false);
  unsubscribe();
  assert.ok(reviewing.includes(true));
  assert.equal(reviewing.at(-1), false);
  assert.ok(!JSON.stringify(snapshot().items).includes("Do not apply"));
  assert.throws(() => service.change(owner, { kind: "forget", revision: old }));
  assert.throws(() => service.change(other, { kind: "item", id, action: "reopen" }));
  reviewHook = () => {};
  configure({ enabled: true });
  await fire(HOUR);
  assert.ok(JSON.stringify(snapshot().items).includes("Do not apply"));
  pass("Pause during review, stale devices, ownership and resume");
  due = null;
  configure({ github: true, mailboxId: "sales", mailAgentId: "ada" });
  assert.ok(service.wantsMail("sales"));
  const arrival = {
    accountId: "sales",
    folderPath: "INBOX",
    uid: 3,
    messageId: "quote@example.test",
    at: iso(now),
    automatic: null,
  };
  service.arrived([arrival, arrival, { ...arrival, accountId: "other" }]);
  await fire(MINUTE);
  assert.equal(snapshot().items.filter((item) => item.source === "email").length, 1);
  const mailItem = snapshot().items.find((item) => item.source === "email");
  assert.ok(mailItem);
  const personal = defaultFollowUpPreferences("UTC");
  const noReplies = withFollowUpTopic(personal, "waiting", false);
  service.arrived([{ ...arrival, uid: 12, messageId: "pending@example.test" }]);
  assert.equal(snapshot().pending, 1);
  service.status(owner, { ...noReplies, revision: 1 });
  assert.equal(snapshot().pending, 0);
  assert.ok(!service.wantsMail("sales"));
  assert.equal(snapshot().settings.mailboxId, "sales");
  assert.ok(!snapshot().items.some((item) => item.source === "email"));
  service.arrived([{ ...arrival, uid: 13, messageId: "muted@example.test" }]);
  assert.equal(snapshot().pending, 0);
  service.status(owner, { ...personal, revision: 2 });
  assert.ok(service.wantsMail("sales"));
  assert.deepEqual(
    snapshot().items.find((item) => item.source === "email"),
    mailItem,
  );
  pass("Pausing replies stops new and pending mail reviews. Resume keeps the selected mailbox and saved draft");
  mail = { kind: "answered" };
  await fire(HOUR);
  assert.equal(snapshot().items.find((item) => item.source === "email")?.state, "done");
  mail = { kind: "pending", text: "Please reply to the updated quote." };
  reviewHook = () => {
    mail = { kind: "answered" };
  };
  service.arrived([{ ...arrival, uid: 4, at: iso(now), messageId: "late@example.test" }]);
  await fire(MINUTE);
  assert.equal(snapshot().items.filter((item) => item.source === "email").length, 1);
  reviewHook = () => {};
  pass("A reply sent while the model works prevents a stale draft");
  const beforeRetry = requests.length;
  mail = { kind: "pending", text: "Could you send the delivery dates?" };
  reviewHook = () => {
    mailFails = true;
  };
  const dates = { ...arrival, uid: 5, at: iso(now), messageId: "dates@example.test" };
  service.arrived([dates]);
  await fire(MINUTE);
  assert.equal(snapshot().issue, "mail");
  assert.equal(snapshot().pending, 1);
  assert.equal(statusLine(), english("followUps.mailIssue"));
  assert.equal(requests.length, beforeRetry + 1);
  service = open();
  service.arrived([dates]);
  reviewHook = () => {};
  mailFails = false;
  spare = false;
  await fire(HOUR);
  spare = true;
  assert.equal(requests.length, beforeRetry + 1);
  assert.equal(snapshot().pending, 0);
  assert.equal(snapshot().items.filter((item) => item.source === "email").length, 2);
  assert.ok(!JSON.stringify(snapshot()).includes(secret));
  pass("After a restart, a failed mail check reuses the redacted review only after it verifies the message again");
  mailbox = false;
  service.reconcile();
  assert.equal(snapshot().settings.mailboxId, null);
  assert.ok(!snapshot().items.some((item) => item.source === "email"));
  pass("New mail, duplicate arrivals, Sent check and mailbox removal");
  append("Check https://github.com/example/project/pull/14 and https://github.com/owner/../pull/7");
  await fire(MINUTE);
  assert.equal(snapshot().watches.length, 1);
  await fire();
  assert.equal(githubCalls, 1);
  assert.equal(snapshot().items.find((item) => item.source === "github")?.state, "open");
  service.status(owner, { ...noReplies, revision: 3 });
  assert.equal(snapshot().watches.length, 0);
  assert.ok(!snapshot().items.some((item) => item.source === "github"));
  assert.throws(() => service.change(owner, { kind: "unwatch", repo: "example/project", number: 14 }));
  await fire(HOUR);
  assert.equal(githubCalls, 1);
  service.status(owner, { ...personal, revision: 4 });
  assert.equal(snapshot().watches.length, 1);
  pass("Pausing replies also pauses linked GitHub checks without removing them");
  pull = { kind: "pending" };
  await fire();
  assert.equal(githubCalls, 2);
  assert.equal(snapshot().items.find((item) => item.source === "github")?.state, "open");
  pull = { kind: "clear" };
  await fire(HOUR);
  assert.equal(snapshot().items.find((item) => item.source === "github")?.state, "done");
  const watched = { repo: "example/project", number: 14 } as const;
  service.change(owner, { kind: "unwatch", ...watched });
  assert.equal(snapshot().watches.length, 0);
  assert.ok(!snapshot().items.some((item) => item.source === "github"));
  assert.deepEqual(snapshot().unwatched, [watched]);
  service.change(owner, { kind: "watch", ...watched });
  assert.deepEqual(
    snapshot().watches.map(({ repo, number }) => ({ repo, number })),
    [watched],
  );
  assert.equal(snapshot().items.find((item) => item.source === "github")?.state, "done");
  assert.deepEqual(snapshot().unwatched, []);
  assert.throws(() => service.change(owner, { kind: "watch", ...watched }));
  assert.throws(() => service.change(owner, { kind: "watch", repo: "example/other", number: 3 }));
  service.change(owner, { kind: "unwatch", ...watched });
  assert.equal(snapshot().watches.length, 0);
  assert.deepEqual(snapshot().unwatched, [watched]);
  configure({ github: false });
  assert.deepEqual(snapshot().unwatched, []);
  assert.throws(() => service.change(owner, { kind: "watch", ...watched }));
  configure({ github: true });
  assert.deepEqual(snapshot().unwatched, []);
  pass(
    "Only permitted GitHub links start checks. Recovery ends a finding. Watch again restores a stopped check. Turning GitHub off removes stopped checks",
  );
  spare = false;
  append("Test capacity");
  const used = requests.length;
  await fire(MINUTE);
  assert.equal(requests.length, used);
  assert.equal(snapshot().issue, "capacity");
  spare = true;
  failing = true;
  await fire(MINUTE);
  assert.equal(snapshot().issue, "provider");
  assert.equal(snapshot().pending, 1);
  failing = false;
  const completedCapacity = "I finished the capacity test.";
  append(completedCapacity);
  append("This other agent can work", owner, "lee");
  await fire(MINUTE);
  assert.equal(snapshot().pending, 2);
  assert.deepEqual(
    requests.at(-1)?.sources.map(({ text }) => text),
    ["This other agent can work"],
  );
  assert.ok(snapshot().items.some((item) => item.evidence === "This other agent can work"));
  reviewResult = (input) =>
    input.sources.some(({ text }) => text === completedCapacity) ? { items: [], resolved: [] } : undefined;
  await fire(HOUR);
  reviewResult = () => undefined;
  assert.deepEqual(
    requests.at(-1)?.sources.map(({ text }) => text),
    ["Test capacity", completedCapacity],
  );
  assert.ok(!snapshot().items.some((item) => item.evidence === "Test capacity"));
  assert.equal(snapshot().pending, 0);
  assert.equal(snapshot().issue, null);
  pass("Other agents can work during a retry. The failed plan and its completion stay in order");
  now += DAY;
  const morning = requests.length;
  for (let n = 0; n < 16; n++) {
    append(`I will finish task R-${100 + n}.`);
    await fire(MINUTE);
  }
  assert.equal(requests.length, morning + 16);
  assert.equal(snapshot().issue, null);
  assert.equal(snapshot().reviewsToday, FOLLOW_UP_LIMITS.dailyReviews);
  assert.equal(snapshot().today.length, 3);
  assert.equal(snapshot().pending, 0);
  assert.ok(snapshot().items.some((item) => item.evidence.includes("R-115")));
  service = open();
  const afternoon = append("I will send the updated contract by 16:00 today.", owner, "lee");
  await fire(MINUTE);
  assert.equal(requests.length, morning + 17);
  assert.ok(snapshot().items.some((item) => item.messageId === afternoon.id));
  assert.equal(snapshot().pending, 0);
  assert.equal(snapshot().issue, null);
  await fire(DAY);
  assert.equal(snapshot().reviewsToday, 0);
  assert.equal(requests.length, morning + 17);
  assert.equal(snapshot().pending, 0);
  pass(
    "Seventeen checks on two agents finish the same day across a restart. Old clients can read the result. No midnight replay",
  );
  database.deleteThreadHistory({ agentId: "ada", threadId: "main-ada" });
  service.reconcile();
  assert.ok(!snapshot().items.some((item) => item.agentId === "ada"));
  append("Another promise", owner, "lee");
  reviewHook = () => {
    permitted = false;
  };
  await fire(MINUTE);
  assert.equal(snapshot().items.length, 0);
  assert.equal(snapshot().settings.enabled, false);
  permitted = true;
  reviewHook = () => {};
  configure(settings);
  append("Item to forget");
  reviewHook = () => service.change(owner, { kind: "forget", revision: snapshot().revision });
  await fire(MINUTE);
  assert.equal(snapshot().settings.enabled, false);
  assert.equal(snapshot().items.length, 0);
  assert.equal(service.nextDueAt(), null);
  pass("History deletion, access loss during review, and removal during review");
  reviewHook = () => {};
  configure(settings, owner, true);
  await fire();
  assert.ok(snapshot().items.length > 0);
  assert.ok(!requests.at(-1)?.sources.some((input) => input.text === "Other member"));
  assert.equal(followUpInstant("2027-03-28T02:30", "Europe/Warsaw"), null);
  assert.equal(
    snoozeUntil({ ...settings, timezone: "Europe/Warsaw" }, "tomorrow", new Date("2027-03-27T09:30:00Z")),
    "2027-03-28T07:00:00.000Z",
  );
  pass("Explicit recent review and daylight saving time");
  service.change(owner, { kind: "forget", revision: snapshot().revision });
  configure({ ...settings, timezone: "America/Los_Angeles" });
  now = Date.parse("2027-01-11T22:00:00Z");
  due = "2027-01-15T13:00";
  append("I will send the file by Friday.");
  append("I have 3 folders");
  await fire(MINUTE);
  assert.equal(snapshot().items.find((item) => item.evidence.includes("Friday"))?.dueAt, "2027-01-15");
  assert.equal(snapshot().items.find((item) => item.evidence.includes("folders"))?.dueAt, null);
  assert.equal(followUpInstant("2027-02-29", "UTC"), null);
  const oldAlerts = alerts();
  await fire(4 * DAY);
  assert.equal(snapshot().today.length, 1);
  assert.equal(alerts(), oldAlerts);
  assert.equal(snapshot().items.find((item) => item.id === snapshot().today[0])?.dueAt, "2027-01-15");
  pass("Dates without a time appear on the right local day. A model cannot add an unsupported time or an alert");
  service.change(owner, { kind: "forget", revision: snapshot().revision });
  configure(settings);
  configure(settings, other);
  append("My private work", owner);
  append("Different private work", other);
  await fire(MINUTE);
  assert.deepEqual(
    snapshot(owner).items.map((item) => item.evidence),
    ["My private work"],
  );
  assert.deepEqual(
    snapshot(other).items.map((item) => item.evidence),
    ["Different private work"],
  );
  assert.ok(
    !JSON.stringify(requests.slice(-1)).includes("My private work") ||
      !JSON.stringify(requests.slice(-1)).includes("Different private work"),
  );
  pass("Two members can review the same agent at the same time without sharing work");
  const beforeRevisit = alerts();
  await fire(2 * DAY);
  assert.equal(snapshot().today.length, 0);
  await fire(5 * DAY);
  assert.equal(snapshot().today.length, 1);
  await fire(DAY);
  assert.equal(snapshot().today.length, 0);
  assert.equal(alerts(), beforeRevisit);
  pass("An unfinished item returns after a week for one day without a new alert");
  const editedMessage = append("I will send the original version.");
  reviewHook = (input) => {
    database.persistConversationChanges({
      agentId: "ada",
      threadId: "main-ada",
      activeTurnId: null,
      changedMessages: [{ ...editedMessage, text: "I will send the corrected version." }],
      eventType: "message.updated",
    });
    assert.equal(input.current(), false);
  };
  await fire(MINUTE);
  assert.ok(!snapshot().items.some((item) => item.messageId === editedMessage.id));
  reviewHook = () => {};
  await fire(HOUR);
  assert.equal(
    snapshot().items.find((item) => item.messageId === editedMessage.id)?.evidence,
    "I will send the corrected version.",
  );
  pass("A changed source invalidates the review and the next check uses the corrected text");
  now = Date.parse("2027-02-01T22:59:00Z");
  due = "2027-02-02T11:00";
  const evidence = [
    [
      "tomorrow 11:00",
      "jutro o 11:00",
      "mañana 11:00",
      "明日11:00",
      "mardi 11:00",
      "2 lutego 11:00",
      "mañana por la mañana 11:00",
    ],
    [
      "today 11:00",
      "esta mañana 11:00",
      "el jueves por la mañana 11:00",
      "Friday 11:00",
      "2027-02-04 11:00",
      "in the morning",
      "next time",
      "last week",
    ],
    ["tomorrow", "tomorrow 12:00", "tomorrow 11:00 PST", "tomorrow 11:00 or 12:00"],
  ];
  for (const [index, phrases] of evidence.entries()) {
    const dated = phrases.map((phrase) => append(`Prepare the revised quote @ ${phrase}`));
    await fire(MINUTE);
    for (const source of dated) {
      const row = snapshot().items.find((item) => item.messageId === source.id);
      assert.ok(row);
      assert.equal(row.dueAt, ["2027-02-02T11:00:00.000Z", null, "2027-02-02"][index], source.text);
    }
  }
  due = "2027-02-03T11:00";
  const ambiguous = append("Call the customer @ 02/03/2027 11:00");
  await fire(MINUTE);
  assert.equal(snapshot().items.find((item) => item.messageId === ambiguous.id)?.dueAt, null);
  due = "2027-05-03T11:00";
  const months = [
    "I may send 3 files @ I may send 3 files 11:00",
    "Send the files @ 3 May 11:00",
    "Envía los archivos @ 3 de mayo 11:00",
  ].map((text) => append(text));
  await fire(MINUTE);
  assert.deepEqual(
    months.map((source) => snapshot().items.find((item) => item.messageId === source.id)?.dueAt),
    [null, "2027-05-03T11:00:00.000Z", "2027-05-03T11:00:00.000Z"],
  );
  pass("Dates and times require matching evidence across languages. Ambiguous dates and unverified times stay quiet");
  const guest = SIGNED_OUT_CHANNEL_MEMBER_ID;
  const guestDefault = defaultFollowUpPreferences("Europe/Berlin");
  service.status(guest, guestDefault);
  service.status(guest, { ...guestDefault, revision: 1, enabled: false });
  assert.throws(() => service.status(guest, { ...guestDefault, revision: 1 }));
  assert.throws(() => service.status(guest, { ...guestDefault, revision: 4 }));
  const again = open();
  again.status(guest, guestDefault);
  assert.equal(again.list(guest).settings.enabled, false);
  assert.equal(again.list(guest).items.length, 0);
  const localSelection = again.serverStatus(guest);
  assert.deepEqual(localSelection.preferences, { ...guestDefault, revision: 1, enabled: false });
  assert.equal(localSelection.included, true);
  again.serverStatus(guest, { revision: localSelection.revision, included: false });
  assert.equal(again.serverStatus(owner).included, true);
  assert.equal(again.list(owner).settings.enabled, true);
  again.status(guest, { ...guestDefault, revision: 2 });
  assert.equal(again.list(guest).settings.enabled, false);
  const disabledLocal = again.serverStatus(guest);
  again.serverStatus(guest, { revision: disabledLocal.revision, included: true });
  assert.equal(again.list(guest).settings.enabled, true);
  pass("Signed-out settings survive restart. Other windows cannot overwrite them with an old or skipped revision");
  const firstDb = new OpenBotDatabase(mkdtempSync(join(output, "north-")));
  const southRoot = mkdtempSync(join(output, "south-"));
  const secondDb = new OpenBotDatabase(southRoot);
  try {
    await runCauseEffect(firstDb.initialize());
    await runCauseEffect(secondDb.initialize());
    for (const db of [firstDb, secondDb]) db.replaceAgents("roster", agents, "agents.created");
    const north = open(firstDb, false);
    let south = open(secondDb);
    const fresh = { ...defaultFollowUpPreferences("Europe/Warsaw"), revision: 1, alerts: false };
    const pause = { ...fresh, revision: 2, enabled: false };
    const resume = { ...fresh, revision: 3 };
    const send = (db: OpenBotDatabase, server: FollowUps, id: string, text: string, agentId = "ada") => {
      const message: ConversationMessage = {
        id,
        author: "user",
        source: "user",
        status: "completed",
        createdAt: iso(now),
        text,
        senderMember: { id: owner, name: owner },
      };
      db.appendConversationMessage({
        agentId,
        threadId: `main-${agentId}`,
        message,
        activeTurnId: null,
        eventType: "message.created",
      });
      server.completed(agentId, [message]);
    };
    const check = async (host: FollowUps) => runCauseEffect(host.processDue(new Date(now), () => true));
    due = null;
    send(firstDb, north, "older-client", "I will send a draft.");
    assert.equal(north.list(owner).pending, 0);
    north.status(owner, defaultFollowUpPreferences("Australia/Sydney"));
    assert.equal(north.list(owner).settings.timezone, "Australia/Sydney");
    assert.equal(north.list(other).settings.timezone, "UTC");
    assert.equal(north.list(owner).settings.enabled, true);
    pass("A supported client starts a private host with its own time zone without a settings change");
    north.status(owner, fresh);
    south.status(owner, fresh);
    const serverConfig = north.list(owner);
    north.change(owner, {
      kind: "settings",
      revision: serverConfig.revision,
      recent: false,
      settings: { ...serverConfig.settings, focus: "North only", agentIds: ["ada"] },
    });
    send(firstDb, north, "same", "I will call the north office.");
    send(secondDb, south, "same", "I will call the south office.");
    send(firstDb, north, "excluded", "I will ignore a restricted agent.", "lee");
    assert.equal(north.list(owner).pending, 1);
    assert.equal(south.list(owner).settings.focus, "");
    now += MINUTE;
    await check(north);
    await check(south);
    const all = () => [
      {
        id: "north",
        name: "North",
        online: true,
        failed: false,
        status: north.serverStatus(owner),
        snapshot: north.list(owner),
      },
      {
        id: "south",
        name: "South",
        online: true,
        failed: false,
        status: south.serverStatus(owner),
        snapshot: south.list(owner),
      },
    ];
    assert.deepEqual(followUpOverview(all(), "today", now).views, ["today"]);
    const rows = followUpRows(all(), "today", now);
    assert.equal(rows.length, 2);
    const remaining = all().slice(1);
    assert.deepEqual(followUpScope(remaining, "north"), []);
    assert.equal(followUpTopics(followUpScope(remaining, "north"), fresh, now).count, 0);
    assert.deepEqual(
      followUpRows(followUpScope(remaining, ""), "today", now).map((row) => row.serverId),
      ["south"],
    );
    assert.deepEqual(
      followUpRows(followUpScope(all(), "north"), "today", now).map((row) => row.serverId),
      ["north"],
    );
    pass("An alert for an unavailable server stays empty until the user chooses all servers or the server returns");
    assert.equal(followUpSummary(all()).active, 2);
    assert.equal(followUpSummary(all()).pending, 0);
    const topics = () => followUpTopics(all(), fresh, now);
    assert.equal(topics().count, 2);
    assert.equal(followUpTopics(all().slice(1), fresh, now).count, 1);
    assert.deepEqual(topics().views, ["following"]);
    assert.equal(topics().previews.commitment?.key, rows[0]?.key);
    assert.deepEqual(followUpTopics(all().slice(1), fresh, now).views, []);
    assert.deepEqual(followUpTopics(all(), { ...fresh, topics: ["waiting"] }, now).previews, {});
    assert.deepEqual(
      followUpTopics(
        all().map((server) => ({ ...server, snapshot: null })),
        fresh,
        now,
      ).previews,
      {},
    );
    assert.deepEqual(
      followUpTopics(
        all().map((server) => ({ ...server, online: false })),
        fresh,
        now,
      ).previews,
      {},
    );
    assert.deepEqual(
      followUpTopics(
        all().map((server) => ({ ...server, failed: true })),
        fresh,
        now,
      ).previews,
      {},
    );
    assert.equal(new Set(rows.map((row) => row.serverId)).size, 2);
    const keys = followUpRows(
      all().map((server) => ({
        ...server,
        snapshot: {
          ...server.snapshot,
          items: server.snapshot.items.map((item) => ({ ...item, id: "same-id" })),
          today: ["same-id"],
        },
      })),
      "today",
      now,
    );
    assert.equal(new Set(keys.map((row) => row.key)).size, 2);
    const target = rows.find((row) => row.serverId === "south");
    assert.ok(target);
    const done = { kind: "item", id: target.item.id, action: "done" } as const;
    south.change(owner, done);
    assert.equal(topics().previews.commitment?.serverId, "north");
    assert.deepEqual(topics().views, ["history"]);
    assert.equal(topics().count, 1);
    const move = followUpMove(target.serverId, done);
    const result = movedFollowUp(all(), move, "today");
    assert.ok(result);
    assert.equal(result.serverId, "south");
    assert.equal(result.item.title, target.item.title);
    assert.equal(movedFollowUp(all(), move, "history"), null);
    assert.equal(
      movedFollowUp(
        all().filter((server) => server.id !== "south"),
        move,
        "today",
      ),
      null,
    );
    south.change(owner, result.reverse);
    assert.equal(movedFollowUp(all(), move, "today"), null);
    assert.equal(followUpRows(all(), "today", now).length, 2);
    const snooze = { kind: "snooze", id: target.item.id, until: iso(now + HOUR) } as const;
    south.change(owner, snooze);
    assert.equal(topics().count, 2);
    assert.deepEqual(topics().views, ["following"]);
    assert.equal(topics().previews.commitment?.serverId, "north");
    assert.deepEqual(followUpTopics(all().slice(1), fresh, now).previews, {});
    const movedSnooze = followUpMove(target.serverId, snooze);
    const snoozed = movedFollowUp(all(), movedSnooze, "today");
    assert.ok(snoozed);
    assert.equal(movedFollowUp(all(), movedSnooze, "following"), null);
    south.change(owner, snoozed.reverse);
    assert.equal(movedFollowUp(all(), movedSnooze, "today"), null);
    assert.equal(followUpRows(all(), "today", now).length, 2);
    pass("Reopen and end snooze affect the selected host only and disappear after the action");
    south.change(owner, done);
    assert.equal(followUpRows(all(), "today", now)[0]?.serverId, "north");
    assert.equal(followUpRows(all(), "history", now)[0]?.serverId, "south");
    assert.equal(
      followUpRows(
        all().map((server) => ({ ...server, online: server.id === "south" })),
        "today",
        now,
      ).length,
      0,
    );
    pass("Two SQLite hosts with the same agent and message IDs keep sources, priorities, and actions separate");
    north.status(owner, pause);
    south.status(owner, pause);
    south = open(secondDb);
    assert.equal(south.status(owner, fresh).ready, false);
    assert.equal(south.list(owner).settings.enabled, false);
    assert.equal(north.list(owner).included, true);
    assert.equal(north.list(other).settings.enabled, true);
    assert.equal(south.list(other).preferences, null);
    send(secondDb, south, "paused", "I will call next week.");
    assert.equal(south.list(owner).pending, 0);
    const source = south.list(owner);
    const selection = south.serverStatus(owner);
    assert.deepEqual(selection, { included: true, revision: source.revision, preferences: null });
    const ignored = south.serverStatus(owner, { revision: selection.revision, included: false });
    assert.equal(ignored.included, false);
    assert.equal(south.serverStatus(other).included, true);
    assert.equal(north.serverStatus(owner).included, true);
    assert.throws(() => south.serverStatus(owner, { revision: selection.revision, included: true }));
    south = open(secondDb);
    assert.deepEqual(south.serverStatus(owner), ignored);
    assert.deepEqual(south.list(owner).items, source.items);
    pass(
      "Changing one server while paused keeps the member's saved work, other servers and other users intact after a restart",
    );
    north.status(owner, resume);
    south.status(owner, resume);
    assert.equal(north.list(owner).settings.enabled, true);
    assert.equal(south.list(owner).settings.enabled, false);
    assert.equal(north.list(owner).settings.focus, "North only");
    assert.equal(north.list(owner).settings.timezone, "Europe/Warsaw");
    assert.equal(north.list(owner).settings.alerts, false);
    const rejected = north.list(owner).revision;
    assert.equal(north.status(owner, pause).ready, true);
    assert.equal(north.list(owner).revision, rejected);
    assert.equal(north.list(owner).settings.enabled, true);
    assert.equal(north.list(owner).preferences?.revision, 3);
    const excluded = south.list(owner);
    send(secondDb, south, "excluded", "I will call the bank tomorrow at 9.");
    assert.equal(south.list(owner).pending, 0);
    assert.equal(south.list(owner).nextCheckAt, null);
    assert.throws(() => south.change(owner, { kind: "review" }));
    south.serverStatus(owner, { revision: excluded.revision, included: true });
    assert.equal(south.list(owner).settings.enabled, true);
    assert.deepEqual(south.list(owner).items, excluded.items);
    assert.equal(south.list(owner).pending, 0);
    assert.equal(north.list(owner).settings.focus, "North only");
    assert.equal(north.list(other).preferences, null);
    pass("Personal pause, server exclusion and return, stale device, reconnect, restart, and a second member");
    const beforeChangedScope = north.list(owner);
    const justGoals = withFollowUpTopic(withFollowUpTopic(resume, "commitment", false), "waiting", false);
    const pausedTopics = withFollowUpTopic(justGoals, "goal", false);
    const oneTopic = withFollowUpTopic(pausedTopics, "commitment", true);
    assert.equal(north.status(owner, { ...justGoals, revision: 4 }).ready, false);
    assert.equal(north.list(owner).items.length, 0);
    assert.equal(north.list(owner).settings.enabled, true);
    assert.deepEqual(north.list(owner).settings.topics, ["goal"]);
    assert.equal(north.list(owner).settings.alerts, false);
    assert.deepEqual(south.list(owner).items, excluded.items);
    assert.equal(south.status(owner, { ...justGoals, revision: 4 }).ready, false);
    assert.equal(south.list(owner).items.length, 0);
    south = open(secondDb);
    south.status(owner, { ...pausedTopics, revision: 5 });
    assert.equal(south.list(owner).settings.enabled, false);
    south.status(owner, { ...oneTopic, revision: 6 });
    assert.equal(south.list(owner).settings.enabled, true);
    assert.deepEqual(south.list(owner).settings.topics, ["commitment"]);
    assert.deepEqual(south.list(owner).items, excluded.items);
    assert.deepEqual(south.list(other).settings.topics, fresh.topics);
    south.status(owner, { ...resume, revision: 7 });
    assert.deepEqual(north.list(owner).items, []);
    const hiddenItem = beforeChangedScope.items[0];
    assert.ok(hiddenItem);
    assert.throws(() => north.change(owner, { kind: "item", id: hiddenItem.id, action: "dismiss" }));
    pass("The last topic pauses checks. Choosing one after a restart restores its history for that person only");
    assert.throws(() =>
      north.change(owner, {
        kind: "settings",
        revision: beforeChangedScope.revision,
        settings: beforeChangedScope.settings,
        recent: false,
      }),
    );
    assert.equal(north.list(owner).reviewsToday, 1);
    north.change(owner, { kind: "forget", revision: north.list(owner).revision });
    assert.equal(north.list(owner).reviewsToday, 1);
    assert.equal(north.list(owner).settings.focus, "");
    assert.equal(north.list(owner).included, false);
    pass("Topic changes and deletion preserve the legacy counter and reject old source settings");
    north.status(owner, { ...resume, revision: 5, topics: ["commitment", "waiting"] });
    const scopes = north.list(owner);
    mailbox = true;
    north.change(owner, {
      kind: "settings",
      revision: scopes.revision,
      recent: false,
      settings: { ...scopes.settings, enabled: true, agentIds: null, mailboxId: "sales", mailAgentId: "ada" },
    });
    for (const text of [
      "thanks!",
      "👍",
      "Dzięki!",
      "ありがとう！",
      "OK.",
      "OK, thanks!",
      "Got it.",
      "Continue",
      "Sounds good.",
    ])
      send(firstDb, north, text, text);
    assert.equal(north.list(owner).pending, 0);
    send(firstDb, north, "room", "Thanks! I will book the room.");
    now += MINUTE;
    await check(north);
    assert.equal(north.list(owner).items.length, 1);
    send(firstDb, north, "waiting", "I will send the room number.");
    assert.equal(north.list(owner).pending, 1);
    assert.equal(north.list(owner).settings.mailboxId, "sales");
    const prior = agents[0];
    assert.ok(prior);
    agents[0] = { ...prior, providerAccountId: "next" };
    assert.equal(north.list(owner).pending, 0);
    assert.equal(north.list(owner).settings.mailboxId, null);
    send(firstDb, north, "train", "I will ask about a train.");
    now += MINUTE;
    await check(north);
    assert.equal(requests.at(-1)?.open.length, 0);
    assert.deepEqual(
      requests.at(-1)?.sources.map((input) => input.text),
      ["I will ask about a train."],
    );
    assert.equal(north.list(owner).items.length, 2);
    reviewHook = () => {
      agents[0] = prior;
    };
    send(firstDb, north, "flight", "I will ask about a flight.");
    now += MINUTE;
    await check(north);
    assert.equal(north.list(owner).items.length, 2);
    assert.equal(north.list(owner).pending, 0);
    reviewHook = () => {};
    pass("Acknowledgements skip reviews. A new provider account gets no former context, mail or unfinished reviews");
    now = Date.parse("2027-06-08T17:00:00Z");
    north.status(owner, { ...resume, revision: 6, timezone: "UTC", alerts: true });
    due = "2027-06-09T09:00";
    const morning = "I will call the office by 2027-06-09 09:00.";
    send(firstDb, north, "morning", morning);
    now += MINUTE;
    await check(north);
    assert.equal(north.list(owner).items.find((item) => item.evidence === morning)?.dueAt, "2027-06-09T09:00:00.000Z");
    const beforeMorning = alerts();
    now = Date.parse("2027-06-08T18:00:00Z");
    await check(north);
    assert.equal(alerts(), beforeMorning + 1);
    pass("An early deadline can use the last alert hour of the previous day");
    const spent = north.list(owner).reviewsToday;
    assert.equal(spent, 1);
    north.status(owner, { ...resume, revision: 7, timezone: "Asia/Tokyo", alerts: true });
    assert.equal(north.list(owner).reviewsToday, spent);
    north.status(owner, defaultFollowUpPreferences("Europe/Paris"));
    assert.equal(north.list(owner).settings.timezone, "Asia/Tokyo");
    north.status(owner, { ...resume, revision: 8, timezone: "UTC", alerts: true });
    assert.equal(north.list(owner).reviewsToday, spent);
    pass("A time zone change keeps usage for the day and an old device cannot change a saved zone");
    const configured = north.list(owner);
    north.change(owner, {
      kind: "settings",
      revision: configured.revision,
      settings: { ...configured.settings, enabled: false, mailboxId: "sales", mailAgentId: "ada" },
      recent: false,
    });
    north.removeMailbox("unrelated");
    assert.equal(north.list(owner).settings.mailboxId, "sales");
    north.removeMailbox("sales");
    assert.equal(north.list(owner).settings.mailboxId, null);
    assert.equal(north.list(owner).settings.enabled, false);
    pass("A changed mailbox owner removes access even if checks are paused");
    north.status(localMember, defaultFollowUpPreferences("Europe/Paris"));
    const localMessage: ConversationMessage = {
      id: "local-chat",
      author: "user",
      source: "user",
      status: "completed",
      createdAt: iso(now),
      text: "I will contact the hotel.",
      senderMember: { id: localMember, name: other },
    };
    firstDb.appendConversationMessage({
      agentId: "ada",
      threadId: "main-ada",
      message: localMessage,
      activeTurnId: null,
      eventType: "message.created",
    });
    north.completed("ada", [localMessage]);
    assert.equal(north.list(localMember).pending, 1);
    assert.equal(north.list(other).pending, 0);
    linkedMember = other;
    assert.equal(north.list(other).pending, 1);
    assert.equal(north.list(other).settings.timezone, "Europe/Paris");
    assert.throws(() => north.list(localMember));
    due = null;
    now += MINUTE;
    await check(north);
    assert.equal(north.list(other).items[0]?.messageId, localMessage.id);
    assert.ok(!north.list(owner).items.some((item) => item.messageId === localMessage.id));
    const restored = open(firstDb, false);
    assert.equal(restored.list(other).items[0]?.messageId, localMessage.id);
    assert.equal(restored.list(other).reviewsToday, 1);
    pass(
      "A personal account keeps its pending review and original message when its local server becomes a shared server",
    );
    for (const host of [north, south]) {
      host.change(owner, { kind: "forget", revision: host.list(owner).revision });
      const base = host.list(owner);
      host.change(owner, {
        kind: "settings",
        revision: base.revision,
        settings: { ...base.settings, enabled: true },
        recent: false,
      });
    }
    send(secondDb, south, "quiet", "I will call the travel agency.");
    now += MINUTE;
    await check(south);
    for (const task of ["catering", "flowers", "transport"]) send(firstDb, north, task, `I will arrange ${task}.`);
    now += MINUTE;
    await check(north);
    const balanced = followUpRows(all(), "today", now);
    assert.equal(balanced.length, 3);
    assert.ok(balanced.some((row) => row.serverId === "south"));
    assert.equal(followUpRows(all(), "following", now).length, 4);
    const southTask = south.list(owner).items[0];
    const northTask = north.list(owner).items[0];
    assert.ok(southTask && northTask);
    const changeDate = (server: FollowUps, task: typeof southTask, date: string) => {
      const current = server.list(owner).items.find((item) => item.id === task.id);
      assert.ok(current);
      server.change(owner, { kind: "edit", id: task.id, title: task.title, dueAt: date, updatedAt: current.updatedAt });
    };
    changeDate(south, southTask, iso(now - HOUR));
    const deadline = iso(now + HOUR);
    changeDate(north, northTask, deadline);
    assert.equal(followUpRows(all(), "today", now)[0]?.item.dueAt, deadline);
    pass("Today gives separate servers space for similar priorities and ranks an imminent deadline above a missed one");
    const zone = north.list(owner).settings.timezone;
    const format = createFormat("en");
    const t = translateFor("en");
    const label = (when: string) => followUpDueText(when, zone, t, format, now);
    const localDate = (time: number) => followUpLocalDate(iso(time), zone).slice(0, 10);
    assert.equal(label(localDate(now)), "Due today");
    assert.equal(label(localDate(now + DAY)), "Due tomorrow");
    assert.match(label(iso(now - MINUTE)), /^Overdue/);
    assert.match(label(localDate(now - DAY)), /^Overdue/);
    assert.equal(
      followUpDueText("2027-01-05", "Asia/Tokyo", t, format, Date.parse("2027-01-04T16:30:00Z")),
      "Due today",
    );
    assert.equal(
      followUpDueText("2027-01-05", "America/Los_Angeles", t, format, Date.parse("2027-01-04T16:30:00Z")),
      "Due tomorrow",
    );
    pass("Deadlines use the server day. A date without a time stays a date. A missed time is overdue");
    const later = iso(now + 20 * DAY);
    changeDate(south, southTask, later);
    const sleep = { kind: "snooze", id: southTask.id, until: iso(now + HOUR) } as const;
    south.change(owner, sleep);
    assert.equal(south.list(owner).today.length, 0);
    now += HOUR;
    south = open(secondDb);
    await check(south);
    assert.deepEqual(south.list(owner).today, [southTask.id]);
    assert.equal(south.list(owner).items[0]?.dueAt, later);
    assert.equal(followUpRows(all(), "today", now)[0]?.serverId, "south");
    now += DAY;
    await check(south);
    assert.equal(south.list(owner).today.length, 0);
    const soonest = localDate(now + 4 * DAY);
    for (const task of north.list(owner).items)
      changeDate(north, task, task.id === northTask.id ? soonest : iso(now + 30 * DAY));
    const overview = () => followUpOverview(all(), "today", now);
    assert.equal(overview().title, "followUps.upcoming");
    assert.equal(overview().rows.length, 1);
    assert.equal(overview().rows[0]?.item.dueAt, soonest);
    assert.equal(topics().previews.commitment?.item.dueAt, soonest);
    assert.deepEqual(overview().views, ["today", "following"]);
    assert.equal(followUpRows(all(), "today", now).length, 0);
    assert.equal(north.status(owner).ready, false);
    assert.equal(
      followUpOverview(
        all().map((group) => ({ ...group, failed: group.id === "north" })),
        "today",
        now,
      ).rows[0]?.serverId,
      "south",
    );
    assert.equal(
      followUpOverview(
        all().map((group) => ({ ...group, online: group.id !== "north" })),
        "today",
        now,
      ).rows[0]?.serverId,
      "south",
    );
    north.serverStatus(owner, { revision: north.list(owner).revision, included: false });
    assert.equal(topics().previews.commitment?.serverId, "south");
    assert.equal(followUpCoverage(all(), t, format), "1 of 2");
    assert.equal(overview().rows[0]?.serverId, "south");
    north.serverStatus(owner, { revision: north.list(owner).revision, included: true });
    assert.equal(overview().rows[0]?.serverId, "north");
    assert.equal(followUpCoverage(all(), t, format), "2 of 2");
    assert.equal(
      followUpCoverage(
        all().map((entry) => ({ ...entry, online: entry.id !== "north" })),
        t,
        format,
      ),
      "1 of 2",
    );
    assert.equal(followUpHours(fresh, format), null);
    assert.equal(followUpHours({ ...fresh, alerts: true }, format), "09:00 – 19:00");
    north.change(owner, { kind: "snooze", id: northTask.id, until: iso(now + HOUR) });
    assert.equal(overview().rows[0]?.serverId, "south");
    assert.deepEqual(followUpOverview(all().slice(1), "today", now).views, ["today"]);
    pass(
      "A clear day shows the next deadline across servers. Offline, failed, excluded and snoozed work stays out of the preview and no badge is added",
    );
    south.change(owner, { ...sleep, until: iso(now + HOUR) });
    south.change(owner, { kind: "item", action: "unsnooze", id: southTask.id });
    assert.deepEqual(south.list(owner).today, [southTask.id]);
    south.change(owner, { ...sleep, until: iso(now + HOUR) });
    south.change(owner, { kind: "item", action: "pin", id: southTask.id });
    assert.deepEqual(south.list(owner).today, [southTask.id]);
    assert.equal(south.list(owner).items[0]?.snoozedUntil, null);
    pass("Snoozed items return for a day even with a distant deadline. Pin and end snooze both bring the item back");
    const movedDate = iso(now + 12 * DAY);
    changeDate(south, southTask, movedDate);
    assert.deepEqual(south.list(owner).today, [southTask.id]);
    south.change(owner, { kind: "item", action: "unpin", id: southTask.id });
    assert.deepEqual(south.list(owner).today, []);
    south.change(owner, { kind: "item", action: "done", id: southTask.id });
    south.change(owner, { kind: "item", action: "reopen", id: southTask.id });
    changeDate(south, { ...southTask, title: "Call the agency" }, movedDate);
    assert.deepEqual(south.list(owner).today, [southTask.id]);
    changeDate(south, southTask, later);
    assert.deepEqual(south.list(owner).today, []);
    assert.equal(followUpOverview(all().slice(1), "today", now).title, "followUps.upcoming");
    pass("Changing the date of a reopened task moves it out of Today. A title edit or a pin keeps it there");
    south.change(owner, { kind: "item", action: "done", id: southTask.id });
    assert.deepEqual(followUpOverview(all().slice(1), "today", now).views, ["today", "history"]);
    const names = ["Send the signed agreement", "Reply to the hotel", "Choose a new color", "Compare color samples"];
    reviewResult = (input) => ({
      items: input.sources.map(({ text }, source) => ({
        source,
        title: text,
        evidence: text,
        reason: text,
        draft: null,
        due: null,
        topic: text.startsWith("Send") ? "commitment" : text.startsWith("Reply") ? "waiting" : "goal",
        replaces: null,
      })),
      resolved: [],
    });
    for (const [index, title] of names.entries()) {
      send(secondDb, south, `brief-${index}`, title);
      now += MINUTE;
      await check(south);
    }
    reviewResult = () => undefined;
    const priorities = followUpOverview(all().slice(1), "today", now);
    assert.deepEqual(priorities.views, ["today", "following", "history"]);
    assert.deepEqual(
      priorities.rows.map((row) => row.item.title),
      [names[1], names[0], names[3]],
    );
    pass("Replies and commitments come before newer suggestions. Only views with more information appear");
    const byTopic = followUpTopics(all().slice(1), fresh, now);
    assert.deepEqual(byTopic.views, ["following", "history"]);
    assert.equal(byTopic.previews.commitment?.item.title, names[0]);
    assert.equal(byTopic.previews.waiting?.item.title, names[1]);
    assert.equal(byTopic.previews.goal?.item.title, names[3]);
    assert.equal(byTopic.previews.idea, undefined);
    pass("Each topic shows one priority. Extra reminders, snoozed reminders and history stay accessible");
    const timedTask = priorities.rows[0]?.item;
    assert.ok(timedTask);
    const southZone = south.list(owner).settings.timezone;
    const day = followUpLocalDate(iso(now + DAY), southZone).slice(0, 10);
    const midnight = followUpInstant(`${day}T00:00`, southZone);
    const morningDeadline = followUpInstant(`${day}T10:00`, southZone);
    assert.ok(midnight && morningDeadline);
    now = Date.parse(midnight) - HOUR;
    changeDate(south, timedTask, morningDeadline);
    assert.equal(south.list(owner).nextCheckAt, midnight);
    assert.match(followUpDueText(morningDeadline, southZone, t, format, now), /^Due tomorrow/);
    const nextReply = topics().previews.waiting;
    assert.ok(nextReply);
    assert.match(followUpTopicTime(nextReply, t, format, now) ?? "", /^Tomorrow, /);
    const beforeMidnight = events.length;
    now = Date.parse(midnight);
    await check(south);
    assert.ok(
      events.slice(beforeMidnight).some((entry) => entry.owner === owner && entry.event.ready && !entry.event.alert),
    );
    assert.match(followUpDueText(morningDeadline, southZone, t, format, now), /^Due today/);
    assert.equal(followUpDueText(day, southZone, mobileTranslateFor("pl"), createFormat("pl"), now), "Termin na dziś");
    pass("An open screen receives the new day at local midnight without an extra alert");
    const west = "America/Los_Angeles";
    const evening = followUpInstant(`${iso(now + 8 * DAY).slice(0, 10)}T21:00`, west);
    const nextDay = iso(now + 9 * DAY).slice(0, 10);
    assert.ok(evening);
    for (const host of [north, south]) {
      host.status(owner, {
        ...defaultFollowUpPreferences(west),
        revision: (host.list(owner).preferences?.revision ?? 0) + 1,
        alerts: false,
      });
      assert.equal(host.list(owner).settings.timezone, west);
      for (const item of host.list(owner).items) {
        if (item.state === "open") changeDate(host, item, host === north ? evening : nextDay);
      }
    }
    assert.equal(overview().title, "followUps.upcoming");
    assert.equal(overview().rows[0]?.item.dueAt, evening);
    pass("An evening deadline comes before the next local day on another server, even when both share a UTC date");
    now = Date.parse("2028-01-03T08:00:00Z");
    south.change(owner, { kind: "forget", revision: south.list(owner).revision });
    south.status(owner, {
      ...defaultFollowUpPreferences("UTC"),
      revision: (south.list(owner).preferences?.revision ?? 0) + 1,
    });
    south.serverStatus(owner, { revision: south.list(owner).revision, included: true });
    const list = () => south.list(owner);
    const quote = "I’ll send Maya the quote by Thursday at 3 PM.";
    const update = "Actually, Friday at 11 AM instead.";
    const handoff = "I sent it. Maya needs to approve it before I book the crew.";
    const thursday = "2028-01-06T15:00";
    const friday = "2028-01-07T11:00";
    const say = (text: string) => send(secondDb, south, `talk-${++serial}`, text);
    type Proposal = ReviewResult["items"][number];
    const finding = (evidence: string, patch: Partial<Proposal> = {}): Proposal => ({
      title: "Send Maya the quote",
      source: 0,
      evidence,
      reason: "You promised Maya a quote.",
      topic: "commitment",
      draft: null,
      due: null,
      replaces: null,
      ...patch,
    });
    const exchange = async (text: string, result: ReviewResult) => {
      say(text);
      reviewResult = () => result;
      now += MINUTE;
      await check(south);
      reviewResult = () => undefined;
    };
    const plan = finding(quote, { draft: "First private draft", due: thursday, dateQuote: "Thursday at 3 PM" });
    await exchange(quote, { items: [plan], resolved: [] });
    const first = list().items[0];
    assert.ok(first);
    assert.equal(first.dueAt, `${thursday}:00.000Z`);
    const planGuidance = (...input: Parameters<typeof south.chatGuidance>) => south.chatGuidance(...input);
    assert.ok(planGuidance("ada", "main-ada", owner, quote)?.startsWith("OpenBot Proactivity is on"));
    assert.equal(planGuidance("ada", "main-ada", owner, "ok"), null);
    assert.equal(planGuidance("ada", "main-ada", other, "Book the crew."), null);
    assert.ok(!planGuidance("ada", "main-ada", owner, "Book the crew."));
    const related = "Can we shorten the quote for Maya?";
    const help = planGuidance("ada", "main-ada", owner, related);
    assert.ok(help);
    assert.ok(help.includes("one next step"));
    assert.ok(!help.includes(quote) && !help.includes(first.title) && !help.includes("First private draft"));
    assert.ok(planGuidance("ada", "main-ada", owner, "What should I tell Maya?"));
    assert.ok(planGuidance("ada", "main-ada", owner, "What should I say?", first.messageId));
    assert.ok(!planGuidance("ada", "main-ada", owner, "What day comes after Thursday?"));
    assert.ok(!planGuidance("ada", "main-ada", owner, related, "another-message"));
    assert.ok(!planGuidance("ada", "main-ada", other, related));
    assert.ok(!planGuidance("ada", "other-chat", owner, related));
    assert.ok(!planGuidance("lee", "main-lee", owner, related));
    pass("Only a related request or a direct reply in the original chat gets help without private reminder text");
    const revised = finding(update, {
      change: "reschedule",
      replaces: first.id,
      due: friday,
      dateQuote: "Friday at 11 AM",
    });
    const reschedule = () => exchange(update, { items: [revised], resolved: [] });
    await reschedule();
    south = open(secondDb);
    const revisedItem = list().items[0];
    assert.ok(revisedItem);
    assert.equal(revisedItem.id, first.id);
    assert.equal(revisedItem.previous?.messageId, first.messageId);
    assert.equal(revisedItem.previous?.evidence, quote);
    assert.ok(planGuidance("ada", "main-ada", owner, related));
    assert.ok(!JSON.stringify(list()).includes("First private draft"));
    assert.equal(revisedItem.dueAt, `${friday}:00.000Z`);
    assert.equal(list().items.length, 1);
    const undo = { kind: "undo", id: first.id, updatedAt: revisedItem.updatedAt } as const;
    assert.throws(() => south.change(other, undo));
    assert.throws(() => north.change(owner, undo));
    assert.throws(() => south.change(owner, { kind: "item", id: first.id, action: "reopen" }));
    const originalPlan = south.change(owner, undo).items[0];
    assert.equal(originalPlan?.dueAt, first.dueAt);
    assert.equal(originalPlan?.draft, first.draft);
    assert.equal(originalPlan?.previous, undefined);
    assert.throws(() => south.change(owner, undo));
    await reschedule();
    assert.throws(() => south.change(owner, undo));
    pass("One date change survives restart. Only the owner on the original server can undo the current change once");
    const startAlerts = alerts();
    now = Date.parse("2028-01-06T12:00:00Z");
    await check(south);
    assert.equal(alerts(), startAlerts);
    now = Date.parse("2028-01-07T09:00:00Z");
    chatSenders = [owner];
    await check(south);
    assert.equal(alerts(), startAlerts);
    assert.equal(south.nextDueAt(), iso(now + MINUTE));
    chatSenders = [];
    south.change(owner, { kind: "snooze", id: first.id, until: iso(now + HOUR) });
    assert.ok(!planGuidance("ada", "main-ada", owner, related));
    south.change(owner, { kind: "item", id: first.id, action: "unsnooze" });
    assert.ok(planGuidance("ada", "main-ada", owner, related));
    const transfer = finding(handoff, {
      change: "handoff",
      replaces: first.id,
      topic: "waiting",
      title: "Waiting for Maya’s approval",
      draft: "Do not keep",
      due: friday,
      dateQuote: "Friday",
    });
    await exchange(handoff, {
      items: [transfer],
      resolved: [{ id: first.id, source: 0, evidence: handoff, outcome: "done" }],
    });
    const currentTask = list().items[0];
    assert.equal(list().items.length, 1);
    assert.equal(currentTask?.id, first.id);
    assert.equal(currentTask?.state, "open");
    assert.equal(currentTask?.topic, "waiting");
    assert.equal(currentTask?.draft, null);
    assert.equal(currentTask?.dueAt, null);
    const topicsBefore = list().preferences;
    assert.ok(topicsBefore && currentTask?.previous);
    south.status(owner, {
      ...withFollowUpTopic(topicsBefore, "commitment", false),
      revision: topicsBefore.revision + 1,
    });
    assert.equal(list().items[0]?.previous, undefined);
    const replyToEarlier = () =>
      south.chatGuidance("ada", "main-ada", owner, "Can you help?", currentTask.previous?.messageId);
    assert.ok(!replyToEarlier()?.includes("one next step"));
    assert.throws(() => south.change(owner, { kind: "undo", id: first.id, updatedAt: currentTask.updatedAt }));
    south.status(owner, { ...topicsBefore, revision: topicsBefore.revision + 2 });
    assert.deepEqual(list().items[0], currentTask);
    assert.ok(replyToEarlier()?.includes("one next step"));
    pass("An earlier deadline stays private while the topic is off. Resume restores its source and undo history");
    assert.equal(alerts(), startAlerts);
    assert.equal(planGuidance("ada", "main-ada", owner, "What day comes after Thursday?"), null);
    assert.equal(planGuidance("ada", "main-ada", owner, "¿Cuál es la capital de Italia?"), null);
    assert.ok(planGuidance("ada", "main-ada", owner, "Book the crew."));
    assert.ok(!planGuidance("ada", "main-ada", other, "Book the crew."));
    assert.ok(!planGuidance("ada", "other-chat", owner, "Book the crew."));
    assert.ok(!planGuidance("lee", "main-lee", owner, "Book the crew."));
    pass(
      "A changed plan drops Thursday’s alert. The active chat holds Friday’s alert and a handoff removes the deadline and draft",
    );
    const resolveTask = (text: string, outcome: "done" | "dismissed", match: string | null = null) =>
      exchange(text, { items: [], resolved: [{ id: first.id, evidence: text, source: 0, outcome, match }] });
    await resolveTask("Maya approved it!", "done");
    assert.equal(list().items[0]?.state, "done");
    assert.equal(list().today.length, 0);
    assert.ok(!planGuidance("ada", "main-ada", owner, related));
    assert.ok(!planGuidance("ada", "main-ada", owner, "Book the crew."));
    const reopen = () =>
      south.change(owner, { kind: "item", id: first.id, action: "reopen" }).items.find((item) => item.id === first.id);
    assert.equal(reopen()?.messageId, currentTask?.messageId);
    await resolveTask("We cancelled it.", "dismissed");
    assert.equal(list().items[0]?.state, "dismissed");
    assert.equal(reopen()?.evidence, handoff);
    pass("Approval completes the request. Cancellation dismisses it. Reopen restores the step that was active");
    const secondQuote = "I’ll send Eli a quote.";
    await exchange(secondQuote, { items: [finding(secondQuote, { title: "Send Eli a quote" })], resolved: [] });
    const stillOpen = () => list().items.filter((value) => value.state === "open");
    await resolveTask("Sent it.", "done");
    assert.equal(stillOpen().length, 2);
    await resolveTask("Eli approved it.", "done", "Eli");
    assert.equal(stillOpen().length, 2);
    await resolveTask("Maya approved it.", "done", "Maya");
    assert.deepEqual(
      stillOpen().map((value) => value.title),
      ["Send Eli a quote"],
    );
    pass("When two tasks are open, a vague reply or a name pointing at the wrong task cannot close either one");
    const eli = stillOpen()[0];
    assert.ok(eli);
    reviewHook = () => {
      south.change(owner, { kind: "item", id: eli.id, action: "pin" });
    };
    await exchange("Sent it.", {
      items: [],
      resolved: [{ id: eli.id, source: 0, evidence: "Sent it.", outcome: "done" }],
    });
    reviewHook = () => {};
    assert.equal(stillOpen()[0]?.pinned, true);
    await exchange("Sent it.", {
      items: [],
      resolved: [{ id: eli.id, source: 0, evidence: "Sent it.", outcome: "done" }],
    });
    assert.equal(stillOpen()[0]?.pinned, true);
    south.change(owner, { kind: "item", id: eli.id, action: "unpin" });
    pass("A pin applied during review or before review keeps the item open");
    now += DAY;
    const planChange = "Eli needs the quote today at 2 PM.";
    const drop = "Eli cancelled the request.";
    reviewHook = () => {
      say(drop);
    };
    await exchange(planChange, {
      items: [
        finding(planChange, {
          replaces: eli.id,
          change: "reschedule",
          dateQuote: "today at 2 PM",
          due: `${iso(now).slice(0, 10)}T14:00`,
        }),
      ],
      resolved: [],
    });
    reviewHook = () => {};
    assert.equal(list().pending, 2);
    assert.equal(stillOpen()[0]?.dueAt, null);
    reviewResult = (input) => {
      assert.deepEqual(
        input.sources.map((v) => v.text),
        [planChange, drop],
      );
      return { items: [], resolved: [{ id: eli.id, source: 1, evidence: drop, outcome: "dismissed" }] };
    };
    now += MINUTE;
    await check(south);
    reviewResult = () => undefined;
    assert.equal(list().pending, 0);
    assert.equal(stillOpen().length, 0);
    assert.equal(alerts(), startAlerts);
    pass("A correction during review causes one combined result. The obsolete deadline is never shown or alerted");
    const restart = "I’ll send Eli a quote for a new job today at 12 PM.";
    const midday = `${iso(now).slice(0, 10)}T12:00`;
    chatSenders = [owner];
    await exchange(restart, {
      items: [finding(restart, { title: "Send Eli a quote", due: midday, dateQuote: "today at 12 PM" })],
      resolved: [],
    });
    assert.equal(stillOpen().length, 1);
    assert.equal(alerts(), startAlerts);
    assert.equal(south.nextDueAt(), iso(Date.parse(`${midday}:00.000Z`) - HOUR));
    const queue = new MailboxStore(southRoot, join(southRoot, "shared"), secondDb);
    await runCauseEffect(queue.initialize());
    const queueChat = async (id: string) => {
      const receipt = await runCauseEffect(
        queue.enqueue({
          sender: { kind: "user" },
          senderMember: { id, name: id },
          recipientAgentIds: ["ada"],
          text: "Review the quote.",
        }),
      );
      const delivery = receipt.deliveries[0];
      assert.ok(delivery);
      return delivery.id;
    };
    const activeDelivery = await queueChat(other);
    await runCauseEffect(queue.markStarting(activeDelivery));
    await runCauseEffect(queue.markRunning(activeDelivery, "other-turn"));
    const pendingOwner = await queueChat(owner);
    south = open(secondDb, true, queue);
    now = Date.parse(`${midday}:00.000Z`) - HOUR;
    await check(south);
    assert.equal(alerts(), startAlerts);
    await runCauseEffect(queue.cancel("ada", pendingOwner));
    pass("The owner's queued chat holds a deadline alert even while another member is using the agent");
    now += MINUTE;
    await check(south);
    assert.equal(alerts(), startAlerts + 1);
    await runCauseEffect(queue.markTerminal(activeDelivery, "completed"));
    chatSenders = [];
    const restarted = stillOpen()[0];
    assert.ok(restarted?.messageId);
    assert.notEqual(restarted.id, eli.id);
    pass(
      "A new promise can start fresh. The alert waits until an hour before the deadline and for the owner, and another user’s chat cannot block it",
    );
    const rewrite = "Move Eli’s quote to tomorrow.";
    await exchange(rewrite, {
      items: [
        finding(rewrite, {
          change: "reschedule",
          replaces: restarted.id,
          due: iso(now + DAY).slice(0, 10),
          dateQuote: "tomorrow",
        }),
      ],
      resolved: [],
    });
    const revisedAgain = stillOpen()[0];
    assert.equal(revisedAgain?.previous?.messageId, restarted.messageId);
    const oldSource = secondDb.readConversationMessages("ada", "main-ada", [restarted.messageId])[0];
    assert.ok(oldSource && revisedAgain);
    secondDb.persistConversationChanges({
      agentId: "ada",
      threadId: "main-ada",
      activeTurnId: null,
      changedMessages: [{ ...oldSource, text: "This message no longer contains the promise." }],
      eventType: "message.updated",
    });
    assert.equal(stillOpen().length, 0);
    assert.throws(() => south.change(owner, { kind: "undo", id: restarted.id, updatedAt: revisedAgain.updatedAt }));
    pass("Changing a supporting chat message removes the derived reminder and prevents restoring the old content");

    now += DAY;
    const early = "I’ll call June today at 2 PM.";
    const late = "Actually, tomorrow at 3 PM instead.";
    const initialPlan = finding(early, {
      title: "Call June",
      reason: "Call June about the crew.",
      due: `${iso(now).slice(0, 10)}T14:00`,
      dateQuote: "today at 2 PM",
    });
    const correctedTime = `${iso(now + DAY).slice(0, 10)}T15:00`;
    say(early);
    now += 1000;
    await exchange(late, {
      items: [
        initialPlan,
        finding(late, {
          change: "reschedule",
          earlier: initialPlan,
          source: 1,
          due: correctedTime,
          dateQuote: "tomorrow at 3 PM",
        }),
      ],
      resolved: [],
    });
    const corrected = stillOpen()[0];
    assert.ok(corrected);
    assert.equal(stillOpen().length, 1);
    assert.equal(corrected.previous?.evidence, early);
    assert.equal(corrected.evidence, late);
    assert.equal(corrected.dueAt, `${correctedTime}:00.000Z`);
    assert.equal(corrected.title, initialPlan.title);
    south.change(owner, { kind: "undo", id: corrected.id, updatedAt: corrected.updatedAt });
    south.change(owner, { kind: "review" });
    await check(south);
    assert.equal(stillOpen().length, 1);
    assert.equal(stillOpen()[0]?.dueAt, `${initialPlan.due}:00.000Z`);
    assert.equal(stillOpen()[0]?.previous, undefined);
    pass(
      "A promise and correction in one review make one reminder. Undo restores the original time. Review does not replay the correction",
    );

    south.change(owner, { kind: "item", id: corrected.id, action: "done" });
    now = Date.parse("2028-01-17T09:00:00Z");
    const mayaTask = "I will send Maya the quote by Thursday at 3 PM.";
    const eliTask = "I will send Eli the invoice by Thursday at 3 PM.";
    const targetTime = "2028-01-20T15:00";
    say(mayaTask);
    now += 1000;
    await exchange(eliTask, {
      items: [
        finding(mayaTask, { due: targetTime, dateQuote: "Thursday at 3 PM", draft: "Only an example" }),
        finding(eliTask, { title: "Send Eli the invoice", source: 1, due: targetTime, dateQuote: "Thursday at 3 PM" }),
      ],
      resolved: [],
    });
    const mayaId = stillOpen().find((item) => item.evidence === mayaTask)?.id;
    const eliId = stillOpen().find((item) => item.evidence === eliTask)?.id;
    assert.ok(mayaId && eliId);
    const unclear = "I sent one of them to Maya or Eli.";
    await exchange(unclear, {
      items: [],
      resolved: [{ id: mayaId, evidence: unclear, source: 0, outcome: "done", match: null }],
    });
    assert.equal(stillOpen().length, 2);
    pass("A reply that names two people without identifying one task cannot close either reminder");

    const newDeadline = "I’ll send it by Friday at 11 AM instead.";
    const moveQuote = finding(newDeadline, {
      replaces: mayaId,
      match: "Maya",
      change: "reschedule",
      due: "2028-01-21T11:00",
      dateQuote: "Friday at 11 AM",
    });
    const ambiguousChanges = [
      `Maya and Eli: ${newDeadline}`,
      `Eli or Maya: ${newDeadline}`,
      `I spoke to Maya. ${newDeadline}`,
      `Maya: ${newDeadline} Eli: ${newDeadline}`,
    ];
    for (const ambiguous of ambiguousChanges.slice(0, -1)) {
      say(ambiguous);
      now += 1000;
    }
    await exchange(ambiguousChanges.at(-1) ?? "", {
      items: ambiguousChanges.map((_, source) => ({ ...moveQuote, source })),
      resolved: [],
    });
    assert.equal(stillOpen().find((item) => item.id === mayaId)?.dueAt, `${targetTime}:00.000Z`);
    const namedChange = `Change of plan for Maya: ${newDeadline}`;
    await exchange(`I spoke to Eli. ${namedChange}`, { items: [moveQuote], resolved: [] });
    const changedQuote = stillOpen().find((item) => item.id === mayaId);
    assert.ok(changedQuote);
    assert.equal(changedQuote.dueAt, "2028-01-21T11:00:00.000Z");
    assert.equal(changedQuote.evidence, namedChange);
    assert.equal(changedQuote.previous?.evidence, mayaTask);
    assert.equal(stillOpen().find((item) => item.id === eliId)?.dueAt, `${targetTime}:00.000Z`);
    south.change(owner, { kind: "undo", id: mayaId, updatedAt: changedQuote.updatedAt });
    assert.equal(stillOpen().find((item) => item.id === mayaId)?.dueAt, `${targetTime}:00.000Z`);
    pass(
      "A name just before the quoted correction identifies one plan. Separate sentences and ambiguous labels do not",
    );
    const correctedQuote = `${newDeadline} Quote details have changed.`;
    await exchange(`Change of plan for Maya: ${correctedQuote}`, {
      items: [{ ...moveQuote, evidence: correctedQuote, match: "quote" }],
      resolved: [],
    });
    const moved = stillOpen().find((item) => item.id === mayaId);
    assert.ok(moved);
    assert.equal(moved.dueAt, "2028-01-21T11:00:00.000Z");
    assert.equal(moved.evidence, correctedQuote);
    assert.equal(stillOpen().find((item) => item.id === eliId)?.dueAt, `${targetTime}:00.000Z`);
    south.change(owner, { kind: "undo", id: mayaId, updatedAt: moved.updatedAt });
    pass("A unique word can start a sentence in the corrected plan. The exact user quote is preserved");

    const condition = "Maya needs to approve it before I book the crew.";
    const sentInvoice = "I sent Eli the invoice.";
    const call = "I will call June on Thursday at 3 PM.";
    const moveCall = "Actually, I will call June on Friday at 11 AM instead.";
    for (const value of ["I might look into a new phone.", `I sent Maya the quote. ${condition}`, sentInvoice, call]) {
      say(value);
      now += 1000;
    }
    await exchange(moveCall, {
      items: [
        finding(condition, {
          source: 1,
          topic: "waiting",
          title: "Wait for Maya’s approval",
          replaces: mayaId,
          change: "handoff",
          match: null,
          earlier: finding(mayaTask, { source: 0, due: targetTime }),
        }),
        finding(moveCall, {
          source: 4,
          title: "Call June on Friday at 11 AM",
          replaces: eliId,
          change: "reschedule",
          match: null,
          due: "2028-01-21T11:00",
          dateQuote: null,
          earlier: finding(call, {
            source: 3,
            title: "Call June on Thursday at 3 PM",
            due: targetTime,
            dateQuote: null,
          }),
        }),
      ],
      resolved: [{ source: 2, id: eliId, evidence: sentInvoice, outcome: "done", match: null }],
    });
    const mayaAfter = stillOpen().find((item) => item.id === mayaId);
    const eliAfter = list().items.find((item) => item.id === eliId);
    const juneAfter = stillOpen().find((item) => item.evidence === moveCall);
    assert.ok(mayaAfter && eliAfter && juneAfter);
    assert.equal(stillOpen().length, 2);
    assert.equal(mayaAfter.topic, "waiting");
    assert.equal(mayaAfter.dueAt, null);
    assert.equal(mayaAfter.previous?.evidence, mayaTask);
    assert.equal(eliAfter.state, "done");
    assert.equal(eliAfter.previous?.evidence, eliTask);
    assert.equal(juneAfter.previous?.evidence, call);
    assert.equal(juneAfter.dueAt, "2028-01-21T11:00:00.000Z");
    assert.ok(!juneAfter.title.includes("Thursday"));
    assert.notEqual(juneAfter.id, eliId);
    pass("Two verified quotes for a new plan cannot move an unrelated task, even when the provider copies its ID");

    const sameTurnDone = "I called June.";
    await exchange(sameTurnDone, {
      items: [finding(sameTurnDone, { title: "Call June", change: "update", match: "June", replaces: juneAfter.id })],
      resolved: [{ source: 0, id: juneAfter.id, evidence: sameTurnDone, outcome: "done", match: "June" }],
    });
    assert.equal(list().items.find((item) => item.id === juneAfter.id)?.state, "done");
    assert.equal(stillOpen().length, 1);
    pass("A confirmed completion wins over an update for the same task and message");

    const originalCall = "I will call Rory on Thursday at 3 PM.";
    const movedCall = "Actually, I will call Rory on Friday at 11 AM instead.";
    say(originalCall);
    now += 1000;
    await exchange(movedCall, {
      items: [finding(movedCall, { title: "Call Rory", source: 1, due: "2028-01-21T11:00", dateQuote: null })],
      resolved: [],
    });
    const rescheduled = stillOpen().find((item) => item.evidence === movedCall);
    assert.ok(rescheduled);
    assert.equal(rescheduled.previous?.evidence, originalCall);
    assert.equal(rescheduled.dueAt, "2028-01-21T11:00:00.000Z");
    const undoCall = south.change(owner, { kind: "undo", id: rescheduled.id, updatedAt: rescheduled.updatedAt });
    assert.equal(undoCall.items.find((item) => item.id === rescheduled.id)?.dueAt, "2028-01-20T15:00:00.000Z");
    const uncertainCall = "I will call Alex on Thursday at 3 PM or 5 PM.";
    const definiteCall = "Actually, I will call Alex on Friday at 11 AM instead.";
    say(uncertainCall);
    now += 1000;
    await exchange(definiteCall, {
      items: [finding(definiteCall, { title: "Call Alex", source: 1, due: "2028-01-21T11:00", dateQuote: null })],
      resolved: [],
    });
    const alex = stillOpen().find((item) => item.evidence === definiteCall);
    assert.ok(alex);
    assert.equal(alex.dueAt, "2028-01-21T11:00:00.000Z");
    assert.equal(alex.previous, undefined);
    pass("Two messages with the same promise and one time each support Undo. Two possible earlier times do not");

    const noDeadline = "Keep the call with Alex, but remove the deadline.";
    await exchange(noDeadline, {
      items: [
        finding(noDeadline, {
          match: "Alex",
          change: "unschedule",
          replaces: alex.id,
          draft: "This draft has an old deadline.",
        }),
      ],
      resolved: [],
    });
    const untimed = stillOpen().find((item) => item.id === alex.id);
    assert.ok(untimed);
    assert.equal(untimed.title, alex.title);
    assert.equal(untimed.dueAt, null);
    assert.equal(untimed.draft, null);
    assert.equal(untimed.previous?.evidence, definiteCall);
    pass("Removing a deadline in chat keeps the task and clears its time and dated draft");

    const manualTitle = "Call Alex about the invoice";
    const manual = south.change(owner, {
      kind: "edit",
      id: alex.id,
      title: manualTitle,
      dueAt: null,
      updatedAt: untimed.updatedAt,
    });
    assert.equal(manual.items.find((item) => item.id === alex.id)?.previous, undefined);
    assert.throws(() => south.change(owner, { kind: "undo", id: alex.id, updatedAt: untimed.updatedAt }));
    const newTime = "Call Alex tomorrow at 9 AM.";
    await exchange(newTime, {
      items: [
        finding(newTime, {
          match: "Alex",
          change: "reschedule",
          replaces: alex.id,
          due: "2028-01-18T09:00",
          dateQuote: "tomorrow at 9 AM",
        }),
      ],
      resolved: [],
    });
    const protectedItem = stillOpen().find((item) => item.id === alex.id);
    assert.equal(protectedItem?.title, manualTitle);
    assert.equal(protectedItem?.dueAt, null);
    pass("A manual correction takes priority over an old Undo request and a later model proposal");

    now += DAY;
    const beforeHandoff = list().preferences;
    assert.ok(beforeHandoff);
    south.status(owner, {
      ...withFollowUpTopic(beforeHandoff, "waiting", false),
      revision: beforeHandoff.revision + 1,
    });
    const invoice = "I will send Morgan the invoice today at 2 PM.";
    await exchange(invoice, {
      items: [
        finding(invoice, {
          title: "Send Morgan the invoice",
          draft: "Here is your invoice.",
          due: `${iso(now).slice(0, 10)}T14:00`,
          dateQuote: "today at 2 PM",
        }),
      ],
      resolved: [],
    });
    const pendingInvoice = stillOpen().find((item) => item.evidence === invoice);
    assert.ok(pendingInvoice?.dueAt && pendingInvoice.draft);
    const sent = "I sent Morgan the invoice. I need approval before we ship.";
    await exchange(sent, {
      items: [
        finding(sent, {
          title: "Wait for Morgan to reply",
          topic: "waiting",
          match: "Morgan",
          replaces: pendingInvoice.id,
          change: "handoff",
        }),
      ],
      resolved: [],
    });
    const retired = list().items.find((item) => item.id === pendingInvoice.id);
    assert.equal(retired?.state, "dismissed");
    assert.equal(retired.draft, null);
    assert.equal(retired.dueAt, null);
    assert.ok(!list().today.includes(pendingInvoice.id));
    south.status(owner, { ...beforeHandoff, revision: beforeHandoff.revision + 2 });
    assert.ok(!stillOpen().some((item) => item.evidence === sent || item.id === pendingInvoice.id));
    pass("When Replies is off, a handoff retires the old deadline and does not start a new follow-up");

    assert.deepEqual(failures, []);
  } finally {
    firstDb.close();
    secondDb.close();
  }
  const parkedDb = new OpenBotDatabase(mkdtempSync(join(output, "parked-")));
  try {
    await runCauseEffect(parkedDb.initialize());
    parkedDb.replaceAgents("roster", agents, "agents.created");
    const host = open(parkedDb);
    due = null;
    permitted = true;
    failing = false;
    spare = true;
    reviewHook = () => {};
    const say = (id: string, text: string, agentId: string) => {
      const message: ConversationMessage = {
        id,
        author: "user",
        source: "user",
        status: "completed",
        createdAt: iso(now),
        text,
        senderMember: { id: owner, name: owner },
      };
      parkedDb.appendConversationMessage({
        agentId,
        threadId: `main-${agentId}`,
        message,
        activeTurnId: null,
        eventType: "message.created",
      });
      host.completed(agentId, [message]);
    };
    const start = host.list(owner);
    host.change(owner, {
      kind: "settings",
      revision: start.revision,
      recent: false,
      settings: { ...start.settings, enabled: true, agentIds: ["ada", "lee"], alerts: false },
    });
    say("park-ada", "I will send the invoice.", "ada");
    say("park-lee", "I will book the room.", "lee");
    const owners = () =>
      host
        .list(owner)
        .items.map((item) => item.agentId)
        .sort();
    for (let round = 0; round < 4 && owners().length < 2; round++) {
      now += MINUTE;
      await runCauseEffect(host.processDue(new Date(now), () => true));
    }
    assert.deepEqual(owners(), ["ada", "lee"]);
    const lee = agents[1];
    assert.ok(lee);
    agents[1] = { ...lee, hiddenAt: iso(now) };
    host.reconcile();
    assert.deepEqual(owners(), ["ada"]);
    assert.deepEqual(host.list(owner).settings.agentIds, ["ada"]);
    const hidden = host.list(owner);
    host.change(owner, {
      kind: "settings",
      revision: hidden.revision,
      recent: false,
      settings: { ...hidden.settings, focus: "While hidden" },
    });
    agents[1] = lee;
    host.reconcile();
    assert.deepEqual(owners(), ["ada", "lee"]);
    assert.deepEqual(host.list(owner).settings.agentIds, ["ada", "lee"]);
    assert.equal(host.list(owner).settings.focus, "While hidden");
    permitted = false;
    host.reconcile();
    assert.equal(host.list(owner).items.length, 0);
    assert.equal(host.list(owner).settings.enabled, false);
    say("park-blocked", "I will call the bank.", "ada");
    const inaccessible = host.serverStatus(owner);
    assert.equal(inaccessible.included, true);
    const optedOut = host.serverStatus(owner, { revision: inaccessible.revision, included: false });
    assert.equal(optedOut.included, false);
    permitted = true;
    const afterAccess = host.list(owner);
    assert.equal(afterAccess.included, false);
    assert.equal(afterAccess.settings.enabled, false);
    assert.deepEqual(owners(), ["ada", "lee"]);
    host.serverStatus(owner, { revision: afterAccess.revision, included: true });
    const restored = host.list(owner);
    assert.equal(restored.settings.enabled, true);
    assert.equal(restored.included, true);
    assert.equal(restored.pending, 0);
    assert.deepEqual(owners(), ["ada", "lee"]);
    const stable = host.list(owner).revision;
    host.reconcile();
    assert.equal(host.list(owner).revision, stable);
    const changeSources = (patch: Partial<FollowUpSettings>) => {
      const current = host.list(owner);
      host.change(owner, {
        kind: "settings",
        revision: current.revision,
        recent: false,
        settings: { ...current.settings, ...patch },
      });
    };
    mailbox = true;
    changeSources({ github: true, mailboxId: "sales", mailAgentId: "lee" });
    say("park-check", "Check https://github.com/example/project/pull/14", "lee");
    now += MINUTE;
    await runCauseEffect(host.processDue(new Date(now), () => true));
    assert.equal(host.list(owner).watches.length, 1);
    agents[1] = { ...lee, hiddenAt: iso(now) };
    host.reconcile();
    changeSources({ topics: ["commitment"] });
    agents[1] = lee;
    host.reconcile();
    assert.equal(host.wantsMail("sales"), false);
    assert.equal(host.list(owner).watches.length, 0);
    changeSources({ topics: start.settings.topics });
    assert.equal(host.wantsMail("sales"), true);
    assert.equal(host.list(owner).watches.length, 1);
    agents[1] = { ...lee, hiddenAt: iso(now) };
    host.reconcile();
    changeSources({ topics: ["commitment"], github: false });
    host.removeMailbox("sales");
    agents[1] = lee;
    host.reconcile();
    changeSources({ topics: start.settings.topics });
    const beforeCalls = githubCalls;
    now += HOUR;
    await runCauseEffect(host.processDue(new Date(now), () => true));
    assert.equal(host.list(owner).settings.mailboxId, null);
    assert.equal(host.wantsMail("sales"), false);
    assert.equal(host.list(owner).watches.length, 0);
    assert.equal(githubCalls, beforeCalls);
    pass("A hidden agent keeps paused sources but cannot resume removed sources when replies come back");
    agents[1] = { ...lee, hiddenAt: iso(now) };
    host.reconcile();
    agents.splice(1, 1);
    host.reconcile();
    agents.splice(1, 0, lee);
    host.reconcile();
    assert.deepEqual(owners(), ["ada"]);
    assert.deepEqual(host.list(owner).settings.agentIds, ["ada"]);
    assert.deepEqual(failures, []);
    pass("Hiding an agent or a short loss of access keeps follow-ups and settings. A deleted agent removes them");
    host.status(owner, defaultFollowUpPreferences("Australia/Sydney"));
    assert.equal(host.list(owner).settings.timezone, "Australia/Sydney");
    host.status(owner, defaultFollowUpPreferences("Europe/Paris"));
    host.status(owner, defaultFollowUpPreferences("Australia/Sydney"));
    host.status(owner, defaultFollowUpPreferences("Europe/Paris"));
    assert.equal(host.list(owner).settings.timezone, "Australia/Sydney");
    now += 13 * HOUR;
    host.status(owner, defaultFollowUpPreferences("Europe/Paris"));
    assert.equal(host.list(owner).settings.timezone, "Europe/Paris");
    host.status(owner, defaultFollowUpPreferences("Australia/Sydney"));
    assert.equal(host.list(owner).settings.timezone, "Europe/Paris");
    pass("Two devices in different time zones cannot switch the automatic zone more than once in 12 hours");
    say("dup-contract", "I will mail the contract.", "ada");
    for (let round = 0; round < 4 && host.list(owner).items.length < 2; round++) {
      now += MINUTE;
      await runCauseEffect(host.processDue(new Date(now), () => true));
    }
    const [invoice, contract] = ["invoice", "contract"].map((word) =>
      host.list(owner).items.find((item) => item.title.includes(word)),
    );
    assert.ok(invoice && contract);
    let replaced = false;
    reviewResult = (input) => {
      if (!input.open.some((item) => item.id === contract.id)) return undefined;
      replaced = true;
      return {
        items: [
          {
            source: 0,
            evidence: input.sources[0]?.text ?? "",
            title: invoice.title,
            reason: "Same task",
            draft: null,
            due: null,
            dateQuote: "",
            topic: invoice.topic,
            replaces: contract.id,
          },
        ],
        resolved: [],
      };
    };
    now += MINUTE;
    say("dup-update", "I will mail the contract on Monday.", "ada");
    for (let round = 0; round < 4 && !replaced; round++) {
      now += MINUTE;
      await runCauseEffect(host.processDue(new Date(now), () => true));
    }
    reviewResult = () => undefined;
    assert.ok(replaced);
    const merged = host.list(owner).items;
    assert.equal(merged.filter((item) => item.title === invoice.title).length, 1);
    assert.equal(merged.find((item) => item.id === contract.id)?.title, contract.title);
    assert.deepEqual(failures, []);
    pass("A model update that copies another follow-up keeps the original row and adds no duplicate");
    const reset = (settings: Partial<FollowUpSettings> = {}) => {
      now += DAY;
      host.change(owner, { kind: "forget", revision: host.list(owner).revision });
      changeSources({ enabled: true, agentIds: null, ...settings });
    };
    const processAfter = async (ms: number) => {
      now += ms;
      await runCauseEffect(host.processDue(new Date(now), () => true));
    };
    const hideLee = (hidden: boolean) => {
      agents[1] = hidden ? { ...lee, hiddenAt: iso(now) } : lee;
      host.reconcile();
    };
    const parked = new FollowUpStore(parkedDb);
    reset();
    say("hidden-plan", "I will check the gate.", "lee");
    await processAfter(MINUTE);
    say("hidden-waiting", "I will ask for directions.", "lee");
    hideLee(true);
    assert.equal(parked.read(owner)?.parked?.items.length, 1);
    assert.equal(parked.read(owner)?.parked?.pending.length, 1);
    changeSources({ agentIds: ["ada"] });
    hideLee(false);
    assert.equal(host.list(owner).pending, 0);
    assert.deepEqual(owners(), []);
    pass("A change from all agents to one also excludes the plans and pending reviews of a hidden agent");
    reset({ github: true });
    const link = (number: number) => `https://github.com/example/project/pull/${number}`;
    spare = false;
    say("stop-retry", `Check ${link(14)}`, "ada");
    await processAfter(MINUTE);
    assert.equal(host.list(owner).watches.length, 1);
    host.change(owner, { kind: "unwatch", ...watched });
    spare = true;
    await processAfter(MINUTE);
    assert.equal(host.list(owner).pending, 0);
    assert.deepEqual(host.list(owner).watches, []);
    assert.deepEqual(host.list(owner).unwatched, [watched]);
    const stoppedSource = parkedDb.readConversationMessages("ada", "main-ada", ["stop-retry"])[0];
    assert.ok(stoppedSource);
    parkedDb.persistConversationChanges({
      agentId: "ada",
      threadId: "main-ada",
      activeTurnId: null,
      changedMessages: [{ ...stoppedSource, text: `Check ${link(140)}` }],
      eventType: "message.updated",
    });
    assert.deepEqual(host.list(owner).unwatched, []);
    assert.throws(() => host.change(owner, { kind: "watch", ...watched }));
    pass("Retry cannot restart a stopped check. Replacing pull 14 with 140 removes the old option to resume");
    reset({ github: true });
    say("capacity-hidden", `Check ${link(14)}`, "lee");
    await processAfter(MINUTE);
    hideLee(true);
    say("capacity-pulls", [14, 15, 16, 17, 18, 19].map(link).join(" "), "ada");
    await processAfter(MINUTE);
    assert.deepEqual(
      host.list(owner).watches.map(({ number }) => number),
      [15, 16, 17, 18],
    );
    hideLee(false);
    assert.ok(isFollowUpSnapshot(host.list(owner)));
    assert.equal(host.list(owner).watches.length, FOLLOW_UP_LIMITS.watches);
    reset();
    say("capacity-unsent", "I will see the new space.", "lee");
    hideLee(true);
    for (let i = 0; i < FOLLOW_UP_LIMITS.pending; i++) say(`waiting-${i}`, `I will check folder ${i}.`, "ada");
    hideLee(false);
    assert.ok(isFollowUpSnapshot(host.list(owner)));
    assert.equal(host.list(owner).pending, FOLLOW_UP_LIMITS.pending);
    pass("Hidden watches and pending reviews keep their place within the limit when an agent returns");
    reset();
    say("expire-plan", "I will check the timetable.", "lee");
    await processAfter(MINUTE);
    const expiring = host.list(owner).items[0];
    assert.ok(expiring);
    hideLee(true);
    assert.equal(host.nextDueAt(), iso(Date.parse(expiring.updatedAt) + 30 * DAY));
    ownerActive = false;
    const beforeExpiry = requests.length;
    await processAfter(31 * DAY);
    assert.equal(parked.read(owner)?.parked?.items.length ?? 0, 0);
    assert.equal(host.nextDueAt(), null);
    assert.equal(requests.length, beforeExpiry);
    ownerActive = true;
    hideLee(false);
    assert.deepEqual(owners(), []);
    pass("A hidden plan expires on an inactive account without a settings read or a model call");
    now = Date.parse("2028-04-04T05:30:00Z");
    reset({ github: true, alerts: true });
    const checkedPulls: number[] = [];
    checkPull = (number) => {
      checkedPulls.push(number);
      if (number === 15) return Effect.succeed({ kind: "clear" });
      return checkedPulls.length === 3
        ? Effect.fail("unavailable")
        : Effect.succeed({ kind: "failed", sha: "a".repeat(40) });
    };
    const beforeAlert = alerts();
    say("two-checks", `${link(14)} and ${link(15)}`, "ada");
    await processAfter(MINUTE);
    await processAfter(0);
    await processAfter(0);
    assert.deepEqual(checkedPulls, [14, 15]);
    assert.equal(host.list(owner).items.filter((item) => item.source === "github").length, 1);
    assert.equal(alerts(), beforeAlert);
    await processAfter(2 * HOUR);
    await processAfter(0);
    assert.deepEqual(checkedPulls, [14, 15, 14, 15]);
    assert.equal(alerts(), beforeAlert);
    await processAfter(HOUR);
    assert.equal(alerts(), beforeAlert + 1);
    checkPull = undefined;
    assert.deepEqual(failures, []);
    pass("A result for a second pull cannot release a stale notification. A new check of the first pull can");
    const activeSource = parkedDb.readConversationMessages("ada", "main-ada", ["two-checks"])[0];
    assert.ok(activeSource);
    parkedDb.persistConversationChanges({
      agentId: "ada",
      threadId: "main-ada",
      activeTurnId: null,
      changedMessages: [{ ...activeSource, text: `${link(140)} and ${link(15)}` }],
      eventType: "message.updated",
    });
    const afterEdit = host.list(owner);
    assert.deepEqual(
      afterEdit.watches.map(({ number }) => number),
      [15],
    );
    assert.ok(!afterEdit.items.some((item) => item.source === "github"));
    pass("Replacing pull 14 with 140 removes the old check and its failure, but keeps pull 15");
    now = Date.parse("2028-04-06T05:30:00Z");
    reset({ alerts: true, github: false, mailboxId: "sales", mailAgentId: "ada" });
    mail = { kind: "pending", text: "Can you send a quote?" };
    host.arrived([{ ...arrival, at: iso(now), uid: 88 }]);
    await processAfter(MINUTE);
    const reply = host.list(owner).items.find((item) => item.source === "email");
    assert.ok(reply);
    host.change(owner, {
      kind: "edit",
      id: reply.id,
      updatedAt: reply.updatedAt,
      title: reply.title,
      dueAt: iso(now + 5 * HOUR),
    });
    const beforeMail = alerts();
    mailFails = true;
    await processAfter(2 * HOUR);
    assert.equal(alerts(), beforeMail);
    mailFails = false;
    await processAfter(HOUR);
    assert.equal(alerts(), beforeMail + 1);
    assert.deepEqual(failures, []);
    pass("A timed email alert waits until the mailbox confirms that the reply is still due");
    mailFails = true;
    await processAfter(HOUR);
    assert.equal(host.list(owner).issue, "mail");
    const dismissed = host.change(owner, { kind: "item", id: reply.id, action: "dismiss" });
    assert.equal(dismissed.issue, null);
    host.change(owner, { kind: "item", id: reply.id, action: "reopen" });
    mailFails = false;
    mail = { kind: "answered" };
    await processAfter(HOUR);
    assert.equal(host.list(owner).items.find((item) => item.id === reply.id)?.state, "done");
    assert.equal(open(parkedDb).list(owner).issue, null);
    mail = { kind: "pending", text: "Can you send a quote?" };
    pass("A verified answer clears a previous mail failure after restart");
    now = Date.parse("2036-01-07T09:00:00Z");
    reset({ alerts: true, github: false, mailboxId: "sales", mailAgentId: "ada" });
    const waitingForLeo = "I'm waiting for Leo to reply about invoice R-952 by 14:00 today.";
    const startWait = (id: string, draft = "Hi Leo, any news on invoice R-952?", agent = "ada") => {
      reviewResult = () => ({
        items: [
          {
            source: 0,
            topic: "waiting",
            title: "Check invoice R-952",
            reason: "Waiting for Leo.",
            evidence: waitingForLeo,
            due: `${iso(now).slice(0, 10)}T14:00`,
            dateQuote: "14:00 today",
            draft,
            replaces: null,
            wait: { person: "Leo", subject: "R-952", kind: "reply" },
          },
        ],
        resolved: [],
      });
      say(id, waitingForLeo, agent);
    };
    startWait("wait-busy");
    await processAfter(MINUTE);
    const pendingReply = host.list(owner).items[0];
    assert.ok(pendingReply?.dueAt);
    assert.equal(pendingReply.draft, null);
    reviewResult = () => ({ items: [], resolved: [] });
    const beforeQuestion = requests.length;
    say("unrelated", "What is the capital of Italy?", "ada");
    await processAfter(MINUTE);
    assert.equal(requests.length, beforeQuestion);
    say("other-project", "I will prepare invoice R-953.", "ada");
    await processAfter(MINUTE);
    assert.equal(requests.length, beforeQuestion + 1);
    assert.deepEqual(requests.at(-1)?.open, []);
    pass("An unrelated question uses no review. A new invoice keeps the other invoice out of the model request");
    for (let i = 2; i < 16; i++) {
      say(`capacity-${i}`, `I will finish task X-${100 + i}.`, "lee");
      await processAfter(MINUTE);
    }
    assert.equal(requests.length, beforeQuestion + 15);
    assert.equal(host.list(owner).pending, 0);
    const reviewsBeforeReply = requests.length;
    const alertsBeforeReply = alerts();
    spare = false;
    host.change(owner, { kind: "snooze", id: pendingReply.id, until: iso(now + HOUR) });
    messagesByUid.set(101, { kind: "pending", text: "Sam\nStorage\nThere are 6 units left." });
    messagesByUid.set(102, {
      kind: "pending",
      text: "Leo\nRe: R-952\nI will check.",
      sentSubject: "Invoice R-952",
      sentName: "Leo Bell",
      sender: "leo@example.test",
      recipients: ["leo@example.test"],
      receivedAt: iso(now),
    });
    const arrivals = [101, 102].map((uid) => ({ ...arrival, uid, messageId: `${uid}@example.test`, at: iso(now) }));
    host.arrived(arrivals);
    await processAfter(0);
    await processAfter(0);
    assert.equal(host.list(owner).items[0]?.reason, "Leo replied about “R-952”.");
    assert.equal(host.list(owner).items[0]?.draft, null);
    assert.equal(host.list(owner).pending, 1);
    assert.equal(alerts(), alertsBeforeReply);
    host.change(owner, { kind: "item", id: pendingReply.id, action: "unsnooze" });
    await processAfter(0);
    assert.equal(alerts(), alertsBeforeReply + 1);
    host.arrived(arrivals);
    await processAfter(6 * HOUR);
    assert.equal(alerts(), alertsBeforeReply + 1);
    assert.equal(requests.length, reviewsBeforeReply);
    pass("A busy provider and an unrelated email cannot block a verified reply. End snooze delivers one private alert");
    now = Date.parse("2036-01-08T09:00:00Z");
    spare = true;
    reset({ alerts: true, github: false, mailboxId: "sales", mailAgentId: "ada" });
    startWait("wait-disconnect");
    await processAfter(MINUTE);
    assert.ok(parked.read(owner)?.items[0]?.wait);
    host.removeMailbox("sales");
    assert.equal(parked.read(owner)?.items[0]?.wait, undefined);
    assert.equal(host.wantsMail("sales"), false);
    changeSources({ mailboxId: "sales", mailAgentId: "ada" });
    assert.equal(parked.read(owner)?.items[0]?.wait, undefined);
    await processAfter(6 * HOUR);
    assert.equal(host.list(owner).items[0]?.draft, null);
    assert.deepEqual(failures, []);
    pass("Removing email deletes the private reply check. Reconnecting cannot restart it");
    now = Date.parse("2036-01-09T09:00:00Z");
    reset({ alerts: true, github: false, mailboxId: "sales", mailAgentId: "lee" });
    const longDraft = "Hi Leo, please reply to a@b.de. ".padEnd(FOLLOW_UP_LIMITS.draft, "X");
    assert.ok(redact(longDraft).length > FOLLOW_UP_LIMITS.draft);
    startWait("wait-hidden", longDraft, "lee");
    await processAfter(MINUTE);
    assert.equal(parked.read(owner)?.items[0]?.wait?.draft, redact(longDraft).slice(0, FOLLOW_UP_LIMITS.draft));
    hideLee(true);
    assert.equal(host.list(owner).settings.mailboxId, null);
    changeSources({ startHour: 10 });
    hideLee(false);
    assert.equal(host.list(owner).settings.mailboxId, "sales");
    assert.equal(parked.read(owner)?.items[0]?.wait?.mailboxId, "sales");
    await processAfter(6 * HOUR);
    const restoredWait = open(parkedDb).list(owner);
    assert.ok(isFollowUpSnapshot(restoredWait));
    assert.equal(restoredWait.items[0]?.draft, redact(longDraft).slice(0, FOLLOW_UP_LIMITS.draft));
    pass(
      "Changing alert hours while the agent is hidden keeps its reply check. A long redacted draft survives restart",
    );
    reset({ alerts: false, mailboxId: "sales", mailAgentId: "ada" });
    const emptyResult = () => ({ items: [], resolved: [] });
    reviewResult = emptyResult;
    const quietStart = requests.length;
    say("quiet-a", "Here is an interesting color.", "ada");
    await processAfter(MINUTE);
    say("quiet-b", "The sample looks fine.", "ada");
    await processAfter(MINUTE);
    assert.equal(requests.length, quietStart + 2);
    say("quiet-c", "The spare copy is blue.", "ada");
    say("quiet-d", "The other copy is green.", "ada");
    assert.equal(host.nextDueAt(), iso(now + 15 * MINUTE));
    say("quiet-lee", "Notes from the workshop.", "lee");
    await processAfter(MINUTE);
    assert.equal(requests.at(-1)?.agent.id, "lee");
    assert.equal(host.list(owner).pending, 2);
    await processAfter(14 * MINUTE);
    assert.deepEqual(
      requests.at(-1)?.sources.map(({ signal }) => signal.messageId),
      ["quiet-c", "quiet-d"],
    );
    assert.equal(requests.length, quietStart + 4);
    say("quiet-e", "Here is another color.", "ada");
    const delayedAt = iso(now + HOUR);
    assert.equal(open(parkedDb).nextDueAt(), delayedAt);
    host.arrived([{ ...arrival, at: iso(now), uid: 121, messageId: "different-source" }]);
    await processAfter(MINUTE);
    assert.equal(requests.at(-1)?.sources[0]?.signal.mail?.uid, 121);
    assert.equal(host.nextDueAt(), delayedAt);
    pass("Quiet chats group messages across restart. Another agent and the same agent's mailbox keep their own timing");
    const urgentText = "明日の14:00までに見積書を提出する予定です。";
    say("urgent-ada", urgentText, "ada");
    assert.equal(host.nextDueAt(), iso(now + MINUTE));
    reviewResult = () => undefined;
    await processAfter(MINUTE);
    assert.deepEqual(
      requests.at(-1)?.sources.map(({ signal }) => signal.messageId),
      ["quiet-e", "urgent-ada"],
    );
    assert.ok(host.list(owner).items.some((item) => item.evidence === urgentText));
    say("quick-again", "There is a new color.", "ada");
    assert.equal(host.nextDueAt(), iso(now + MINUTE));
    await processAfter(MINUTE);
    pass("A Japanese deadline brings the whole chat forward. A useful review restores the normal delay");
    now += 7 * DAY;
    reset({ alerts: false, mailboxId: null, mailAgentId: null });
    reviewResult = emptyResult;
    say("pace-first", "Another blue sample.", "ada");
    await processAfter(MINUTE);
    say("pace-second", "The chair is blue.", "ada");
    await processAfter(MINUTE);
    say("pace-third", "The cushions are gray.", "ada");
    const beforeManual = requests.length;
    await processAfter(MINUTE);
    assert.equal(requests.length, beforeManual);
    host.change(owner, { kind: "review" });
    await processAfter(0);
    assert.equal(requests.length, beforeManual + 1);
    assert.equal(host.list(owner).pending, 0);
    await processAfter(7 * HOUR);
    assert.equal(requests.length, beforeManual + 1);
    say("pace-later", "The box is gray too.", "ada");
    assert.equal(host.nextDueAt(), iso(now + MINUTE));
    await processAfter(MINUTE);
    pass("Check now skips collection. Idle time makes no requests and restores the normal delay");
    reset({ alerts: false, mailboxId: "sales", mailAgentId: "ada" });
    say("held-chat", "I will call the studio by noon.", "ada");
    say("held-failure", "I will call the bank by noon.", "lee");
    host.arrived([{ ...arrival, at: iso(now), uid: 122, messageId: "held-mail" }]);
    const held = parked.read(owner);
    assert.ok(held);
    const midnight = iso(now + 8 * HOUR);
    const providerRetry = iso(now + HOUR);
    const day = followUpLocalDate(iso(now), held.settings.timezone).slice(0, 10);
    parked.write(
      owner,
      {
        ...held,
        day,
        reviews: 12,
        issue: "budget",
        reviewAt: midnight,
        pending: held.pending.map(({ collectUntil, priority, ...signal }) => ({
          ...signal,
          ...(signal.agentId === "lee"
            ? { retryAt: providerRetry, attempts: 1 }
            : signal.mail
              ? { retryAt: midnight }
              : {}),
        })),
      },
      midnight,
    );
    const upgraded = open(parkedDb);
    assert.equal(upgraded.nextDueAt(), midnight);
    upgraded.resumeLimitedReviews();
    assert.equal(upgraded.nextDueAt(), iso(now));
    const beforeUpgrade = requests.length;
    for (let n = 0; n < 2; n++) await runCauseEffect(upgraded.processDue(new Date(now), () => true));
    assert.equal(requests.length, beforeUpgrade + 2);
    assert.ok(requests.slice(beforeUpgrade).every((input) => input.agent.id === "ada"));
    assert.equal(upgraded.list(owner).issue, null);
    assert.ok(isFollowUpSnapshot(upgraded.list(owner)));
    assert.equal(parked.read(owner)?.reviews, 14);
    assert.equal(upgraded.nextDueAt(), providerRetry);
    upgraded.resumeLimitedReviews();
    assert.equal(upgraded.nextDueAt(), providerRetry);
    await processAfter(HOUR);
    assert.equal(requests.length, beforeUpgrade + 3);
    assert.equal(requests.at(-1)?.agent.id, "lee");
    assert.equal(upgraded.list(owner).pending, 0);
    pass("Upgrading releases the old midnight hold on chat and mail without bypassing a real provider retry");
    reset({ alerts: false, mailboxId: null, mailAgentId: null });
    const beforeBurst = requests.length;
    for (let i = 0; i < 20; i++) {
      const text = i === 9 ? "I cancelled order K-565." : `Order K-565. Version ${i}.`;
      say(`burst-${i}`, text, "lee");
    }
    await processAfter(MINUTE);
    const burst = requests.at(-1)?.sources.map(({ signal }) => signal.messageId);
    assert.ok(burst && burst.length <= 7 && burst.includes("burst-9"));
    assert.equal(burst[0], "burst-0");
    assert.equal(burst.at(-1), "burst-19");
    assert.equal(host.list(owner).pending, 0);
    assert.equal(requests.length, beforeBurst + 1);
    for (let i = 0; i < 17; i++) say(`distinct-${i}`, `I will send order K-${100 + i}.`, "ada");
    await processAfter(MINUTE);
    await processAfter(MINUTE);
    const reviewed = requests
      .slice(beforeBurst + 1)
      .flatMap(({ sources }) => sources.map(({ signal }) => signal.messageId));
    assert.deepEqual(
      reviewed,
      Array.from({ length: 17 }, (_, i) => `distinct-${i}`),
    );
    assert.equal(host.list(owner).pending, 0);
    assert.equal(requests.length, beforeBurst + 3);
    pass(
      "Twenty updates about one order take one review and keep its cancellation. Seventeen separate orders all get checked",
    );
    const changedDeadline = "Correction to order K-566. Delivery is due at 15:00 on Friday.";
    say("original-date", "Order K-566 is due on Monday.", "lee");
    say("correct-date", changedDeadline, "lee");
    for (let i = 0; i < 10; i++) say(`version-${i}`, `Order K-566. Version ${i}.`, "lee");
    await processAfter(MINUTE);
    const corrected = requests.at(-1)?.sources;
    assert.equal(corrected?.[1]?.text, changedDeadline);
    assert.equal(corrected?.at(-1)?.signal.messageId, "version-9");
    assert.equal(host.list(owner).pending, 0);
    pass("A deadline correction between versions of one order reaches the review in sequence");
    now = Date.parse("2036-03-03T09:50:00Z");
    reset({ mailboxId: null, mailAgentId: null });
    host.status(owner, { ...defaultFollowUpPreferences("UTC"), revision: 1, alerts: true, startHour: 8, endHour: 20 });
    reviewResult = () => undefined;
    due = `${iso(now).slice(0, 10)}T11:00`;
    say("morning-quote", promise, "ada");
    await processAfter(MINUTE);
    const reminder = host.list(owner).items[0];
    assert.ok(reminder?.dueAt);
    const alertAt = iso(now + 9 * MINUTE);
    assert.equal(Date.parse(reminder.dueAt) - HOUR, Date.parse(alertAt));
    const beforeReminder = alerts();
    due = null;
    reviewResult = emptyResult;
    say("quiet-note-one", "The sample looks fine.", "ada");
    await processAfter(MINUTE);
    say("quiet-note-two", "The other copy is green.", "ada");
    await processAfter(MINUTE);
    say("quiet-note-three", "The spare copy is blue.", "ada");
    assert.equal(parked.read(owner)?.reviewAt, alertAt);
    await processAfter(Date.parse(alertAt) - now);
    assert.equal(host.list(owner).pending, 0);
    assert.equal(alerts(), beforeReminder + 1);
    pass("A routine chat review finishes in time for a pending reminder after quiet reviews");
    reviewResult = () => undefined;
    now = Date.parse("2036-03-05T09:49:00Z");
    reset({ alerts: true, mailboxId: null, mailAgentId: null });
    for (const id of ["A-100", "B-200", "C-300"]) say(id, `I will send order ${id}.`, "lee");
    await processAfter(MINUTE);
    const pins = host.list(owner).items.map((item) => item.id);
    assert.equal(pins.length, 3);
    for (const id of pins) host.change(owner, { kind: "item", id, action: "pin" });
    due = `${iso(now).slice(0, 10)}T11:00`;
    say("pinned-quote", promise, "ada");
    await processAfter(MINUTE);
    const quoteId = host.list(owner).items.find((item) => item.messageId === "pinned-quote")?.id;
    assert.ok(quoteId);
    assert.ok(!host.list(owner).today.includes(quoteId));
    const beforePrivate = alerts();
    await processAfter(9 * MINUTE);
    assert.equal(alerts(), beforePrivate + 1);
    assert.equal(host.list(owner).today.length, 3);
    assert.ok(host.list(owner).today.includes(quoteId));
    await processAfter(HOUR + MINUTE);
    assert.deepEqual(new Set(host.list(owner).today), new Set(pins));
    pass("Today shows the new private alert with three pins and restores all three pins after one hour");
  } finally {
    parkedDb.close();
  }
  writeFileSync(
    join(output, "report.json"),
    `${JSON.stringify({ passed: true, checks, requests: requests.length, alerts: alerts() }, null, 2)}\n`,
  );
} finally {
  database.close();
}
