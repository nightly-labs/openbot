import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { translateFor } from "@openbot/i18n";
import { createOpenBotLogger } from "@openbot/logging";
import type { Locator, Page } from "playwright-core";
import { argument } from "./channel-e2e-support";
import { completeLines } from "./complete-lines";
import { writeFakeCodex } from "./dev-automation/bench-fake-codex";
import { median, spread } from "./dev-automation/bench-stats";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { type DevInstanceRecord, readDevInstanceRecords } from "./dev-automation/instance-registry";

const NAME = "requests-inbox";
const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build", NAME);
const FAKE_CODEX_DIRECTORY = join(OUT, "fake-codex");
const FAKE_LOG = join(FAKE_CODEX_DIRECTORY, "codex.jsonl");
const CODEX_MODEL = "gpt-5.5";
const CONVERSATION = 'main[aria-label="Conversation"] .conversation-scroll';
const TYPED_TEXT = "hi";
const QUESTION_TEXT = "Which environment should I deploy to?";
const STEP_TEXT = "turn on API access";
const REPLY_TAIL = "I need an answer from you.";
const AGENTS = { first: "Inbox bench A", second: "Inbox bench B", viewer: "Inbox bench C" } as const;
const WAIT_MS = 60_000;
const POLL_MS = 100;
const STRATEGIES = ["pointer", "keyboard"] as const;
type Strategy = (typeof STRATEGIES)[number];
const english = translateFor("en");
const logger = createOpenBotLogger(NAME);

const prepare = process.argv.includes("--prepare");
const compare = process.argv.includes("--compare");
const allowMutations = process.argv.includes("--allow-mutations");
const label = argument("label") ?? "";
const runs = Number(argument("runs") ?? "5");
assert.ok(Number.isInteger(runs) && runs >= 1, "--runs takes a whole number, 1 or more.");

interface Action {
  kind: "click" | "key" | "scroll";
  target: string;
}

interface Sighting {
  ask: string;
  visibleWithoutScroll: boolean;
  replyTailVisible: boolean | null;
  findMs: number;
  hiddenBecause?: string;
}

interface RunReport {
  strategy: Strategy;
  run: number;
  ui: "thread" | "inbox";
  actions: Action[];
  actionCount: number;
  sightings: Sighting[];
  totalMs: number;
}

