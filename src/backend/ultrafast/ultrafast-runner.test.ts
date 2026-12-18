import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  browserToolsPrimer,
  directBrowserToolDefinitions,
  discoverTools,
  resolveDeferredTool,
  visibleDynamicTools,
} from "../agent/tool-catalog";
import { browserDynamicTools, isBrowserToolExposed } from "../browser-tools";
import { OpenAiCompatibleTextHelper } from "./ultrafast-policy";
import { runUltrafastLoop } from "./ultrafast-runner";
import { setUltrafastRuntimeConfig } from "./ultrafast-runtime-config";
import type {
  FastActOptions,
  FastActResult,
  UltrafastCdpClient,
  UltrafastCdpParams,
  UltrafastDecision,
  UltrafastDecisionInput,
  UltrafastDecisionProvider,
  UltrafastOperation,
  UltrafastTargetCandidate,
  UltrafastTextHelper,
  UltrafastTextHelperInput,
} from "./ultrafast-types";
import { isUltrafastEnabled, ULTRAFAST_ENV_VAR } from "./ultrafast-types";

const {
  JSDOM,
}: {
  JSDOM: new (
    html: string,
    options?: {
      readonly url?: string;
      readonly runScripts?: "outside-only";
      readonly pretendToBeVisual?: boolean;
    },
  ) => { readonly window: Window & typeof globalThis };
} = createRequire(import.meta.url)("jsdom");

interface RectValues {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface RunnerPageOptions {
  readonly html: string;
  readonly url?: string;
  readonly title?: string;
  readonly viewport?: { readonly width: number; readonly height: number };
}

interface RecordedCall {
  readonly method: string;
  readonly params: UltrafastCdpParams | undefined;
}

interface RunnerPage {
  readonly document: Document;
  readonly cdp: UltrafastCdpClient;
  readonly calls: readonly RecordedCall[];
  hitTest: (x: number, y: number) => Element | null;
  setElementFromPoint: (handler: ((x: number, y: number) => Element | null) | null) => void;
}

const DEFAULT_RECT: RectValues = { x: 10, y: 10, width: 80, height: 24 };

function cloneJson<A>(value: A) {
  return JSON.parse(JSON.stringify(value));
}

function parseDataRect(element: Element): RectValues | null {
  const raw = element.getAttribute("data-rect");
  if (raw === null) return null;
  const [rawX, rawY, rawWidth, rawHeight] = raw.split(",");
  if (rawX === undefined || rawY === undefined || rawWidth === undefined || rawHeight === undefined) return null;
  const x = Number(rawX);
  const y = Number(rawY);
  const width = Number(rawWidth);
  const height = Number(rawHeight);
  if (![x, y, width, height].every((value) => Number.isFinite(value))) return null;
  return { x, y, width, height };
}

function toDomRect(rect: RectValues): DOMRect {
  return {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    top: rect.y,
    left: rect.x,
    right: rect.x + rect.width,
    bottom: rect.y + rect.height,
    toJSON: () => ({
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      top: rect.y,
      left: rect.x,
      right: rect.x + rect.width,
      bottom: rect.y + rect.height,
    }),
  };
}

function createPage(options: RunnerPageOptions): RunnerPage {
  const viewport = options.viewport ?? { width: 800, height: 600 };
  const dom = new JSDOM(
    `<!doctype html><html><head><meta charset="utf-8"><title>${options.title ?? ""}</title></head><body>${options.html}</body></html>`,
    {
      url: options.url ?? "https://shop.example.test/checkout",
      runScripts: "outside-only",
      pretendToBeVisual: true,
    },
  );
  const window = dom.window;
  const document = window.document;
  Object.defineProperty(window, "innerWidth", { value: viewport.width, configurable: true });
  Object.defineProperty(window, "innerHeight", { value: viewport.height, configurable: true });
  Object.defineProperty(window, "scrollX", { value: 0, configurable: true });
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  Object.defineProperty(document.documentElement, "scrollHeight", { value: viewport.height, configurable: true });

  const rectOf = (element: Element): RectValues => parseDataRect(element) ?? DEFAULT_RECT;
  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element): DOMRect {
    return toDomRect(rectOf(this));
  };
  window.Range.prototype.getBoundingClientRect = function getBoundingClientRect(this: Range): DOMRect {
    const parentNode = this.startContainer.parentNode;
    const parent = parentNode instanceof window.Element ? parentNode : null;
    return toDomRect(parent === null ? DEFAULT_RECT : rectOf(parent));
  };

  const hitTest = (x: number, y: number): Element | null => {
    let hit: Element | null = null;
    for (const element of document.querySelectorAll("[data-rect]")) {
      const rect = rectOf(element);
      if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) hit = element;
    }
    return hit;
  };
  let elementFromPointHandler: ((x: number, y: number) => Element | null) | null = null;
  document.elementFromPoint = (x: number, y: number): Element | null =>
    elementFromPointHandler === null ? hitTest(x, y) : elementFromPointHandler(x, y);

  const calls: RecordedCall[] = [];
  const cdp: UltrafastCdpClient = {
    async sendCommand<T = UltrafastCdpParams>(method: string, params?: UltrafastCdpParams): Promise<T> {
      calls.push({ method, params });
      if (method !== "Runtime.evaluate" || params === undefined) return cloneJson({});
      const expression = typeof params.expression === "string" ? params.expression : "null";
      const evaluated = window.eval(expression);
      if (params.awaitPromise === true) {
        const value = await Promise.resolve(evaluated);
        return cloneJson({ result: { value } });
      }
      return cloneJson({ result: { value: evaluated } });
    },
  };

  return {
    document,
    cdp,
    calls,
    hitTest,
    setElementFromPoint: (handler) => {
      elementFromPointHandler = handler;
    },
  };
}

interface DecisionOptions {
  readonly targetIndex?: string;
  readonly confidence?: number;
  readonly targetConfidence?: number;
  readonly topCandidates?: readonly UltrafastTargetCandidate[];
  readonly reason?: string;
}

function makeDecision(operation: UltrafastOperation, options: DecisionOptions = {}): UltrafastDecision {
  return {
    operation,
    ...(options.targetIndex === undefined ? {} : { targetIndex: options.targetIndex }),
    confidence: options.confidence ?? 0.9,
    ...(options.targetConfidence === undefined ? {} : { targetConfidence: options.targetConfidence }),
    ...(options.topCandidates === undefined ? {} : { topCandidates: options.topCandidates }),
    ...(options.reason === undefined ? {} : { reason: options.reason }),
    provider: "test",
    model: "test-model",
    latencyMs: 1,
  };
}

interface SequenceProvider {
  readonly provider: UltrafastDecisionProvider;
  readonly inputs: UltrafastDecisionInput[];
  readonly signals: AbortSignal[];
  readonly calls: () => number;
}

function sequenceProvider(decisions: readonly UltrafastDecision[]): SequenceProvider {
  const inputs: UltrafastDecisionInput[] = [];
  const signals: AbortSignal[] = [];
  let index = 0;
  return {
    inputs,
    signals,
    calls: () => inputs.length,
    provider: {
      name: "test",
      async decide(input, signal) {
        inputs.push(input);
        if (signal !== undefined) signals.push(signal);
        const decision = decisions[Math.min(index, decisions.length - 1)];
        index += 1;
        if (decision === undefined) throw new Error("No scripted decision");
        return decision;
      },
    },
  };
}

function throwingProvider(message: string): {
  readonly provider: UltrafastDecisionProvider;
  readonly calls: () => number;
} {
  let count = 0;
  return {
    calls: () => count,
    provider: {
      name: "throwing",
      async decide() {
        count += 1;
        throw new Error(message);
      },
    },
  };
}

type ClearableTextHelper = UltrafastTextHelper & { readonly clearPendingText: () => void };

