import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, watch, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { translateFor } from "@openbot/i18n";
import { unzipSync } from "fflate";
import { chromium, type Page } from "playwright-core";
import { argument, writeReport } from "./channel-e2e-support";

const name = "obsidian-plugin-e2e";
const root = resolve(import.meta.dirname, "..");
const plugin = join(root, "apps/obsidian-plugin");
const out = join(root, ".openbot-build", name);
const english = translateFor("en");
const executable = argument("obsidian");
const service = new URL(argument("auth-api") ?? "about:blank");
const agentName = argument("agent");
const serverName = argument("server");
const email = argument("email") ?? "openbot-dev-host@example.com";
assert.ok(executable && existsSync(executable), "Pass --obsidian=<path to the desktop executable>.");
assert.ok(agentName, "Pass --agent=<name of a test agent>.");
assert.ok(process.argv.includes("--allow-mutations"), "Pass --allow-mutations to send a message to the test agent.");
assert.ok(
  service.protocol === "http:" && ["localhost", "127.0.0.1"].includes(service.hostname) && service.port,
  "Pass --auth-api=<local development account service URL>.",
);

const run = randomBytes(8).toString("hex");
const sampleToken = randomBytes(32).toString("base64url");
const selected = `Selected sample ${run}`;
const excluded = `Private paragraph ${run}`;
const completed: string[] = [];

function developmentAccount() {
  let code: string | null = null;
  let session: string | null = null;
  const revoked = Promise.withResolvers<boolean>();
  const proxy = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (!pathname.startsWith("/v1/") && !pathname.startsWith("/v2/remote/"))
        return new Response(null, { status: 404 });
      const headers = new Headers(request.headers);
      headers.delete("host");
      headers.delete("content-length");
      if (session && headers.get("Authorization") === `Bearer ${sampleToken}`)
        headers.set("Authorization", `Bearer ${session}`);
      const response = await fetch(`${service.origin}${pathname}`, {
        method: request.method,
        redirect: "error",
        headers,
        body: request.body ? await request.arrayBuffer() : undefined,
      });
      if (pathname === "/v1/auth/email/start" && response.ok) {
        const value = await response.clone().json();
        if (isDynamicRecord(value) && isString(value.developmentCode)) code = value.developmentCode;
      }
      if (pathname === "/v1/mobile-auth/email/verify" && response.ok) {
        const value = await response.json();
        assert.ok(isDynamicRecord(value) && isString(value.sessionToken));
        session = value.sessionToken;
        return Response.json({ ...value, sessionToken: sampleToken });
      }
      if (pathname === "/v1/mobile-auth/session" && request.method === "DELETE") revoked.resolve(response.ok);
      return response;
    },
  });
  return {
    url: `http://localhost:${proxy.port}`,
    code: () => {
      assert.ok(code, "The local account service did not return a development code.");
      return code;
    },
    revoked: revoked.promise,
    close: () => proxy.stop(true),
  };
}

function prepareVault(profile: string): void {
  const vault = join(profile, "Sample");
  const config = join(vault, ".obsidian");
  const files = unzipSync(readFileSync(join(plugin, "dist/openbot.zip")));
  const folder = join(config, "plugins/openbot");
  mkdirSync(folder, { recursive: true });
  for (const file of ["main.js", "manifest.json", "styles.css"]) {
    const bytes = files[`openbot/${file}`];
    assert.ok(bytes?.length, `The plugin archive is missing ${file}.`);
    writeFileSync(join(folder, file), bytes);
  }
  writeFileSync(join(config, "community-plugins.json"), JSON.stringify(["openbot"]));
  writeFileSync(join(vault, "Example.md"), `${selected} ${sampleToken}\n\n${excluded}\npassword: test-private-value\n`);
  writeFileSync(
    join(profile, "obsidian.json"),
    JSON.stringify({ updateDisabled: true, vaults: { [run]: { path: vault, ts: Date.now(), open: true } } }),
  );
}

