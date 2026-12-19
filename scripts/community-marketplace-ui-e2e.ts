import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Locator, type Page } from "playwright-core";

const output = resolve(import.meta.dirname, "../.openbot-build/dev-automation/community-marketplace-ui-e2e");
const address = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(address, "Pass --storybook=<url> with this worktree's Storybook URL.");
const storybook = new URL(address);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(storybook.hostname), "Use a local Storybook.");
mkdirSync(output, { recursive: true });

const steps: string[] = [];
const errors: string[] = [];
const shots: string[] = [];
const button = (parent: Page | Locator, name: string) => parent.getByRole("button", { name, exact: true });
const browser = await chromium.launch({ channel: "chrome" });
const desktop = { width: 1440, height: 900 };
const page = await browser.newPage({ viewport: desktop, reducedMotion: "reduce" });
page.setDefaultTimeout(12_000);
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.text().includes("[STRICT_READ_UNTRACKED]")) errors.push(message.text());
});
const market = page.getByRole("region", { name: "Marketplace", exact: true });
const dialog = page.getByRole("dialog");
const input = (name: string) => dialog.getByRole("textbox", { name, exact: true });
const message = (text: string) => page.getByText(text, { exact: true }).first().waitFor();

async function open(story: string) {
  const url = new URL("iframe.html", storybook);
  url.searchParams.set("id", `settings-marketplace--${story}`);
  url.searchParams.set("viewMode", "story");
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  await (story === "new-version" ? dialog : market).waitFor({ timeout: 45_000 });
}

async function capture(name: string) {
  const controls = await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((ready) => requestAnimationFrame(() => requestAnimationFrame(() => ready())));
    const overlays = document.querySelectorAll(
      "[role=dialog], [role=alertdialog], [role=menu], [role=listbox], input:focus, textarea:focus, select:focus",
    );
    return {
      overlays: Array.from(overlays, (control) => {
        const { boxShadow, border, outline } = getComputedStyle(control);
        return { role: control.getAttribute("role") ?? control.tagName, boxShadow, border, outline };
      }),
      icons: Array.from(document.querySelectorAll("button svg"), (icon) => {
        const { width, height } = icon.getBoundingClientRect();
        return { name: icon.closest("button")?.getAttribute("aria-label"), width, height };
      }),
    };
  });
  writeFileSync(resolve(output, `${name}.json`), JSON.stringify(controls, null, 2));
  await page.screenshot({ path: resolve(output, `${name}.png`), animations: "disabled" });
  shots.push(name);
}

async function submit(kind: string, name: string) {
  await button(market, "Submit").click();
  const type = dialog.getByRole("combobox", { name: "Type" });
  assert.equal(await type.inputValue(), kind);
  await input("Name").fill(name);
  await input("Tagline").fill("A public example for the community.");
  assert.equal(await input("Version").inputValue(), "1.0.0");
}

async function sent(name: string, action = "Submit for review") {
  await button(dialog, action).click();
  await dialog.waitFor({ state: "hidden" });
  await market.getByRole("heading", { name, exact: true, level: 3 }).waitFor();
  await message(`Submitted ${name} for review.`);
  await market.getByRole("button", { name: `${name} In review`, exact: true }).waitFor();
}