interface FakeTextHelper {
  readonly helper: ClearableTextHelper;
  readonly inputs: UltrafastTextHelperInput[];
  readonly generates: () => number;
  readonly clears: () => number;
}

function fakeTextHelper(text: string): FakeTextHelper {
  const inputs: UltrafastTextHelperInput[] = [];
  let clears = 0;
  return {
    inputs,
    generates: () => inputs.length,
    clears: () => clears,
    helper: {
      async generateText(input) {
        inputs.push(input);
        return { text, reused: false, latencyMs: 2 };
      },
      clearPendingText() {
        clears += 1;
      },
    },
  };
}

interface RunOptions {
  readonly provider: UltrafastDecisionProvider;
  readonly goal?: string;
  readonly textHelper?: ClearableTextHelper;
  readonly scrubText?: (value: string) => string;
  readonly maxSteps?: number;
  readonly timeoutMs?: number;
  readonly confidenceThreshold?: number;
  readonly detailLevel?: "summary" | "full";
  readonly scrollToText?: string;
  readonly extract?: FastActOptions["extract"];
  readonly extractOnBlocked?: boolean;
  readonly expectVisible?: FastActOptions["expectVisible"];
  readonly expectHidden?: FastActOptions["expectHidden"];
  readonly checkTabInterrupted?: () => string | null;
  readonly manageFocusEmulation?: boolean;
}