const json = (value: unknown) => JSON.stringify(value);
const delay = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function poll<T>(what: string, read: () => Promise<T | null> | T | null, timeoutMs = WAIT_MS): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value !== null) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}.`);
    await delay(POLL_MS);
  }
}

function countFakeLogEntries(field: "askSent" | "askAnswered"): number {
  const text = existsSync(FAKE_LOG) ? readFileSync(FAKE_LOG, "utf8") : "";
  return completeLines(text)
    .filter((line) => line.trim())
    .map((line): unknown => JSON.parse(line))
    .filter((entry) => isDynamicRecord(entry) && isNumber(entry[field])).length;
}

const asksSent = () => countFakeLogEntries("askSent");
const asksAnswered = () => countFakeLogEntries("askAnswered");

function appInstance(): DevInstanceRecord {
  const matches = readDevInstanceRecords().filter(
    (record) => record.service === "app" && resolve(record.projectRoot) === ROOT,
  );
  assert.equal(matches.length, 1, 'This worktree needs exactly one running "app" instance. Run --prepare first.');
  const [record] = matches;
  assert.ok(record);
  return record;
}

function commit(): string {
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  const dirty = execFileSync("git", ["status", "--porcelain"], { cwd: ROOT, encoding: "utf8" }).trim().length > 0;
  return dirty ? `${sha}+changes` : sha;
}

async function agentIdByName(page: Page, name: string): Promise<string | null> {
  const agents = await page.evaluate("window.openbot.agent.listAgents()");
  if (!Array.isArray(agents)) return null;
  const found = agents.find((agent) => isDynamicRecord(agent) && agent.name === name);
  return isDynamicRecord(found) && isString(found.id) ? found.id : null;
}

async function fakeCodexReady(page: Page): Promise<void> {
  await poll(`the host lists the ready ${CODEX_MODEL} Codex model`, async () => {
    const models = await page.evaluate("window.openbot.agent.listModels()");
    if (!Array.isArray(models)) return null;
    const model = models.find(
      (entry) => isDynamicRecord(entry) && entry.provider === "codex" && entry.id === CODEX_MODEL,
    );
    return isDynamicRecord(model) && model.available !== false ? true : null;
  });
}

async function ensureAgent(page: Page, name: string): Promise<string> {
  const existing = await agentIdByName(page, name);
  if (existing) return existing;
  await fakeCodexReady(page);
  const input = {
    name,
    description: "Requests inbox bench agent.",
    avatarSeed: name.toLowerCase().replaceAll(" ", "-"),
    avatarHue: null,
    initialMessage: "Say hello.",
    provider: "codex",
    model: CODEX_MODEL,
    reasoningEffort: "low",
  };
  await page.evaluate(`window.openbot.agent.createAgent(${json(input)}).then(() => null)`);
  return poll(`the agent "${name}" exists`, () => agentIdByName(page, name));
}

async function askingAgent(page: Page, agentId: string): Promise<void> {
  await page.evaluate(
    `window.openbot.agent.updateAgent(${json({ agentId, provider: "codex", model: CODEX_MODEL, reasoningEffort: "low" })}).then(() => null)`,
  );
  await page.evaluate(
    `window.openbot.agent.updateAgentAdminSettings(${json({ agentId, access: "full", autoApprove: false })}).then(() => null)`,
  );
}

async function agentIdle(page: Page, agentId: string): Promise<boolean> {
  const conversation = await page.evaluate(`window.openbot.agent.readConversationPage(${json({ agentId, limit: 1 })})`);
  if (!isDynamicRecord(conversation) || !Array.isArray(conversation.messages)) return false;
  const last = conversation.messages[conversation.messages.length - 1];
  return !isDynamicRecord(last) || last.status !== "streaming";
}

function sidebarRow(page: Page, name: string): Locator {
  return page
    .getByRole("complementary", { name: "Agent navigation" })
    .getByRole("button", { name: new RegExp(`^${name}\\b`, "u") })
    .first();
}

async function inboxPresent(page: Page): Promise<boolean> {
  return (await page.locator(".requests-inbox").count()) > 0;
}

async function liveAsk(page: Page, text: string): Promise<Locator> {
  const inbox = page.locator(".requests-inbox[data-open='true']");
  return (await inboxPresent(page)) ? inbox.getByText(text).last() : page.getByText(text).last();
}

async function measureVisible(target: Locator): Promise<boolean> {
  return (await hiddenReason(target)) === null;
}

async function hiddenReason(target: Locator): Promise<string | null> {
  return target.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    let top = 0;
    let bottom = window.innerHeight;
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (!/(auto|scroll|hidden|clip)/u.test(getComputedStyle(parent).overflowY)) continue;
      const box = parent.getBoundingClientRect();
      top = Math.max(top, box.top);
      bottom = Math.min(bottom, box.bottom);
    }
    const where = `${element.tagName}.${element.className} at ${Math.round(rect.top)}-${Math.round(rect.bottom)}`;
    if (rect.height === 0 || rect.top < top - 1 || rect.bottom > bottom + 1)
      return `${where} is outside ${Math.round(top)}-${Math.round(bottom)}`;
    const hit = document.elementFromPoint(rect.left + Math.min(rect.width / 2, 40), rect.top + rect.height / 2);
    if (hit !== null && (element.contains(hit) || hit.contains(element))) return null;
    return `${where} is covered by ${hit ? `${hit.tagName}.${hit.className}` : "nothing"}`;
  });
}

async function sight(page: Page, ask: string, target: Locator, started: number, actions: Action[]): Promise<Sighting> {
  await target.waitFor({ state: "visible", timeout: WAIT_MS });
  const deadline = Date.now() + 1_500;
  let visible = await measureVisible(target);
  while (!visible && Date.now() < deadline) {
    await delay(POLL_MS);
    visible = await measureVisible(target);
  }
  const findMs = Date.now() - started;
  const tail = page.locator(CONVERSATION).getByText(REPLY_TAIL).last();
  const replyTailVisible = (await tail.count()) > 0 ? await measureVisible(tail) : null;
  if (visible) return { ask, visibleWithoutScroll: visible, replyTailVisible, findMs };
  const hiddenBecause = (await hiddenReason(target)) ?? "visible after the wait";
  actions.push({ kind: "scroll", target: ask });
  await target.scrollIntoViewIfNeeded();
  return { ask, visibleWithoutScroll: visible, replyTailVisible, findMs, hiddenBecause };
}

async function waitForAnswers(count: number): Promise<void> {
  await poll(`${count} asks are answered`, () => (asksAnswered() >= count ? true : null));
}

async function waitForAsks(count: number): Promise<void> {
  await poll(`${count} asks are open`, () => (asksSent() >= count ? true : null));
}

async function keyOrClick(
  page: Page,
  strategy: Strategy,
  actions: Action[],
  keys: string[] | null,
  click: Locator,
  target: string,
): Promise<void> {
  if (strategy === "keyboard" && keys) {
    for (const key of keys) {
      actions.push({ kind: "key", target: `${target}:${key}` });
      await page.keyboard.press(key);
      const settles = FOCUS_SETTLES[key];
      if (settles) await poll(`focus moves to ${settles}`, () => focusInside(page, settles));
    }
    return;
  }
  actions.push({ kind: "click", target });
  await click.click();
}

const FOCUS_SETTLES: Record<string, string> = {
  "Shift+Escape": ".composer-wrap .composer",
  ArrowUp: ".requests-inbox",
};

async function focusInside(page: Page, selector: string): Promise<true | null> {
  const inside = await page.evaluate((within) => document.activeElement?.closest(within) != null, selector);
  return inside ? true : null;
}

async function inboxFocusKeys(page: Page): Promise<string[]> {
  const settled = await poll(
    "focus settles in the requests card",
    () => focusInside(page, ".requests-inbox"),
    1_000,
  ).catch(() => null);
  if (settled) return [];
  if (await focusInside(page, ".composer-wrap .composer")) return ["ArrowUp"];
  return ["Shift+Escape", "ArrowUp"];
}

async function oneRun(page: Page, ids: Record<keyof typeof AGENTS, string>, strategy: Strategy, run: number) {
  const sentBefore = asksSent();
  const answeredBefore = asksAnswered();
  await sidebarRow(page, AGENTS.viewer).click();
  await page.locator(CONVERSATION).first().waitFor({ timeout: WAIT_MS });
  for (const agentId of [ids.first, ids.second])
    await poll("the bench agent is idle", () => agentIdle(page, agentId).then((idle) => (idle ? true : null)));
  await page.evaluate(
    `window.openbot.agent.sendMessage(${json({ agentId: ids.first, text: "Deploy the build. [asks:question,approval]" })}).then(() => null)`,
  );
  await page.evaluate(
    `window.openbot.agent.sendMessage(${json({ agentId: ids.second, text: "Set up the API. [asks:step]" })}).then(() => null)`,
  );
  await waitForAsks(sentBefore + 2);
  await delay(500);
  const ui = (await inboxPresent(page)) ? "inbox" : "thread";
  const actions: Action[] = [];
  const sightings: Sighting[] = [];
  const started = Date.now();

  actions.push({ kind: "click", target: "sidebar:A" });
  let arrived = Date.now();
  await sidebarRow(page, AGENTS.first).click();
  const option = page.getByRole("radio", { name: /Staging/u }).last();
  sightings.push(await sight(page, "A:question", await liveAsk(page, QUESTION_TEXT), arrived, actions));
  const questionKeys =
    strategy === "keyboard" && (await inboxPresent(page)) ? [...(await inboxFocusKeys(page)), "1"] : null;
  await keyOrClick(page, strategy, actions, questionKeys, option, "A:question:Staging");
  await waitForAnswers(answeredBefore + 1);

  await waitForAsks(sentBefore + 3);
  arrived = Date.now();
  const allow = page.getByRole("button", { name: english("prompt.approval.allow"), exact: true }).last();
  sightings.push(await sight(page, "A:approval", allow, arrived, actions));
  const approvalKeys =
    strategy === "keyboard" && (await inboxPresent(page)) ? [...(await inboxFocusKeys(page)), "1"] : null;
  await keyOrClick(page, strategy, actions, approvalKeys, allow, "A:approval:Allow");
  await waitForAnswers(answeredBefore + 2);

  actions.push({ kind: "click", target: "sidebar:B" });
  arrived = Date.now();
  await sidebarRow(page, AGENTS.second).click();
  const done = page.getByRole("radio", { name: /Done/u }).last();
  sightings.push(await sight(page, "B:step", await liveAsk(page, STEP_TEXT), arrived, actions));
  const stepKeys =
    strategy === "keyboard" && (await inboxPresent(page)) ? [...(await inboxFocusKeys(page)), "1"] : null;
  await keyOrClick(page, strategy, actions, stepKeys, done, "B:step:Done");
  await waitForAnswers(answeredBefore + 3);

  const report: RunReport = {
    strategy,
    run,
    ui,
    actions,
    actionCount: actions.length,
    sightings,
    totalMs: Date.now() - started,
  };
  logger.info(`${strategy} run ${run}: ${report.actionCount} actions, ${report.totalMs} ms, ui ${ui}`);
  return report;
}

async function typingCheck(page: Page, ids: Record<keyof typeof AGENTS, string>) {
  const sentBefore = asksSent();
  const answeredBefore = asksAnswered();
  await sidebarRow(page, AGENTS.viewer).click();
  await poll("the bench agent is idle", () => agentIdle(page, ids.first).then((idle) => (idle ? true : null)));
  await page.evaluate(
    `window.openbot.agent.sendMessage(${json({ agentId: ids.first, text: "Deploy the build. [asks:question]" })}).then(() => null)`,
  );
  await waitForAsks(sentBefore + 1);
  await sidebarRow(page, AGENTS.first).click();
  await (await liveAsk(page, QUESTION_TEXT)).waitFor({ state: "visible", timeout: WAIT_MS });
  const cardTookFocus = await poll(
    "focus moves to the requests card",
    () => focusInside(page, ".requests-inbox"),
    5_000,
  )
    .then(() => true)
    .catch(() => false);
  await page.keyboard.type(TYPED_TEXT);
  const editor = page.locator(".composer-wrap .composer [contenteditable='true']").first();
  const composerText = (await editor.innerText()).trim();
  const focusInComposer = (await focusInside(page, ".composer-wrap .composer")) === true;
  const askAnsweredByTyping = asksAnswered() > answeredBefore;
  await editor.press(`${process.platform === "darwin" ? "Meta" : "Control"}+A`);
  await editor.press("Backspace");
  await page
    .getByRole("radio", { name: /Staging/u })
    .last()
    .click();
  await waitForAnswers(answeredBefore + 1);
  const result = { typed: TYPED_TEXT, cardTookFocus, composerText, focusInComposer, askAnsweredByTyping };
  assert.ok(cardTookFocus, "The requests card did not take the focus when the chat opened.");
  assert.equal(composerText, TYPED_TEXT, "The typed text did not go to the message box.");
  assert.ok(!askAnsweredByTyping, "Typing answered the ask.");
  return result;
}

function summarize(reports: RunReport[]) {
  return Object.fromEntries(
    STRATEGIES.map((strategy) => {
      const own = reports.filter((report) => report.strategy === strategy);
      const sightings = own.flatMap((report) => report.sightings);
      const rate = (values: (boolean | null)[]) =>
        values.length === 0 ? null : values.filter((value) => value === true).length / values.length;
      return [
        strategy,
        {
          runs: own.length,
          actions: {
            median: median(own.map((report) => report.actionCount)),
            spread: spread(own.map((report) => report.actionCount)),
          },
          totalMs: {
            median: median(own.map((report) => report.totalMs)),
            spread: spread(own.map((report) => report.totalMs)),
          },
          findMs: {
            median: median(sightings.map((entry) => entry.findMs)),
            spread: spread(sightings.map((entry) => entry.findMs)),
          },
          askVisibleWithoutScrollRate: rate(sightings.map((entry) => entry.visibleWithoutScroll)),
          replyTailVisibleRate: rate(sightings.map((entry) => entry.replyTailVisible)),
        },
      ];
    }),
  );
}

async function writePrepared(): Promise<void> {
  const codex = await writeFakeCodex(FAKE_CODEX_DIRECTORY, { deltaMs: 5, deltas: 160, asks: true, version: "999.0.0" });
  const assignments = Object.entries(codex.environment)
    .map(([key, value]) => `${key}=${json(value)}`)
    .join(" ");
  logger.info(
    [
      `The fake Codex is in ${FAKE_CODEX_DIRECTORY}.`,
      "Stop this worktree's dev stack (bun run dev:stop), then start it with the fake Codex:",
      `  env -u ELECTRON_RUN_AS_NODE ${assignments} bun run dev`,
      "Then run:",
      `  bun scripts/${NAME}-bench.ts --label=before --allow-mutations`,
    ].join("\n"),
  );
}

interface SavedReport {
  commit: string;
  summary: unknown;
}

interface StrategyResult {
  actionsMedian: number;
  visibleRate: number | null;
}

function readReport(which: string): SavedReport {
  const path = join(OUT, which, "report.json");
  assert.ok(existsSync(path), `No ${which} report at ${path}.`);
  const value = JSON.parse(readFileSync(path, "utf8"));
  assert.ok(isDynamicRecord(value));
  return { commit: isString(value.commit) ? value.commit : "unknown", summary: value.summary };
}

function strategyResult(summary: unknown, strategy: string): StrategyResult {
  const entry = isDynamicRecord(summary) ? summary[strategy] : undefined;
  if (!isDynamicRecord(entry)) return { actionsMedian: Number.POSITIVE_INFINITY, visibleRate: null };
  const actions = entry.actions;
  return {
    actionsMedian: isDynamicRecord(actions) && isNumber(actions.median) ? actions.median : Number.POSITIVE_INFINITY,
    visibleRate: isNumber(entry.askVisibleWithoutScrollRate) ? entry.askVisibleWithoutScrollRate : null,
  };
}

function fewestActions(summary: unknown): number {
  return Math.min(...STRATEGIES.map((strategy) => strategyResult(summary, strategy).actionsMedian));
}

function alwaysVisible(summary: unknown): boolean {
  return STRATEGIES.every((strategy) => strategyResult(summary, strategy).visibleRate === 1);
}

function writeComparison(): void {
  const before = readReport("before");
  const after = readReport("after");
  const beforeActions = fewestActions(before.summary);
  const afterActions = fewestActions(after.summary);
  const comparison = {
    generatedAt: new Date().toISOString(),
    before,
    after,
    fewestActions: { before: beforeActions, after: afterActions, ratio: afterActions / beforeActions },
    target: {
      halfTheActions: afterActions <= beforeActions / 2,
      askVisibleWithoutScroll: alwaysVisible(after.summary),
    },
  };
  writeFileSync(join(OUT, "compare.json"), `${JSON.stringify(comparison, null, 2)}\n`);
  logger.info(JSON.stringify(comparison.fewestActions));
  logger.info(JSON.stringify(comparison.target));
}

async function run(): Promise<void> {
  assert.ok(label === "before" || label === "after", "--label takes before or after.");
  assert.ok(existsSync(FAKE_LOG), "The fake Codex is missing. Run this script with --prepare first.");
  const instance = appInstance();
  assertMutationAllowed({
    command: `${NAME} bench makes three agents and answers their asks`,
    allowMutations,
    instanceNamed: true,
    target: instance.instanceId,
  });
  const app = await connectToDevApp(instance.remoteDebuggingPort, logger, {
    expectedRendererPort: instance.rendererPort,
    ownerPid: instance.pid,
  });
  try {
    const { page } = app;
    await page.setViewportSize({ width: 1280, height: 800 }).catch(() => undefined);
    await page.reload({ waitUntil: "load" });
    await page.getByRole("complementary", { name: "Agent navigation" }).waitFor({ timeout: WAIT_MS });
    const ids = {
      first: await ensureAgent(page, AGENTS.first),
      second: await ensureAgent(page, AGENTS.second),
      viewer: await ensureAgent(page, AGENTS.viewer),
    };
    await askingAgent(page, ids.first);
    await askingAgent(page, ids.second);
    const reports: RunReport[] = [];
    for (let index = 1; index <= runs; index += 1)
      for (const strategy of STRATEGIES) reports.push(await oneRun(page, ids, strategy, index));
    const typing = label === "after" ? await typingCheck(page, ids) : null;
    const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
    const report = {
      label,
      commit: commit(),
      generatedAt: new Date().toISOString(),
      method:
        "Agents A and B use a fake Codex. A asks a 3-option question, then a command approval. B asks a step with a link and one Done option. The user starts on agent C. Each run counts the clicks, keys and scrolls that answer the 3 asks. A strategy uses keys only where the UI gives a key path. An ask is visible without scrolling when its element is inside every scroll box and not covered at its center. The reply tail is the last line of the reply text before the ask.",
      viewport,
      runs: reports,
      typing,
      summary: summarize(reports),
    };
    mkdirSync(join(OUT, label), { recursive: true });
    writeFileSync(join(OUT, label, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    logger.info(JSON.stringify(report.summary, null, 2));
  } finally {
    await app.close();
  }
}

if (prepare) await writePrepared();
else if (compare) writeComparison();
else await run();
