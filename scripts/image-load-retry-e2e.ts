import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import type { Page } from "playwright-core";
import { argument } from "./channel-e2e-support";
import { type AutomationSession, assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { type DevInstanceRecord, readDevInstanceRecords } from "./dev-automation/instance-registry";

const NAME = "image-load-retry";
const ROOT = resolve(import.meta.dirname, "..");
const agent = argument("agent") ?? "Chief";
const label = argument("label") ?? "current";
assert.match(label, /^\w[\w.-]*$/, "--label takes a folder name, not a path.");
const OUT = resolve(ROOT, ".openbot-build", NAME, label);
const logger = createOpenBotLogger(NAME);
const SHORT_FAILURES = 3;
const LASTING_FAILURES = 1_000;
const SETTLE_MS = 60_000;
const SCALE = Number(argument("scale") ?? "2");
assert.ok(SCALE > 0, "--scale takes a device pixel ratio.");

interface TileState {
  failed: boolean;
  ready: boolean;
  busy: boolean;
  final: boolean;
  source: string | null;
}

interface CaseReport {
  name: string;
  failuresAllowed: number;
  failedRequests: string[];
  samples: { t: number; state: TileState | null }[];
  final: TileState | null;
  settledAfterMs: number | null;
}

function testClient(): DevInstanceRecord {
  const instances = readDevInstanceRecords().filter(
    (record) => record.service === "test-client" && resolve(record.projectRoot) === ROOT,
  );
  assert.equal(instances.length, 1, "Start `bun run dev:test-client` in this worktree first.");
  const [instance] = instances;
  assert.ok(instance);
  return instance;
}

function connect(instance: DevInstanceRecord): Promise<AutomationSession> {
  return connectToDevApp(instance.remoteDebuggingPort, logger, {
    expectedRendererPort: instance.rendererPort,
    ownerPid: instance.pid,
  });
}

const FAILURE_RIG = `(() => {
  if (window.__imageRetryRig) return;
  const rig = { armed: false, limit: 0, seen: new Set(), count: new Map(), failed: [] };
  window.__imageRetryRig = rig;
  const rewrite = (value) => {
    if (typeof value !== "string" || !value.startsWith("openbot-remote-attachment://")) return value;
    const url = new URL(value);
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (!rig.armed) {
      rig.seen.add(id);
      return value;
    }
    const used = rig.count.get(id) ?? 0;
    if (rig.seen.has(id) || used >= rig.limit) return value;
    rig.count.set(id, used + 1);
    rig.failed.push(value);
    url.pathname = "/missing-" + id;
    return url.toString();
  };
  const source = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  Object.defineProperty(HTMLImageElement.prototype, "src", {
    ...source,
    set(value) {
      source.set.call(this, rewrite(value));
    },
  });
  const setAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    return setAttribute.call(this, name, this instanceof HTMLImageElement && name === "src" ? rewrite(value) : value);
  };
})()`;

const TILE_STATE = `(() => {
  const tile = [...document.querySelectorAll("section.image-generation")].at(-1);
  if (!tile) return null;
  const image = tile.querySelector("img");
  const source = image?.getAttribute("src") ?? null;
  const id = source ? new URL(source).pathname.split("/").filter(Boolean)[0] ?? "" : "";
  return {
    failed: tile.classList.contains("image-generation-failed"),
    ready: tile.classList.contains("image-generation-ready") && Boolean(image?.complete && image.naturalWidth > 0),
    busy: tile.querySelector('[aria-busy="true"]') !== null,
    final: window.__imageRetryRig.count.has(id),
    source,
  };
})()`;

async function pastePicture(page: Page, name: string): Promise<void> {
  await page.evaluate(
    `(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 1200;
      const context = canvas.getContext("2d");
      context.fillStyle = "#3a6";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#fff";
      context.font = "96px sans-serif";
      context.fillText(${JSON.stringify(name)}, 80, 600);
      const blob = await new Promise((done) => canvas.toBlob(done, "image/png"));
      const file = new File([blob], ${JSON.stringify(`${name}.png`)}, { type: "image/png" });
      const box = document.querySelector(${JSON.stringify(`[aria-label="Message ${agent}"]`)});
      if (!box) throw new Error("No composer for ${agent}.");
      box.focus();
      const data = new DataTransfer();
      data.items.add(file);
      box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    })()`,
  );
}

async function runCase(page: Page, name: string, failuresAllowed: number): Promise<CaseReport> {
  await page.evaluate(`(() => {
    const rig = window.__imageRetryRig;
    rig.armed = false;
    rig.limit = ${failuresAllowed};
    rig.count = new Map();
    rig.failed = [];
  })()`);
  const picture = `${name}-${Date.now()}`;
  await pastePicture(page, picture);
  await page.waitForTimeout(3_000);
  await page.evaluate(`window.__imageRetryRig.armed = true`);
  await page.keyboard.press("Enter");
  const start = Date.now();
  const samples: CaseReport["samples"] = [];
  let settledAfterMs: number | null = null;
  let final: TileState | null = null;
  while (Date.now() - start < SETTLE_MS) {
    final = await page.evaluate<TileState | null>(TILE_STATE);
    samples.push({ t: Date.now() - start, state: final });
    const done = failuresAllowed === LASTING_FAILURES ? final?.failed === true : final?.ready === true && final.final;
    if (done) {
      settledAfterMs = Date.now() - start;
      break;
    }
    await page.waitForTimeout(250);
  }
  const failedRequests = await page.evaluate<string[]>(`[...window.__imageRetryRig.failed]`);
  await page.evaluate(`window.__imageRetryRig.armed = false`);
  return { name, failuresAllowed, failedRequests, samples, final, settledAfterMs };
}

const instance = testClient();
assertMutationAllowed({
  command: "image-load-retry sends pictures to an agent of the joined server",
  allowMutations: process.argv.includes("--allow-mutations"),
  instanceNamed: true,
  target: instance.instanceId,
});
const session = await connect(instance);
const cdp = await session.page.context().newCDPSession(session.page);
try {
  const page = session.page;
  const viewport = await page.evaluate<{ width: number; height: number }>(
    "({ width: innerWidth, height: innerHeight })",
  );
  await cdp.send("Emulation.setDeviceMetricsOverride", { ...viewport, deviceScaleFactor: SCALE, mobile: false });
  await page.reload();
  await page.waitForSelector(`[aria-label="Message ${agent}"]`, { timeout: SETTLE_MS });
  await page.evaluate(FAILURE_RIG);
  const short = await runCase(page, "short-failure", SHORT_FAILURES);
  logger.info("short failure", JSON.stringify({ final: short.final, failed: short.failedRequests.length }));
  const lasting = await runCase(page, "lasting-failure", LASTING_FAILURES);
  logger.info("lasting failure", JSON.stringify({ final: lasting.final, failed: lasting.failedRequests.length }));
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: resolve(OUT, "chat.png") });
  const failures = [
    ...(short.failedRequests.length >= SHORT_FAILURES
      ? []
      : [`short failure: only ${short.failedRequests.length} loads failed`]),
    ...(short.final?.ready === true && short.final.final ? [] : ["short failure: the sent picture did not show"]),
    ...(lasting.final?.failed === true ? [] : ["lasting failure: the tile did not show Image unavailable"]),
    ...(lasting.samples.some(({ state }) => state?.busy === true)
      ? []
      : ["lasting failure: the tile never showed its loading frame while it tried again"]),
  ];
  writeFileSync(
    resolve(OUT, "report.json"),
    `${JSON.stringify({ label, agent, scale: SCALE, short, lasting, failures }, null, 2)}\n`,
  );
  logger.info(`report: ${resolve(OUT, "report.json")}`);
  assert.deepEqual(failures, [], failures.join("; "));
} finally {
  await cdp.send("Emulation.clearDeviceMetricsOverride").catch(() => undefined);
  await session.close();
}