async function runLoop(page: RunnerPage, options: RunOptions): Promise<FastActResult> {
  const stepOptions = {
    ...(options.maxSteps === undefined ? {} : { maxSteps: options.maxSteps }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
    ...(options.confidenceThreshold === undefined ? {} : { confidenceThreshold: options.confidenceThreshold }),
    ...(options.detailLevel === undefined ? {} : { detailLevel: options.detailLevel }),
    ...(options.scrollToText === undefined ? {} : { scrollToText: options.scrollToText }),
    ...(options.extract === undefined ? {} : { extract: options.extract }),
    ...(options.extractOnBlocked === undefined ? {} : { extractOnBlocked: options.extractOnBlocked }),
    ...(options.expectVisible === undefined ? {} : { expectVisible: options.expectVisible }),
    ...(options.expectHidden === undefined ? {} : { expectHidden: options.expectHidden }),
  };
  return runUltrafastLoop(
    {
      tabId: "tab-1",
      goal: options.goal ?? "Complete checkout",
      ...(Object.keys(stepOptions).length === 0 ? {} : { options: stepOptions }),
    },
    {
      cdp: page.cdp,
      decisionProvider: options.provider,
      ...(options.textHelper === undefined ? {} : { textHelper: options.textHelper }),
      ...(options.scrubText === undefined ? {} : { scrubText: options.scrubText }),
      ...(options.checkTabInterrupted === undefined ? {} : { checkTabInterrupted: options.checkTabInterrupted }),
      ...(options.manageFocusEmulation === undefined ? {} : { manageFocusEmulation: options.manageFocusEmulation }),
    },
  );
}

function focusCalls(page: RunnerPage): readonly UltrafastCdpParams[] {
  return page.calls
    .filter((call) => call.method === "Emulation.setFocusEmulationEnabled")
    .map((call) => call.params ?? {});
}

function createTextFetch(text: string): { readonly fetchImpl: typeof fetch; readonly calls: () => number } {
  let count = 0;
  return {
    calls: () => count,
    fetchImpl: Object.assign(
      async (): Promise<Response> => {
        count += 1;
        return new Response(
          JSON.stringify({
            model: "helper-model",
            choices: [{ message: { content: JSON.stringify({ text }) } }],
          }),
          { status: 200 },
        );
      },
      { preconnect: fetch.preconnect },
    ),
  };
}

describe("runUltrafastLoop", () => {
  it("runs CLICK, TYPE_TEXT, SELECT and DONE with timings, totals, action history and scrubbed final snapshot", async () => {
    const page = createPage({
      html: `
        <button data-rect="10,10,120,30">Checkout</button>
        <input type="text" aria-label="Full name" data-rect="10,50,200,30">
        <select aria-label="Country" data-rect="10,90,200,30">
          <option value="tw" selected>Taiwan</option>
          <option value="jp">Japan</option>
        </select>
        <p data-rect="10,130,300,40">Order SECRET ready</p>
      `,
      title: "Checkout SECRET",
    });
    const provider = sequenceProvider([
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.95 }),
      makeDecision("TYPE_TEXT", { targetIndex: "2", confidence: 0.92 }),
      makeDecision("SELECT", { targetIndex: "3:1", confidence: 0.9 }),
      makeDecision("DONE", { confidence: 0.95 }),
    ]);
    const textHelper = fakeTextHelper("Ada Lovelace");
    const scrubText = (value: string): string => value.replaceAll("SECRET", "[redacted]");

    const result = await runLoop(page, { provider: provider.provider, textHelper: textHelper.helper, scrubText });

    expect(result.status).toBe("done");
    expect(result.blockReason).toBeUndefined();
    expect(result.handoff).toBeUndefined();
    expect(result.tabId).toBe("tab-1");
    expect(result.goal).toBe("Complete checkout");
    expect(result.message).toBe("The goal is complete.");
    expect(result.stepsExecuted).toBe(3);
    expect(result.totalMs).toBeGreaterThanOrEqual(0);
    expect(result.timings.map((timing) => timing.operation)).toEqual(["CLICK", "TYPE_TEXT", "SELECT", "DONE"]);
    expect(result.timings.map((timing) => timing.step)).toEqual([1, 2, 3, 4]);
    expect(result.timings.map((timing) => timing.confidence)).toEqual([0.95, 0.92, 0.9, 0.95]);
    expect(result.timings.map((timing) => timing.targetIndex)).toEqual(["1", "2", "3:1", undefined]);
    for (const timing of result.timings) {
      expect(timing.domReadMs).toBeGreaterThan(0);
      expect(timing.decisionMs).toBeGreaterThanOrEqual(0);
      expect(timing.textHelperMs).toBeGreaterThanOrEqual(0);
      expect(timing.cdpExecuteMs).toBeGreaterThanOrEqual(0);
      expect(timing.waitMs).toBeGreaterThanOrEqual(0);
      expect(timing.totalStepMs).toBeGreaterThanOrEqual(timing.waitMs);
      expect(timing.staleRetry).toBeUndefined();
    }
    expect(result.totals.decisionCalls).toBe(4);
    expect(result.totals.textHelperCalls).toBe(1);
    expect(result.totals.domReadMs).toBeGreaterThan(0);
    expect(result.totals.decisionMs).toBeGreaterThanOrEqual(0);
    expect(result.totals.textHelperMs).toBeGreaterThanOrEqual(0);
    expect(result.totals.cdpExecuteMs).toBeGreaterThanOrEqual(0);
    expect(result.totals.waitMs).toBeGreaterThanOrEqual(0);
    expect(provider.calls()).toBe(4);
    expect(provider.inputs[0]?.recentActions).toEqual([]);
    expect(provider.inputs[1]?.recentActions).toEqual([
      { step: 1, operation: "CLICK", targetIndex: "1", label: "Checkout", pageChanged: false },
    ]);
    expect(provider.inputs[2]?.recentActions).toEqual([
      { step: 1, operation: "CLICK", targetIndex: "1", label: "Checkout", pageChanged: false },
      { step: 2, operation: "TYPE_TEXT", targetIndex: "2", label: "Full name", textLength: 12, pageChanged: false },
    ]);
    expect(provider.inputs[3]?.recentActions).toEqual([
      { step: 1, operation: "CLICK", targetIndex: "1", label: "Checkout", pageChanged: false },
      { step: 2, operation: "TYPE_TEXT", targetIndex: "2", label: "Full name", textLength: 12, pageChanged: false },
      { step: 3, operation: "SELECT", targetIndex: "3:1", label: "Country", pageChanged: true },
    ]);
    expect(textHelper.generates()).toBe(1);
    expect(textHelper.clears()).toBeGreaterThanOrEqual(1);
    expect(textHelper.inputs[0]?.goal).toBe("Complete checkout");
    expect(textHelper.inputs[0]?.field).toEqual({ label: "Full name", role: "textbox", value: "" });
    expect(textHelper.inputs[0]?.recentActions).toEqual([
      { step: 1, operation: "CLICK", targetIndex: "1", label: "Checkout", pageChanged: false },
    ]);
    expect(result.finalSnapshot?.url).toBe("https://shop.example.test/checkout");
    expect(result.finalSnapshot?.title).toBe("Checkout [redacted]");
    expect(result.finalSnapshot?.visibleText).toContain("Order [redacted] ready");
    expect(result.finalSnapshot?.visibleText).not.toContain("SECRET");
    expect(result.finalSnapshot?.controlCount).toBe(3);
    expect(focusCalls(page).map((params) => params.enabled)).toEqual([true, false]);
    expect(page.calls[0]?.method).toBe("Emulation.setFocusEmulationEnabled");
    expect(page.calls.at(-1)?.method).toBe("Emulation.setFocusEmulationEnabled");
  });

  it("runs pure CLICK, SELECT, WAIT and DONE steps without a configured text helper", async () => {
    const page = createPage({
      html: `
        <button data-rect="10,10,120,30">Checkout</button>
        <select aria-label="Country" data-rect="10,50,200,30">
          <option value="tw" selected>Taiwan</option>
          <option value="jp">Japan</option>
        </select>
      `,
    });
    const provider = sequenceProvider([
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.95 }),
      makeDecision("SELECT", { targetIndex: "2:1", confidence: 0.92 }),
      makeDecision("WAIT", { confidence: 0.9 }),
      makeDecision("DONE", { confidence: 0.95 }),
    ]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("done");
    expect(result.blockReason).toBeUndefined();
    expect(result.stepsExecuted).toBe(2);
    expect(result.totals.decisionCalls).toBe(4);
    expect(result.totals.textHelperCalls).toBe(0);
    expect(result.timings.map((timing) => timing.operation)).toEqual(["CLICK", "SELECT", "WAIT", "DONE"]);
  });

  it("blocks TYPE_TEXT with a clear message when no text helper is configured", async () => {
    const page = createPage({
      html: '<input type="text" aria-label="Full name" data-rect="10,10,200,30">',
    });
    const provider = sequenceProvider([makeDecision("TYPE_TEXT", { targetIndex: "1", confidence: 0.9 })]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("provider_error");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe(
      "No Text Helper is configured for Browser Ultrafast. Configure a Text Helper in Server Settings > Browser Ultrafast to fill this field.",
    );
    expect(result.stepsExecuted).toBe(0);
    expect(result.totals.textHelperCalls).toBe(0);
    expect(result.timings.map((timing) => timing.operation)).toEqual(["TYPE_TEXT"]);
    expect(page.calls.some((call) => call.method === "Input.insertText")).toBe(false);
  });

  it("retries a stale verification and reuses pending text without a second text helper request", async () => {
    const page = createPage({
      html: '<input type="text" aria-label="Full name" data-rect="10,10,200,30">',
    });
    const occluder = page.document.createElement("div");
    let verifyHits = 0;
    page.setElementFromPoint((x, y) => {
      verifyHits += 1;
      return verifyHits === 1 ? occluder : page.hitTest(x, y);
    });
    const provider = sequenceProvider([
      makeDecision("TYPE_TEXT", { targetIndex: "1", confidence: 0.9 }),
      makeDecision("TYPE_TEXT", { targetIndex: "1", confidence: 0.9 }),
      makeDecision("DONE", { confidence: 0.95 }),
    ]);
    const textFetch = createTextFetch("Ada Lovelace");
    const textHelper = new OpenAiCompatibleTextHelper({
      baseUrl: "https://helper.example.test/v1",
      model: "helper-model",
      fetchImpl: textFetch.fetchImpl,
    });

    const result = await runLoop(page, { provider: provider.provider, textHelper });

    expect(result.status).toBe("done");
    expect(result.stepsExecuted).toBe(1);
    expect(result.timings).toHaveLength(2);
    expect(result.timings[0]).toMatchObject({
      step: 1,
      operation: "TYPE_TEXT",
      targetIndex: "1",
      staleRetry: true,
    });
    expect(result.timings[1]?.operation).toBe("DONE");
    expect(result.timings[1]?.staleRetry).toBeUndefined();
    expect(result.totals.decisionCalls).toBe(3);
    expect(result.totals.textHelperCalls).toBe(1);
    expect(provider.calls()).toBe(3);
    expect(verifyHits).toBe(2);
    expect(textFetch.calls()).toBe(1);
  });

  it("aborts fast with no_progress and reports the occluder after two consecutive occluded retries", async () => {
    const page = createPage({ html: '<button data-rect="10,10,100,30">Go</button>' });
    const occluder = page.document.createElement("div");
    occluder.className = "modal-mask";
    let verifyHits = 0;
    page.setElementFromPoint(() => {
      verifyHits += 1;
      return occluder;
    });
    const provider = sequenceProvider([makeDecision("CLICK", { targetIndex: "1", confidence: 0.9 })]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("no_progress");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("Could not execute action: Target is occluded by div.modal-mask.");
    expect(result.stepsExecuted).toBe(0);
    expect(result.timings).toHaveLength(1);
    expect(result.timings[0]).toMatchObject({
      step: 1,
      operation: "CLICK",
      targetIndex: "1",
      staleRetry: true,
      skippedReason: "Target is occluded by div.modal-mask",
    });
    expect(result.totals.decisionCalls).toBe(3);
    expect(provider.calls()).toBe(3);
    expect(verifyHits).toBe(9);
    expect(
      page.calls.filter(
        (call) =>
          call.method === "Input.dispatchKeyEvent" && call.params?.key === "Escape" && call.params?.type === "keyDown",
      ),
    ).toHaveLength(6);
    expect(focusCalls(page).map((params) => params.enabled)).toEqual([true, false]);
  });

  it("auto-dismisses an occluding overlay with Escape and completes the click in one step", async () => {
    const page = createPage({ html: '<button id="find" data-rect="10,10,120,30">Find flights</button>' });
    const occluder = page.document.createElement("div");
    occluder.className = "SelectPassengers_overlay";
    let dismissed = false;
    const baseSend = page.cdp.sendCommand.bind(page.cdp);
    const wrappedCdp: UltrafastCdpClient = {
      async sendCommand(method, params) {
        if (method === "Input.dispatchKeyEvent" && params?.key === "Escape") {
          dismissed = true;
        }
        return baseSend(method, params);
      },
    };
    const wrappedPage: RunnerPage = { ...page, cdp: wrappedCdp };
    page.setElementFromPoint((x, y) => (dismissed ? page.hitTest(x, y) : occluder));
    const provider = sequenceProvider([
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.93, targetConfidence: 0.98 }),
      makeDecision("DONE", { confidence: 0.9 }),
    ]);

    const result = await runLoop(wrappedPage, { provider: provider.provider });

    expect(result.status).toBe("done");
    expect(result.stepsExecuted).toBe(1);
    expect(dismissed).toBe(true);
    expect(
      page.calls.some((call) => call.method === "Input.dispatchMouseEvent" && call.params?.type === "mouseReleased"),
    ).toBe(true);
  });

  it("blocks immediately on a visible password field without calling the decision provider", async () => {
    const page = createPage({
      html: `
        <form>
          <input type="password" aria-label="Password" value="hunter2" data-rect="10,10,200,30">
          <button data-rect="10,50,100,30">Sign in</button>
        </form>
      `,
      url: "https://shop.example.test/login",
    });
    const provider = throwingProvider("Decision provider must not be called");

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("password_or_login_detected");
    expect(result.handoff).toBe("secret_card");
    expect(result.message).toBe("A password field or login form is visible. Use the secure secret flow.");
    expect(result.stepsExecuted).toBe(0);
    expect(result.timings).toEqual([]);
    expect(result.totals.decisionCalls).toBe(0);
    expect(provider.calls()).toBe(0);
    expect(result.finalSnapshot?.controlCount).toBe(1);
    expect(JSON.stringify(result)).not.toContain("hunter2");
  });

  it("blocks a dominant canvas with no controls as opaque_dom_or_canvas", async () => {
    const page = createPage({
      html: '<canvas data-rect="0,0,800,600"></canvas>',
      url: "https://shop.example.test/canvas",
    });
    const provider = throwingProvider("Decision provider must not be called");

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("opaque_dom_or_canvas");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("The page renders an opaque surface without accessible controls.");
    expect(result.stepsExecuted).toBe(0);
    expect(result.timings).toEqual([]);
    expect(result.totals.decisionCalls).toBe(0);
    expect(provider.calls()).toBe(0);
    expect(result.finalSnapshot?.controlCount).toBe(0);
  });

  it("blocks a shadow DOM host with no controls as opaque_dom_or_canvas", async () => {
    const page = createPage({
      html: '<div data-rect="0,0,200,100">Host</div>',
      url: "https://shop.example.test/shadow",
    });
    const host = page.document.querySelector<HTMLDivElement>("div");
    if (host === null) throw new Error("Shadow host fixture is missing");
    host.attachShadow({ mode: "open" });
    const provider = throwingProvider("Decision provider must not be called");

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("opaque_dom_or_canvas");
    expect(result.handoff).toBe("main_agent");
    expect(provider.calls()).toBe(0);
    expect(result.totals.decisionCalls).toBe(0);
  });

  it("retries a low-confidence decision once and completes when the retry is confident", async () => {
    const page = createPage({ html: '<button data-rect="10,10,100,30">Go</button>' });
    const provider = sequenceProvider([
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.18 }),
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.91 }),
      makeDecision("DONE", { confidence: 0.9 }),
    ]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("done");
    expect(result.stepsExecuted).toBe(1);
    expect(result.totals.decisionCalls).toBe(3);
    expect(provider.calls()).toBe(3);
    expect(provider.inputs[1]?.snapshot.heads).toEqual(provider.inputs[0]?.snapshot.heads);
    expect(provider.signals[0]?.aborted).toBe(false);
    expect(provider.signals[1]?.aborted).toBe(false);
    expect(result.timings.map((timing) => timing.operation)).toEqual(["CLICK", "DONE"]);
    expect(result.timings[0]).toMatchObject({
      step: 1,
      operation: "CLICK",
      targetIndex: "1",
      confidence: 0.91,
    });
    expect(
      page.calls.filter((call) => call.method === "Input.dispatchMouseEvent" && call.params?.type === "mouseReleased"),
    ).toHaveLength(1);
  });

  it("narrows the retry decision to the top TypeSafe candidates and still validates the chosen target", async () => {
    const page = createPage({
      html: `
        <button data-rect="10,10,80,20">Alpha</button>
        <button data-rect="10,40,80,20">Beta</button>
        <button data-rect="10,70,80,20">Gamma</button>
        <button data-rect="10,100,80,20">Delta</button>
        <button data-rect="10,130,80,20">Epsilon</button>
      `,
    });
    const provider = sequenceProvider([
      makeDecision("CLICK", {
        targetIndex: "1",
        confidence: 0.72,
        targetConfidence: 0.18,
        topCandidates: [
          { index: "5", label: "Epsilon", probability: 0.05 },
          { index: "2", label: "Beta", probability: 0.34 },
          { index: "4", label: "Delta", probability: 0.28 },
          { index: "3", label: "Gamma", probability: 0.22 },
          { index: "1", label: "Alpha", probability: 0.11 },
        ],
      }),
      makeDecision("CLICK", {
        targetIndex: "4",
        confidence: 0.93,
        targetConfidence: 0.97,
        topCandidates: [
          { index: "4", label: "Delta", probability: 0.8 },
          { index: "3", label: "Gamma", probability: 0.15 },
          { index: "2", label: "Beta", probability: 0.05 },
        ],
      }),
      makeDecision("DONE", { confidence: 0.9 }),
    ]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("done");
    expect(result.stepsExecuted).toBe(1);
    expect(result.totals.decisionCalls).toBe(3);
    expect(provider.calls()).toBe(3);
    expect(Object.keys(provider.inputs[0]?.snapshot.heads.click_target ?? {}).sort()).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
    expect(Object.keys(provider.inputs[1]?.snapshot.heads.click_target ?? {}).sort()).toEqual(["2", "3", "4"]);
    expect(result.timings[0]).toMatchObject({
      step: 1,
      operation: "CLICK",
      targetIndex: "4",
      targetLabel: "Delta",
      confidence: 0.93,
    });
    expect(result.executedActions?.[0]).toMatchObject({ operation: "CLICK", targetIndex: "4", targetLabel: "Delta" });
    expect(
      page.calls.filter((call) => call.method === "Input.dispatchMouseEvent" && call.params?.type === "mouseReleased"),
    ).toHaveLength(1);
  });

  it("blocks a retry decision that targets a candidate outside the narrowed set", async () => {
    const page = createPage({
      html: `
        <button data-rect="10,10,80,20">Alpha</button>
        <button data-rect="10,40,80,20">Beta</button>
        <button data-rect="10,70,80,20">Gamma</button>
        <button data-rect="10,100,80,20">Delta</button>
        <button data-rect="10,130,80,20">Epsilon</button>
      `,
    });
    const provider = sequenceProvider([
      makeDecision("CLICK", {
        targetIndex: "1",
        confidence: 0.2,
        topCandidates: [
          { index: "1", label: "Alpha", probability: 0.4 },
          { index: "2", label: "Beta", probability: 0.35 },
          { index: "3", label: "Gamma", probability: 0.15 },
          { index: "4", label: "Delta", probability: 0.05 },
          { index: "5", label: "Epsilon", probability: 0.05 },
        ],
      }),
      makeDecision("CLICK", { targetIndex: "5", confidence: 0.95 }),
    ]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("low_confidence");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("The retried CLICK decision chose a target outside the narrowed candidates.");
    expect(result.stepsExecuted).toBe(0);
    expect(result.totals.decisionCalls).toBe(2);
    expect(provider.calls()).toBe(2);
    expect(page.calls.some((call) => call.method === "Input.dispatchMouseEvent")).toBe(false);
  });

  it("blocks after one low-confidence retry when the second decision is still below the threshold", async () => {
    const page = createPage({ html: '<button data-rect="10,10,100,30">Go</button>' });
    const provider = sequenceProvider([makeDecision("CLICK", { targetIndex: "1", confidence: 0.2 })]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("low_confidence");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("Operation CLICK confidence (0.20) is below threshold (0.25).");
    expect(result.stepsExecuted).toBe(0);
    expect(result.totals.decisionCalls).toBe(2);
    expect(provider.calls()).toBe(2);
    expect(result.timings).toHaveLength(1);
    expect(result.timings[0]).toMatchObject({
      step: 1,
      operation: "CLICK",
      targetIndex: "1",
      confidence: 0.2,
    });
    expect(page.calls.some((call) => call.method === "Input.dispatchMouseEvent")).toBe(false);
  });

  it("cancels a pending low-confidence retry decision on timeout", async () => {
    const page = createPage({ html: '<button data-rect="10,10,100,30">Go</button>' });
    const signals: AbortSignal[] = [];
    let calls = 0;
    const provider: UltrafastDecisionProvider = {
      name: "openai-compatible",
      async decide(_input, signal) {
        calls += 1;
        if (signal !== undefined) signals.push(signal);
        if (calls === 1) return makeDecision("CLICK", { targetIndex: "1", confidence: 0.1 });
        return new Promise<UltrafastDecision>((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        });
      },
    };

    const result = await runLoop(page, { provider, timeoutMs: 1_000 });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("timeout");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("Ultrafast action timed out while waiting for the decision model.");
    expect(calls).toBe(2);
    expect(signals).toHaveLength(2);
    expect(signals[1]?.aborted).toBe(true);
    expect(page.calls.some((call) => call.method === "Input.dispatchMouseEvent")).toBe(false);
  });

  it("dismisses multiple stacked overlays and waits for animations before re-verifying the target", async () => {
    const page = createPage({ html: '<button id="find" data-rect="10,10,120,30">Find flights</button>' });
    const firstOverlay = page.document.createElement("div");
    firstOverlay.className = "first-backdrop";
    const secondOverlay = page.document.createElement("div");
    secondOverlay.className = "second-backdrop";
    let escapeCount = 0;
    let animationFinished = false;
    let clickedAfterAnimation = false;
    const baseSend = page.cdp.sendCommand.bind(page.cdp);
    const wrappedCdp: UltrafastCdpClient = {
      async sendCommand(method, params) {
        if (method === "Input.dispatchKeyEvent" && params?.key === "Escape" && params?.type === "keyDown") {
          escapeCount += 1;
          if (escapeCount === 2) {
            setTimeout(() => {
              animationFinished = true;
            }, 150);
          }
        }
        if (method === "Input.dispatchMouseEvent" && params?.type === "mouseReleased") {
          clickedAfterAnimation = animationFinished;
        }
        return baseSend(method, params);
      },
    };
    Object.defineProperty(page.document, "getAnimations", {
      configurable: true,
      value: () =>
        escapeCount === 2 && !animationFinished
          ? [{ playState: "running", effect: { getTiming: () => ({ duration: 280 }) } }]
          : [],
    });
    page.setElementFromPoint((x, y) => {
      if (escapeCount < 1) return firstOverlay;
      if (escapeCount < 2) return secondOverlay;
      if (!animationFinished) return secondOverlay;
      return page.hitTest(x, y);
    });
    const provider = sequenceProvider([
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.93, targetConfidence: 0.97 }),
      makeDecision("DONE", { confidence: 0.9 }),
    ]);

    const result = await runLoop({ ...page, cdp: wrappedCdp }, { provider: provider.provider });

    expect(result.status).toBe("done");
    expect(result.stepsExecuted).toBe(1);
    expect(escapeCount).toBe(2);
    expect(clickedAfterAnimation).toBe(true);
    expect(
      page.calls.filter((call) => call.method === "Input.dispatchMouseEvent" && call.params?.type === "mouseReleased"),
    ).toHaveLength(1);
  });

  it("does not dispatch a click after overlay waiting crosses the run timeout", async () => {
    const page = createPage({ html: '<button data-rect="10,10,120,30">Find flights</button>' });
    const occluder = page.document.createElement("div");
    let escapeCount = 0;
    let dismissed = false;
    const baseSend = page.cdp.sendCommand.bind(page.cdp);
    const wrappedCdp: UltrafastCdpClient = {
      async sendCommand(method, params) {
        if (method === "Input.dispatchKeyEvent" && params?.key === "Escape" && params?.type === "keyDown") {
          escapeCount += 1;
          if (escapeCount >= 2) dismissed = true;
        }
        return baseSend(method, params);
      },
    };
    Object.defineProperty(page.document, "getAnimations", {
      configurable: true,
      value: () =>
        escapeCount > 0 ? [{ playState: "running", effect: { getTiming: () => ({ duration: 280 }) } }] : [],
    });
    page.setElementFromPoint((x, y) => (dismissed ? page.hitTest(x, y) : occluder));
    const provider = sequenceProvider([makeDecision("CLICK", { targetIndex: "1", confidence: 0.93 })]);

    const result = await runLoop({ ...page, cdp: wrappedCdp }, { provider: provider.provider, timeoutMs: 1_000 });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("timeout");
    expect(result.message).toBe("Ultrafast action timed out before executing the browser action.");
    expect(result.stepsExecuted).toBe(0);
    expect(
      page.calls.filter((call) => call.method === "Input.dispatchMouseEvent" && call.params?.type === "mouseReleased"),
    ).toHaveLength(0);
  });

  it("honors a custom confidenceThreshold option", async () => {
    const page = createPage({ html: '<button data-rect="10,10,100,30">Go</button>' });
    const provider = sequenceProvider([makeDecision("CLICK", { targetIndex: "1", confidence: 0.4 })]);

    const result = await runLoop(page, {
      provider: provider.provider,
      confidenceThreshold: 0.3,
      maxSteps: 1,
    });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("max_steps_reached");
    expect(result.handoff).toBe("main_agent");
    expect(result.stepsExecuted).toBe(1);
    expect(result.totals.decisionCalls).toBe(1);
    expect(result.timings[0]?.operation).toBe("CLICK");
    expect(page.calls.filter((call) => call.method === "Input.dispatchMouseEvent")).toHaveLength(2);
  });

  it("returns model_blocked with the scrubbed reason when the model answers BLOCKED", async () => {
    const page = createPage({
      html: '<p data-rect="10,10,200,30">Captcha challenge</p>',
      url: "https://shop.example.test/blocked",
    });
    const provider = sequenceProvider([
      makeDecision("BLOCKED", { confidence: 0.9, reason: "CAPTCHA SECRET blocks progress" }),
    ]);

    const result = await runLoop(page, {
      provider: provider.provider,
      scrubText: (value) => value.replaceAll("SECRET", "[redacted]"),
    });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("model_blocked");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("CAPTCHA [redacted] blocks progress");
    expect(result.stepsExecuted).toBe(0);
    expect(result.totals.decisionCalls).toBe(1);
    expect(result.timings).toHaveLength(1);
    expect(result.timings[0]).toMatchObject({ step: 1, operation: "BLOCKED", confidence: 0.9 });
    expect(provider.inputs).toHaveLength(1);
  });

  it("aborts with no_progress after three non-WAIT actions leave the page unchanged", async () => {
    const page = createPage({ html: '<button data-rect="10,10,100,30">Go</button>' });
    const provider = sequenceProvider([makeDecision("CLICK", { targetIndex: "1", confidence: 0.9 })]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("no_progress");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("The page did not change after three actions.");
    expect(result.stepsExecuted).toBe(3);
    expect(result.totals.decisionCalls).toBe(3);
    expect(provider.calls()).toBe(3);
    expect(result.timings).toHaveLength(3);
    expect(result.timings.map((timing) => timing.operation)).toEqual(["CLICK", "CLICK", "CLICK"]);
    expect(result.timings.map((timing) => timing.step)).toEqual([1, 2, 3]);
  });

  it("aborts with max_steps_reached when the configured maximum is reached", async () => {
    const page = createPage({ html: '<button data-rect="10,10,100,30">Go</button>' });
    const provider = sequenceProvider([makeDecision("CLICK", { targetIndex: "1", confidence: 0.9 })]);

    const result = await runLoop(page, { provider: provider.provider, maxSteps: 2 });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("max_steps_reached");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("Reached the maximum of 2 steps.");
    expect(result.stepsExecuted).toBe(2);
    expect(result.totals.decisionCalls).toBe(2);
    expect(provider.calls()).toBe(2);
    expect(result.timings).toHaveLength(2);
    expect(page.calls.filter((call) => call.method === "Input.dispatchMouseEvent")).toHaveLength(4);
    expect(focusCalls(page).map((params) => params.enabled)).toEqual([true, false]);
  });

  it("restores focus emulation in finally when the decision provider throws", async () => {
    const page = createPage({ html: '<button data-rect="10,10,100,30">Go</button>' });
    const provider = throwingProvider("hidden SECRET token");

    const result = await runLoop(page, {
      provider: provider.provider,
      scrubText: (value) => value.replaceAll("SECRET", "[redacted]"),
    });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("provider_error");
    expect(result.handoff).toBe("main_agent");
    expect(result.message).toBe("Decision model failed: hidden [redacted] token");
    expect(result.stepsExecuted).toBe(0);
    expect(result.totals.decisionCalls).toBe(1);
    expect(result.timings).toEqual([]);
    expect(provider.calls()).toBe(1);
    expect(focusCalls(page).map((params) => params.enabled)).toEqual([true, false]);
    expect(page.calls[0]?.method).toBe("Emulation.setFocusEmulationEnabled");
    expect(page.calls.at(-1)?.method).toBe("Emulation.setFocusEmulationEnabled");
  });

  it("does not call Emulation.setFocusEmulationEnabled when manageFocusEmulation is false", async () => {
    const page = createPage({ html: '<p data-rect="10,10,200,30">Ready</p>' });
    const provider = sequenceProvider([makeDecision("DONE", { confidence: 0.95 })]);

    const result = await runLoop(page, { provider: provider.provider, manageFocusEmulation: false });

    expect(result.status).toBe("done");
    expect(focusCalls(page)).toEqual([]);
    expect(page.calls.some((call) => call.method === "Emulation.setFocusEmulationEnabled")).toBe(false);
  });

  it("allows high-target-confidence SELECT at 0.20+ operation confidence while still blocking lower target confidence", async () => {
    const html =
      '<select aria-label="報價篩選" data-rect="10,10,120,30"><option value="all">全部</option><option value="hk">行貨</option></select>';

    const highTargetPage = createPage({ html });
    const highTargetProvider = sequenceProvider([
      makeDecision("SELECT", { targetIndex: "1:1", confidence: 0.23, targetConfidence: 0.98 }),
      makeDecision("DONE", { confidence: 0.8 }),
    ]);
    const highTargetResult = await runLoop(highTargetPage, { provider: highTargetProvider.provider });
    expect(highTargetResult.status).toBe("done");
    expect(highTargetResult.stepsExecuted).toBe(1);
    const selectElement = highTargetPage.document.querySelector("select");
    expect(selectElement?.value).toBe("hk");

    const lowTargetPage = createPage({ html });
    const lowTargetProvider = sequenceProvider([
      makeDecision("SELECT", { targetIndex: "1:1", confidence: 0.23, targetConfidence: 0.7 }),
    ]);
    const lowTargetResult = await runLoop(lowTargetPage, { provider: lowTargetProvider.provider });
    expect(lowTargetResult.status).toBe("blocked");
    expect(lowTargetResult.blockReason).toBe("low_confidence");
    expect(lowTargetResult.stepsExecuted).toBe(0);
  });
  it("records SCROLL_DOWN as a side effect in executedActions and refreshes post-action state on maxSteps", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,120,30">Submit</button><p id="status" data-rect="10,60,200,30">Before</p>',
    });
    const provider = sequenceProvider([makeDecision("SCROLL_DOWN", { confidence: 0.9 })]);

    const result = await runLoop(page, { provider: provider.provider, maxSteps: 1 });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("max_steps_reached");
    expect(result.hadSideEffects).toBe(true);
    expect(result.sideEffectSummary).toContain("1 browser action(s) already executed");
    expect(result.executedActions).toHaveLength(1);
    expect(result.executedActions?.[0]?.operation).toBe("SCROLL_DOWN");
  });

  it("refreshes the last action pageChanged and finalSnapshot before returning max_steps_reached", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,120,30">Apply</button><p id="state" data-rect="10,60,200,30">Initial</p>',
    });
    const state = page.document.getElementById("state");
    const baseSend = page.cdp.sendCommand.bind(page.cdp);
    const wrappedCdp: UltrafastCdpClient = {
      async sendCommand(method, params) {
        if (method === "Input.dispatchMouseEvent" && params?.type === "mouseReleased" && state !== null) {
          state.textContent = "Applied";
        }
        return baseSend(method, params);
      },
    };
    const provider = sequenceProvider([makeDecision("CLICK", { targetIndex: "1", confidence: 0.95 })]);

    const result = await runLoop({ ...page, cdp: wrappedCdp }, { provider: provider.provider, maxSteps: 1 });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("max_steps_reached");
    expect(result.hadSideEffects).toBe(true);
    expect(result.executedActions?.[0]?.pageChanged).toBe(true);
    expect(result.finalSnapshot?.visibleText).toContain("Applied");
  });

  it("refreshes finalSnapshot on DONE even when the previous snapshot already had visible text", async () => {
    const page = createPage({
      html: '<p id="result" data-rect="10,10,200,30">Loading...</p>',
    });
    const resultNode = page.document.getElementById("result");
    const provider: UltrafastDecisionProvider = {
      name: "done-refresh-provider",
      async decide() {
        if (resultNode !== null) resultNode.textContent = "Completed 42";
        return makeDecision("DONE", { confidence: 0.95 });
      },
    };

    const result = await runLoop(page, { provider });

    expect(result.status).toBe("done");
    expect(result.finalSnapshot?.visibleText).toContain("Completed 42");
  });

  it("records overlay recovery fields in step timing when Escape dismisses an occluding overlay", async () => {
    const page = createPage({
      html: '<button id="target" data-rect="10,10,120,30">Confirm</button>',
    });
    const occluder = page.document.createElement("div");
    occluder.className = "modal-overlay";
    let dismissed = false;
    const baseSend = page.cdp.sendCommand.bind(page.cdp);
    const wrappedCdp: UltrafastCdpClient = {
      async sendCommand(method, params) {
        if (method === "Input.dispatchKeyEvent" && params?.key === "Escape") {
          dismissed = true;
        }
        return baseSend(method, params);
      },
    };
    page.setElementFromPoint((x, y) => (dismissed ? page.hitTest(x, y) : occluder));
    const provider = sequenceProvider([
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.95 }),
      makeDecision("DONE", { confidence: 0.95 }),
    ]);

    const result = await runLoop({ ...page, cdp: wrappedCdp }, { provider: provider.provider });

    expect(result.status).toBe("done");
    expect(result.timings[0]).toMatchObject({
      operation: "CLICK",
      overlayDismissed: true,
      overlayEscapeAttempts: 1,
      recoveredFromOcclusion: true,
    });
  });

  it("does not count WAIT against maxSteps and exits WAIT early when the page updates", async () => {
    const page = createPage({
      html: '<p id="status" data-rect="10,10,200,30">Pending</p>',
    });
    const status = page.document.getElementById("status");
    let calls = 0;
    const provider: UltrafastDecisionProvider = {
      name: "wait-provider",
      async decide() {
        calls += 1;
        if (calls === 1) {
          setTimeout(() => {
            if (status !== null) status.textContent = "Ready";
          }, 50);
          return makeDecision("WAIT", { confidence: 0.9 });
        }
        return makeDecision("DONE", { confidence: 0.95 });
      },
    };

    const result = await runLoop(page, { provider, maxSteps: 1 });

    expect(result.status).toBe("done");
    expect(result.stepsExecuted).toBe(0);
    expect(result.timings.map((t) => ({ operation: t.operation, kind: t.kind }))).toEqual([
      { operation: "WAIT", kind: "wait" },
      { operation: "DONE", kind: "terminal" },
    ]);
    expect(result.finalSnapshot?.visibleText).toContain("Ready");
  });

  it("uses deterministic literal extraction for quoted TYPE_TEXT goals without calling textHelper", async () => {
    const page = createPage({
      html: '<input type="text" aria-label="Full name" data-rect="10,10,200,30">',
    });
    const provider = sequenceProvider([
      makeDecision("TYPE_TEXT", { targetIndex: "1", confidence: 0.95 }),
      makeDecision("DONE", { confidence: 0.95 }),
    ]);

    const result = await runLoop(page, {
      goal: 'Enter "Chan Tai Man" into Full name',
      provider: provider.provider,
    });

    expect(result.status).toBe("done");
    expect(result.totals.textHelperCalls).toBe(0);
    expect(result.totals.textHelperMs).toBe(0);
    expect(result.timings[0]).toMatchObject({ operation: "TYPE_TEXT", kind: "action", textSource: "literal" });
    expect(page.calls.find((call) => call.method === "Input.insertText")?.params).toEqual({
      text: "Chan Tai Man",
    });
  });

  it("trims per-step candidates and truncates finalSnapshot in summary detailLevel while preserving textSource=helper", async () => {
    const buttons = Array.from(
      { length: 20 },
      (_, idx) => `<button data-rect="10,${10 + idx * 25},100,20">Btn ${idx + 1}</button>`,
    ).join("");
    const longText = "A".repeat(4_000);
    const page = createPage({
      html: `<input type="text" aria-label="Notes" data-rect="150,10,200,30">${buttons}<p data-rect="150,60,300,30">${longText}</p>`,
    });
    const helper = fakeTextHelper("Generated note");
    const provider = sequenceProvider([
      makeDecision("TYPE_TEXT", {
        targetIndex: "1",
        confidence: 0.95,
        topCandidates: [
          { index: "1", label: "Notes", probability: 0.7 },
          { index: "2", label: "Btn 1", probability: 0.1 },
          { index: "3", label: "Btn 2", probability: 0.1 },
          { index: "4", label: "Btn 3", probability: 0.1 },
        ],
      }),
      makeDecision("DONE", { confidence: 0.95 }),
    ]);

    const result = await runLoop(page, {
      goal: "Write a short note",
      provider: provider.provider,
      textHelper: helper.helper,
      detailLevel: "summary",
    });

    expect(result.status).toBe("done");
    expect(result.timings[0]?.textSource).toBe("helper");
    expect(result.timings[0]?.kind).toBe("action");
    expect(result.timings[0]?.topCandidates).toBeUndefined();
    expect(result.topCandidates).toBeUndefined();
    expect(result.finalSnapshot?.controls?.length).toBeLessThanOrEqual(15);
    expect(result.finalSnapshot?.visibleText.length).toBeLessThanOrEqual(3_001);
    expect(result.finalSnapshot?.visibleText.endsWith("…")).toBe(true);
  });

  it("reports visited intermediate URLs in sideEffectSummary even when returning to the starting URL", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,120,30">Next</button>',
      url: "https://shop.example.test/airpods",
    });
    let clickCount = 0;
    const baseSend = page.cdp.sendCommand.bind(page.cdp);
    const wrappedCdp: UltrafastCdpClient = {
      async sendCommand(method, params) {
        if (method === "Input.dispatchMouseEvent" && params?.type === "mouseReleased") {
          clickCount += 1;
          if (clickCount === 1) {
            page.document.defaultView?.history.replaceState({}, "", "/iphone");
          } else if (clickCount === 2) {
            page.document.defaultView?.history.replaceState({}, "", "/airpods");
          }
        }
        return baseSend(method, params);
      },
    };
    const provider = sequenceProvider([
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.95 }),
      makeDecision("CLICK", { targetIndex: "1", confidence: 0.95 }),
      makeDecision("DONE", { confidence: 0.95 }),
    ]);

    const result = await runLoop({ ...page, cdp: wrappedCdp }, { provider: provider.provider });

    expect(result.status).toBe("done");
    expect(result.urlChanged).toBe(false);
    expect(result.hadSideEffects).toBe(true);
    expect(result.sideEffectSummary).toContain("visited 2 URL(s)");
    expect(result.sideEffectSummary).toContain("https://shop.example.test/iphone");
    expect(result.sideEffectSummary).toContain("returned to start");
  });

  it("blocks without dispatching a click when user takeover happens during decision", async () => {
    const page = createPage({ html: '<button data-rect="10,10,120,30">Submit</button>' });
    let takenOver = false;
    const provider: UltrafastDecisionProvider = {
      name: "takeover-race-provider",
      async decide() {
        takenOver = true;
        return makeDecision("CLICK", { targetIndex: "1", confidence: 0.95 });
      },
    };

    const result = await runLoop(page, {
      provider,
      checkTabInterrupted: () => (takenOver ? "The user took over the browser tab." : null),
    });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("user_control_or_dialog");
    expect(result.handoff).toBe("human_takeover");
    expect(result.hadSideEffects).toBe(false);
    expect(page.calls.filter((call) => call.method === "Input.dispatchMouseEvent")).toHaveLength(0);
  });

  it("gates DONE on expectVisible and returns scrubbed extracted DOM items upon completion", async () => {
    const page = createPage({
      html: `
        <div role="tab" aria-selected="true" data-rect="10,10,100,30">19/12</div>
        <div id="list" data-rect="10,50,300,100">Loading...</div>
      `,
    });
    const list = page.document.getElementById("list");
    let calls = 0;
    const provider: UltrafastDecisionProvider = {
      name: "expect-and-extract-provider",
      async decide() {
        calls += 1;
        if (calls === 1) {
          setTimeout(() => {
            if (list !== null) {
              list.innerHTML = '<a href="/seat/SECRET" data-rect="10,60,120,25">10:30 IMAX</a>';
            }
          }, 40);
        }
        return makeDecision("DONE", { confidence: 0.95 });
      },
    };

    const result = await runLoop(page, {
      provider,
      scrubText: (value) => value.replaceAll("SECRET", "[redacted]"),
      expectVisible: { text: ["10:30 IMAX"] },
      extract: { selectors: ["#list"], mode: "links" },
    });

    expect(result.status).toBe("done");
    expect(calls).toBeGreaterThanOrEqual(2);
    expect(result.finalSnapshot?.signals?.activeTabs).toEqual(["19/12"]);
    expect(result.extracted).toEqual([
      {
        source: "selector:#list",
        tag: "div",
        links: [{ text: "10:30 IMAX", href: "/seat/[redacted]" }],
      },
    ]);
  });

  it("attaches occlusionDiagnostic when blocked by a persistent sibling occluder", async () => {
    const page = createPage({
      html: `
        <nav data-rect="0,0,300,40">
          <a class="nav-link" href="/mac" data-rect="10,5,100,30">Mac</a>
          <button data-rect="10,5,100,30">Mac menu</button>
        </nav>
      `,
    });
    const navLink = page.document.querySelector("a");
    page.setElementFromPoint(() => navLink);
    const provider = sequenceProvider([makeDecision("CLICK", { targetIndex: "2", confidence: 0.95 })]);

    const result = await runLoop(page, { provider: provider.provider });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("no_progress");
    expect(result.occlusionDiagnostic).toMatchObject({
      occluder: "a.nav-link",
      occluderText: "Mac",
      sameContainerSibling: true,
      targetLabel: "Mac menu",
    });
  });

  it("waits for expectHidden spinner to disappear before clicking and supports extractOnBlocked + lastDecisionReason", async () => {
    const page = createPage({
      html: `
        <div class="spinner" data-rect="10,10,100,30">Loading...</div>
        <button data-rect="10,50,120,30">Next</button>
        <section id="info" data-rect="10,100,200,40">Visible data</section>
      `,
    });
    const spinner = page.document.querySelector(".spinner");
    let calls = 0;
    const provider: UltrafastDecisionProvider = {
      name: "expect-hidden-and-blocked-provider",
      async decide() {
        calls += 1;
        if (calls === 1) {
          setTimeout(() => spinner?.remove(), 40);
          return makeDecision("CLICK", { targetIndex: "1", confidence: 0.95, reason: "Click Next" });
        }
        return makeDecision("CLICK", { targetIndex: "1", confidence: 0.1, reason: "Uncertain next target" });
      },
    };

    const result = await runLoop(page, {
      provider,
      expectHidden: { selectors: [".spinner"] },
      extract: { selectors: ["#info"], mode: "text" },
      extractOnBlocked: true,
    });

    expect(result.status).toBe("blocked");
    expect(result.blockReason).toBe("low_confidence");
    expect(result.lastDecisionReason).toBe("Uncertain next target");
    expect(result.extracted).toEqual([{ source: "selector:#info", tag: "section", text: "Visible data" }]);
    expect(result.finalSnapshot?.scroll).toBeDefined();
  });

  it("runs extractOnBlocked and populates fallback lastDecisionReason across model_blocked and occlusion no_progress", async () => {
    const page = createPage({
      html: `
        <h1 data-rect="10,10,200,30">Partial Results</h1>
        <button data-rect="10,50,120,30">Blocked Action</button>
      `,
    });

    const modelBlocked = await runLoop(page, {
      provider: sequenceProvider([makeDecision("BLOCKED", { confidence: 0.9 })]).provider,
      extract: { selectors: ["h1"], mode: "text" },
      extractOnBlocked: true,
    });
    expect(modelBlocked.status).toBe("blocked");
    expect(modelBlocked.blockReason).toBe("model_blocked");
    expect(modelBlocked.lastDecisionReason).toBe("The model reported that the goal is blocked.");
    expect(modelBlocked.extracted).toEqual([{ source: "selector:h1", tag: "h1", text: "Partial Results" }]);

    const occluder = page.document.createElement("div");
    occluder.className = "mask";
    page.setElementFromPoint(() => occluder);
    const occluded = await runLoop(page, {
      provider: sequenceProvider([makeDecision("CLICK", { targetIndex: "1", confidence: 0.95 })]).provider,
      extract: { selectors: ["h1"], mode: "text" },
      extractOnBlocked: true,
    });
    expect(occluded.status).toBe("blocked");
    expect(occluded.blockReason).toBe("no_progress");
    expect(occluded.lastDecisionReason).toContain("Target is occluded");
    expect(occluded.extracted).toEqual([{ source: "selector:h1", tag: "h1", text: "Partial Results" }]);
  });
});

