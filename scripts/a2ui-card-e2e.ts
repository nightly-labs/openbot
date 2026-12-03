import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { A2UI_ITEM_TYPE } from "@openbot/contracts/a2ui";
import { CUSTOM_AGENT_DEFAULT_MODEL, isAgentModel } from "@openbot/contracts/ipc";
import { translateFor } from "@openbot/i18n";
import { connectChannelE2e, waitFor, writeReport } from "./channel-e2e-support";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/a2ui-card-e2e");
const UI_WAIT_MS = 30_000;
const CUSTOM_AGENT = "a2ui-e2e";
const english = translateFor("en");

interface Report {
  cardId?: string;
  composerText?: string;
  messagesBeforeSend?: { before: number; after: number };
  updatedInPlace?: boolean;
  afterReload?: boolean;
  pageErrors: string[];
  screenshots: string[];
  passed: boolean;
}

const report: Report = { pageErrors: [], screenshots: [], passed: false };
const root = await mkdtemp(join(tmpdir(), "openbot-a2ui-e2e-"));
const session = await connectChannelE2e("a2ui-card-e2e");
const { page } = session;
page.on("pageerror", (error) => report.pageErrors.push(error.stack ?? error.message));
const name = `A2UI ${crypto.randomUUID().slice(0, 4)}`;
let agentId: string | undefined;

async function shot(label: string): Promise<void> {
  const path = resolve(OUT, `${label}.png`);
  await page.screenshot({ path });
  report.screenshots.push(path);
}

const messages = async (id: string) =>
  (await page.evaluate((agent) => window.openbot.agent.readConversation(agent), id)).messages;

const openChat = () =>
  page
    .getByRole("navigation", { name: english("sidebar.nav.label") })
    .getByRole("button", { name: new RegExp(`^${name}[,.]`) })
    .first()
    .click();

try {
  const command = join(root, "fake-a2ui");
  await installFakeAgent(command, "a2ui-card", { FAKE_LOG: join(root, "log.jsonl") });
  await page.evaluate((input) => window.openbot.customAgents.save(input, "local"), {
    id: CUSTOM_AGENT,
    name: "A2UI fake",
    command,
    args: [],
    env: [],
    usagePrompt: null,
  });
  const model = `${CUSTOM_AGENT}/${CUSTOM_AGENT_DEFAULT_MODEL}`;
  assert.ok(isAgentModel(model));
  await waitFor(
    page,
    "the fake agent lists its model",
    () => page.evaluate(() => window.openbot.agent.listModels()),
    (models) => models.some((entry) => entry.id === model),
    UI_WAIT_MS,
  );
  const agent = await page.evaluate((input) => window.openbot.agent.createAgent(input), {
    name,
    description: "Shows a card.",
    avatarSeed: "a2ui-e2e",
    avatarHue: null,
    initialMessage: "Show the incident.",
    provider: "acp" as const,
    model,
  });
  agentId = agent.id;
  const id = agent.id;
  const shown = await waitFor(
    page,
    "the agent shows a card",
    () => messages(id),
    (list) => list.some(({ itemType }) => itemType === A2UI_ITEM_TYPE),
    UI_WAIT_MS,
  );
  const card = shown.find(({ itemType }) => itemType === A2UI_ITEM_TYPE);
  assert.ok(card);
  report.cardId = card.id;
  await openChat();

  const chat = page.getByRole("main", { name: english("conversation.view.label") });
  await chat.getByText("Open", { exact: true }).waitFor({ timeout: UI_WAIT_MS });
  await chat.getByRole("button", { name: "SEV 2", exact: true }).click();
  await shot("1-card");
  const before = (await messages(id)).length;
  await chat.getByRole("button", { name: "Acknowledge", exact: true }).click();
  const composer = page.getByRole("textbox", { name: new RegExp(name) });
  report.composerText = await waitFor(
    page,
    "the composer holds the action",
    () => composer.innerText(),
    (text) => text.includes("acknowledge"),
    UI_WAIT_MS,
  );
  assert.ok(report.composerText.includes('"severity":["2"]'), report.composerText);
  report.messagesBeforeSend = { before, after: (await messages(id)).length };
  assert.equal(report.messagesBeforeSend.after, before, "The card sent a message itself.");
  await shot("2-action-in-composer");

  await composer.click();
  await page.keyboard.press("Enter");
  await chat.getByText("Acknowledged, SEV 2", { exact: true }).waitFor({ timeout: UI_WAIT_MS });
  const cards = (await messages(id)).filter(({ itemType }) => itemType === A2UI_ITEM_TYPE);
  report.updatedInPlace = cards.length === 1 && cards[0]?.id === card.id;
  assert.ok(report.updatedInPlace, "The update made a second card.");
  await shot("3-card-updated");

  await page.reload();
  await openChat();
  await chat.getByText("Acknowledged, SEV 2", { exact: true }).waitFor({ timeout: UI_WAIT_MS });
  report.afterReload = true;
  assert.deepEqual(report.pageErrors, []);
  report.passed = true;
} catch (error) {
  await shot("failed").catch(() => undefined);
  process.stderr.write(await readFile(join(root, "log.jsonl"), "utf8").catch(() => "The fake agent did not start.\n"));
  throw error;
} finally {
  if (agentId) await page.evaluate((id) => window.openbot.agent.deleteAgent(id), agentId).catch(() => undefined);
  await page.evaluate((id) => window.openbot.customAgents.delete({ id }, "local"), CUSTOM_AGENT).catch(() => undefined);
  writeReport("a2ui-card-e2e", report);
  await session.close();
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
