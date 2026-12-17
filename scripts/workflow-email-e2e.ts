import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { WorkflowGraph, WorkflowNode, WorkflowRunDetail } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { EXTERNAL_EVENT_START } from "../src/backend/webhook-trigger";
import {
  type WorkflowEmailArrival,
  type WorkflowEmailMail,
  type WorkflowEmailSend,
  workflowEmailAddresses,
} from "../src/backend/workflows/email-matching";
import { WorkflowGitHubStore } from "../src/backend/workflows/workflow-github-store";
import { WorkflowRunStore } from "../src/backend/workflows/workflow-run-store";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";
import { workflowScheduleDueAt } from "../src/backend/workflows/workflow-triggers";
import { createWorkflows, type WorkflowEmailFailure, type WorkflowsHandle } from "../src/backend/workflows/workflows";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-email-e2e");
const MAILBOX = "mailbox-support-e2e";
const OTHER_MAILBOX = "mailbox-billing-e2e";
const WAIT_MS = 5_000;
const ANSWER_TEXT = "Your order ships today.";

interface Report {
  checks: string[];
  sends: { accountId: string; reply: boolean; to: string[]; subject: string; draft: boolean }[];
  passed: boolean;
  failure?: string;
}

const report: Report = { checks: [], sends: [], passed: false };
const sends: { accountId: string; send: WorkflowEmailSend }[] = [];
const check = (name: string, ok: boolean, detail?: unknown) => {
  assert.ok(ok, `${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  report.checks.push(name);
};

let answer: "posted" | "hang" | WorkflowEmailFailure = "posted";

const node = (id: string, kind: WorkflowNode["kind"], fields: WorkflowNode["fields"], x: number): WorkflowNode => ({
  id,
  kind,
  at: { x, y: 0 },
  fields,
});
const graphOf = (trigger: WorkflowNode): WorkflowGraph => ({
  nodes: [
    trigger,
    node("answer", "llm", { text: "Answer the email." }, 300),
    node("reply", "output", { target: "email", connectionId: "trigger", action: "reply", mode: "send" }, 600),
    node(
      "brief",
      "output",
      {
        target: "email",
        connectionId: MAILBOX,
        action: "send",
        to: "team@example.com, Boss <boss@example.com>, {{from}}",
        title: "Order: {{subject}}",
        message: "{{from_name}} asked: {{text}}",
        mode: "draft",
      },
      600,
    ),
    node("raw", "output", { target: "email", connectionId: "trigger", action: "reply", mode: "send" }, 300),
    node("nobody", "output", { target: "email", connectionId: MAILBOX, action: "send", title: "Hi" }, 600),
  ],
  edges: [
    { id: "to-answer", from: trigger.id, to: "answer", type: "text" },
    { id: "to-reply", from: "answer", to: "reply", type: "text" },
    { id: "to-brief", from: trigger.id, to: "brief", type: "text" },
    { id: "to-raw", from: trigger.id, to: "raw", type: "text" },
    { id: "to-nobody", from: "answer", to: "nobody", type: "text" },
  ],
  strokes: [],
});
const emailTrigger = node(
  "trigger",
  "trigger",
  { trigger: "email", connectionId: MAILBOX, folder: "INBOX", from: "@example.com", text: "order", files: "any" },
  0,
);
const webhookTrigger = node("trigger", "trigger", { trigger: "webhook" }, 0);

let nextUid = 100;
const arrivalOf = (
  subject: string,
  options: {
    accountId?: string;
    folderPath?: string;
    from?: string;
    replyTo?: string;
    messageId?: string | null;
    automatic?: WorkflowEmailArrival["automatic"];
  } = {},
): [WorkflowEmailArrival, WorkflowEmailMail] => {
  nextUid += 1;
  const folderPath = options.folderPath ?? "INBOX";
  return [
    {
      accountId: options.accountId ?? MAILBOX,
      folderPath,
      uid: nextUid,
      messageId: options.messageId === undefined ? `<m-${nextUid}@example.com>` : options.messageId,
      from: { name: "Ada", address: options.from ?? "ada@example.com" },
      replyTo: options.replyTo ?? null,
      subject,
      at: new Date().toISOString(),
      files: false,
      automatic: options.automatic ?? null,
    },
    { ref: { folderPath, uid: nextUid }, text: `Hello, where is my ${subject}?`, truncated: false },
  ];
};

const directory = await mkdtemp(join(tmpdir(), "openbot-workflow-email-"));
const database = new OpenBotDatabase(directory);
let service: WorkflowsHandle | null = null;

async function open() {
  await Effect.runPromise(database.initialize());
  service = await Effect.runPromise(
    createWorkflows({
      store: new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") }),
      runs: new WorkflowRunStore({ database }),
      github: new WorkflowGitHubStore({ database }),
      githubApp: () => null,
      delivery: () => null,
      turnAnswer: () => null,
      sendHandoff: () => Effect.fail({ cause: new Error("No agent step runs in this test.") }),
      stopDelivery: () => Effect.void,
      generateText: () => Effect.succeed(ANSWER_TEXT),
      notify: () => {},
      connectionOn: () => false,
      post: () => Effect.succeed({ failure: "refused" as const }),
      emailSend: (accountId, send) =>
        Effect.suspend(() => {
          sends.push({ accountId, send });
          report.sends.push({
            accountId,
            reply: send.reply !== null,
            to: send.to,
            subject: send.subject,
            draft: send.draft,
          });
          if (answer === "hang") return Effect.never;
          return Effect.succeed(answer === "posted" ? { posted: true as const } : { failure: answer });
        }),
      changed: () => {},
      rearm: () => {},
      timezone: () => "UTC",
    }),
  );
  return service;
}

async function close() {
  if (service) await Effect.runPromise(service.close());
  service = null;
  database.close();
}

async function workflowWith(workflows: WorkflowsHandle, title: string, graph: WorkflowGraph) {
  const created = await runCauseEffect(workflows.create({ title }));
  const saved = await runCauseEffect(
    workflows.saveGraph({ workflowId: created.summary.id, baseRevision: created.revision, graph }),
  );
  assert.ok(saved.ok);
  return created.summary.id;
}

async function newestRun(
  workflows: WorkflowsHandle,
  workflowId: string,
  until: (run: WorkflowRunDetail) => boolean,
): Promise<WorkflowRunDetail> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const newest = (await runCauseEffect(workflows.runs({ workflowId, limit: 1 }))).runs[0];
    if (newest && until(newest)) return newest;
    if (Date.now() > deadline) throw new Error(`The run did not reach the state: ${JSON.stringify(newest?.run)}`);
    await new Promise((done) => setImmediate(done));
  }
}
const ended = (detail: WorkflowRunDetail) => detail.run.status !== "running" && detail.run.status !== "stopping";
const stepOf = (detail: WorkflowRunDetail, nodeId: string) => detail.steps.find((step) => step.nodeId === nodeId);
const receive = (workflows: WorkflowsHandle, [arrival, mail]: [WorkflowEmailArrival, WorkflowEmailMail]) =>
  runCauseEffect(workflows.receiveEmail(arrival, mail));

try {
  const workflows = await open();
  const support = await workflowWith(workflows, "Support", graphOf(emailTrigger));

  check(
    "the host watches only the mailboxes that a trigger names",
    workflows.wantsEmail(MAILBOX) && !workflows.wantsEmail(OTHER_MAILBOX),
  );
  const misses = {
    mailbox: arrivalOf("order 1", { accountId: OTHER_MAILBOX }),
    folder: arrivalOf("order 1", { folderPath: "Archive" }),
    sender: arrivalOf("order 1", { from: "eve@other.test" }),
    subject: arrivalOf("invoice 1"),
  };
  for (const [name, miss] of Object.entries(misses)) {
    check(`an email in another ${name} matches no trigger`, !workflows.matchesEmail(miss[0]));
    check(`an email in another ${name} starts no run`, (await receive(workflows, miss)) === "none");
  }

  const first = arrivalOf("Order 42");
  check("a matching email matches a trigger", workflows.matchesEmail(first[0]));
  check("a matching email starts a run", (await receive(workflows, first)) === "started");
  const firstRun = await newestRun(workflows, support, ended);
  check("the run's source is email", firstRun.run.source === "email", firstRun.run);

  const reply = sends.find(({ send }) => send.reply !== null);
  check(
    "the reply answers the email in its own mailbox, to its sender, with its subject",
    reply?.accountId === MAILBOX &&
      reply.send.reply?.ref.folderPath === "INBOX" &&
      reply.send.reply.ref.uid === first[1].ref.uid &&
      reply.send.to.join() === "ada@example.com" &&
      reply.send.subject === "Order 42" &&
      reply.send.text === ANSWER_TEXT &&
      !reply.send.draft,
    reply,
  );
  const brief = sends.find(({ send }) => send.reply === null);
  check(
    "a new email goes to each address in To, also a filled {{from}}, with the filled subject and message, as a draft",
    brief?.accountId === MAILBOX &&
      brief.send.to.join() === "team@example.com,boss@example.com,ada@example.com" &&
      brief.send.subject === "Order: Order 42" &&
      brief.send.text === "Ada asked: Hello, where is my Order 42?" &&
      brief.send.draft,
    brief,
  );
  check(
    "a reply with only the trigger's event fails",
    stepOf(firstRun, "raw")?.error === sourceText("error.workflow.githubEventText"),
    stepOf(firstRun, "raw"),
  );
  check(
    "a new email with no address in To fails",
    stepOf(firstRun, "nobody")?.error === sourceText("error.workflow.emailNoRecipient"),
    stepOf(firstRun, "nobody"),
  );
  check(
    "no email carries the trigger's raw event",
    sends.every(({ send }) => !send.text.includes(EXTERNAL_EVENT_START)),
  );
  check("a run sends each email once", sends.length === 2, report.sends);

  answer = "hang";
  const repeated = arrivalOf("order 43");
  check("a second email starts a run", (await receive(workflows, repeated)) === "started");
  await newestRun(workflows, support, (detail) => detail.run.id !== firstRun.run.id);
  check(
    "the same email again, while its run is open, is not skipped",
    (await receive(workflows, repeated)) === "started",
  );
  check(
    "another email, while the run is open, is skipped",
    (await receive(workflows, arrivalOf("order 44"))) === "skipped",
  );
  check(
    "the repeated email made no second run",
    (await runCauseEffect(workflows.runs({ workflowId: support, limit: 10 }))).runs.length === 2,
  );
  const pending = (await runCauseEffect(workflows.runs({ workflowId: support, limit: 1 }))).runs[0];
  assert.ok(pending);
  await runCauseEffect(workflows.stopRun(pending.run.id));
  await newestRun(workflows, support, ended);

  const failures: [WorkflowEmailFailure, string][] = [
    ["email-off", sourceText("error.workflow.emailDisabled")],
    ["gone", sourceText("error.workflow.emailMailboxGone")],
    ["not-running", sourceText("error.workflow.emailOff")],
    ["refused", sourceText("error.workflow.emailRefused")],
    ["unknown", sourceText("error.workflow.emailUncertain")],
  ];
  for (const [failure, message] of failures) {
    answer = failure;
    const before = (await runCauseEffect(workflows.runs({ workflowId: support, limit: 1 }))).runs[0]?.run.id;
    check(
      `an email for the "${failure}" case starts a run`,
      (await receive(workflows, arrivalOf("order 50"))) === "started",
    );
    const failed = await newestRun(workflows, support, (detail) => detail.run.id !== before && ended(detail));
    check(
      `a "${failure}" send fails the step with its own message`,
      stepOf(failed, "reply")?.error === message && stepOf(failed, "brief")?.error === message,
      failed.steps,
    );
  }
  answer = "posted";

  const hook = await workflowWith(workflows, "Hook", graphOf(webhookTrigger));
  const now = new Date().toISOString();
  const received = await runCauseEffect(
    workflows.receiveWebhook({
      workflowId: hook,
      nodeId: "trigger",
      event: {
        deliveryId: "delivery-1",
        eventType: "email.new",
        data: { accountId: MAILBOX, folderPath: "INBOX", uid: first[1].ref.uid, from: "ada@example.com" },
        occurredAt: now,
        receivedAt: now,
      },
    }),
  );
  check("the webhook starts a run", received.kind === "started");
  const hookRun = await newestRun(workflows, hook, ended);
  check(
    "a webhook event shaped as an email cannot reply",
    stepOf(hookRun, "reply")?.error === sourceText("error.workflow.emailNoMessage") &&
      stepOf(hookRun, "brief")?.status === "done",
    hookRun.steps,
  );

  const formBefore = (await runCauseEffect(workflows.runs({ workflowId: support, limit: 1 }))).runs[0]?.run.id;
  const form = arrivalOf("order 70", { from: "contact@example.com", replyTo: "visitor@visitor.test" });
  check("a contact form email starts a run", (await receive(workflows, form)) === "started");
  await newestRun(workflows, support, (detail) => detail.run.id !== formBefore && ended(detail));
  const formReply = sends.find(({ send }) => send.reply?.ref.uid === form[1].ref.uid);
  check(
    "the reply to an email with a Reply-To address goes to that address, not to the sender",
    formReply?.send.to.join() === "visitor@visitor.test",
    formReply,
  );

  const automatic = arrivalOf("order 60", { automatic: "auto-generated" });
  check(
    "an automatic email does not start a workflow that sends email",
    !workflows.matchesEmail(automatic[0]) && (await receive(workflows, automatic)) === "none",
  );
  const notes = await workflowWith(workflows, "Notes", {
    nodes: [{ ...emailTrigger, fields: { ...emailTrigger.fields, text: "alert" } }],
    edges: [],
    strokes: [],
  });
  const alert = arrivalOf("alert 1", { automatic: "auto-generated" });
  check(
    "an automatic email starts a workflow that sends no email",
    workflows.matchesEmail(alert[0]) && (await receive(workflows, alert)) === "started",
  );
  check(
    "the automatic email run is in that workflow",
    (await newestRun(workflows, notes, ended)).run.source === "email",
  );
  check(
    "an address list keeps only addresses and domains",
    JSON.stringify(workflowEmailAddresses("Jane Smith jane@corp.com; Boss <boss@example.com>, @team.test")) ===
      JSON.stringify(["jane@corp.com", "boss@example.com", "@team.test"]),
  );

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  await close().catch(() => {});
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "FAILED"}: ${report.checks.length} checks; ${OUT}/report.json\n`);
  if (report.failure) process.stderr.write(`${report.failure}\n`);
}
