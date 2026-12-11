import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright-core";

const REPORT_DIRECTORY = join(".openbot-build", "ui-block-double-click-smoke");
const AGENT_ID = process.env.AGENT_ID ?? "chief";
const CARD_WAIT_MS = 240_000;
const DOUBLE_CLICK_MS = 500;
const AFTER_GUARD_MS = 700;
const POLL_MS = 50;
const FAST_POLL_MS = 5;
const MARKER = `dc${Date.now().toString(36)}`;
const FIRST = { title: `${MARKER} first`, pick: "north", actions: ["north", "south", "east", "west"] };
const SECOND = { title: `${MARKER} second`, pick: "lemon", actions: ["apple", "pear", "lemon", "plum"] };

interface LiveButton {
  text: string;
  x: number;
  y: number;
  disabled: boolean;
}

interface LiveCard {
  title: string;
  buttons: LiveButton[];
}

interface SmokeReport {
  at: string;
  agentId: string;
  marker: string;
  secondClick?: { gapMs: number; buttonUnderClick: string | null };
  answers?: CardAnswer[];
  error?: string;
  passed: boolean;
}

interface CardAnswer {
  title: string;
  status: string;
  actionId: string | null;
}

async function appPage(): Promise<Page> {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.CDP_PORT ?? "9333"}`);
  const page = browser
    .contexts()
    .flatMap((context) => context.pages())
    .find((candidate) => new URL(candidate.url()).pathname === "/");
  if (!page) throw new Error("the app page is not open");
  return page;
}

function liveCard(page: Page): Promise<LiveCard | null> {
  return page.evaluate(() => {
    const card = document.querySelector(
      ".requests-inbox-item .ui-block-confirm[data-status='pending'], .conversation-live-requests .ui-block-confirm[data-status='pending']",
    );
    const title = card?.querySelector(".ui-block-title")?.textContent?.trim();
    if (!card || !title) return null;
    const buttons = [...card.querySelectorAll("button")].map((button) => {
      const box = button.getBoundingClientRect();
      return {
        text: button.textContent?.trim() ?? "",
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        disabled: button.disabled,
      };
    });
    return { title, buttons };
  });
}

async function waitForCard(page: Page, title: string, pollMs = POLL_MS): Promise<LiveCard> {
  const deadline = Date.now() + CARD_WAIT_MS;
  while (Date.now() < deadline) {
    const card = await liveCard(page);
    if (card?.title === title && card.buttons.every((button) => !button.disabled)) return card;
    await page.waitForTimeout(pollMs);
  }
  throw new Error(`the card "${title}" did not show`);
}

function buttonOf(card: LiveCard, text: string): LiveButton {
  const button = card.buttons.find((candidate) => candidate.text === text);
  if (!button) throw new Error(`the card "${card.title}" has no button "${text}"`);
  return button;
}

function pendingCardCount(page: Page): Promise<number> {
  return page.evaluate(
    (agentId) =>
      window.openbot.agent
        .listPendingPrompts()
        .then((prompts) => prompts.filter((prompt) => prompt.agentId === agentId).length),
    AGENT_ID,
  );
}

async function waitForNoPendingCard(page: Page): Promise<void> {
  const deadline = Date.now() + CARD_WAIT_MS;
  while (Date.now() < deadline) {
    if ((await pendingCardCount(page)) === 0) return;
    await page.waitForTimeout(POLL_MS);
  }
  throw new Error("a card still waits for an answer");
}

function cardAnswers(page: Page): Promise<CardAnswer[]> {
  return page.evaluate(
    async ({ agentId, marker }) => {
      const conversation = await window.openbot.agent.readConversation(agentId, "local");
      return conversation.messages.flatMap((message) => {
        const block = message.uiBlock;
        if (block?.spec.type !== "confirm" || !block.spec.title.startsWith(marker)) return [];
        return [
          {
            title: block.spec.title,
            status: block.state.status,
            actionId: block.state.response?.actionId ?? null,
          },
        ];
      });
    },
    { agentId: AGENT_ID, marker: MARKER },
  );
}

function cardRequest(card: { title: string; actions: string[] }): string {
  return `title "${card.title}" with buttons ${card.actions.map((action) => `"${action}" (id ${action})`).join(", ")}`;
}

async function main(): Promise<void> {
  const page = await appPage();
  const result: SmokeReport = { at: new Date().toISOString(), agentId: AGENT_ID, marker: MARKER, passed: false };
  let passed = false;
  try {
    const name = await page.evaluate(
      (agentId) =>
        window.openbot.agent.listAgents().then((agents) => agents.find((agent) => agent.id === agentId)?.name ?? null),
      AGENT_ID,
    );
    if (!name) throw new Error(`the agent ${AGENT_ID} does not exist`);
    if (await pendingCardCount(page))
      throw new Error(`the agent ${AGENT_ID} already waits on a card; stop its turn and run again`);
    await page.getByText(name, { exact: true }).first().click();
    const text = [
      "This is a test of confirm cards. In ONE assistant message, with no text before, call the OpenBot tool ask_ui TWO times, as two tool calls in the same message.",
      `Card 1: ${cardRequest(FIRST)}. Card 2: ${cardRequest(SECOND)}.`,
      "After the results, reply only with the actionId of each card.",
    ].join(" ");
    await page.evaluate(
      ({ agentId, message }) => window.openbot.agent.sendMessage({ agentId, text: message }, "local"),
      { agentId: AGENT_ID, message: text },
    );

    await waitForCard(page, FIRST.title);
    await page.waitForTimeout(AFTER_GUARD_MS);
    const first = await waitForCard(page, FIRST.title);
    const target = buttonOf(first, FIRST.pick);
    await page.mouse.click(target.x, target.y);
    const firstClickAt = Date.now();
    await waitForCard(page, SECOND.title, FAST_POLL_MS);
    let buttonUnderClick: string | null = null;
    while (buttonUnderClick === null && Date.now() - firstClickAt <= DOUBLE_CLICK_MS) {
      const text = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest(".ui-block-confirm button")?.textContent?.trim() ?? null,
        { x: target.x, y: target.y },
      );
      if (text !== null && SECOND.actions.includes(text)) buttonUnderClick = text;
      else await page.waitForTimeout(FAST_POLL_MS);
    }
    await page.mouse.click(target.x, target.y);
    const gapMs = Date.now() - firstClickAt;
    result.secondClick = { gapMs, buttonUnderClick };
    if (buttonUnderClick === null || gapMs > DOUBLE_CLICK_MS)
      throw new Error("the second click did not land on a button of the next card within a double-click");

    await page.waitForTimeout(AFTER_GUARD_MS);
    await mkdir(REPORT_DIRECTORY, { recursive: true });
    await page.screenshot({ path: join(REPORT_DIRECTORY, "after-double-click.png") });
    const open = await liveCard(page);
    if (open?.title === SECOND.title) {
      const chosen = buttonOf(open, SECOND.pick);
      await page.mouse.click(chosen.x, chosen.y);
    }
    await waitForNoPendingCard(page);

    const answers = await cardAnswers(page);
    result.answers = answers;
    const answerOf = (title: string) => answers.find((answer) => answer.title === title);
    passed =
      answerOf(FIRST.title)?.actionId === FIRST.pick &&
      answerOf(SECOND.title)?.status === "answered" &&
      answerOf(SECOND.title)?.actionId === SECOND.pick;
  } catch (cause) {
    result.error = cause instanceof Error ? cause.message : String(cause);
  }
  result.passed = passed;
  await mkdir(REPORT_DIRECTORY, { recursive: true });
  const path = join(REPORT_DIRECTORY, "report.json");
  await writeFile(path, `${JSON.stringify(result, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(result)}\n${path}\n`);
  process.exit(passed ? 0 : 1);
}

await main();
