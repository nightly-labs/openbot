import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import type { ClientBrowserCommand } from "@openbot/contracts/team-protocol/client-browser-v1";
import { Effect } from "effect";
import { chromium, type Worker } from "playwright-core";
import {
  type ClientBrowser,
  ClientBrowserFailed,
  runClientBrowserTool,
  withClientTabs,
} from "../src/backend/agent/client-browser-tools";

const NAME = "browser-extension-frames-e2e";
const OUT = resolve(import.meta.dirname, `../.openbot-build/${NAME}`);
const EXTENSION = resolve(OUT, "extension");
const EXECUTOR = resolve(import.meta.dirname, "../apps/browser-extension/src/client-browser-executor.ts");
const run = crypto.randomUUID().slice(0, 6);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(EXTENSION, { recursive: true });

const entry = resolve(OUT, "entry.ts");
writeFileSync(
  entry,
  `import { installExecutor, runCommand } from ${JSON.stringify(EXECUTOR)};
installExecutor();
const asks = [];
Object.assign(globalThis, {
  asks,
  run: (command) =>
    runCommand(command, {
      groupId: null,
      allow: async (kind, url, detail) => { asks.push({ kind, url, detail, action: command.kind }); },
      addToGroup: async () => undefined,
      watchDownloads: async (_url, _allowed, action) => ({ value: await action(), downloads: [] }),
      labels: { working: "Frames test", takeOver: "Take over", userControl: "You control this page", done: "Done" },
    }),
});
`,
);
const built = await Bun.build({ entrypoints: [entry], outdir: EXTENSION, naming: "background.js", target: "browser" });
assert.ok(built.success, built.logs.map(String).join("\n"));
writeFileSync(
  resolve(EXTENSION, "manifest.json"),
  JSON.stringify({
    manifest_version: 3,
    name: "OpenBot frames test",
    version: "1.0.0",
    permissions: ["debugger", "tabs", "tabGroups"],
    background: { service_worker: "background.js", type: "module" },
  }),
);

const html = (body: string) =>
  new Response(`<!doctype html><meta charset="utf-8">${body}`, { headers: { "content-type": "text/html" } });
const framed = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: () =>
    html(`<title>Report</title><table><tr><td>Quarterly report ${run}</td><td>42</td></tr></table>
<button type="button" onclick="document.body.dataset.clicked='yes'">Export</button>
<input aria-label="Card number" autocomplete="cc-number">
<div contenteditable="true" aria-label="Comment" style="min-height:30px;border:1px solid #999"></div>
<iframe title="Inner editor" srcdoc="<body contenteditable=true aria-label=Inner></body>" style="width:300px;height:60px"></iframe>`),
});
const framedOrigin = `http://localhost:${framed.port}`;
const editor = "<body contenteditable=true style=min-height:80px></body>";
const top = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: () =>
    html(`<title>Outer ${run}</title><h1>Outer page</h1>
<iframe src="${framedOrigin}/report" style="width:600px;height:240px;border:4px solid #888"></iframe>
<iframe title="Text editor area" srcdoc="${editor}" style="width:600px;height:120px"></iframe>`),
});
const topUrl = `http://127.0.0.1:${top.port}/`;

