import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type ConversationMessage, routineRunConversationEventItemType } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { Schema } from "effect";
import type { Page } from "playwright-core";
import { developmentInstanceIdForWorktree, developmentUserDataName } from "../src/main/development-profile";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";
import { resolveDevelopmentAppDataRoot } from "./development-state-paths";

const NAME = "chat-routine-run-rest-e2e";
const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build", NAME);
const SEED_FILE = join(OUT, "seed.json");
const WAIT_MS = 60_000;
const RUNS = 150;
const ROUTINE_ID = "e2e-rest-routine";
const ROUTINE_NAME = "E2E rest routine";
const REPLIES = 6;
const REPLY_LINES = 24;

const SeedSchema = Schema.Struct({ agentId: Schema.String, agentName: Schema.String, messages: Schema.Number });
type Seed = typeof SeedSchema.Type;
const decodeSeed = Schema.decodeUnknownSync(Schema.fromJsonString(SeedSchema));

interface Frame {
  t: number;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  rows: number;
  loadingOlder: boolean;
}

interface Check {
  name: string;
  passed: boolean;
  detail: unknown;
}

function argument(name: string): string | undefined {
  return process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3);
}

function hostProfile(): string {
  return (
    argument("profile") ??
    join(resolveDevelopmentAppDataRoot(), developmentUserDataName("app", developmentInstanceIdForWorktree(ROOT)))
  );
}

function replyMessage(index: number, createdAt: number, start: number): ConversationMessage {
  return {
    id: `${ROUTINE_ID}-${start}-reply-${index}`,
    author: "assistant",
    source: "assistant",
    text: Array.from({ length: REPLY_LINES }, (_, line) => `${line + 1}. Report ${index + 1} line ${line + 1}`).join(
      "\n",
    ),
    createdAt: new Date(createdAt).toISOString(),
    status: "completed",
  };
}

function runMessage(
  status: "running" | "succeeded",
  run: number,
  createdAt: number,
  start: number,
): ConversationMessage {
  return {
    id: `${ROUTINE_ID}-${start}-${run}-${status}`,
    author: "system",
    source: "system",
    text: ROUTINE_NAME,
    itemType: routineRunConversationEventItemType(status, ROUTINE_ID, `${ROUTINE_ID}-${start}-${run}`),
    createdAt: new Date(createdAt).toISOString(),
    status: "completed",
  };
}

async function seed(): Promise<void> {
  const profile = hostProfile();
  assert.ok(existsSync(profile), `No host profile at ${profile}. Start the dev stack one time, then stop it.`);
  const { isDevelopmentProfileActive } = await import("./seed-dev-state");
  assert.equal(await isDevelopmentProfileActive(profile), false, "Stop the dev stack first: bun run dev:stop");
  const { OpenBotDatabase } = await import("../src/backend/openbot-database");
  const { runCauseEffect } = await import("../src/backend/effect-boundary");
  const database = new OpenBotDatabase(profile);
  await runCauseEffect(database.initialize());
  try {
    const wanted = argument("agent");
    const agents = database.listAgents();
    const agent = wanted ? agents.find((candidate) => candidate.name === wanted) : agents[0];
    assert.ok(agent, wanted ? `The host has no agent named ${wanted}.` : "The host has no agent.");
    const threadId = agent.threadId;
    assert.ok(threadId, "The agent has no chat thread.");
    const start = Date.now();
    const first = start - RUNS * 20_000;
    for (let index = 0; index < REPLIES; index += 1) {
      database.appendConversationMessage({
        agentId: agent.id,
        threadId,
        activeTurnId: null,
        message: replyMessage(index, first - (REPLIES - index) * 1_000, start),
        eventType: "dev-seed.chat-routine-run-rest-e2e",
      });
    }
    for (let run = 0; run < RUNS; run += 1) {
      for (const [offset, status] of [
        [0, "running"],
        [10_000, "succeeded"],
      ] as const) {
        database.appendConversationMessage({
          agentId: agent.id,
          threadId,
          activeTurnId: null,
          message: runMessage(status, run, first + run * 20_000 + offset, start),
          eventType: "dev-seed.chat-routine-run-rest-e2e",
        });
      }
    }
    mkdirSync(OUT, { recursive: true });
    const result: Seed = { agentId: agent.id, agentName: agent.name, messages: REPLIES + RUNS * 2 };
    writeFileSync(SEED_FILE, `${JSON.stringify(result, null, 2)}\n`);
    process.stdout.write(`Seeded ${REPLIES} replies and ${RUNS} routine runs for ${agent.name} in ${profile}.\n`);
  } finally {
    database.close();
  }
}

const RECORDER = `(() => {
  const frames = [];
  window.__restFrames = frames;
  const start = performance.now();
  let last = "";
  const sample = () => {
    const element = document.querySelector(".conversation-scroll");
    if (!element) return;
    const frame = {
      t: Math.round(performance.now() - start),
      scrollTop: Math.round(element.scrollTop),
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      rows: element.querySelectorAll(".virtual-chat-row").length,
      loadingOlder: document.querySelector(".conversation-history-status") !== null,
    };
    const key = JSON.stringify({ ...frame, t: 0 });
    if (key !== last) frames.push(frame);
    last = key;
  };
  const observer = new MutationObserver(sample);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
  document.addEventListener("scroll", sample, true);
  window.__restStop = () => {
    observer.disconnect();
    document.removeEventListener("scroll", sample, true);
  };
})()`;

