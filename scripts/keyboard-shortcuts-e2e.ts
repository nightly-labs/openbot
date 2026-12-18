import assert from "node:assert/strict";
import { resolve } from "node:path";
import {
  CHAT_VISUAL_FRAME_SANDBOX,
  CHAT_VISUAL_KEY_DOWN,
  chatVisualDocument,
  parseChatVisualMessage,
} from "@openbot/contracts/chat-visual";
import { redactText } from "@openbot/logging";
import { chromium, type Page } from "playwright-core";
import { connectChannelE2e, writeReport } from "./channel-e2e-support";
import { signInDevHost } from "./remote-perf-support";
import { readScriptArguments } from "./script-arguments";

const args = readScriptArguments({
  usage:
    "bun scripts/keyboard-shortcuts-e2e.ts --allow-mutations [--service=app|test-client] [--auth-api=<local url>] [--browser-executable=<path>]",
  options: {
    service: { type: "string" },
    "allow-mutations": { type: "boolean" },
    "auth-api": { type: "string" },
    "browser-executable": { type: "string" },
  },
});
if (!args) process.exit(0);
const service = args.values.service ?? "app";
assert.ok(service === "app" || service === "test-client");
const api = args.values["auth-api"];
const executablePath = args.values["browser-executable"];
const name = `keyboard-shortcuts-${service}`;
const shortcutsKey = "openbot:keyboard-shortcuts";
const out = resolve(import.meta.dirname, "../.openbot-build", name);
const checks: string[] = [];
const errors: string[] = [];

function watchPage(page: Page): void {
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (error) => errors.push(redactText(error.message)));
  page.on("console", (message) => {
    if (message.text().startsWith("[hotkeys]")) errors.push(redactText(message.text()));
  });
}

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
  await page.goto("data:text/html,<!doctype html>");
  await page.evaluate(
    ({ sandbox, html }) => {
      const frame = document.createElement("iframe");
      frame.sandbox.value = sandbox;
      frame.srcdoc = html;
      document.body.append(frame);
    },
    { sandbox: CHAT_VISUAL_FRAME_SANDBOX, html: chatVisualDocument("<button>Count</button>") },
  );
  await page.keyboard.down("Control");
  await page.frameLocator("iframe").getByRole("button", { name: "Count" }).focus();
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

