import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import type { ClientBrowserCommand } from "@openbot/contracts/team-protocol/client-browser-v1";
import { chromium, type Dialog, type Worker } from "playwright-core";

const NAME = "browser-extension-dialog-e2e";
const OUT = resolve(import.meta.dirname, `../.openbot-build/${NAME}`);
const EXTENSION = resolve(OUT, "extension");
const EXECUTOR = resolve(import.meta.dirname, "../apps/browser-extension/src/client-browser-executor.ts");
const FAST_MS = 8_000;
const IDLE_DETACH_MS = 30_000;
const run = crypto.randomUUID().slice(0, 6);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(EXTENSION, { recursive: true });

const entry = resolve(OUT, "entry.ts");
writeFileSync(
  entry,
  `import { installExecutor, runCommand } from ${JSON.stringify(EXECUTOR)};
installExecutor();
Object.assign(globalThis, {
  run: (command) =>
    runCommand(command, {
      groupId: null,
      allow: async () => undefined,
      addToGroup: async () => undefined,
      watchDownloads: async (_url, _allowed, action) => ({ value: await action(), downloads: [] }),
      labels: { working: "Dialog test", takeOver: "Take over", userControl: "You control this page", done: "Done" },
      deadline: Date.now() + 100_000,
    }).then(
      (result) => ({ ok: true, text: result.text }),
      (error) => ({ ok: false, code: error.code ?? "failed", text: String(error.message ?? error) }),
    ),
});
`,
);
const built = await Bun.build({ entrypoints: [entry], outdir: EXTENSION, naming: "background.js", target: "browser" });
assert.ok(built.success, built.logs.map(String).join("\n"));
writeFileSync(
  resolve(EXTENSION, "manifest.json"),
  JSON.stringify({
    manifest_version: 3,
    name: "OpenBot dialog test",
    version: "1.0.0",
    permissions: ["debugger", "tabs", "tabGroups"],
    background: { service_worker: "background.js", type: "module" },
  }),
);

const html = (body: string) =>
  new Response(`<!doctype html><meta charset="utf-8">${body}`, { headers: { "content-type": "text/html" } });
const question = `Closing the dialog will discard your unsaved changes ${run}. Would you like to proceed?`;
const notice = `Saved ${run}`;
const later = `Leave this page ${run}?`;
const framed = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: () =>
    html(`<title>Editor</title>
<button type="button">Close</button>
<script>document.querySelector("button").addEventListener("click", () => {
  document.body.dataset.answer = String(confirm(${JSON.stringify(question)}));
});</script>`),
});
const framedOrigin = `http://localhost:${framed.port}`;
const top = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: () =>
    html(`<title>Outer ${run}</title><h1>Outer page ${run}</h1>
<button type="button" id="save">Save</button>
<button type="button" id="later">Later</button>
<script>document.querySelector("#save").addEventListener("click", () => {
  alert(${JSON.stringify(notice)});
  document.body.dataset.saved = "yes";
});
document.querySelector("#later").addEventListener("click", () => {
  setTimeout(() => confirm(${JSON.stringify(later)}), 1000);
});</script>
<iframe src="${framedOrigin}/editor" style="width:600px;height:200px"></iframe>`),
});
const topUrl = `http://127.0.0.1:${top.port}/`;

