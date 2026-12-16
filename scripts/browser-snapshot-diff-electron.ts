import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { app, BrowserWindow, type WebContents, webContents } from "electron";
import { z } from "zod";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { DynamicToolCallParams, DynamicToolResult } from "../src/backend/protocol";
import { parseElementLine } from "./browser-snapshot-text";

const payloadSchema = z.object({
  tabId: z.string(),
  url: z.string(),
  text: z.string().optional(),
  elements: z.array(z.string()).optional(),
  diff: z
    .object({
      unchanged: z.number(),
      added: z.array(z.string()).optional(),
      changed: z.array(z.string()).optional(),
      removed: z.array(z.string()).optional(),
      textChanges: z
        .array(z.object({ before: z.string(), removed: z.string().optional(), added: z.string().optional() }))
        .optional(),
    })
    .optional(),
});

interface ActArgs {
  target?: { kind: "ref"; ref: string; revision: number };
  text?: string;
  values?: string[];
  checked?: boolean;
  deltaY?: number;
}

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");
const THREAD_ID = "snapshot-diff-thread";
const AGENT_ID = "snapshot-diff-agent";
const TURN_ID = "snapshot-diff-turn";
const OTHER_THREAD_ID = "snapshot-diff-other-thread";
const TOKEN_METHOD = "ceil(UTF-8 bytes of the tool result text / 4)";

const FORM_PAGE = `<!doctype html><html><head><title>Account form</title></head><body>
<h1>Create an account</h1>
<p>Fill in the fields below. We use your email only to send the receipt. The message goes to the support team.</p>
<form id="account" onsubmit="event.preventDefault(); document.getElementById('result').textContent = 'Saved for ' + document.getElementById('name').value + '.';">
<label>Full name <input id="name" name="name"></label>
<label>Email <input id="email" type="email" name="email"></label>
<label>Country <select id="country" name="country"><option value="">Choose</option><option>Poland</option><option>Germany</option><option>France</option><option>Spain</option></select></label>
<label><input id="terms" type="checkbox"> I accept the terms</label>
<label>Message <textarea id="message"></textarea></label>
<label>Plan <select id="plan"><option>Free</option><option>Team</option><option>Business</option></select></label>
<label><input type="radio" name="contact" value="email" checked> Contact by email</label>
<label><input type="radio" name="contact" value="phone"> Contact by phone</label>
<button type="submit">Save account</button>
<button type="reset">Clear form</button>
</form>
<p id="result" role="status">Not saved yet.</p>
<nav><a href="/catalog">Open the catalog</a> <a href="/help">Help</a> <a href="/privacy">Privacy</a></nav>
${paragraphs("Form help", 6)}
</body></html>`;

const SCROLL_SETTLED = `new Promise((resolve) => {
  let last = scrollY;
  const frame = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    if (scrollY === last) resolve(scrollY);
    else {
      last = scrollY;
      frame();
    }
  }));
  frame();
})`;

const CATALOG_PAGE = `<!doctype html><html><head><title>Catalog</title></head><body>
<h1>Catalog</h1>
<p id="cart" role="status">Cart: 0 items</p>
<nav><a href="/panel">Open the dashboard</a></nav>
<ul>${Array.from(
  { length: 240 },
  (_, index) =>
    `<li style="height:56px"><a href="#item-${index + 1}">Item ${index + 1}</a> <button onclick="const cart = document.getElementById('cart'); cart.dataset.count = String(Number(cart.dataset.count || 0) + 1); cart.textContent = 'Cart: ' + cart.dataset.count + ' items'">Add item ${index + 1}</button> Sturdy part number ${1000 + index}, ships in ${(index % 5) + 1} days.</li>`,
).join("")}</ul>
</body></html>`;