async function submissions() {
  await open("apps");
  await button(market, "Open Garden Watch").waitFor();
  await button(market, "Open Archive Search").waitFor();
  await capture("apps");
  await market.getByRole("tab", { name: "Verified" }).click();
  await button(market, "Open Garden Watch").waitFor({ state: "hidden" });
  await button(market, "Open Archive Search").waitFor();
  await capture("verified-apps");
  await market.getByRole("tab", { name: "All" }).click();
  await button(market, "Open Garden Watch").waitFor();
  await button(market, "Open Archive Search").waitFor();
  steps.push("Verified hides Garden Watch and keeps Archive Search. All restores both apps.");
  await submit("app", "Daily Weather");
  const url = input("MCP server URL");
  await url.fill("http://weather.example.com/mcp");
  await button(dialog, "Submit for review").click();
  await message("Check the submission fields and try again.");
  assert.equal(await url.inputValue(), "http://weather.example.com/mcp");
  await capture("invalid-address");
  await url.fill("https://weather.example.com/mcp");
  await sent("Daily Weather");
  await message("https://weather.example.com/mcp");
  await capture("in-review");
  steps.push("A rejected address keeps the draft. A corrected submission enters review.");

  for (const [tab, kind, name] of [
    ["Agents", "agent", "Test Planner"],
    ["Skills", "skill", "Check schedule"],
  ] as const) {
    await button(market, tab).click();
    await submit(kind, name);
    await input("Instructions").fill("List pending tasks in date order.");
    await sent(name);
  }
  steps.push("The agent and skill forms submit instructions.");

  await button(market, "Dashboards").click();
  await submit("dashboard", "Weekly overview");
  const chooser = page.waitForEvent("filechooser");
  await button(dialog, "Choose a file").click();
  const markdown = "# Weekly overview\n\n```stats\n8 | Open\n17 | Done\n```";
  await (await chooser).setFiles({ name: "weekly.md", mimeType: "text/markdown", buffer: Buffer.from(markdown) });
  await page.waitForFunction(
    (text) => Array.from(document.querySelectorAll("textarea")).some((field) => field.value === text),
    markdown,
  );
  await sent("Weekly overview");
  await market.getByText("Dashboard Markdown", { exact: true }).click();
  await message(markdown);
  steps.push("An imported dashboard retains its Markdown.");

  await button(market, "Themes").click();
  await submit("theme", "Morning paper");
  const file = page.waitForEvent("filechooser");
  await button(dialog, "Choose a theme file (.json)").click();
  await (await file).setFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await message("Choose a valid OpenBot theme with readable colors.");
  await dialog.getByRole("combobox", { name: "Choose a saved theme" }).selectOption("paper");
  await capture("theme-submission");
  await sent("Morning paper");
  steps.push("A theme submission uses the selected local palette.");
}

async function revisions() {
  await open("changes-requested");
  await message("Please increase the contrast of muted text on the sidebar.");
  await capture("review-feedback");
  await button(market, "Make changes").click();
  assert.equal(await input("Version").inputValue(), "1.2.0");
  await input("What changed").fill("Updated contrast.");
  await sent("Nord Frost");
  await message("Updated contrast.");
  steps.push("A creator addresses review feedback without changing the pending version.");

  await open("submission");
  await button(market, "Edit listing").click();
  await input("Tagline").fill("Daily builds for our team.");
  await sent("Release Radar", "Save and submit");
  await message("Daily builds for our team.");
  await message("Version 1.1.0 stays available until OpenBot approves the change.");
  steps.push("A metadata update enters review and keeps the published version available.");

  await open("new-version");
  assert.equal(await input("Version").inputValue(), "1.1.1");
  await input("Version").fill("1.1.0");
  await button(dialog, "Submit version").click();
  await message("Enter a version higher than the listed version.");
  await input("Version").fill("2.0.0");
  await input("What changed").fill("New weekly report.");
  await sent("Release Radar", "Submit version");
  await message("Version 2.0.0");
  await message("New weekly report.");
  await message("Version 1.1.0");
  await capture("version-history");
  steps.push("The form rejects the published version and keeps version history after an update.");
}

async function browse() {
  await open("dashboards");
  await button(market, "Open Release Radar").waitFor();
  await capture("dashboards");
  await market.getByRole("tab", { name: "Verified" }).click();
  await button(market, "Open Release Radar").waitFor({ state: "hidden" });
  await button(market, "Open Team Pulse").waitFor();
  await market.getByRole("tab", { name: "All" }).click();
  await market.getByRole("searchbox").fill("radar");
  await button(market, "Open Team Pulse").waitFor({ state: "hidden" });
  await button(market, "Add Release Radar").click();
  await button(market, "Choose an agent").waitFor();
  await button(market, "Add Release Radar").click();
  await message("Added Release Radar to the dashboard.");
  await button(market, "Open Release Radar").waitFor();
  steps.push("Verified filtering and search show the matching dashboards. An installed dashboard can be opened.");

  await open("themes");
  await capture("themes");
  await button(market, "Use Paper").click();
  await button(market, "Use Graphite").waitFor();
  await message("Applied the Paper theme.");
  steps.push("Applying a theme makes the previous theme selectable.");

  await open("community-app");
  const confirm = page.getByRole("alertdialog");
  await button(market, "Connect Garden Watch").click();
  await confirm.getByText("https://garden.example.com/mcp", { exact: true }).waitFor();
  await capture("connect");
  await button(confirm, "Cancel").click();
  await button(market, "Connect Garden Watch").click();
  await button(confirm, "Connect").click();
  await button(market, "Open Garden Watch").waitFor();
  steps.push("An app shows its endpoint before connection. Cancellation leaves it disconnected.");

  await page.setViewportSize({ width: 380, height: 760 });
  await open("themes");
  await capture("narrow-themes");
  await button(market, "Submit").click();
  await dialog.waitFor();
  await capture("narrow-form");
  await button(dialog, "Cancel").click();
  await button(market, "Dashboards").click();
  await button(market, "Open Team Pulse").click();
  await button(market, "Add Team Pulse").waitFor();
  await capture("narrow-dashboard");
  await page.setViewportSize(desktop);
  steps.push("The narrow layout supports category switching, submission cancellation and dashboard details.");
}