const profile = resolve(tmpdir(), `${NAME}-${run}`);
const context = await chromium.launchPersistentContext(profile, {
  channel: "chromium",
  headless: true,
  args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`, "--site-per-process"],
});
interface Ask {
  kind: string;
  url: string;
  detail: string;
  action: string;
}
interface Report {
  run: string;
  topUrl: string;
  framedOrigin: string;
  snapshot?: string;
  click?: string;
  type?: string;
  press?: string;
  card?: string;
  comment?: string;
  commentPress?: string;
  inner?: string;
  terminal?: string;
  script?: string;
  multiline?: string;
  asks?: Ask[];
  passed: boolean;
}
const report: Report = { run, topUrl, framedOrigin, passed: false };
try {
  const worker: Worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  const page = await context.newPage();
  await page.goto(topUrl);
  await page.frameLocator("iframe").first().getByText(`Quarterly report ${run}`).waitFor();
  const tabId = await worker.evaluate<unknown>(
    `chrome.tabs.query({ url: ${JSON.stringify(topUrl)} }).then(([tab]) => String(tab?.id))`,
  );
  assert.ok(isString(tabId));
  const command = async (value: ClientBrowserCommand): Promise<string> => {
    const answer = await worker.evaluate<unknown>(`globalThis.run(${JSON.stringify(value)})`);
    assert.ok(isDynamicRecord(answer) && isString(answer.text), `The ${value.kind} command gave no text.`);
    return answer.text;
  };
  const asks = async (): Promise<Ask[]> => {
    const answer = await worker.evaluate<unknown>("globalThis.asks");
    assert.ok(Array.isArray(answer));
    return answer.flatMap((ask) =>
      isDynamicRecord(ask) && isString(ask.kind) && isString(ask.url) && isString(ask.detail) && isString(ask.action)
        ? [{ kind: ask.kind, url: ask.url, detail: ask.detail, action: ask.action }]
        : [],
    );
  };

  const snapshot = await command({ kind: "snapshot", tabId });
  report.snapshot = snapshot;
  assert.match(snapshot, new RegExp(`Quarterly report ${run}`), "The snapshot has the cross-origin frame text.");
  assert.match(snapshot, new RegExp(`Frame from ${framedOrigin} at `), "The snapshot names the frame and its place.");
  assert.match(snapshot, /\(payment field\)/, "The card field in the frame is marked.");
  const exportRef = /\[(e\d+)\] button "Export"/.exec(snapshot)?.[1];
  const cardRef = /\[(e\d+)\] input text "Card number"/.exec(snapshot)?.[1];
  const editorRef = /\[(e\d+)\] body ""/.exec(snapshot)?.[1];
  assert.ok(exportRef && cardRef && editorRef, "The snapshot gives refs for controls in both frames.");

  report.click = await command({ kind: "click", tabId, target: { ref: exportRef } });
  const reportFrame = page.frames().find((frame) => frame.url().startsWith(framedOrigin));
  assert.ok(reportFrame);
  assert.equal(
    await reportFrame.evaluate(() => document.body.dataset.clicked),
    "yes",
    "The click reached the frame button.",
  );

  const typed = `Hello frames ${run}`;
  report.type = await command({ kind: "type", tabId, target: { ref: editorRef }, text: typed, submit: false });
  report.press = await command({ kind: "press", tabId, key: "!" });
  const editorFrame = page.frames().find((frame) => frame.url() === "about:srcdoc");
  assert.ok(editorFrame);
  assert.equal(
    await editorFrame.evaluate(() => document.body.innerText.trim()),
    `${typed}!`,
    "Typing reached the frame editor.",
  );

  report.card = await command({ kind: "type", tabId, target: { ref: cardRef }, text: "4242", submit: false });
  assert.equal(
    await reportFrame.evaluate(() => document.querySelector("input")?.value),
    "4242",
    "Typing reached the card field in the cross-origin frame.",
  );

  const background = await context.newPage();
  const commentRef = /\[(e\d+)\] div "Comment"/.exec(snapshot)?.[1];
  assert.ok(commentRef, "The snapshot gives a ref for the editor in the cross-origin frame.");
  const comment = `Comment ${run}`;
  report.comment = await command({ kind: "type", tabId, target: { ref: commentRef }, text: comment, submit: false });
  report.commentPress = await command({ kind: "press", tabId, key: "?" });
  assert.equal(
    await reportFrame.evaluate(() => document.querySelector("[contenteditable]")?.textContent?.trim()),
    `${comment}?`,
    "Typing and a key press reached the editor in the cross-origin frame of a background tab.",
  );
  await background.close();

  const innerRef = /\[(e\d+)\] body "Inner"/.exec(snapshot)?.[1];
  assert.ok(innerRef, "The snapshot gives a ref for the srcdoc editor inside the cross-origin frame.");
  report.inner = await command({ kind: "type", tabId, target: { ref: innerRef }, text: "Inner text", submit: false });
  const asked = await asks();
  report.asks = asked;
  const payment = asked.filter((ask) => ask.kind === "payment");
  assert.deepEqual(
    payment.map((ask) => ask.action),
    ["type"],
    "Only the card field asks the payment approval; the editor and the key press do not.",
  );
  assert.ok(
    asked.some((ask) => ask.kind === "site" && ask.url.startsWith(framedOrigin) && ask.action === "click"),
    "Acting in the cross-origin frame asks the site approval for the frame origin.",
  );
  assert.ok(
    asked.some((ask) => ask.kind === "site" && ask.url.startsWith(framedOrigin) && ask.detail === `[${innerRef}]`),
    "Typing in a srcdoc frame inside the cross-origin frame asks the site approval for that origin.",
  );
  const innerFrame = reportFrame.childFrames()[0];
  assert.equal(await innerFrame?.evaluate(() => document.body.innerText.trim()), "Inner text");

  for (const frame of [page.mainFrame(), reportFrame]) {
    await frame.addScriptTag({ path: fileURLToPath(import.meta.resolve("@xterm/xterm")) });
    await frame.addScriptTag({
      content: `
        const terminal = new Terminal({ rows: 2, cols: 20 });
        terminal.open(document.body.appendChild(document.createElement("div")));
        terminal.textarea.setAttribute("aria-label", "Terminal " + location.hostname);
        document.body.dataset.received = "";
        terminal.onData(text => document.body.dataset.received += text);
        terminal.textarea.addEventListener("focus", () => document.body.dataset.focused = "yes");
      `,
    });
  }
  const terminalSnapshot = await command({ kind: "snapshot", tabId });
  const terminalRef = /\[(e\d+)\] textarea "Terminal localhost"/.exec(terminalSnapshot)?.[1];
  assert.ok(terminalRef, "The snapshot lists the terminal in the cross-origin frame.");
  const terminal = { kind: "type", tabId, target: { ref: terminalRef }, submit: true } as const;
  for (const text of ["alpha\nbeta", "alpha\r\nbeta", "alpha\r", "\n"]) {
    await assert.rejects(command({ ...terminal, text }), /terminal.*submit: true/i);
  }
  assert.equal(await reportFrame.evaluate(() => document.body.dataset.focused), undefined);
  assert.equal(await reportFrame.evaluate(() => document.body.dataset.received), "");

  const browser: ClientBrowser = {
    tabs: () => [{ chrome: "test", tabs: [{ id: tabId, url: topUrl, title: "Test", active: true }] }],
    call: (_member, _chrome, _agent, action) =>
      Effect.tryPromise({
        try: async () => ({ text: await command(action), tab: null, image: null }),
        catch: (error) => new ClientBrowserFailed({ code: "failed", message: String(error) }),
      }),
  };
  const listed = withClientTabs({ success: true, contentItems: [] }, browser, ["member"]);
  const sharedId = /chrome:[a-f0-9]+:test:\d+/.exec(JSON.stringify(listed.contentItems))?.[0];
  assert.ok(sharedId);
  const script = await Effect.runPromise(
    runClientBrowserTool(browser, ["member"], { id: "agent", name: "Test" }, "run_script", {
      tabId: sharedId,
      script: 'await type(".xterm-helper-textarea", "alpha\\nbeta"); await press("Enter");',
      finalSnapshot: false,
    }),
  );
  report.script = JSON.stringify(script.contentItems);
  assert.equal(script.success, false);
  assert.match(report.script, /terminal.*submit: true/i);
  assert.equal(await page.evaluate(() => document.body.dataset.focused), undefined);
  assert.equal(await page.evaluate(() => document.body.dataset.received), "");

  await page.locator(".xterm-helper-textarea").focus();
  for (const css of [".xterm-rows", "h1"]) {
    await assert.rejects(command({ ...terminal, target: { css }, text: "alpha\nbeta" }), /terminal.*submit: true/i);
  }
  assert.equal(await page.evaluate(() => document.body.dataset.received), "");

  await command({ ...terminal, text: "alpha" });
  await assert.rejects(command({ ...terminal, target: { css: "h1" }, text: "alpha\nbeta" }), /terminal.*submit: true/i);
  report.terminal = await reportFrame.evaluate(() => document.body.dataset.received ?? "");
  assert.equal(report.terminal, "alpha\r");
  await page.locator(".xterm").evaluate((root) => (root.appendChild(document.createElement("textarea")).id = "notes"));
  await command({ kind: "type", tabId, target: { css: "#notes" }, text: "alpha\nbeta", submit: false });
  report.multiline = await page.locator("#notes").inputValue();
  assert.equal(report.multiline, "alpha\nbeta");
  report.passed = true;
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await context.close();
  framed.stop(true);
  top.stop(true);
  rmSync(profile, { recursive: true, force: true });
}
process.stdout.write(`${NAME}: passed. Report: ${resolve(OUT, "report.json")}\n`);
