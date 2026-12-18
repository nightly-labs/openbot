import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { getString, isRecord } from "../src/backend/protocol";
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
  shortReplies: Record<string, { status: string | null; error: string | null; reply: string }>;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-thought-interleave-e2e-"));
const report: Report = { passed: false, turns: {}, shortReplies: {} };
const clients: AgentClient[] = [];

async function turnItems(client: AgentClient, thread: string, text: string): Promise<CompletedItem[]> {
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
    assert.equal(turn.error, null, `${text}: the turn failed`);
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
  const answers = async (prompt: string) => {
    const items = await turnItems(client, thread, prompt);
    report.turns[prompt] = items;
    return {
      answers: items.filter((item) => item.phase === "final_answer").map((item) => item.text),
      thoughts: items.filter((item) => item.phase === "commentary").map((item) => item.text),
    };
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
    await answers("unclosed"),
    { answers: ["<think>Never closed."], thoughts: [] },
    "An unclosed thinking block stays in the answer.",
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
  for (const [mode, text, failed] of [
    ["reasoned", ".", true],
    ["reasoned", ".....", true],
    ["usage", "…", true],
    ["reasoned", "......", false],
    ["reasoned", "...Done", false],
    ["reasoned", "OK", false],
    ["reasoned", "42", false],
    ["reasoned", "[]", false],
    ["reasoned", "{}", false],
    ["reasoned", "是", false],
    ["reasoned", "✅", false],
    ["plain", ".", false],
    ["tool", ".", false],
    ["plan", ".", false],
    ["optional", ".", false],
  ] as const) {
    const prompt = `short-reply ${mode} ${text}`;
    const turn = await runTurn(client, thread, { text: prompt, answerOptional: mode === "optional" });
    report.shortReplies[prompt] = turn;
    assert.equal(turn.status, failed ? "failed" : "completed", prompt);
    assert.equal(turn.error, failed ? sourceText("error.provider.opencodeReasoningWithoutAnswer") : null, prompt);
    assert.equal(turn.reply, (mode === "plain" || mode === "usage" ? "" : "Thinking.") + (failed ? "" : text), prompt);
  }
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`PASS opencode-thought-interleave-e2e: ${join(OUT, "report.json")}\n`);