const PANEL_PAGE = `<!doctype html><html><head><title>Dashboard</title></head><body>
<h1>Dashboard</h1>
<div role="tablist"><button role="tab" aria-selected="true" onclick="selectTab(this)">Overview</button><button role="tab" aria-selected="false" onclick="selectTab(this)">Usage</button><button role="tab" aria-selected="false" onclick="selectTab(this)">Billing</button></div>
<section id="tab-body"><p>Overview: 12 agents are running. 3 routines ran today.</p></section>
<button onclick="toggleDetails()" id="toggle">Show details</button>
<section id="details" hidden><p>Detail rows for the last seven days.</p><button>Export details</button><button>Copy link</button><button>Share details</button><ul>${Array.from({ length: 8 }, (_, index) => `<li>Day ${index + 1}: ${index * 7 + 3} runs</li>`).join("")}</ul></section>
<p id="refreshed">Refreshed 0 times.</p><button onclick="refresh()">Refresh</button>
<nav><a href="/article">Read the article</a> <a href="/form">Account form</a></nav>
${Array.from({ length: 30 }, (_, index) => `<button>Widget action ${index + 1}</button>`).join(" ")}
${paragraphs("Dashboard notes", 8)}
<script>
let refreshes = 0;
function selectTab(button) {
  for (const tab of document.querySelectorAll('[role=tab]')) tab.setAttribute('aria-selected', String(tab === button));
  document.getElementById('tab-body').innerHTML = '<p>' + button.textContent + ': numbers for ' + button.textContent.toLowerCase() + ' this month.</p>';
}
function toggleDetails() {
  const details = document.getElementById('details');
  details.hidden = !details.hidden;
  document.getElementById('toggle').textContent = details.hidden ? 'Show details' : 'Hide details';
}
function refresh() {
  refreshes++;
  document.getElementById('refreshed').textContent = 'Refreshed ' + refreshes + ' times.';
}
</script>
</body></html>`;

const ARTICLE_PAGE = `<!doctype html><html><head><title>Article</title></head><body>
<h1>How agents read pages</h1>
<nav><a href="/panel">Back to the dashboard</a> <a href="/catalog">Catalog</a></nav>
${paragraphs("Section", 40)}
${Array.from({ length: 20 }, (_, index) => `<p><a href="#note-${index + 1}">Footnote ${index + 1}</a></p>`).join("")}
</body></html>`;

function paragraphs(title: string, count: number): string {
  return Array.from(
    { length: count },
    (_, index) =>
      `<h2>${title} ${index + 1}</h2><p>${title} ${index + 1} explains one part of the flow. The agent reads the page, finds a control, acts on it, and reads the page again to see the result. Each read costs tokens, so a smaller answer leaves more room for the work itself. Paragraph ${index + 1} ends here.</p>`,
  ).join("");
}

const PAGES: Record<string, string> = {
  "/form": FORM_PAGE,
  "/catalog": CATALOG_PAGE,
  "/panel": PANEL_PAGE,
  "/article": ARTICLE_PAGE,
};

const server = createServer((request, response) => {
  const page = PAGES[new URL(request.url ?? "/", "http://fixture").pathname];
  response.statusCode = page ? 200 : 404;
  response.setHeader("content-type", "text/html; charset=utf-8");
  response.end(page ?? "");
});

interface ViewElement {
  ref: string;
  role: string | null;
  name: string;
}

interface StepRecord {
  step: number;
  label: string;
  action: string;
  form: "full" | "diff";
  newDocument: boolean;
  bytes: number;
  tokens: number;
  elements: number;
  removed?: number;
  unchanged?: number;
  textChanges?: number | "unchanged" | "full";
  measured: boolean;
}

