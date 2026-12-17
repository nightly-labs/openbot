import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CHAT_VISUAL_KEY_DOWN, parseChatVisualMessage } from "@openbot/contracts/chat-visual";
import { redactText } from "@openbot/logging";
import { chromium, type Page } from "playwright-core";
import { readScriptArguments } from "./script-arguments";

const args = readScriptArguments({
  usage: "bun scripts/keyboard-shortcuts-e2e.ts --storybook=<url> [--browser-executable=<path>]",
  options: { storybook: { type: "string" }, "browser-executable": { type: "string" } },
});
if (!args) process.exit(0);
const storybook = args.values.storybook?.replace(/\/$/, "");
assert.ok(storybook, "Pass --storybook=<url> from `bun run storybook`.");
const executablePath = args.values["browser-executable"];
const out = resolve(import.meta.dirname, "../.openbot-build/keyboard-shortcuts-e2e");
const checks: string[] = [];

function passed(check: string): void {
  checks.push(check);
  process.stdout.write(`PASS ${check}\n`);
}

function pressKey(page: Page, input: Omit<KeyboardEventInit, "view">, outside = false): Promise<boolean> {
  return page.evaluate(
    ({ key, outside }) => {
      const target = outside ? document.body : (document.activeElement ?? document.body);
      const options = { ...key, bubbles: true, cancelable: true };
      const accepted = target.dispatchEvent(new KeyboardEvent("keydown", options));
      target.dispatchEvent(new KeyboardEvent("keyup", options));
      return accepted;
    },
    { key: input, outside },
  );
}

async function checkEmbeddedPage(page: Page) {
  await page.goto(`${storybook}/iframe.html?id=conversation-chatvisual--interactive-choice&viewMode=story`, {
    waitUntil: "commit",
  });
  await page.getByRole("button", { name: "Run page", exact: true }).click();
  await page.keyboard.down("Control");
  await page
    .getByTitle("Pick a plan")
    .contentFrame()
    .getByRole("button", { name: /^Count/ })
    .focus();
  const messages = await page.evaluateHandle((method) => {
    const sent: unknown[] = [];
    window.addEventListener("message", (event) => {
      if (event.data?.method === method) sent.push(event.data);
    });
    return sent;
  }, CHAT_VISUAL_KEY_DOWN);
  await page.keyboard.down("k");
  await page.keyboard.down("k");
  await page.keyboard.up("k");
  await page.keyboard.press("f");
  await page.keyboard.up("Control");
  await page.waitForFunction((sent) => sent.length >= 2, messages);
  const keys = (await messages.jsonValue()).map(parseChatVisualMessage);
  assert.deepEqual(
    keys.map((entry) => entry?.type === "key" && entry.key.key),
    ["k", "f"],
  );
  passed("an embedded chat page forwards each shortcut once when a key is held");
}

async function checkDesktopNavigation(page: Page) {
  const chief = page.getByRole("textbox", { name: "Message Chief", exact: true });
  const research = page.getByRole("textbox", { name: "Message Research", exact: true });
  await page.keyboard.press("Meta+1");
  await chief.waitFor();
  await page.keyboard.press("Meta+2");
  await research.waitFor();
  await page.keyboard.press("Meta+BracketLeft");
  await chief.waitFor();
  await page.keyboard.press("Meta+BracketRight");
  await research.waitFor();
  await pressKey(page, { key: "1", code: "Numpad1", metaKey: true });
  await chief.waitFor();
  passed("desktop changes agents from the number row and keypad and goes back and forward");

  await page.keyboard.press("Control+Meta+2");
  await page.getByRole("button", { name: "Open server menu for OpenBot team" }).waitFor();
  await page.getByText("Oh My Pi helper", { exact: true }).first().waitFor();
  await page.keyboard.press("Control+Meta+1");
  await page.getByRole("button", { name: "Open server menu for Local" }).waitFor();
  await chief.waitFor();
  passed("desktop switches to a joined server and returns to the local server");
}

async function checkWebHistory(page: Page) {
  const chief = page.getByRole("textbox", { name: "Message Chief", exact: true });
  const research = page.getByRole("textbox", { name: "Message Research", exact: true });
  await chief.waitFor();
  await page
    .getByRole("navigation", { name: "Chat list" })
    .getByRole("button", { name: /^Research,/ })
    .click();
  await research.waitFor();
  await page.keyboard.press("Control+F7");
  await chief.waitFor();
  await page.keyboard.press("Control+F8");
  await research.waitFor();
  await page.keyboard.press("Control+F7");
  await chief.waitFor();
  passed("web uses custom shortcuts to go back and forward between chats");
}