async function checkDesktopNavigation(page: Page, mac: boolean) {
  const mod = mac ? "Meta" : "Control";
  const chief = page.getByRole("textbox", { name: "Message Chief", exact: true });
  const research = page.getByRole("textbox", { name: "Message Research", exact: true });
  await page.keyboard.press(`${mod}+1`);
  await chief.waitFor();
  await page.keyboard.press(`${mod}+2`);
  await research.waitFor();
  await page.keyboard.press(mac ? "Meta+BracketLeft" : "Alt+ArrowLeft");
  await chief.waitFor();
  await page.keyboard.press(mac ? "Meta+BracketRight" : "Alt+ArrowRight");
  await research.waitFor();
  await pressKey(page, { key: "1", code: "Numpad1", metaKey: mac, ctrlKey: !mac });
  await chief.waitFor();
  passed("desktop changes agents from the number row and keypad and goes back and forward");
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

async function checkAgentFolders(page: Page, modifier: string) {
  const sidebar = page.getByRole("navigation", { name: "Chat list", exact: true });
  const research = sidebar.getByRole("button", { name: /^Research,/ });
  const folderName = `Shortcuts ${crypto.randomUUID().slice(0, 8)}`;
  const folder = sidebar.getByRole("button", { name: folderName });
  const previous = async (name: string) => {
    await page.keyboard.press(`${modifier}+Alt+ArrowUp`);
    await page.getByRole("textbox", { name: `Message ${name}`, exact: true }).waitFor();
    await page.keyboard.press(`${modifier}+Alt+ArrowDown`);
    await page.getByRole("textbox", { name: "Message Chief", exact: true }).waitFor();
  };
  await sidebar
    .getByRole("region", { name: "Unassigned" })
    .getByRole("button", { name: /^Research,/ })
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Move to", exact: true }).hover();
  await page.getByRole("menuitem", { name: "New folder", exact: true }).click();
  const input = page.getByRole("textbox", { name: "New folder name" });
  await input.fill(folderName);
  await input.press("Enter");
  await folder.waitFor();
  try {
    await folder.click();
    await research.waitFor({ state: "hidden" });
    await previous("Launch");
    await folder.click();
    await research.waitFor();
    await previous("Research");
  } finally {
    await folder.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
    const dialog = page.getByRole("alertdialog", { name: `Delete ${folderName}?` });
    await dialog.getByRole("button", { name: "Delete" }).click();
    await dialog.waitFor({ state: "detached" });
    await folder.waitFor({ state: "hidden" });
  }
}

async function blockMicrophone(page: Page) {
  const microphone = await page.evaluateHandle(() => {
    const calls = { count: 0 };
    navigator.mediaDevices.getUserMedia = async () => {
      calls.count++;
      throw new Error("Unexpected microphone request");
    };
    return calls;
  });
  return () => microphone.evaluate((calls) => calls.count);
}

async function checkArchivedDictation(page: Page, mac: boolean) {
  const shortcut = { key: "D", code: "KeyD", metaKey: mac, ctrlKey: !mac, shiftKey: true };
  assert.equal(await pressKey(page, { ...shortcut, repeat: true }, true), false, "Dictation was unavailable in chat.");
  const freeArea = page.getByLabel("Sidebar free area", { exact: true });
  await freeArea.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Deleted channels", exact: true }).click();
  try {
    await page.getByRole("button", { name: /^Beta feedback,/ }).click();
    await page.getByText("Deleted channel. Preview only.", { exact: true }).waitFor();
    assert.ok(await pressKey(page, shortcut, true), "A read-only channel took the dictation shortcut.");
  } finally {
    await page
      .getByRole("navigation", { name: "Chat list" })
      .getByRole("button", { name: /^Chief,/ })
      .click();
    await freeArea.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Hide deleted channels", exact: true }).click();
  }
}

async function checkThreads(page: Page, modifier: string) {
  const draft = page.getByRole("textbox", { name: "New thread with Chief" });
  const main = page.getByRole("textbox", { name: "Message Chief", exact: true });
  const tab = page.getByRole("tab", { name: "New thread", exact: true });
  assert.equal(await tab.count(), 0, "Close the draft thread before this check.");
  await page.keyboard.press(`${modifier}+Shift+o`);
  await draft.waitFor();
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await main.waitFor();
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await draft.waitFor();
  await tab.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Close tab", exact: true }).click();
  await main.waitFor();
  passed("a draft thread opens, switches in both directions, and closes");
}

async function checkShortcuts(page: Page, client: "web" | "desktop") {
  const mac = await page.evaluate(() => navigator.platform.toLowerCase().includes("mac"));
  const modifier = mac ? "Meta" : "Control";
  const primary = { metaKey: mac, ctrlKey: !mac };
  const composer = page.getByRole("textbox", { name: "Message Chief", exact: true });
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
  if (!(await composer.isVisible())) {
    await page
      .getByRole("navigation", { name: "Chat list", exact: true })
      .getByRole("button", { name: /^Chief,/ })
      .click({ timeout: 60_000 });
  }
  await page.evaluate(
    ({ key, mac }) => {
      const primary = { ctrl: !mac, meta: mac };
      localStorage.setItem(
        key,
        JSON.stringify({
          globalSearch: { ...primary, code: "KeyD", alt: false, shift: true },
          toggleSidebar: { ...primary, code: "ArrowUp", alt: true, shift: false },
          showShortcuts: { ...primary, code: "ArrowDown", alt: true, shift: false },
        }),
      );
    },
    { key: shortcutsKey, mac },
  );
  await page.reload({ waitUntil: "commit" });
  await composer.focus();
  const microphoneRequests = await blockMicrophone(page);
  await openAndCloseSearch(`${modifier}+Shift+d`);
  const sidebar = page.getByRole("navigation", { name: "Chat list", exact: true });
  await page.keyboard.press(`${modifier}+Alt+ArrowUp`);
  await sidebar.waitFor({ state: "hidden" });
  await page.keyboard.press(`${modifier}+Alt+ArrowUp`);
  await sidebar.waitFor();
  await page.keyboard.press(`${modifier}+Alt+ArrowDown`);
  await page.getByText("Used by Search everything", { exact: true }).waitFor();
  await page.getByText("Used by Show or hide the sidebar", { exact: true }).waitFor();
  const taken = page.getByText("Used by Show keyboard shortcuts", { exact: true });
  await taken.waitFor();
  await change.click();
  await page.keyboard.press(`${modifier}+Alt+ArrowDown`);
  await taken.nth(1).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await microphoneRequests(), 0);
  const reset = page.getByRole("button", { name: "Reset all", exact: true });
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  await agents.click();
  await composer.waitFor();
  passed(`${client} keeps saved shortcuts that use the new default keys and shows the conflicts until reset`);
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
  await reset.waitFor();
  if (client === "web") {
    await page.getByRole("button", { name: "Change the shortcut for Go back" }).click();
    await page.keyboard.press("Control+F7");
    await page.getByRole("button", { name: "Change the shortcut for Go forward" }).click();
    await page.keyboard.press("Control+F8");
  }
  await agents.click();
  await composer.waitFor();
  if (client === "web") await checkWebHistory(page);
  assert.ok(await pressKey(page, search), "The old search shortcut stayed active.");
  await openAndCloseSearch("Control+Alt+e");
  passed(`${client} opens settings with Shift+7 for slash, refuses a conflict, and applies a new shortcut`);

  try {
    await checkArchivedDictation(page, mac);
    assert.equal(await microphoneRequests(), 0);
    passed(`${client} ignores the dictation shortcut in a read-only channel`);
  } finally {
    await page.reload({ waitUntil: "commit" });
  }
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

  const hash = { key: "#", code: "Backslash", ctrlKey: true };
  await page.keyboard.press(`${modifier}+Slash`);
  await change.click();
  await pressKey(page, hash);
  await reset.waitFor();
  await agents.click();
  await composer.focus();
  await pressKey(page, hash);
  await query.press("Escape");
  await dialog.waitFor({ state: "detached" });
  passed(`${client} accepts German Control+#`);
  const searchKeys = mac ? ["Control+ArrowDown", "Control+1"] : ["Control+ArrowDown"];
  for (const shortcut of searchKeys) {
    await page.keyboard.press(`${modifier}+Slash`);
    await change.click();
    await page.keyboard.press(shortcut);
    await agents.click();
    await composer.focus();
    await page.keyboard.press(shortcut);
    await query.fill("Research");
    await dialog.getByRole("option").first().waitFor();
    await query.press(shortcut);
    await dialog.waitFor({ state: "detached" });
    await composer.waitFor();
    passed(`${client} toggles search with ${shortcut} without selecting a result`);
  }
  await page.keyboard.press(`${modifier}+Slash`);
  await reset.click();
  await reset.waitFor({ state: "hidden" });
  await agents.click();
  await composer.waitFor();

  const chatSearch = page.getByRole("search", { name: "Search conversation" });
  const field = chatSearch.getByRole("searchbox");
  await page.keyboard.press(`${modifier}+f`);
  await field.fill("launch");
  const first = chatSearch.getByText(/^1\/(?:[2-9]|[1-9]\d+)$/);
  await first.waitFor();
  await field.press(`${modifier}+g`);
  await chatSearch.getByText(/^2\/(?:[2-9]|[1-9]\d+)$/).waitFor();
  await field.press(`${modifier}+Shift+g`);
  await first.waitFor();
  await field.press("Shift+Escape");
  await page.waitForFunction((editor) => document.activeElement === editor, await composer.elementHandle());
  assert.equal(await field.inputValue(), "launch");
  await field.press("Escape");
  await chatSearch.waitFor({ state: "detached" });
  passed(`${client} moves between search results and focuses the message box without closing search`);

  await page.keyboard.press(`${modifier}+Comma`);
  await page.getByRole("tab", { name: "Keyboard" }).waitFor();
  assert.ok(await pressKey(page, composingEscape), "Settings took Escape during composition.");
  if (client === "desktop") {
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

  if (client === "desktop") await checkDesktopNavigation(page, mac);
  await checkAgentFolders(page, modifier);
  passed(`${client} skips collapsed folders in both directions and includes expanded folders`);
  await checkThreads(page, modifier);
}

async function checkWeb(address: string) {
  const url = new URL(address);
  assert.equal(url.hostname, "localhost");
  const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
  try {
    const page = await browser.newPage({ locale: "en-US", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" });
    watchPage(page);
    await page.addInitScript(() => Object.defineProperty(navigator, "platform", { value: "Win32" }));
    await signInDevHost(page, url.origin, out);
    await checkShortcuts(page, "web");
    await checkEmbeddedPage(await browser.newPage());
  } finally {
    await browser.close();
  }
}

async function checkDesktop(service: "app" | "test-client") {
  const { page, close } = await connectChannelE2e(name, service);
  try {
    watchPage(page);
    if (service === "test-client")
      await page.getByRole("button", { name: "Open server menu for OpenBot Local Dev Host" }).waitFor();
    assert.equal(
      await page.evaluate((key) => localStorage.getItem(key) === null, shortcutsKey),
      true,
      "Use the dev profile with default shortcuts.",
    );
    try {
      await checkShortcuts(page, "desktop");
    } finally {
      await page.evaluate((key) => localStorage.removeItem(key), shortcutsKey);
      await page.reload({ waitUntil: "commit" });
    }
  } finally {
    await close();
  }
}

try {
  await checkDesktop(service);
  if (api) await checkWeb(api);
} catch (cause) {
  errors.push(redactText(cause instanceof Error ? (cause.stack ?? cause.message) : String(cause)));
} finally {
  if (errors.length) {
    process.exitCode = 1;
    process.stderr.write(`${errors.join("\n")}\n`);
  }
  process.stdout.write(`${writeReport(name, { passed: !errors.length, checks, errors })}\n`);
}
