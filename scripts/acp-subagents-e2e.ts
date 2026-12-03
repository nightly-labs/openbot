import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ConversationSubagent } from "@openbot/contracts/ipc";
import { AcpAgentClient } from "../src/backend/acp-client";
import {
  type AcpFlavor,
  CLINE_ACP_FLAVOR,
  customAgentFlavor,
  HERMES_ACP_FLAVOR,
  KIMI_ACP_FLAVOR,
} from "../src/backend/acp-flavor";
import { SUBAGENTS_UPDATED_METHOD, subagentsFromNotification } from "../src/backend/agent/subagent-updates";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getRecord, getString, isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-subagents-e2e");
const WAIT_MS = 20_000;
const LATE_REPLY_WAIT_MS = 60_000;
const LATE_REPLY = "SUBAGENT RESULT: 42 files.";

interface Card {
  title: string;
  agentType: string | null;
  prompt: string | null;
  status: ConversationSubagent["status"];
  error: string | null;
  background: boolean;
  steps: string[];
}

interface Report {
  passed: boolean;
  cards: Record<string, Card[]>;
  notifications: Record<string, number>;
  openCodeAskedForChildUpdates: boolean | null;
  lateReplies: Record<string, { heldAfterDelegation: boolean; turns: LateTurn[] }>;
}