async function checkThreads(page: Page) {
  await page.goto(`${storybook}/iframe.html?id=web-workspace--threads&viewMode=story`, { waitUntil: "commit" });
  const pricing = page.getByRole("region", { name: "Thread Pricing page copy", exact: true });
  await pricing.waitFor();
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await page.getByRole("region", { name: "Thread Competitor scan", exact: true }).waitFor();
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await pricing.waitFor();
  await page.keyboard.press("Control+Shift+o");
  await page.getByRole("textbox", { name: "New thread with Chief" }).waitFor();
  passed("web moves between threads in both directions and opens a new thread");
}

async function checkShortcuts(page: Page, client: "web" | "desktop") {
  const mac = client === "desktop";
  const modifier = mac ? "Meta" : "Control";
  const primary = { metaKey: mac, ctrlKey: !mac };
  const story = mac ? "app--playground" : "web-workspace--connected";
  const composer = page.getByRole("textbox", { name: /^Message / }).first();
  const dialog = page.getByRole("dialog", { name: "Search OpenBot" });
  const query = dialog.getByRole("combobox");
  const change = page.getByRole("button", { name: "Change the shortcut for Search everything" });
  const agents = page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Agents", exact: true });
  const search = { ...primary, code: "KeyK", key: "k" };
  const custom = { ctrlKey: true, altKey: true, code: "KeyE", key: "e" };
  const composingEscape = { key: "Escape", code: "Escape", keyCode: 229 };
  const openAndCloseSearch = async (shortcut: string) => {
    await page.keyboard.press(shortcut);
    await query.press("Escape");
    await dialog.waitFor({ state: "detached" });
  };
  await page.goto(`${storybook}/iframe.html?id=${story}&viewMode=story`, { waitUntil: "commit" });
  await composer.waitFor({ timeout: 180_000 });
  await composer.focus();
  assert.ok(await pressKey(page, { ...search, isComposing: true }), "Search took a key during text composition.");
  assert.ok(await pressKey(page, { ...search, keyCode: 229 }), "Search took the key that completed composition.");
  assert.equal(await dialog.isVisible(), false);
  passed(`${client} keeps text composition keys`);

  await page.keyboard.down(modifier);
  await page.keyboard.down("k");
  await query.waitFor();
  await query.focus();
  await page.keyboard.down("k");
  await page.keyboard.up("k");
  await page.keyboard.up(modifier);
  await page.keyboard.type("Chief");
  assert.equal(await query.inputValue(), "Chief");
  assert.ok(
    await pressKey(page, { key: "Enter", code: "Enter", keyCode: 229 }),
    "Search took Enter during composition.",
  );
  assert.ok(await pressKey(page, composingEscape), "Search took Escape during composition.");
  assert.equal(await query.inputValue(), "Chief");
  assert.ok(
    await pressKey(page, { ...primary, code: "Slash", key: "/" }, true),
    "The workspace took a key behind a dialog.",
  );
  await query.press(`${modifier}+Slash`);
  await query.press(`${modifier}+k`);
  await dialog.waitFor({ state: "detached" });
  assert.equal(await change.isVisible(), false, "The search dialog let a shortcut open settings.");
  passed(`${client} keeps search open on repeat and blocks workspace shortcuts in search`);

  await pressKey(page, { ...primary, key: "/", code: "Digit7", shiftKey: true });
  await change.click();
  await page.keyboard.press(`${modifier}+f`);
  await page.getByText("Used by Search in chat", { exact: true }).waitFor();
  await pressKey(page, { ...primary, key: "/", code: "Digit7", shiftKey: true });
  await page.getByText("Used by Show keyboard shortcuts", { exact: true }).waitFor();
  await page.keyboard.press("Control+Alt+e");
  const reset = page.getByRole("button", { name: "Reset all", exact: true });
  await reset.waitFor();
  if (!mac) {
    await page.getByRole("button", { name: "Change the shortcut for Go back" }).click();
    await page.keyboard.press("Control+F7");
    await page.getByRole("button", { name: "Change the shortcut for Go forward" }).click();
    await page.keyboard.press("Control+F8");
  }
  await agents.click();
  await composer.waitFor();
  if (!mac) await checkWebHistory(page);
  assert.ok(await pressKey(page, search), "The old search shortcut stayed active.");
  await openAndCloseSearch("Control+Alt+e");
  passed(`${client} opens settings with Shift+7 for slash, refuses a conflict, and applies a new shortcut`);

  await page.reload();
  await composer.focus();
  if (!mac) {
    assert.ok(await pressKey(page, { ...custom, key: "ę", modifierAltGraph: true }), "Search took AltGr+E.");
    assert.equal(await dialog.isVisible(), false);
    passed("web keeps AltGr+E for the Polish letter ę");
  }
  await openAndCloseSearch("Control+Alt+e");
  await page.keyboard.press(`${modifier}+Slash`);
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  await agents.click();
  await composer.waitFor();
  assert.ok(await pressKey(page, custom), "Reset kept the custom search shortcut.");
  await openAndCloseSearch(`${modifier}+k`);
  passed(`${client} restores the shortcut after reload and uses the default after reset`);

  const chatSearch = page.getByRole("search", { name: "Search conversation" });
  const field = chatSearch.getByRole("searchbox");
  await page.keyboard.press(`${modifier}+f`);
  await field.fill("plan");
  const first = chatSearch.getByText(/^1\/[2-9]$/);
  await first.waitFor();
  await field.press(`${modifier}+g`);
  await chatSearch.getByText(/^2\/[2-9]$/).waitFor();
  await field.press(`${modifier}+Shift+g`);
  await first.waitFor();
  await field.press("Shift+Escape");
  await page.waitForFunction((editor) => document.activeElement === editor, await composer.elementHandle());
  assert.equal(await field.inputValue(), "plan");
  await field.press("Escape");
  await chatSearch.waitFor({ state: "detached" });
  passed(`${client} moves between search results and focuses the message box without closing search`);

  await page.keyboard.press(`${modifier}+Comma`);
  await page.getByRole("tab", { name: "Keyboard" }).waitFor();
  assert.ok(await pressKey(page, composingEscape), "Settings took Escape during composition.");
  if (mac) {
    const findSetting = page.getByRole("searchbox", { name: "Search settings" });
    await findSetting.fill("Keyboard");
    assert.ok(
      await pressKey(page, { key: "Enter", code: "Enter", keyCode: 229 }),
      "Settings took Enter during composition.",
    );
    await findSetting.fill("");
  }
  await page.keyboard.press("Escape");
  await composer.waitFor();
  passed(`${client} opens settings from the fixed shortcut and closes them with Escape after composition`);

  const sidebar = page.getByRole("navigation", { name: "Chat list", exact: true });
  await sidebar.waitFor();
  await page.keyboard.press(`${modifier}+b`);
  await sidebar.waitFor({ state: "hidden" });
  await page.keyboard.press(`${modifier}+b`);
  await sidebar.waitFor();
  passed(`${client} hides and shows the sidebar`);

  await page.keyboard.press(`${modifier}+Shift+e`);
  const setup = page.getByRole("main", { name: "Create a new agent" });
  await setup.waitFor();
  assert.ok(await pressKey(page, composingEscape), "Agent setup took Escape during composition.");
  await page.keyboard.press("Escape");
  await setup.waitFor({ state: "detached" });
  await composer.waitFor();
  passed(`${client} opens and cancels agent setup without interrupting composition`);
}

