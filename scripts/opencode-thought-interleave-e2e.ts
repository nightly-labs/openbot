import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { AcpAgentClient } from "../src/backend/acp-client";
import { OPENCODE_ACP_FLAVOR } from "../src/backend/acp-flavor-opencode";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString, isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-thought-interleave-e2e");

interface CompletedItem {
  id: string | null;
  phase: string | null;
  text: string | null;
}

interface Report {
  passed: boolean;
  turns: Record<string, CompletedItem[]>;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-thought-interleave-e2e-"));
const report: Report = { passed: false, turns: {} };
const clients: AgentClient[] = [];

const STALL_MS = 1_000;
const OPEN_THOUGHT = "Planning the escape of each backslash";

function recordItems(client: AgentClient, thread: string): { items: CompletedItem[]; stop: () => void } {
  const items: CompletedItem[] = [];
  const listener = (notification: { method: string; params?: unknown }) => {
    if (notification.method !== "item/completed" || !isRecord(notification.params)) return;
    if (getString(notification.params, "threadId") !== thread || !isRecord(notification.params.item)) return;
    items.push({
      id: getString(notification.params.item, "id"),
      phase: getString(notification.params.item, "phase"),
      text: getString(notification.params.item, "text"),
    });
  };
  client.on("notification", listener);
  return { items, stop: () => client.off("notification", listener) };
}

function textsOf(items: readonly CompletedItem[]) {
  return {
    answers: items.filter((item) => item.phase === "final_answer").map((item) => item.text),
    thoughts: items.filter((item) => item.phase === "commentary").map((item) => item.text),
  };
}

function nextEvent(
  client: AgentClient,
  thread: string,
  matches: (notification: { method: string; params?: unknown }) => boolean,
): Promise<{ method: string; params?: unknown }> {
  return new Promise((found) => {
    const listener = (notification: { method: string; params?: unknown }) => {
      if (!isRecord(notification.params) || getString(notification.params, "threadId") !== thread) return;
      if (!matches(notification)) return;
      client.off("notification", listener);
      found(notification);
    };
    client.on("notification", listener);
  });
}

async function startTurn(client: AgentClient, thread: string, text: string): Promise<void> {
  await runCauseEffect(
    client.request(
      "turn/start",
      { threadId: thread, input: [{ type: "text", text, text_elements: [] }] },
      (value) => value,
    ),
  );
}

const turnEnd = (client: AgentClient, thread: string) =>
  nextEvent(client, thread, (notification) => notification.method === "turn/completed");

const turnStatus = (notification: { params?: unknown }) => getString(getRecord(notification.params, "turn"), "status");

async function turnItems(
  client: AgentClient,
  thread: string,
  text: string,
  expectedError: string | null = null,
): Promise<CompletedItem[]> {
  const items: CompletedItem[] = [];
  const listener = (notification: { method: string; params?: unknown }) => {
    if (notification.method !== "item/completed" || !isRecord(notification.params)) return;
    if (getString(notification.params, "threadId") !== thread || !isRecord(notification.params.item)) return;
    items.push({
      id: getString(notification.params.item, "id"),
      phase: getString(notification.params.item, "phase"),
      text: getString(notification.params.item, "text"),
    });
  };
  client.on("notification", listener);
  try {
    const turn = await runTurn(client, thread, { text });
    assert.equal(turn.error, expectedError, `${text}: the turn error`);
  } finally {
    client.off("notification", listener);
  }
  return items;
}

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const executable = join(root, "opencode", "bin", "opencode");
  await installFakeAgent(executable, "opencode-thought-interleave");
  const cli: AgentCliInfo = { executable, version: "2.1.4", source: "managed" };
  const client = requireProviderDriver("opencode").createClient(cli, 10_000, NO_PROVIDER_CREDENTIALS);
  clients.push(client);
  client.start();
  const thread = await startThread(client, { cwd: workspace });

  const interleaved = await turnItems(client, thread, "interleave");
  report.turns.interleave = interleaved;
  assert.deepEqual(
    interleaved.filter((item) => item.phase === "final_answer").map((item) => item.text),
    ["Baca gambar. Gambar: tabel Rencana (prototype)."],
    "The answer is one item with whole words.",
  );
  assert.ok(
    interleaved.filter((item) => item.phase === "commentary").every((item) => /^(?:hmm)+$/u.test(item.text ?? "")),
    "Only the thoughts are commentary.",
  );