async function installAccess() {
  for (const story of ["joined-member", "joined-older-host"]) {
    await open(story);
    await button(market, "Agents").click();
    await market.getByRole("searchbox").fill("Release Manager");
    const listing = button(market, "Open Release Manager").first();
    await listing.waitFor();
    await button(market, "Add Release Manager").waitFor({ state: "hidden" });
    await listing.click();
    await button(market, "Copy link").waitFor();
    await button(market, "Add agent").waitFor({ state: "hidden" });
    await capture(story);
    await button(market, "Open Release notes").click();
    await market.getByRole("heading", { name: "Release notes", exact: true }).waitFor();
    await button(market, "Copy link").waitFor();
    await button(market, "Add Release notes to agents").waitFor({
      state: story === "joined-member" ? "hidden" : "visible",
    });
    await capture(`${story}-skill`);
  }
  steps.push(
    "A member can browse agents and skills. An owner on an older host can still manage skills. Neither can install an agent.",
  );
}

async function recovery() {
  await open("retry-submissions");
  await button(market, "Retry").click();
  await button(market, "Refresh submissions").waitFor();
  await button(market, "Submit").click();
  await button(dialog, "Cancel").click();
  steps.push("Retry restores the submission controls after a failed account request.");

  await open("custom-server-add");
  await button(market, "Save").click();
  await message("OpenBot cannot save this MCP server configuration.");
  await capture("invalid-server");
  await open("custom-server-sign-in-app");
  await button(market, "Test connection").click();
  await page.getByText(/^The sign-in server cannot register OpenBot as an app/).waitFor();
  await capture("server-test");
  steps.push("Custom server validation and failed connection tests surface the error.");

  await open("plugin-key-connect");
  await market
    .getByRole("button", { name: /^Connect( Resend)?$/ })
    .first()
    .click();
  const key = dialog.getByLabel(/^API key/);
  await key.fill("rejected-key");
  await button(dialog, "Connect").click();
  await message("Resend refused the credential: 401 Unauthorized.");
  await capture("plugin-rejected");
  await key.fill("good-key");
  await button(dialog, "Connect").click();
  await dialog.waitFor({ state: "hidden" });
  steps.push("A rejected credential can be corrected in the same nested connection dialog.");
}

async function feedback() {
  await open("feedback");
  const play = (step: string) => button(page.getByRole("listitem").filter({ hasText: step }), "Play").click();
  await play("Install a skill on 2 agents");
  await button(page, "Undo").click();
  await message("The change to Web research is undone.");
  await play("No server selected");
  await message("Select a local server to connect this app.");
  await play("Submission fails");
  await message("Could not submit Garden Watch. Try again.");
  await capture("notifications");
  steps.push("The feedback map shows success, warning and error notifications and handles Undo.");
}

try {
  await submissions();
  await revisions();
  await browse();
  await installAccess();
  await recovery();
  await feedback();
  assert.deepEqual(errors, [], "Marketplace UI errors");
} catch (error) {
  await capture("failure");
  throw error;
} finally {
  writeFileSync(resolve(output, "report.json"), JSON.stringify({ steps, shots, errors }, null, 2));
  await browser.close();
}
process.stdout.write(`Marketplace UI completed ${steps.length} flows. See ${output}.\n`);
