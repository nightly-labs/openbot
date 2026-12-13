import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const origin = process.argv.find((arg) => arg.startsWith("--origin="))?.slice("--origin=".length);
if (!origin) throw new Error("Pass --origin with the URL from bun run dev:api");
const output = resolve(import.meta.dirname, "../.openbot-build/landing-machine");
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const errors: string[] = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 1000 },
    reducedMotion: "reduce",
    hasTouch: true,
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(15000);
  const machine = page.getByRole("region", { name: "Meet the agent machine." });
  const button = (name: string) => machine.getByRole("button", { name, exact: true });
  await page.goto(new URL("/#machine", origin).href);
  await button("Play animation").waitFor();
  await page.screenshot({ path: resolve(output, "desktop.png") });
  const docs = button("Gemini · Write the docs");
  const taskNames = () =>
    machine
      .getByRole("button", { name: /^(Gemini|Codex|Claude) · / })
      .evaluateAll((items) => items.map((item) => item.getAttribute("aria-label")));
  const initialTasks = await taskNames();
  await docs.click();
  await machine.getByRole("button", { name: "Gemini · Write the docs", pressed: false }).waitFor();
  const taskBox = await docs.boundingBox();
  assert.ok(taskBox);
  await page.mouse.move(taskBox.x + taskBox.width / 2, taskBox.y + taskBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(taskBox.x + taskBox.width / 2, taskBox.y + taskBox.height * 1.5, { steps: 5 });
  await page.mouse.up();
  assert.deepEqual(await taskNames(), [initialTasks[2], initialTasks[0], initialTasks[1]]);
  await machine.getByRole("button", { name: "Gemini · Write the docs", pressed: false }).waitFor();
  await docs.press("ArrowUp");
  assert.deepEqual(await taskNames(), initialTasks);
  await docs.press("Space");
  await machine.getByRole("button", { name: "Gemini · Write the docs", pressed: true }).waitFor();
  const hours = machine.getByRole("slider", { name: "Morning brief hour" });
  const minutes = machine.getByRole("slider", { name: "Morning brief minute" });
  const hourBox = await hours.boundingBox();
  assert.ok(hourBox);
  const x = hourBox.x + hourBox.width / 2;
  const y = hourBox.y + hourBox.height / 2;
  const minuteBox = await minutes.boundingBox();
  assert.ok(minuteBox);
  await page.mouse.move(minuteBox.x + minuteBox.width * 0.68, minuteBox.y + minuteBox.height * 0.3);
  await page.screenshot({ path: resolve(output, "clock-hover.png") });
  await page.mouse.click(x, y - hourBox.height / 4);
  assert.equal(await hours.inputValue(), "8");
  await page.mouse.click(x, y + hourBox.height / 4);
  assert.equal(await hours.inputValue(), "7");
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - hourBox.height / 2, { steps: 5 });
  assert.equal(await hours.inputValue(), "10");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.equal(await hours.inputValue(), "7");
  await minutes.press("End");
  assert.equal(await minutes.inputValue(), "59");
  await minutes.press("ArrowDown");
  assert.equal(await minutes.inputValue(), "58");
  const routineBox = await button("Morning brief").boundingBox();
  assert.ok(routineBox);
  await page.mouse.move(routineBox.x + routineBox.width * 0.9, routineBox.y + routineBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(routineBox.x + routineBox.width * 0.82, routineBox.y + routineBox.height / 2, { steps: 5 });
  await page.mouse.up();
  await machine.getByRole("button", { name: "Morning brief", pressed: false }).waitFor();
  await button("Morning brief").press("Enter");
  await machine.getByRole("button", { name: "Morning brief", pressed: true }).waitFor();
  const patch = machine.locator(".machine-patch");
  const board = await patch.boundingBox();
  assert.ok(board);
  const movePlug = (x: number, y: number) =>
    page.mouse.move(board.x + board.width * x, board.y + board.height * y, { steps: 6 });
  for (const [px, py] of [
    [247, 279],
    [395, 170],
  ] as const) {
    await movePlug(px / 637, py / 414);
    await movePlug((px - 1) / 637, (py - 1) / 414);
    if (px === 247) await page.screenshot({ path: resolve(output, "cable-hover.png") });
    await page.mouse.down();
    await page.mouse.up();
    await button("Change connection · Gemini → Linus").press("ArrowLeft");
    await button("Change connection · Gemini → Ada").waitFor();
  }
  await button("Codex").click();
  await machine.getByText("Grace is running tests with Codex.").waitFor();
  const codexCable = machine.getByRole("button", { name: /^Change connection · Codex/ });
  await codexCable.click();
  await machine.getByText("Ada is writing the docs with Codex.").waitFor();
  await codexCable.press("Enter");
  await machine.getByText("Linus is building the page with Codex.").waitFor();
  await codexCable.press("Space");
  await machine.getByText("Grace is running tests with Codex.").waitFor();
  await codexCable.press("ArrowLeft");
  await machine.getByText("Linus is building the page with Codex.").waitFor();
  await codexCable.press("ArrowRight");
  await machine.getByText("Grace is running tests with Codex.").waitFor();
  await movePlug(0.84, 0.73);
  await page.mouse.down();
  await movePlug(0.16, 0.73);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await button("Change connection · Codex → Grace").waitFor();
  await movePlug(0.84, 0.73);
  await page.mouse.down();
  await movePlug(0.67, 0.65);
  await page.screenshot({ path: resolve(output, "cable-drag.png") });
  await movePlug(0.16, 0.73);
  await page.mouse.up();
  await machine.getByText("Ada is writing the docs with Codex.").waitFor();
  await button("Change connection · Codex → Ada").waitFor();
  await movePlug(0.5, 0.34);
  await page.mouse.down();
  await movePlug(0.84, 0.34);
  await page.mouse.up();
  await button("Change connection · Gemini → Ada").waitFor();
  await machine.getByText("Ada is writing the docs with Gemini.").waitFor();
  await movePlug(0.84, 0.34);
  await page.mouse.down();
  await movePlug(1.2, 0.34);
  await page.mouse.up();
  await button("Change connection · Gemini → Ada").waitFor();
  await button("Sound effects").click();
  await machine.getByRole("button", { name: "Sound effects", pressed: false }).waitFor();
  await button("Sound effects").click();
  await machine.getByRole("button", { name: "Sound effects", pressed: true }).waitFor();
  const dial = machine.getByRole("slider", { name: "Live voice" });
  await dial.press("Home");
  assert.equal(await dial.inputValue(), "0");
  await dial.press("End");
  assert.equal(await dial.inputValue(), "100");
  const dialBox = await dial.boundingBox();
  assert.ok(dialBox);
  const moveDial = (x: number, y: number) =>
    page.mouse.move(dialBox.x + dialBox.width * x, dialBox.y + dialBox.height * y, { steps: 5 });
  await moveDial(0.5, 0.5);
  await page.mouse.down();
  await moveDial(0.5, 1.4);
  assert.equal(await dial.inputValue(), "0");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.equal(await dial.inputValue(), "100");
  await moveDial(0.5, 0.2);
  await page.mouse.down();
  await moveDial(0.2, 0.5);
  await page.screenshot({ path: resolve(output, "dial-drag.png") });
  await page.mouse.up();
  assert.ok(Math.abs(Number(await dial.inputValue()) - 67) <= 1);
  await moveDial(0.5, 0.1);
  await page.mouse.down();
  await page.mouse.up();
  assert.equal(await dial.inputValue(), "50");
  await button("Make the agent smile").dblclick();
  await button("Gemini").click();
  await machine.getByText("Ada is writing the docs with Gemini.").waitFor();
  await button("Play animation").click();
  await button("Pause animation").waitFor();
  const demo = page.getByRole("region", { name: "Interactive OpenBot application preview" });
  await demo.scrollIntoViewIfNeeded();
  await page
    .frameLocator('iframe[title="Interactive OpenBot application preview"]')
    .getByRole("navigation", { name: "Chat list" })
    .waitFor();
  await machine.scrollIntoViewIfNeeded();
  await machine.getByRole("button", { name: "Claude", pressed: true }).waitFor();
  await patch.scrollIntoViewIfNeeded();
  const liveBoard = await patch.boundingBox();
  assert.ok(liveBoard);
  await page.mouse.move(liveBoard.x + liveBoard.width * 0.16, liveBoard.y + liveBoard.height * 0.73);
  await page.mouse.down();
  await page.mouse.move(liveBoard.x + liveBoard.width * 0.5, liveBoard.y + liveBoard.height * 0.73, { steps: 8 });
  await page.mouse.up();
  await button("Change connection · Gemini → Linus").waitFor();
  await button("Change connection · Gemini → Linus").press("ArrowLeft");
  await button("Change connection · Gemini → Ada").waitFor();
  await button("Pause animation").click();
  await button("Play animation").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Claude").click();
  await machine.getByText("Grace is running tests with Claude.").waitFor();
  await page.setViewportSize({ width: 390, height: 1000 });
  await machine.evaluate((element) => element.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: resolve(output, "mobile.png") });
  const session = await page.context().newCDPSession(page);
  const touchDrag = async (
    control: typeof dial,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    cancel = false,
  ) => {
    const box = await control.boundingBox();
    assert.ok(box);
    for (let i = 0; i <= 6; i++) {
      await session.send("Input.dispatchTouchEvent", {
        type: i === 0 ? "touchStart" : "touchMove",
        touchPoints: [
          {
            x: box.x + (fromX + ((toX - fromX) * i) / 6) * box.width,
            y: box.y + (fromY + ((toY - fromY) * i) / 6) * box.height,
          },
        ],
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: cancel ? "touchCancel" : "touchEnd", touchPoints: [] });
  };
  assert.equal(await hours.inputValue(), "7");
  assert.equal(await minutes.inputValue(), "58");
  await touchDrag(hours, 0.5, 0.65, 0.5, 0.15);
  assert.equal(await hours.inputValue(), "10");
  await touchDrag(minutes, 0.5, 0.65, 0.5, 0.15);
  assert.equal(await minutes.inputValue(), "1");
  await touchDrag(minutes, 0.5, 0.35, 0.5, 0.85, true);
  assert.equal(await minutes.inputValue(), "1");
  await button("Morning brief").tap();
  await machine.getByRole("button", { name: "Morning brief", pressed: false }).waitFor();
  await touchDrag(button("Morning brief"), 0.78, 0.24, 0.91, 0.24);
  await machine.getByRole("button", { name: "Morning brief", pressed: true }).waitFor();
  const mobileTasks = await taskNames();
  const firstTask = button(mobileTasks[0] ?? "");
  await firstTask.tap();
  await machine.getByRole("button", { name: mobileTasks[0] ?? "", pressed: false }).waitFor();
  await touchDrag(firstTask, 0.5, 0.5, 0.5, 1.5);
  assert.deepEqual(await taskNames(), [mobileTasks[2], mobileTasks[0], mobileTasks[1]]);
  await firstTask.tap();
  await machine.getByRole("button", { name: mobileTasks[0] ?? "", pressed: true }).waitFor();
  await touchDrag(dial, 0.5, 0.5, 0.5, 0.04);
  assert.equal(await dial.inputValue(), "100");
  await touchDrag(dial, 0.5, 0.5, 0.5, 1.1, true);
  assert.equal(await dial.inputValue(), "100");
  await touchDrag(patch, 0.16, 0.73, 0.5, 0.73);
  await button("Change connection · Gemini → Linus").waitFor();
  await touchDrag(patch, 0.84, 0.34, 0.16, 0.34);
  await button("Change connection · Claude → Linus").waitFor();
  await touchDrag(patch, 0.16, 0.34, 0.84, 0.34, true);
  await button("Change connection · Claude → Linus").waitFor();
  await button("Change connection · Claude → Linus").tap();
  await button("Change connection · Claude → Grace").waitFor();
  await page.reload();
  await button("Play animation").waitFor();
  await docs.focus();
  await page.keyboard.down("Space");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await machine.getByRole("button", { name: "Codex", exact: true, pressed: true }).waitFor();
  await page.keyboard.up("Space");
  await machine.getByRole("button", { name: "Gemini · Write the docs", pressed: false }).waitFor();
  await docs.press("Space");
  await machine.getByRole("button", { name: "Gemini · Write the docs", pressed: true }).waitFor();
  assert.deepEqual(errors, []);
  writeFileSync(
    resolve(output, "report.json"),
    JSON.stringify({
      ok: true,
      screenshots: [
        "desktop.png",
        "mobile.png",
        "dial-drag.png",
        "cable-drag.png",
        "clock-hover.png",
        "cable-hover.png",
      ],
    }),
  );
} finally {
  await browser.close();
}