interface LateTurn {
  unprompted: boolean;
  deltas: string;
  replies: string[];
  status: string | null;
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-subagents-e2e-"));
const report: Report = {
  passed: false,
  cards: {},
  notifications: {},
  openCodeAskedForChildUpdates: null,
  lateReplies: {},
};
const clients: AgentClient[] = [];

function card(subagent: ConversationSubagent): Card {
  return {
    title: subagent.title,
    agentType: subagent.agentType,
    prompt: subagent.prompt,
    status: subagent.status,
    error: subagent.error,
    background: subagent.background === true,
    steps: subagent.steps.map((step) => `${step.kind}: ${step.text}`),
  };
}

function watch(client: AgentClient, thread: string) {
  const lists: ConversationSubagent[][] = [];
  const waiters = new Set<() => void>();
  client.on("notification", (notification: AppServerNotification) => {
    if (notification.method !== SUBAGENTS_UPDATED_METHOD) return;
    if (getString(notification.params, "threadId") !== thread) return;
    const subagents = subagentsFromNotification(notification.params);
    assert.ok(subagents, "The notification decodes as a subagent list.");
    lists.push(subagents);
    for (const waiter of waiters) waiter();
  });
  const until = (
    label: string,
    find: (subagents: ConversationSubagent[]) => boolean,
  ): Promise<ConversationSubagent[]> =>
    new Promise((found, fail) => {
      const check = () => {
        const list = lists.findLast(find);
        if (!list) return;
        waiters.delete(check);
        clearTimeout(timer);
        found(list);
      };
      const timer = setTimeout(() => {
        waiters.delete(check);
        fail(new Error(`Timed out waiting for ${label}.`));
      }, WAIT_MS);
      waiters.add(check);
      check();
    });
  return { lists, until };
}

function save(name: string, lists: readonly ConversationSubagent[][]): Card[] {
  const cards = (lists.at(-1) ?? []).map(card);
  report.cards[name] = cards;
  report.notifications[name] = lists.length;
  return cards;
}

function watchTurns(client: AgentClient, thread: string) {
  const turns: LateTurn[] = [];
  const waiters = new Set<() => void>();
  client.on("notification", (notification: AppServerNotification) => {
    const params = notification.params;
    if (getString(params, "threadId") !== thread) return;
    if (notification.method === "turn/started")
      turns.push({ unprompted: isRecord(params) && params.unprompted === true, deltas: "", replies: [], status: null });
    const turn = turns.at(-1);
    if (!turn) return;
    const item = getRecord(params, "item");
    if (notification.method === "item/agentMessage/delta") turn.deltas += getString(params, "delta") ?? "";
    if (notification.method === "item/completed" && getString(item, "type") === "agentMessage")
      turn.replies.push(getString(item, "text") ?? "");
    if (notification.method === "turn/completed") turn.status = getString(getRecord(params, "turn"), "status");
    for (const waiter of waiters) waiter();
  });
  const lateTurnEnded = (): Promise<void> =>
    new Promise((ended, fail) => {
      const check = () => {
        if (!turns.some((turn) => turn.unprompted && turn.status !== null)) return;
        waiters.delete(check);
        clearTimeout(timer);
        ended();
      };
      const timer = setTimeout(() => {
        waiters.delete(check);
        fail(new Error("Timed out waiting for the late reply turn to end."));
      }, LATE_REPLY_WAIT_MS);
      waiters.add(check);
      check();
    });
  return { turns, lateTurnEnded };
}

async function lateSent(log: string, turn: number): Promise<void> {
  const until = Date.now() + LATE_REPLY_WAIT_MS;
  while (Date.now() < until) {
    const entries = await readJsonl<{ event: string; turn: number }>(log);
    if (entries.some((entry) => entry.event === "late-sent" && entry.turn === turn)) return;
    await new Promise((next) => setTimeout(next, 50));
  }
  throw new Error(`The fake agent did not send the late updates of turn ${turn}.`);
}

async function lateReplyCase(
  name: string,
  command: string,
  agentName: string,
  flavor: AcpFlavor | null,
  workspace: string,
): Promise<{ heldAfterDelegation: boolean; turns: LateTurn[] }> {
  const log = join(root, name, "fake.jsonl");
  const executable = join(root, name, "bin", command);
  await installFakeAgent(executable, "hermes-late-reply", { FAKE_AGENT_NAME: agentName, FAKE_LOG: log });
  const client = new AcpAgentClient({ executable, version: "1.0.0", source: "managed" }, 10_000, {
    provider: flavor ? "hermes" : "acp",
    flavor: flavor ?? customAgentFlavor(executable),
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in.",
  });
  clients.push(client);
  client.start();
  const thread = await startThread(client, { cwd: workspace, model: "fake/model" });
  const watched = watchTurns(client, thread);
  assert.equal((await runTurn(client, thread, { text: "plain" })).status, "completed");
  await lateSent(log, 1);
  assert.equal((await runTurn(client, thread, { text: "delegate" })).status, "completed");
  const heldAfterDelegation = client.runsBackgroundWork();
  await lateSent(log, 2);
  if (agentName === "hermes-agent") await watched.lateTurnEnded();
  assert.equal((await runTurn(client, thread, { text: "plain" })).status, "completed");
  const result = { heldAfterDelegation, turns: watched.turns.map((turn) => ({ ...turn })) };
  report.lateReplies[name] = result;
  return result;
}

async function fakeCli(name: string, style: string, log: string): Promise<AgentCliInfo> {
  const executable = join(root, name, "bin", name);
  await installFakeAgent(executable, "subagents", { FAKE_STYLE: style, FAKE_LOG: log });
  return { executable, version: "1.0.0", source: "managed" };
}

async function flavoredClient(style: "kimi" | "cline" | "hermes"): Promise<AgentClient> {
  const flavors = { kimi: KIMI_ACP_FLAVOR, cline: CLINE_ACP_FLAVOR, hermes: HERMES_ACP_FLAVOR };
  const cli = await fakeCli(style, style, join(root, `${style}.jsonl`));
  const client = new AcpAgentClient(cli, 10_000, {
    provider: style,
    flavor: flavors[style],
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in.",
  });
  clients.push(client);
  client.start();
  return client;
}

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);

  {
    const log = join(root, "opencode.jsonl");
    const cli = await fakeCli("opencode", "opencode", log);
    const client = requireProviderDriver("opencode").createClient(cli, 10_000, NO_PROVIDER_CREDENTIALS);
    clients.push(client);
    client.start();
    const thread = await startThread(client, { cwd: workspace });
    const work = watch(client, thread);
    assert.equal((await runTurn(client, thread, { text: "work" })).status, "completed");
    const entries = await readJsonl<{ event: string; childUpdates?: boolean }>(log);
    report.openCodeAskedForChildUpdates = entries.find((entry) => entry.event === "initialize")?.childUpdates ?? null;
    assert.equal(report.openCodeAskedForChildUpdates, true, "OpenBot asks OpenCode for child session updates.");
    const cards = save("opencode/work", work.lists);
    assert.deepEqual(cards, [
      {
        title: "Review the parser",
        agentType: "general",
        prompt: "Read parser.ts and list its bugs.",
        status: "completed",
        error: null,
        background: false,
        steps: [
          "read: /work/parser.ts",
          "thinking: The loop skips the last token.",
          "search: TODO",
          "text: Found two bugs.",
        ],
      },
      {
        title: "Run the tests",
        agentType: "general",
        prompt: "Run the unit tests.",
        status: "failed",
        error: "The model is rate limited.",
        background: false,
        steps: [],
      },
    ]);

    const background = watch(client, thread);
    assert.equal((await runTurn(client, thread, { text: "background" })).status, "completed");
    await background.until("the background subagent's end", (list) => list[0]?.status === "completed");
    const ended = save("opencode/background", background.lists);
    assert.deepEqual(ended, [
      {
        title: "Index the repository",
        agentType: "explore",
        prompt: "Index every file.",
        status: "completed",
        error: null,
        background: true,
        steps: ["command: ls -R"],
      },
    ]);
  }

  {
    const client = await flavoredClient("kimi");
    const thread = await startThread(client, { cwd: workspace, model: "fake/model" });
    const work = watch(client, thread);
    assert.equal((await runTurn(client, thread, { text: "work" })).status, "completed");
    assert.deepEqual(save("kimi/work", work.lists), [
      {
        title: "Find the tests",
        agentType: "explore",
        prompt: "List the test files.",
        status: "completed",
        error: null,
        background: false,
        steps: ["text: There are 12 test files."],
      },
      {
        title: "Fix the build",
        agentType: "explore",
        prompt: "Fix it.",
        status: "failed",
        error: "Subagent crashed: context window exceeded.",
        background: false,
        steps: [],
      },
    ]);
  }

  {
    const client = await flavoredClient("cline");
    const thread = await startThread(client, { cwd: workspace, model: "fake/model" });
    const work = watch(client, thread);
    assert.equal((await runTurn(client, thread, { text: "work" })).status, "completed");
    assert.deepEqual(save("cline/work", work.lists), [
      {
        title: "Audit the dependencies",
        agentType: null,
        prompt: "Audit the dependencies.",
        status: "completed",
        error: null,
        background: false,
        steps: ["text: No known vulnerabilities."],
      },
      {
        title: "Update the lockfile",
        agentType: null,
        prompt: "Update the lockfile.",
        status: "failed",
        error: "The subagent hit its iteration limit.",
        background: false,
        steps: [],
      },
    ]);

    const stopped = watch(client, thread);
    const turn = runTurn(client, thread, { text: "stop" });
    await stopped.until("the running subagent", (list) => list[0]?.status === "running");
    await runCauseEffect(client.request("turn/interrupt", { threadId: thread }, (value) => value));
    assert.equal((await turn).status, "interrupted");
    const cards = save("cline/stopped", stopped.lists);
    assert.equal(cards[0]?.status, "stopped", "Stopping the turn stops its foreground subagent.");
  }

  {
    const client = await flavoredClient("hermes");
    const thread = await startThread(client, { cwd: workspace, model: "fake/model" });
    const work = watch(client, thread);
    assert.equal((await runTurn(client, thread, { text: "work" })).status, "completed");
    assert.deepEqual(save("hermes/work", work.lists), [
      {
        title: "Summarize the logs",
        agentType: null,
        prompt: null,
        status: "completed",
        error: null,
        background: false,
        steps: ["text: The logs show three restarts."],
      },
    ]);
  }

  {
    const [builtIn, custom, wrapper, other] = await Promise.all([
      lateReplyCase("late/built-in-hermes", "hermes", "hermes-agent", HERMES_ACP_FLAVOR, workspace),
      lateReplyCase("late/custom-hermes", "hermes", "hermes-agent", null, workspace),
      lateReplyCase("late/hermes-wrapper", "my-agent", "hermes-agent", null, workspace),
      lateReplyCase("late/other-agent", "other-agent", "other-agent", null, workspace),
    ]);
    for (const [name, result] of Object.entries({ builtIn, custom, wrapper })) {
      const late = result.turns.filter((turn) => turn.unprompted);
      assert.equal(late.length, 1, `${name}: the late Hermes reply opens one turn of its own.`);
      assert.equal(late[0]?.status, "completed", `${name}: the late reply turn ends by itself.`);
      assert.equal(late[0]?.replies.join(""), LATE_REPLY, `${name}: the late reply shows once, in full.`);
      assert.equal(late[0]?.deltas, LATE_REPLY, `${name}: the late reply streams while it arrives.`);
      assert.ok(result.heldAfterDelegation, `${name}: the session stays open while the subagent runs.`);
    }
    for (const [name, result] of Object.entries({ builtIn, custom, wrapper, other })) {
      const shown = result.turns.flatMap((turn) => turn.replies).join("\n");
      assert.ok(!shown.includes("STRAY"), `${name}: a late update with no delegated work opens no turn.`);
      const lateText = result.turns.filter((turn) => turn.unprompted).flatMap((turn) => turn.replies);
      assert.ok(!lateText.join("").includes("TRAILING"), `${name}: a trailing update of an ended reply opens no turn.`);
    }
    assert.equal(other.turns.filter((turn) => turn.unprompted).length, 0, "Other ACP agents keep the old behavior.");
    assert.equal(other.heldAfterDelegation, false, "Other ACP agents do not hold the session after the tool.");
  }

  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
