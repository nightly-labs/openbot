import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PlanContinuation } from "../src/backend/agent/plan-continuation";
import { PLAN_UPDATED_METHOD, planFromNotification } from "../src/backend/agent/plan-updates";
import type { AgentClient } from "../src/backend/agent-client";
import { getString } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-update-steps-e2e");

interface Report {
  passed: boolean;
  turnStatus?: string | null;
  plans?: unknown[];
  continuationBefore?: string | null;
  continuationAfter?: string | null;
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-update-steps-e2e-"));
process.env.GEMINI_HOME = join(root, "gemini");
const report: Report = { passed: false };
const clients: AgentClient[] = [];

try {
  const executable = join(root, "bin", "antigravity");
  await installFakeAgent(executable, "antigravity-update-steps");
  const client = requireProviderDriver("antigravity").createClient(
    { executable, version: "1.5.24", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();
  const thread = await startThread(client, { cwd: root });
  const plans: unknown[] = [];
  client.on("notification", (notification) => {
    if (notification.method === PLAN_UPDATED_METHOD && getString(notification.params, "threadId") === thread)
      plans.push(notification.params);
  });
  const turn = await runTurn(client, thread, { text: "Finish the plan.", timeoutMs: 60_000 });
  report.turnStatus = turn.status;
  report.plans = plans;
  assert.equal(turn.status, "completed", "The turn completes.");

  const steps = plans.map((params) => planFromNotification(params)?.steps.map(({ text, status }) => [text, status]));
  assert.deepEqual(
    steps,
    [
      [
        ["Read notes", "completed"],
        ["Write summary", "inProgress"],
        ["Check result", "pending"],
      ],
      [
        ["Read notes", "completed"],
        ["Write summary", "completed"],
        ["Check result", "completed"],
      ],
    ],
    "Each accepted update_steps list becomes the plan; a failed call, a malformed list and another tool send none.",
  );

  const continuation = new PlanContinuation({ limit: 30 });
  const lane = { agentId: "agent", taskId: null, deliveryIds: ["delivery"], earlierPlan: null, worked: true };
  const carriedPlan = planFromNotification({
    plan: [
      { step: "Read notes", status: "completed" },
      { step: "Write summary", status: "inProgress" },
    ],
  });
  const before = continuation.consider({ ...lane, plan: carriedPlan, answer: "I read the notes." });
  report.continuationBefore = before?.kind ?? null;
  assert.equal(before?.kind, "plan", "An open step from the earlier provider starts a plan continuation.");
  const after = continuation.consider({
    ...lane,
    plan: planFromNotification(plans.at(-1)),
    answer: "All steps are done.",
  });
  report.continuationAfter = after?.kind ?? null;
  assert.equal(after, null, "The plan from update_steps with every step closed ends the plan continuation.");

  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