describe("ultrafast feature flag gating", () => {
  it("enables ultrafast only when OPENBOT_BROWSER_ULTRAFAST equals 1", () => {
    expect(isUltrafastEnabled({})).toBe(false);
    expect(isUltrafastEnabled({ OPENBOT_BROWSER_ULTRAFAST: "0" })).toBe(false);
    expect(isUltrafastEnabled({ OPENBOT_BROWSER_ULTRAFAST: "true" })).toBe(false);
    expect(isUltrafastEnabled({ OPENBOT_BROWSER_ULTRAFAST: "1" })).toBe(true);
  });

  it("hides run_goal from browserDynamicTools when off and exposes it when on", () => {
    const off = browserDynamicTools({});
    const on = browserDynamicTools({ OPENBOT_BROWSER_ULTRAFAST: "1" });

    expect(off).toHaveLength(1);
    expect(on).toHaveLength(1);
    expect(off[0]?.name).toBe("openbot_browser");
    expect(on[0]?.name).toBe("openbot_browser");
    const offNames = off[0]?.tools.map((tool) => tool.name) ?? [];
    const onNames = on[0]?.tools.map((tool) => tool.name) ?? [];
    expect(offNames.length).toBeGreaterThan(0);
    expect(offNames).toContain("click");
    expect(offNames).not.toContain("run_goal");
    expect(onNames).toContain("run_goal");
    expect(onNames).toEqual([...offNames, "run_goal"]);
    expect(isBrowserToolExposed("run_goal", {})).toBe(false);
    expect(isBrowserToolExposed("run_goal", { OPENBOT_BROWSER_ULTRAFAST: "1" })).toBe(true);
    expect(isBrowserToolExposed("click", {})).toBe(true);
    const runGoalTool = on[0]?.tools.find((tool) => tool.name === "run_goal");
    const runGoalSchemaText = JSON.stringify(runGoalTool?.inputSchema);
    expect(runGoalSchemaText).not.toContain("confidenceThreshold");
    expect(runGoalSchemaText).toContain("startUrl");
    expect(runGoalSchemaText).toContain("scrollToText");
    expect(runGoalSchemaText).toContain("expectVisible");
    expect(runGoalSchemaText).toContain("expectHidden");
    expect(runGoalSchemaText).toContain("extract");
    expect(runGoalSchemaText).toContain("extractOnBlocked");
    expect(runGoalSchemaText).toContain("followNewTab");
    expect(runGoalSchemaText).toContain("stages");
  });

  it("toggles run_goal and direct browser tools at runtime through setUltrafastRuntimeConfig", () => {
    const toolNames = (namespaces: readonly { readonly tools: readonly { readonly name: string }[] }[]) =>
      namespaces.flatMap((namespace) => namespace.tools.map((tool) => tool.name));
    const browserToolNames = (
      namespaces: readonly { readonly name: string; readonly tools: readonly { readonly name: string }[] }[],
    ) =>
      namespaces
        .filter((namespace) => namespace.name === "openbot_browser")
        .flatMap((namespace) => namespace.tools.map((tool) => tool.name));
    const directNames = () => directBrowserToolDefinitions().map((definition) => definition.name);
    const interactionNames = ["click", "type", "run_script"];
    const primerText = () => JSON.stringify(browserToolsPrimer());
    const baseParams = { threadId: "thread-1", turnId: "turn-1", callId: "call-1", namespace: "openbot" };
    const previousEnv = process.env[ULTRAFAST_ENV_VAR];
    delete process.env[ULTRAFAST_ENV_VAR];
    try {
      setUltrafastRuntimeConfig({ enabled: true });
      expect(isUltrafastEnabled()).toBe(true);
      expect(toolNames(browserDynamicTools())).toContain("run_goal");
      const onVisible = browserToolNames(visibleDynamicTools("codex"));
      expect(onVisible).toEqual(
        expect.arrayContaining(["run_goal", "open", "navigate", "snapshot", "list_tabs", "list_logins"]),
      );
      for (const name of interactionNames) expect(onVisible).not.toContain(name);
      const onDirect = directNames();
      expect(onDirect).toEqual(
        expect.arrayContaining(["run_goal", "open", "navigate", "snapshot", "list_tabs", "list_logins"]),
      );
      for (const name of interactionNames) expect(onDirect).not.toContain(name);
      for (const name of interactionNames) {
        const discovered = discoverTools({ ...baseParams, tool: "tool_search", arguments: { query: name } }, "codex");
        expect(discovered.tools.map((tool) => tool.name)).toContain(`openbot_browser.${name}`);
        const resolved = resolveDeferredTool(
          { ...baseParams, tool: "tool_call", arguments: { name: `openbot_browser.${name}`, arguments: {} } },
          "codex",
        );
        expect(resolved).toMatchObject({ namespace: "openbot_browser", tool: name });
      }
      expect(primerText()).toContain("run_goal");

      setUltrafastRuntimeConfig({ enabled: false });
      expect(isUltrafastEnabled()).toBe(false);
      expect(toolNames(browserDynamicTools())).not.toContain("run_goal");
      const offVisible = browserToolNames(visibleDynamicTools("codex"));
      expect(offVisible).toEqual(expect.arrayContaining(interactionNames));
      expect(offVisible).not.toContain("run_goal");
      const offDirect = directNames();
      expect(offDirect).toEqual(expect.arrayContaining(interactionNames));
      expect(offDirect).not.toContain("run_goal");
      expect(primerText()).not.toContain("run_goal");
    } finally {
      setUltrafastRuntimeConfig(null);
      if (previousEnv === undefined) delete process.env[ULTRAFAST_ENV_VAR];
      else process.env[ULTRAFAST_ENV_VAR] = previousEnv;
    }
  });
});