const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
let error: string | undefined;
try {
  for (const client of ["web", "desktop"] as const) {
    const platform = client === "web" ? "Win32" : "MacIntel";
    const page = await browser.newPage({ locale: "en-US", userAgent: `Mozilla/5.0 (${platform})` });
    page.setDefaultTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => {
      errors.push(redactText(error.message));
      process.stderr.write(`${redactText(error.message)}\n`);
    });
    page.on("console", (message) => {
      if (message.text().startsWith("[hotkeys]")) errors.push(redactText(message.text()));
    });
    await page.addInitScript((value) => Object.defineProperty(navigator, "platform", { value }), platform);
    await checkShortcuts(page, client);
    if (client === "web") {
      await checkThreads(page);
      await checkEmbeddedPage(page);
    } else await checkDesktopNavigation(page);
    assert.deepEqual(errors, [], `${client} reported an error`);
    await page.close();
  }
} catch (cause) {
  error = redactText(cause instanceof Error ? (cause.stack ?? cause.message) : String(cause));
  process.exitCode = 1;
} finally {
  await browser.close();
  mkdirSync(out, { recursive: true });
  const report = { passed: error === undefined, checks, error };
  writeFileSync(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  if (error) process.stderr.write(`${error}\n`);
  process.stdout.write(`${resolve(out, "report.json")}\n`);
}