  const harness = await turnItems(client, thread, "harness");
  report.turns.harness = harness;
  assert.deepEqual(
    harness.filter((item) => item.phase === "final_answer").map((item) => item.text),
    ["Full answer."],
    "The retried answer replaces the partial answer.",
  );
  const answers = async (prompt: string, expectedError: string | null = null) => {
    const items = await turnItems(client, thread, prompt, expectedError);
    report.turns[prompt] = items;
    return textsOf(items);
  };
  assert.deepEqual(
    await answers("tagged"),
    { answers: ["Clean answer."], thoughts: ["Plan the reply."] },
    "A leading thinking block split across chunks moves into the thoughts.",
  );
  assert.deepEqual(
    await answers("messages"),
    { answers: ["First part.\n\nSecond part."], thoughts: ["First plan.", "Second plan."] },
    "Each message moves its own leading thinking block.",
  );
  assert.deepEqual(
    await answers("parts"),
    { answers: ["Done."], thoughts: ["**Step one**\n\n**Step two**\n\n**Step three**"] },
    "Each reasoning part starts a new paragraph of the same thought.",
  );
  assert.deepEqual(
    await answers("unclosed", sourceText("error.provider.opencodeReasoningWithoutAnswer")),
    { answers: [], thoughts: ["Never closed."] },
    "An unclosed thinking block stays a thought, and the turn says that the model wrote no answer.",
  );
  assert.deepEqual(
    await answers("cut message"),
    { answers: ["Answer after the cut."], thoughts: ["Cut plan"] },
    "A thinking block that a new message cuts off stays a thought.",
  );

  const stopped = recordItems(client, thread);
  const liveThought = nextEvent(
    client,
    thread,
    (notification) =>
      notification.method === "item/agentMessage/delta" &&
      /:thought(?::\d+)?$/u.test(getString(notification.params, "itemId") ?? "") &&
      (getString(notification.params, "delta") ?? "").includes("Planning"),
  );
  const stoppedEnd = turnEnd(client, thread);
  await startTurn(client, thread, "stopped");
  await liveThought;
  await runCauseEffect(client.request("turn/interrupt", { threadId: thread }, (value) => value));
  const stoppedStatus = turnStatus(await stoppedEnd);
  stopped.stop();
  report.turns.stopped = stopped.items;
  assert.equal(stoppedStatus, "interrupted", "The stopped turn ends as interrupted.");
  assert.deepEqual(
    textsOf(stopped.items),
    { answers: [], thoughts: [OPEN_THOUGHT] },
    "An open thinking block streams live as a thought and stays a thought after a stop.",
  );
  assert.deepEqual(
    await answers("mention"),
    { answers: ["Use the <think> tag like this. <thinker> stays."], thoughts: [] },
    "A tag inside the answer stays in the answer.",
  );
  const toolFirst = await answers("tool first");
  assert.deepEqual(toolFirst.answers, ["Answer after the tool."], "A thinking block after a tool step moves too.");
  assert.ok(toolFirst.thoughts.includes("The file is read."), "The thinking after a tool step is a thought.");
  const retried = await answers("retried");
  assert.deepEqual(retried.answers, ["Full answer."], "A retried attempt drops the cut thinking block.");
  assert.ok(
    retried.thoughts.every((text) => !text?.includes("<think>") && !text?.includes("Partial")),
    "The cut thinking block of a retried attempt shows nowhere.",
  );
  const shownItems = async (prompt: string) => {
    const items = await turnItems(client, thread, prompt);
    report.turns[prompt] = items;
    const shown = new Map<string | null, CompletedItem>();
    for (const item of items) shown.set(item.id, item);
    return [...shown.values()].map((item) => ({ phase: item.phase, text: item.text }));
  };
  assert.deepEqual(
    await shownItems("reconnected"),
    [
      { phase: "commentary", text: "The model stopped before it finished. OpenCode tried again." },
      { phase: "final_answer", text: "Yes, I work normally." },
    ],
    "The note replaces the text of the retried attempt, so the answer shows once.",
  );
  assert.deepEqual(
    await shownItems("dropped"),
    [
      { phase: "commentary", text: "I will check the logs." },
      { phase: "commentary", text: "The model stopped before it finished. OpenCode tried again." },
    ],
    "A retry that writes no text keeps the cut text and adds the note.",
  );
  const broken = await answers("broken");
  assert.deepEqual(broken.answers, ["Full answer."], "The retried answer has no reasoning in it.");
  assert.ok(
    broken.thoughts.every((text) => !text?.includes("<think>")),
    "A thinking block that a stream error cut off shows no tags.",
  );

  const stallExecutable = join(root, "opencode-stall", "bin", "opencode");
  await installFakeAgent(stallExecutable, "opencode-thought-interleave");
  const stallClient = new AcpAgentClient({ executable: stallExecutable, version: "2.1.4", source: "managed" }, 10_000, {
    provider: "opencode",
    flavor: OPENCODE_ACP_FLAVOR,
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in to the fake agent.",
    turnStallMs: STALL_MS,
  });
  clients.push(stallClient);
  stallClient.start();
  const stallThread = await startThread(stallClient, { cwd: workspace });
  const stalled = recordItems(stallClient, stallThread);
  const stalledEnd = turnEnd(stallClient, stallThread);
  await startTurn(stallClient, stallThread, "stalled");
  const stalledStatus = turnStatus(await stalledEnd);
  stalled.stop();
  report.turns.stalled = stalled.items;
  assert.equal(stalledStatus, "failed", "OpenBot ends the stalled turn.");
  assert.deepEqual(
    textsOf(stalled.items),
    { answers: [], thoughts: [OPEN_THOUGHT] },
    "An open thinking block stays a thought after a stall.",
  );
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`PASS opencode-thought-interleave-e2e: ${join(OUT, "report.json")}\n`);
