import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { app, BrowserWindow, webContents } from "electron";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";

const reportPath = requiredArgument("report");
const runId = requiredArgument("run-id");
const profileRoot = join(dirname(reportPath), randomUUID());
const cases: string[] = [];
const server = createServer((request, response) => {
  const name = new URL(request.url ?? "/", "http://127.0.0.1").pathname.slice(1);
  response.setHeader("content-type", "text/html; charset=utf-8");
  response.end(page(name));
});

function requiredArgument(name: string): string {
  const value = process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

void main().catch(async (error) => {
  await writeFile(
    reportPath,
    `${JSON.stringify({ status: "failed", runId, cases, reason: String(error) }, null, 2)}\n`,
  );
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  await mkdir(profileRoot, { recursive: true });
  app.setPath("userData", join(profileRoot, "profile"));
  app.setPath("sessionData", join(profileRoot, "session"));
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert(address && typeof address === "object");
  const origin = `http://127.0.0.1:${address.port}`;
  let window: BrowserWindow | undefined;
  let browser: BrowserHost | undefined;
  try {
    await app.whenReady();
    window = new BrowserWindow({ show: false, opacity: 0, width: 800, height: 600 });
    window.show();
    window.focus();
    await window.loadURL("about:blank");
    browser = new BrowserHost(window, join(profileRoot, "downloads"), join(profileRoot, "tabs.json"));
    await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 800, height: 600 } }));
    const host = browser;
    await check(host, origin, "delayed-autosave", "two", true, true, "two", ["input:two:false", "change:two:false"]);
    await check(host, origin, "immediate-autosave", "eleven", true, true, "eleven", [
      "input:eleven:false",
      "change:eleven:false",
    ]);
    await check(host, origin, "sync-replacement", "two", false, true, "two", ["input:two:false", "change:two:false"]);
    await check(host, origin, "rejected-replacement", "two", false, false, "base", [
      "input:two:false",
      "change:two:false",
    ]);
    await check(host, origin, "first-same-initial", "one", false, true, "one", ["input:one:true", "change:one:true"]);
    await check(host, origin, "unique-initial", "mid", false, true, "mid", ["input:mid:true", "change:mid:true"]);
    await check(host, origin, "already-selected", "base", false, true, "base", []);
    await check(host, origin, "missing-option", "absent", false, false, "base", []);
    await check(host, origin, "disabled-option", "two", false, false, "base", []);
    await check(host, origin, "disabled-group", "two", false, false, "base", []);
    await check(host, origin, "ambiguous-option", "two", false, false, "base", []);
    await check(host, origin, "text-fallback", "Compare", false, true, "two", ["input:two:false", "change:two:false"]);
    await check(host, origin, "multi-select", ["two", "one"], false, true, "one", null, ["one", "two"]);
    await writeFile(reportPath, `${JSON.stringify({ status: "passed", runId, cases }, null, 2)}\n`);
  } finally {
    if (browser) await runCauseEffect(browser.destroy());
    window?.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    app.quit();
  }
}