let browser: BrowserHost | undefined;
let window: BrowserWindow | undefined;
let sequence = 0;
let currentPhase = "entry";
let measuring = true;

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  const steps: StepRecord[] = [];
  const acted: Array<{ step: number; role: string; name: string; ref: string; revision: number }> = [];
  const consistency: Array<{ section: string; elements: number }> = [];
  let staleReference: { heldRef: string; refusal: string; freshRef: string } | undefined;
  let compaction:
    | { otherThreadForm: "full" | "diff"; ownThreadForm: "full" | "diff"; afterForm: "full" | "diff" }
    | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    assert(address && typeof address === "object", "Fixture server address missing.");
    const origin = `http://127.0.0.1:${address.port}`;
    await app.whenReady();
    window = new BrowserWindow({
      show: false,
      width: 1280,
      height: 900,
      focusable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    browser = new BrowserHost(window, join(fixtureRoot, "downloads"), join(fixtureRoot, "tabs.json"));
    const host = browser;

    const callAs = (
      threadId: string,
      tool: string,
      args: DynamicToolCallParams["arguments"],
    ): Promise<DynamicToolResult> =>
      Effect.runPromise(
        host.handleDynamicTool({
          namespace: "openbot_browser",
          tool,
          arguments: args,
          ownerAgentId: AGENT_ID,
          threadId,
          turnId: TURN_ID,
          callId: `snapshot-diff-${++sequence}`,
        } satisfies DynamicToolCallParams),
      );
    const call = (tool: string, args: DynamicToolCallParams["arguments"]) => callAs(THREAD_ID, tool, args);
    const resultText = (result: DynamicToolResult): string => {
      const item = result.contentItems.find((content) => content.type === "inputText");
      assert(item?.type === "inputText", "Missing tool result text.");
      assert.equal(result.success, true, item.text);
      return item.text;
    };

    const view = new Map<string, ViewElement>();
    const elementKey = (ref: string) => ref.slice(ref.indexOf(":") + 1);
    const lineElement = (line: string): ViewElement => {
      const parsed = parseElementLine(line);
      assert(typeof parsed.ref === "string" && typeof parsed.name === "string", line);
      return { ref: parsed.ref, role: typeof parsed.role === "string" ? parsed.role : null, name: parsed.name };
    };
    let tabId = "";
    let documentUrl = "";

    const record = (label: string, action: string, text: string) => {
      const payload = payloadSchema.parse(JSON.parse(text));
      if (!tabId) tabId = payload.tabId;
      const url = payload.url;
      const newDocument = url.split("#")[0] !== documentUrl.split("#")[0];
      documentUrl = url;
      const bytes = Buffer.byteLength(text, "utf8");
      const step: StepRecord = {
        step: steps.length + 1,
        label,
        action,
        form: "full",
        newDocument,
        bytes,
        tokens: Math.ceil(bytes / 4),
        measured: measuring,
        elements: 0,
      };
      const diff = payload.diff;
      if (diff) {
        assert(!newDocument, `Step ${step.step} sent a diff for a new document.`);
        assert(payload.elements === undefined, `Step ${step.step} sent elements with a diff.`);
        step.form = "diff";
        const removed = diff.removed ?? [];
        for (const ref of removed) {
          assert(view.delete(elementKey(ref)), `Step ${step.step} removed an element that the agent never received.`);
        }
        const updates = [...(diff.changed ?? []), ...(diff.added ?? [])].map(lineElement);
        for (const element of updates) view.set(elementKey(element.ref), element);
        step.elements = updates.length;
        step.removed = removed.length;
        step.unchanged = diff.unchanged;
        step.textChanges = diff.textChanges
          ? diff.textChanges.length
          : payload.text !== undefined
            ? "full"
            : "unchanged";
      } else {
        assert(payload.elements, `Step ${step.step} sent neither elements nor a diff.`);
        const elements = payload.elements.map(lineElement);
        view.clear();
        for (const element of elements) view.set(elementKey(element.ref), element);
        step.elements = elements.length;
      }
      steps.push(step);
      process.stdout.write(`${JSON.stringify({ runId, ...step })}\n`);
      return step;
    };

    const snap = async (label: string, action = "none") =>
      record(label, action, resultText(await call("snapshot", { tabId, image: "never" })));

    const find = (role: string, name: string): ViewElement => {
      const matches = [...view.values()].filter((element) => element.role === role && element.name === name);
      assert.equal(matches.length, 1, `The agent did not receive exactly one ${role} "${name}" (${matches.length}).`);
      const [match] = matches;
      assert(match);
      return match;
    };
    const target = (role: string, name: string) => {
      const element = find(role, name);
      const revision = Number(element.ref.split(":", 1)[0]);
      acted.push({ step: steps.length + 1, role, name, ref: element.ref, revision });
      return { kind: "ref" as const, ref: element.ref, revision };
    };
    const act = async (label: string, tool: string, args: ActArgs, opens?: string) => {
      phase(label);
      resultText(await call(tool, { tabId, ...args }));
      if (opens) await waitUntil(() => contents().getURL() === `${origin}${opens}` && !contents().isLoading());
      if (tool === "scroll") await page(SCROLL_SETTLED);
      return snap(label, tool);
    };
    const contents = (): WebContents => {
      const found = webContents.getAllWebContents().find((item) => item.getURL().startsWith(origin));
      assert(found, "Missing fixture contents.");
      return found;
    };
    const page = (expression: string) => contents().executeJavaScript(expression, true);
    const verifyView = async (section: string) => {
      if (!fullArgumentSupported) return;
      const full = payloadSchema.parse(
        JSON.parse(resultText(await call("snapshot", { tabId, image: "never", full: true }))),
      );
      assert(full.elements && !full.diff, `${section}: full read has no elements.`);
      const truth = full.elements.map(lineElement);
      const received = [...view.values()].map((element) => `${element.role} ${element.name}`).sort();
      assert.deepEqual(
        received,
        truth.map((element) => `${element.role} ${element.name}`).sort(),
        `${section}: the elements built from diffs differ from a full read.`,
      );
      assert.deepEqual(
        [...view.keys()].sort(),
        truth.map((element) => elementKey(element.ref)).sort(),
        `${section}: the element keys built from diffs differ from a full read.`,
      );
      view.clear();
      for (const element of truth) view.set(elementKey(element.ref), element);
      consistency.push({ section, elements: truth.length });
    };
    const staleReferenceCase = async () => {
      phase("stale reference");
      measuring = false;
      const widget = "Widget action 1";
      const moved = "Widget action 1 moved";
      const held = find("button", widget);
      const heldRevision = Number(held.ref.split(":", 1)[0]);
      host.shareTab(tabId, { agentId: AGENT_ID, threadId: OTHER_THREAD_ID });
      await page(
        `[...document.querySelectorAll('button')].find((item) => item.textContent === ${JSON.stringify(widget)}).textContent = ${JSON.stringify(moved)}`,
      );
      resultText(await callAs(OTHER_THREAD_ID, "snapshot", { tabId, image: "never" }));
      const refusal = await call("click", {
        tabId,
        target: { kind: "ref", ref: held.ref, revision: heldRevision },
      }).then(
        (result) => {
          const item = result.contentItems.find((content) => content.type === "inputText");
          return result.success ? null : item?.type === "inputText" ? item.text : "refused";
        },
        (error: unknown) => String(error),
      );
      assert(
        refusal,
        `The old ref ${held.ref} acted on an element that changed in a snapshot that the agent did not get.`,
      );
      await snap("read after a change the agent did not see");
      const fresh = find("button", moved);
      assert.notEqual(fresh.ref, held.ref, "The agent got no new ref for the changed element.");
      await act("click with the new ref", "click", { target: target("button", moved) });
      measuring = true;
      return { heldRef: held.ref, refusal: redactText(refusal).slice(0, 200), freshRef: fresh.ref };
    };
    const compactionCase = async () => {
      phase("compaction");
      measuring = false;
      host.contextCompacted(OTHER_THREAD_ID);
      const otherThread = await snap("read after another thread compacts");
      assert.equal(otherThread.form, "diff", "A compaction in another thread reset the diff of this thread.");
      host.contextCompacted(THREAD_ID);
      const ownThread = await snap("read after this thread compacts");
      assert.equal(ownThread.form, "full", "The first read after a compaction of this thread is not full.");
      const after = await snap("repeat read after the full read");
      assert.equal(after.form, "diff", "The read after the full read did not send a diff again.");
      measuring = true;
      return { otherThreadForm: otherThread.form, ownThreadForm: ownThread.form, afterForm: after.form };
    };
    const fullArgumentSupported = await (async () => {
      const probe = await call("snapshot", { tabId: "missing-tab", full: true });
      return !(probe.contentItems[0]?.type === "inputText" && /Unrecognized key/u.test(probe.contentItems[0].text));
    })();

    phase("form");
    record("open form", "open", resultText(await call("open", { url: `${origin}/form` })));
    await snap("repeat read, no change");
    await act("type full name", "type", { target: target("textbox", "Full name"), text: "Ada Lovelace" });
    await act("type email", "type", { target: target("textbox", "Email"), text: "ada@example.com" });
    await act("select country", "select_option", { target: target("combobox", "Country"), values: ["Poland"] });
    await act("check terms", "set_checked", { target: target("checkbox", "I accept the terms"), checked: true });
    await act("type message", "type", { target: target("textbox", "Message"), text: "Please call me after five." });
    await act("save account", "click", { target: target("button", "Save account") });
    assert.equal(await page("document.getElementById('result').textContent"), "Saved for Ada Lovelace.");
    await verifyView("form");
    await act("open catalog", "click", { target: target("link", "Open the catalog") }, "/catalog");
    assert(steps.at(-1)?.newDocument, "The catalog did not load.");

    phase("catalog");
    await snap("repeat read, no change");
    await act("add item 2", "click", { target: target("button", "Add item 2") });
    for (let index = 1; index <= 5; index++) await act(`scroll ${index}`, "scroll", { deltaY: 700 });
    await act("add item 60", "click", { target: target("button", "Add item 60") });
    await act("add item 61", "click", { target: target("button", "Add item 61") });
    assert.equal(await page("document.getElementById('cart').textContent"), "Cart: 3 items");
    await verifyView("catalog");
    await act("open dashboard", "click", { target: target("link", "Open the dashboard") }, "/panel");
    assert(steps.at(-1)?.newDocument, "The dashboard did not load.");

    phase("panel");
    await snap("repeat read, no change");
    await act("show details", "click", { target: target("button", "Show details") });
    await act("usage tab", "click", { target: target("tab", "Usage") });
    await act("refresh", "click", { target: target("button", "Refresh") });
    await act("export details", "click", { target: target("button", "Export details") });
    await act("billing tab", "click", { target: target("tab", "Billing") });
    await act("hide details", "click", { target: target("button", "Hide details") });
    await snap("repeat read, no change");
    assert.equal(await page("document.getElementById('refreshed').textContent"), "Refreshed 1 times.");
    staleReference = await staleReferenceCase();
    await verifyView("panel");
    await act("open article", "click", { target: target("link", "Read the article") }, "/article");
    assert(steps.at(-1)?.newDocument, "The article did not load.");

    phase("article");
    await snap("repeat read, no change");
    await act("scroll article 1", "scroll", { deltaY: 900 });
    await act("scroll article 2", "scroll", { deltaY: 900 });
    compaction = await compactionCase();
    await verifyView("article");
    await act("back to dashboard", "click", { target: target("link", "Back to the dashboard") }, "/panel");
    assert(steps.at(-1)?.newDocument, "The dashboard did not load again.");

    for (const step of steps.filter((one) => one.newDocument))
      assert.equal(step.form, "full", `Step ${step.step} (${step.label}) is the first read of a page but not full.`);

    const measured = steps.filter((step) => step.measured);
    const repeats = measured.filter((step) => !step.newDocument);
    const median = (values: number[]) => {
      const sorted = [...values].sort((left, right) => left - right);
      const middle = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
    };
    const totalBytes = measured.reduce((sum, step) => sum + step.bytes, 0);
    const first = steps[0];
    assert(first);
    const report = {
      status: "passed",
      runId,
      label: argument("label"),
      sourceSha: argument("source-sha"),
      electron: process.versions.electron,
      tokenMethod: TOKEN_METHOD,
      scope:
        "Owned hidden Electron window, temporary profile, loopback fixture pages. BrowserHost tool calls only. No provider calls. Byte counts are the tool result text that the agent receives.",
      summary: {
        steps: measured.length,
        checkSteps: steps.length - measured.length,
        firstSnapshot: { bytes: first.bytes, tokens: first.tokens },
        newDocumentSnapshots: measured.filter((step) => step.newDocument).length,
        repeatSnapshots: {
          count: repeats.length,
          diffs: repeats.filter((step) => step.form === "diff").length,
          medianBytes: median(repeats.map((step) => step.bytes)),
          medianTokens: median(repeats.map((step) => step.tokens)),
          totalBytes: repeats.reduce((sum, step) => sum + step.bytes, 0),
        },
        total: { bytes: totalBytes, tokens: measured.reduce((sum, step) => sum + step.tokens, 0) },
      },
      acted,
      consistency,
      staleReference,
      compaction,
      steps,
    };
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(
      reportPath,
      `${JSON.stringify({ status: "failed", runId, phase: currentPhase, steps, reason: redactText(String(error)) }, null, 2)}\n`,
    );
    process.exitCode = 1;
  } finally {
    if (browser) await runCauseEffect(browser.destroy());
    if (window && !window.isDestroyed()) window.destroy();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    app.exit(Number(process.exitCode ?? 0));
  }
}

async function waitUntil(check: () => boolean): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`State did not change in phase ${currentPhase}.`);
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
}

function phase(name: string): void {
  currentPhase = name;
}