async function openChat(page: Page, name: string): Promise<void> {
  const prefix = `${name},`;
  await page.waitForFunction(
    (label) =>
      [...document.querySelectorAll("button")].some((button) =>
        (button.getAttribute("aria-label") ?? "").startsWith(label),
      ),
    prefix,
    { polling: 100, timeout: WAIT_MS },
  );
  await page.evaluate((label) => {
    const button = [...document.querySelectorAll("button")].find((candidate) =>
      (candidate.getAttribute("aria-label") ?? "").startsWith(label),
    );
    if (!(button instanceof HTMLElement)) throw new Error(`No chat ${label}`);
    button.click();
  }, prefix);
}

function atBottom(frame: Frame): boolean {
  return frame.scrollHeight - frame.clientHeight - frame.scrollTop <= 2;
}

function shrinks(frames: readonly Frame[]): Frame[] {
  return frames.filter((frame, index) => {
    const previous = frames[index - 1];
    return previous !== undefined && previous.scrollHeight - frame.scrollHeight > frame.clientHeight / 2;
  });
}

function olderLoads(frames: readonly Frame[]): number {
  return frames.filter((frame, index) => frame.loadingOlder && !frames[index - 1]?.loadingOlder).length;
}

async function run(): Promise<void> {
  assert.ok(existsSync(SEED_FILE), `Seed first: bun scripts/${NAME}.ts --seed`);
  const seedData = decodeSeed(readFileSync(SEED_FILE, "utf8"));
  const service = argument("service") === "app" ? "app" : "test-client";
  const seconds = Number(argument("seconds") ?? "12");
  assert.ok(Number.isFinite(seconds) && seconds > 0, "--seconds takes a number of seconds.");
  const instances = readDevInstanceRecords().filter(
    (record) => record.service === service && resolve(record.projectRoot) === ROOT,
  );
  assert.equal(instances.length, 1, `Start one dev ${service} for this worktree first.`);
  const instance = instances[0];
  assert.ok(instance);
  assertMutationAllowed({
    command: `${NAME} reloads the ${service} window and opens a chat`,
    allowMutations: process.argv.includes("--allow-mutations"),
    instanceNamed: true,
    target: instance.instanceId,
  });
  const session = await connectToDevApp(instance.remoteDebuggingPort, createOpenBotLogger(NAME), {
    expectedRendererPort: instance.rendererPort,
    ownerPid: instance.pid,
  });
  const checks: Check[] = [];
  const check = (name: string, passed: boolean, detail: unknown) => {
    checks.push({ name, passed, detail });
    process.stdout.write(`${passed ? "PASS" : "FAIL"} ${name}\n`);
  };
  let frames: Frame[] = [];
  let server: string | null = null;
  try {
    const page = session.page;
    page.setDefaultTimeout(WAIT_MS);
    server = await page.evaluate(
      async ({ kind, agentId }) => {
        const servers = await window.openbot.servers.list();
        const target = servers.find((entry) => (kind === "app" ? entry.kind === "local" : entry.kind === "remote"));
        if (!target) return null;
        if (!target.active) await window.openbot.servers.select(target.id);
        const latest = await window.openbot.agent.readConversationPage(
          { agentId, anchor: { type: "latest" }, limit: 1 },
          target.id,
        );
        const throughMessageId = latest.messages.at(-1)?.id ?? null;
        await window.openbot.agent.markConversationRead({ agentId, throughMessageId }, target.id);
        return target.name;
      },
      { kind: service, agentId: seedData.agentId },
    );
    assert.ok(server, `The ${service} has no ${service === "app" ? "local" : "joined"} server.`);
    await page.reload();
    await openChat(page, seedData.agentName);
    await page.waitForFunction(
      (routineName) => document.querySelector(".conversation-scroll")?.textContent?.includes(routineName) === true,
      ROUTINE_NAME,
      { polling: 100, timeout: WAIT_MS },
    );
    await page.evaluate(RECORDER);
    await page.waitForTimeout(seconds * 1000);
    await page.evaluate("window.__restStop()");
    frames = await page.evaluate<Frame[]>("window.__restFrames");
    mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, `${service}.png`) });
    const settledAt = frames.findIndex(
      (frame) => !frame.loadingOlder && frame.scrollHeight >= frame.clientHeight * 2 && atBottom(frame),
    );
    check("the chat fills the view and settles at the newest message", settledAt !== -1, frames.at(-1));
    const rest = settledAt === -1 ? [] : frames.slice(settledAt);
    const dropped = shrinks(rest);
    check(
      "while the reader rests at the newest message, the chat does not drop its rows and jump to the top",
      dropped.length === 0,
      dropped,
    );
    const loads = olderLoads(rest);
    check("after the chat settles, no older page loads again", loads === 0, { loads });
    const lastFrame = frames.at(-1);
    check("the chat stays at the newest message", lastFrame !== undefined && atBottom(lastFrame), lastFrame);
  } catch (error) {
    check("the run finished", false, error instanceof Error ? error.message : String(error));
  } finally {
    const passed = checks.every((entry) => entry.passed);
    mkdirSync(OUT, { recursive: true });
    const report = join(OUT, `${service}-report.json`);
    writeFileSync(report, `${JSON.stringify({ passed, service, server, seed: seedData, checks, frames }, null, 2)}\n`);
    await session.close();
    process.stdout.write(`${passed ? "PASSED" : "FAILED"}: ${report}\n`);
    if (!passed) process.exitCode = 1;
  }
}

if (process.argv.includes("--seed")) await seed();
else await run();