const profile = resolve(tmpdir(), `${NAME}-${run}`);
const context = await chromium.launchPersistentContext(profile, {
  channel: "chromium",
  headless: true,
  args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`, "--site-per-process"],
});
interface Step {
  ok: boolean;
  code?: string;
  text: string;
  ms: number;
}
interface Report {
  run: string;
  question: string;
  click?: Step;
  snapshotWhileOpen?: Step;
  screenshotWhileOpen?: Step;
  navigateWhileOpen?: Step;
  snapshotAfterAnswer?: Step;
  topClick?: Step;
  topSnapshotAfterAnswer?: Step;
  laterClick?: Step;
  snapshotAfterIdle?: Step;
  snapshotAfterNavigation?: Step;
  pageAnswer?: string;
  passed: boolean;
}
const report: Report = { run, question, passed: false };
try {
  const worker: Worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  const page = await context.newPage();
  const seen: Dialog[] = [];
  page.on("dialog", (dialog) => seen.push(dialog));
  const dialogNumber = async (index: number): Promise<Dialog> => {
    for (;;) {
      const found = seen[index];
      if (found) return found;
      await new Promise<void>((done) => page.once("dialog", () => done()));
    }
  };
  await page.goto(topUrl);
  const editorFrame = page.frames().find((frame) => frame.url().startsWith(framedOrigin));
  assert.ok(editorFrame, "The page has the cross-origin frame.");
  await editorFrame.getByText("Close").waitFor();
  const tabId = await worker.evaluate<unknown>(
    `chrome.tabs.query({ url: ${JSON.stringify(topUrl)} }).then(([tab]) => String(tab?.id))`,
  );
  assert.ok(isString(tabId));
  const command = async (value: ClientBrowserCommand): Promise<Step> => {
    const started = performance.now();
    const answer = await worker.evaluate<unknown>(`globalThis.run(${JSON.stringify(value)})`);
    assert.ok(isDynamicRecord(answer) && isString(answer.text), `The ${value.kind} command gave no answer.`);
    return {
      ok: answer.ok === true,
      ...(isString(answer.code) ? { code: answer.code } : {}),
      text: answer.text,
      ms: Math.round(performance.now() - started),
    };
  };

  const snapshot = await command({ kind: "snapshot", tabId });
  const closeRef = /\[(e\d+)\] button "Close"/.exec(snapshot.text)?.[1];
  assert.ok(closeRef, "The snapshot gives a ref for the button in the cross-origin frame.");

  report.click = await command({ kind: "click", tabId, target: { ref: closeRef } });
  const dialog = await dialogNumber(0);
  assert.equal(dialog.message(), question, "The frame opened the confirm dialog.");
  assert.ok(report.click.ms < FAST_MS, `The click stops at once, not after a timeout (${report.click.ms} ms).`);
  assert.ok(!report.click.ok, "The click that opened the dialog reports it.");
  assert.ok(report.click.text.includes(question), "The click result has the dialog text.");
  assert.match(report.click.text, /reached the page/u, "The click result says that the action reached the page.");

  report.snapshotWhileOpen = await command({ kind: "snapshot", tabId });
  assert.ok(!report.snapshotWhileOpen.ok && report.snapshotWhileOpen.ms < FAST_MS, "A snapshot fails at once.");
  assert.ok(report.snapshotWhileOpen.text.includes(question), "The snapshot failure names the open dialog.");
  assert.match(report.snapshotWhileOpen.text, /did not run/u, "The snapshot failure says that it did not run.");
  assert.match(report.snapshotWhileOpen.text, /Outer/u, "The failure names the tab.");

  report.navigateWhileOpen = await command({ kind: "navigate", tabId, url: `${topUrl}?navigated` });
  assert.ok(!report.navigateWhileOpen.ok && report.navigateWhileOpen.ms < FAST_MS, "A navigate fails at once.");
  assert.match(report.navigateWhileOpen.text, /did not run/u, "The navigate failure says that it did not run.");
  assert.equal(page.url(), topUrl, "The tab did not navigate away from the open dialog.");

  report.screenshotWhileOpen = await command({ kind: "screenshot", tabId });
  assert.ok(!report.screenshotWhileOpen.ok && report.screenshotWhileOpen.ms < FAST_MS, "A screenshot fails at once.");

  await dialog.accept();
  await editorFrame.waitForFunction(() => document.body.dataset.answer !== undefined);
  report.pageAnswer = await editorFrame.evaluate(() => document.body.dataset.answer ?? "");
  assert.equal(report.pageAnswer, "true", "The person's answer reached the page.");

  report.snapshotAfterAnswer = await command({ kind: "snapshot", tabId });
  assert.ok(report.snapshotAfterAnswer.ok, "After the person answers, the agent can read the tab again.");
  assert.match(report.snapshotAfterAnswer.text, new RegExp(`Outer page ${run}`));

  const saveRef = /\[(e\d+)\] button "Save"/.exec(report.snapshotAfterAnswer.text)?.[1];
  assert.ok(saveRef, "The snapshot gives a ref for the button in the top frame.");
  report.topClick = await command({ kind: "click", tabId, target: { ref: saveRef } });
  const alert = await dialogNumber(1);
  assert.ok(!report.topClick.ok && report.topClick.ms < FAST_MS, "A top-frame alert stops the click at once.");
  assert.ok(report.topClick.text.startsWith("An alert dialog") && report.topClick.text.includes(notice));
  await alert.accept();
  await page.waitForFunction(() => document.body.dataset.saved === "yes");
  report.topSnapshotAfterAnswer = await command({ kind: "snapshot", tabId });
  assert.ok(report.topSnapshotAfterAnswer.ok, "After the person answers the alert, the agent can read the tab again.");

  const laterRef = /\[(e\d+)\] button "Later"/.exec(report.topSnapshotAfterAnswer.text)?.[1];
  assert.ok(laterRef, "The snapshot gives a ref for the Later button.");
  report.laterClick = await command({ kind: "click", tabId, target: { ref: laterRef } });
  assert.ok(report.laterClick.ok, "The click ends before the page opens its dialog.");
  const lateDialog = await dialogNumber(2);
  assert.equal(lateDialog.message(), later);
  await new Promise((done) => setTimeout(done, IDLE_DETACH_MS + 2_000));
  report.snapshotAfterIdle = await command({ kind: "snapshot", tabId });
  assert.ok(
    !report.snapshotAfterIdle.ok &&
      report.snapshotAfterIdle.ms < FAST_MS &&
      report.snapshotAfterIdle.text.includes(later),
    "A dialog that opened after the last command still blocks at once after the idle time.",
  );

  const navigated = page.waitForURL(`${topUrl}?again`);
  await worker.evaluate(`chrome.tabs.update(${tabId}, { url: ${JSON.stringify(`${topUrl}?again`)} })`);
  await navigated;
  report.snapshotAfterNavigation = await command({ kind: "snapshot", tabId });
  assert.ok(report.snapshotAfterNavigation.ok, "After the tab navigates away, the agent can read it again.");
  report.passed = true;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await context.close();
  framed.stop(true);
  top.stop(true);
  rmSync(profile, { recursive: true, force: true });
}
process.stdout.write(`${NAME}: passed. Report: ${resolve(OUT, "report.json")}\n`);