async function testPanel(page: Page, account: ReturnType<typeof developmentAccount>, agent: string): Promise<void> {
  await page.waitForURL(/^app:\/\/obsidian\.md\//u);
  await page.evaluate((id) => {
    localStorage.setItem(`enable-plugin-${id}`, "true");
    localStorage.setItem("language", "en");
  }, run);
  await page.reload();
  await page.waitForFunction("window.app?.workspace?.layoutReady && window.app.plugins.plugins.openbot !== undefined");
  await page.evaluate('app.workspace.getLeaf().openFile(app.vault.getFileByPath("Example.md"))');
  assert.equal(await page.evaluate('app.commands.executeCommandById("openbot:open-chat")'), true);
  const button = (label: string) => page.getByRole("button", { name: label, exact: true });
  const emailField = page.getByRole("textbox", { name: english("extension.signIn.email"), exact: true });
  await emailField.fill(email);
  await page.getByText(english("extension.obsidian.service"), { exact: true }).click();
  const address = page.getByRole("textbox", { name: english("extension.obsidian.service") });
  await address.fill("http://insecure.invalid");
  await button(english("account.login.sendCode")).click();
  await page.getByText(english("extension.obsidian.invalidService")).waitFor();
  await address.fill(account.url);
  await button(english("account.login.sendCode")).click();
  const code = page.getByRole("textbox", { name: english("account.otp.label") });
  await code.waitFor();
  await code.fill(account.code());
  await button(english("common.continue")).click();
  const editor = page.getByRole("textbox", { name: english("composer.placeholder.message", { name: agent }) });
  async function chooseAgent() {
    if (serverName)
      await page
        .getByRole("combobox", { name: english("app.page.serverFallback") })
        .selectOption({ label: serverName });
    await page.getByRole("combobox", { name: english("chat.message.agentFallback") }).selectOption({ label: agent });
    await editor.waitFor();
  }
  await chooseAgent();
  completed.push("Sign in to a local service and choose an agent");
  const duplicate = async () => {
    await page.evaluate(
      'app.workspace.duplicateLeaf(app.workspace.getLeavesOfType("openbot-chat")[0], "split").then(() => undefined)',
    );
    await button(english("account.menu.signOut")).nth(1).waitFor();
  };
  await duplicate();
  await page.evaluate("app.workspace.getLeavesOfType('openbot-chat')[1].detach()");
  await button(english("account.menu.signOut")).nth(1).waitFor({ state: "detached" });
  await button(english("extension.obsidian.attachNote")).click();
  await page.getByText(english("extension.obsidian.note", { name: "Example.md" }), { exact: true }).click();
  const preview = await page.getByText(/\[redacted\]/u).innerText();
  assert.ok(preview.includes(excluded) && !preview.includes("test-private-value") && !preview.includes(sampleToken));
  await button(english("common.remove")).click();
  completed.push("Close a split, then preview and remove a redacted note in the other panel");
  await button(english("extension.obsidian.attachNote")).click();
  await button(english("extension.obsidian.attachSelection")).click();
  await page.getByText(english("extension.obsidian.noSelection")).waitFor();
  assert.equal(await button(english("common.remove")).count(), 0, "The full note is still attached.");
  completed.push("Clear the full note when a selection is empty");
  await button(english("extension.obsidian.attachNote")).click();
  await button(english("common.remove")).waitFor();
  const askAboutSelection = (spaceOnly: boolean) =>
    page.evaluate(
      `(() => {
        const leaf = app.workspace.getMostRecentLeaf();
        app.workspace.setActiveLeaf(leaf, { focus: true });
        const editor = leaf.view.editor;
        editor.focus();
        const text = editor.getLine(0);
        const start = ${spaceOnly} ? text.indexOf(" ") : 0;
        editor.setSelection({ line: 0, ch: start }, { line: 0, ch: ${spaceOnly} ? start + 1 : text.length });
        return app.commands.executeCommandById("openbot:ask-about-selection");
      })()`,
    );
  assert.equal(await askAboutSelection(true), true);
  await button(english("common.remove")).waitFor({ state: "detached" });
  completed.push("Clear a previous note when the editor command selects only a space");
  await page.evaluate('app.workspace.detachLeavesOfType("openbot-chat")');
  await editor.waitFor({ state: "detached" });
  assert.equal(await askAboutSelection(false), true);
  await chooseAgent();
  await page.getByText(english("extension.obsidian.selection", { name: "Example.md" }), { exact: true }).click();
  const selection = await page.getByText(`${selected} [redacted]`, { exact: true }).innerText();
  assert.ok(!selection.includes(sampleToken));
  completed.push("Mask the saved session when a selection opens the closed panel");
  await editor.fill(`Reply with the single word ready. Do not use tools. Obsidian check ${run}`);
  await button(english("agent.dock.send")).click();
  const history = page.getByRole("log", { name: english("agent.dock.mainChat") });
  const delivered = await history.getByText(selected).innerText({ timeout: 60_000 });
  assert.ok(delivered.includes(`Obsidian check ${run}`) && delivered.includes(`${selected} [redacted]`));
  assert.ok(!delivered.includes(excluded) && !delivered.includes(sampleToken));
  completed.push("Read the message back from the server with only the selection");
  await duplicate();
  await button(english("account.menu.signOut")).first().click();
  await emailField.nth(1).waitFor();
  assert.equal(await address.first().inputValue(), account.url);
  assert.equal(await address.nth(1).inputValue(), account.url);
  assert.ok(await page.evaluate('!app.secretStorage.getSecret("openbot-session-v1")'));
  const timeout = AbortSignal.timeout(15_000);
  assert.ok(
    await Promise.race([account.revoked, once(timeout, "abort").then(() => false)]),
    "The account service did not revoke the session.",
  );
  completed.push("Sign out both panels and revoke the session");
}

execFileSync("bun", ["run", "build"], { cwd: plugin, stdio: "inherit" });
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(out, "profile-"));
prepareVault(profile);
const account = developmentAccount();
const watcher = watch(profile);
const child = spawn(
  executable,
  [`--user-data-dir=${profile}`, "--remote-debugging-port=0", "--use-mock-keychain", "--disable-background-networking"],
  { env: { ...process.env, HOME: profile }, stdio: "ignore" },
);
const closed = once(child, "close");
const signal = AbortSignal.timeout(30_000);
let passed = false;
try {
  const file = join(profile, "DevToolsActivePort");
  while (!existsSync(file)) await once(watcher, "change", { signal });
  const [port] = readFileSync(file, "utf8").split("\n");
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  try {
    const [context] = browser.contexts();
    assert.ok(context);
    const page = context.pages()[0] ?? (await context.waitForEvent("page"));
    await testPanel(page, account, agentName);
    passed = true;
  } finally {
    await browser.close();
  }
} finally {
  watcher.close();
  if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
  await closed;
  await account.close();
  rmSync(profile, { recursive: true, force: true });
  writeReport(name, { passed, completed });
}
