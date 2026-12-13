import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { type DecisionRequest, type HostDecisionSettings, isDecisionRequest } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { openCodeGoCredentials } from "../src/backend/opencode-usage";
import { DecisionService } from "../src/main/decision-service";
import { ServerDecisionPreferenceStore } from "../src/main/server-decision-preference-store";

interface Report {
  wroteFirst: boolean;
  skippedRepeat: boolean;
  notifiedRepeat: boolean;
  wroteChange: boolean;
  keptListenerValue: boolean;
  usesCliCredential: boolean;
  prefersSavedKey: boolean;
  dedupesCredentials: boolean;
  retriesAnotherCredential: boolean;
  choiceAnswer: boolean;
  scoreAnswer: boolean;
}

const path = join(mkdtempSync(join(tmpdir(), "openbot-decision-")), "decision.json");
const store = new ServerDecisionPreferenceStore(path);
await runCauseEffect(store.load());

let notifications = 0;
let lastEnabled: boolean | null = null;
store.onChange((settings) => {
  notifications += 1;
  lastEnabled = settings.enabled;
});

const enabled: HostDecisionSettings = {
  version: 1,
  enabled: true,
  provider: "opencode-go",
  model: "jev-1.14",
  threshold: 0.5,
  timeoutMs: 20_000,
  fallback: "fail",
};

const mtimeNs = (): bigint => statSync(path, { bigint: true }).mtimeNs;

await runCauseEffect(store.set(enabled));
const firstMtime = mtimeNs();
const firstNotifications = notifications;

await runCauseEffect(store.set({ ...enabled }));
const report: Report = {
  wroteFirst: firstNotifications === 1,
  skippedRepeat: mtimeNs() === firstMtime,
  notifiedRepeat: notifications !== firstNotifications,
  wroteChange: false,
  keptListenerValue: lastEnabled === true,
  usesCliCredential: false,
  prefersSavedKey: false,
  dedupesCredentials: false,
  retriesAnotherCredential: false,
  choiceAnswer: false,
  scoreAnswer: false,
};

await runCauseEffect(store.set({ ...enabled, threshold: 0.75 }));
report.wroteChange = mtimeNs() !== firstMtime && notifications === 2 && store.get().threshold === 0.75;

const previousAuth = process.env.OPENCODE_AUTH_CONTENT;
process.env.OPENCODE_AUTH_CONTENT = JSON.stringify({ "opencode-go": { type: "api", key: "cli-key" } });
const cliOnly = await runCauseEffect(openCodeGoCredentials(null));
const withSaved = await runCauseEffect(openCodeGoCredentials("saved-key"));
const duplicate = await runCauseEffect(openCodeGoCredentials("cli-key"));
if (previousAuth === undefined) delete process.env.OPENCODE_AUTH_CONTENT;
else process.env.OPENCODE_AUTH_CONTENT = previousAuth;

report.usesCliCredential = cliOnly.length === 1 && cliOnly[0]?.token === "cli-key";
report.prefersSavedKey = withSaved.length === 2 && withSaved[0]?.token === "saved-key";
report.dedupesCredentials = duplicate.length === 1 && duplicate[0]?.token === "cli-key";

const sent: { authorization: string; body: DecisionRequest | null }[] = [];
const choiceService = new DecisionService({
  credentials: () => Effect.succeed([{ token: "cli-key" }, { token: "saved-key" }]),
  fetch: async (_url, init) => {
    const authorization = new Headers(init?.headers).get("authorization") ?? "";
    const parsed = JSON.parse(String(init?.body));
    sent.push({ authorization, body: isDecisionRequest(parsed) ? parsed : null });
    if (authorization === "Bearer cli-key") return new Response("{}", { status: 401 });
    return new Response(
      JSON.stringify({
        model: "jev-1.14",
        answers: {
          condition: { choice: "billing", confidence: 0.93, probabilities: { billing: 0.93, shipping: 0.04 } },
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  },
});
const choice = await runCauseEffect(
  choiceService.ask(
    {
      model: "jev-1.14",
      state: "I was charged twice for the same order.",
      questions: {
        condition: {
          type: "choice",
          instructions: "Pick the intent.",
          criteria: { billing: "A charge", shipping: "Delivery", technical: "A bug" },
        },
      },
    },
    5_000,
  ),
);
report.retriesAnotherCredential = sent.length === 2 && sent[1]?.authorization === "Bearer saved-key";
const sentChoice = sent[1]?.body?.questions.condition;
report.choiceAnswer =
  choice.answers.condition?.choice === "billing" &&
  sentChoice?.type === "choice" &&
  sentChoice.criteria?.billing === "A charge" &&
  Object.keys(sentChoice.criteria).length === 3;

const scoreService = new DecisionService({
  credentials: () => Effect.succeed([{ token: "cli-key" }]),
  fetch: async () =>
    new Response(
      JSON.stringify({
        model: "jev-1.14",
        answers: {
          condition: {
            score: 3,
            legend: { "0": "low", "1": "medium", "2": "high", "3": "critical" },
            confidence: 0.88,
          },
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    ),
});
const score = await runCauseEffect(
  scoreService.ask(
    {
      model: "jev-1.14",
      state: "The build fails on every platform.",
      questions: {
        condition: {
          type: "score",
          instructions: "Rate the severity.",
          criteria: ["low", "medium", "high", "critical"],
        },
      },
    },
    5_000,
  ),
);
report.scoreAnswer = score.answers.condition?.score === 3 && score.answers.condition?.legend?.["3"] === "critical";

assert.equal(report.wroteFirst, true);
assert.equal(report.skippedRepeat, true);
assert.equal(report.notifiedRepeat, false);
assert.equal(report.wroteChange, true);
assert.equal(report.keptListenerValue, true);
assert.equal(report.usesCliCredential, true);
assert.equal(report.prefersSavedKey, true);
assert.equal(report.dedupesCredentials, true);
assert.equal(report.retriesAnotherCredential, true);
assert.equal(report.choiceAnswer, true);
assert.equal(report.scoreAnswer, true);

const out = resolve(import.meta.dirname, "../.openbot-build/decision-models-settings-e2e/report.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);