async function check(
  browser: BrowserHost,
  origin: string,
  name: string,
  requested: string | string[],
  awaitSave: boolean,
  expectedSuccess: boolean,
  expectedValue: string,
  expectedEvents: string[] | null,
  expectedSelections?: string[],
): Promise<void> {
  const url = `${origin}/${name}`;
  const existingIds = new Set(webContents.getAllWebContents().map((contents) => contents.id));
  const tab = await runCauseEffect(browser.open(url, "select-test-thread", "select-test-agent", true));
  try {
    const contents = webContents
      .getAllWebContents()
      .find((candidate) => !existingIds.has(candidate.id) && !candidate.isDestroyed() && candidate.getURL() === url);
    assert(contents, `Page contents missing for ${name}.`);
    const result = await runCauseEffect(
      browser.handleDynamicTool({
        threadId: "select-test-thread",
        turnId: `turn-${tab.id}`,
        callId: `call-${tab.id}`,
        ownerAgentId: "select-test-agent",
        namespace: "openbot_browser",
        tool: "run_script",
        arguments: {
          tabId: tab.id,
          script: `await selectOption(role('${name === "multi-select" ? "listbox" : "combobox"}', 'Target'), ${JSON.stringify(Array.isArray(requested) ? requested : [requested])});`,
          finalSnapshot: false,
        },
      }),
    );
    assert.equal(result.success, expectedSuccess, `${name}: tool result`);
    const state = await contents.executeJavaScript(
      "({ value: document.querySelector('#target').value, selected: Array.from(document.querySelector('#target').selectedOptions, option => option.value), events: window.events })",
      true,
    );
    assert.equal(state.value, expectedValue, `${name}: selected value`);
    if (expectedEvents) assert.deepEqual(state.events, expectedEvents, `${name}: input and change events`);
    if (expectedSelections) assert.deepEqual(state.selected, expectedSelections, `${name}: selected values`);
    if (awaitSave) {
      const saved = await contents.executeJavaScript("window.savedResult", true);
      assert.equal(saved.saved, expectedValue, `${name}: saved value`);
      assert.equal(saved.final, expectedValue, `${name}: final value`);
      assert.deepEqual(saved.events, expectedEvents, `${name}: saved events`);
      if (name === "delayed-autosave") {
        await writeFile(join(dirname(reportPath), "fixed-page.png"), (await contents.capturePage()).toPNG());
      }
    }
    cases.push(name);
  } finally {
    await runCauseEffect(browser.close(tab.id));
  }
}

function page(name: string): string {
  const immediate = name === "immediate-autosave";
  const options = immediate
    ? [
        '<option value="">Select</option>',
        '<option value="one">Choose</option>',
        ...["Blue", "Delta", "Eagle", "Fox", "Green", "Harbor", "Iris", "Juniper", "Kite"].map(
          (label, index) => `<option value="${index}">${label}</option>`,
        ),
        '<option value="eleven">Compare</option>',
      ]
    : [
        '<option value="base">Current</option>',
        '<option value="one">Choose</option>',
        '<option value="mid">Specific</option>',
        '<option value="next">Another</option>',
        '<option value="two">Compare</option>',
      ];
  if (name === "first-same-initial") options[0] = '<option value="base">Starting</option>';
  if (name === "disabled-option") options[4] = '<option value="two" disabled>Compare</option>';
  if (name === "disabled-group")
    options[4] = '<optgroup label="Unavailable" disabled><option value="two">Compare</option></optgroup>';
  if (name === "ambiguous-option") options.push('<option value="two">Other</option>');
  const saveMode = name === "delayed-autosave" ? "delayed" : immediate ? "immediate" : name;
  return `<!doctype html><html><body><h1>Select autosave check</h1><label for="target">Target</label>
    <select id="target" aria-label="Target" ${name === "multi-select" ? 'multiple size="5"' : ""}>${options.join("")}</select>
    <p>First saved value: <output id="saved">None yet</output></p>
    <p>Current menu value: <output id="current">base</output></p>
    <p>Change events:</p><ol id="event-list"></ol>
    <script>
      window.events = [];
      window.savedResult = new Promise(resolve => { window.finishSave = resolve; });
      const select = document.querySelector('#target');
      select.addEventListener('input', event => window.events.push('input:' + event.target.value + ':' + event.isTrusted));
      select.addEventListener('change', event => {
        const value = event.target.value;
        window.events.push('change:' + value + ':' + event.isTrusted);
        const row = document.createElement('li');
        row.textContent = value + ' (' + (event.isTrusted ? 'native' : 'page event') + ')';
        document.querySelector('#event-list').append(row);
        document.querySelector('#current').textContent = value;
        const mode = '${saveMode}';
        if (mode === 'delayed' || mode === 'immediate' || mode === 'sync-replacement' || mode === 'rejected-replacement') {
          const replace = () => {
            const replacement = select.cloneNode(true);
            if (mode === 'immediate') replacement.options[0].remove();
            replacement.value = mode === 'rejected-replacement' ? 'base' : value;
            select.replaceWith(replacement);
            document.querySelector('#saved').textContent = value;
            document.querySelector('#current').textContent = replacement.value;
            window.finishSave({ saved: value, final: replacement.value, events: window.events });
          };
          if (mode === 'sync-replacement') replace();
          else if (mode === 'delayed') setTimeout(replace, 180);
          else if (mode === 'immediate') setTimeout(replace, 0);
          else replace();
        }
      });
    </script></body></html>`;
}
