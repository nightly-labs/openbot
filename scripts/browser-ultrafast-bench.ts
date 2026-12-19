import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createDefaultUltrafastPolicy } from "../src/backend/ultrafast/ultrafast-policy";
import { runUltrafastLoop } from "../src/backend/ultrafast/ultrafast-runner";
import type {
  UltrafastCdpClient,
  UltrafastCdpParams,
  UltrafastDecision,
  UltrafastDecisionInput,
  UltrafastDecisionProvider,
  UltrafastOperation,
  UltrafastTextHelper,
  UltrafastTextHelperInput,
  UltrafastTextHelperResult,
  UltrafastVisibleControl,
} from "../src/backend/ultrafast/ultrafast-types";

const REPORT_DIR = resolve(import.meta.dirname, "../.openbot-build/browser-ultrafast-bench");
const REPORT_PATH = resolve(REPORT_DIR, "report.json");
const FIXTURE_URL = "https://bench.openbot.local/travel-request";
const FIXTURE_TITLE = "OpenBot Travel Request";
const VIEWPORT = { width: 1280, height: 720 } as const;
const SCROLL_HEIGHT = 3200;
const CITY_OPTIONS_DELAY_MS = 35;
const BASELINE_SETTLE_QUIET_MS = 50;
const BASELINE_SETTLE_CAP_MS = 250;
const MAX_BASELINE_TURNS = 12;
const EXPECTED_FULL_NAME = "Ada Lovelace";
const EXPECTED_CITY = "Kyoto";
const EXPECTED_CITY_SELECTED = "Kyoto, Japan";
const EXPECTED_PLAN_VALUE = "business";
const EXPECTED_PLAN_LABEL = "Business";
const OFFSCREEN_ARTICLE_MARKER = "OFFSCREEN-ARTICLE-PARAGRAPH";
const FOOTER_MARKER = "OFFSCREEN-FOOTER-MARKER";
const SCRIPTED_PROVIDER_NAME = "benchmark-scripted";
const SCRIPTED_MODEL_NAME = "deterministic-form-planner";
const GOAL =
  'Book a travel request: set Full Name to "Ada Lovelace", set Destination City to "Kyoto" and select the matching suggestion, choose Plan "Business", accept the Terms checkbox, and submit the form.';

const DEFAULT_PROFILE: LatencyProfile = {
  mainAgentTurnMs: 1200,
  fastDecisionMs: 180,
  textHelperMs: 150,
  baselineSettleMs: 250,
};

interface LatencyProfile {
  readonly mainAgentTurnMs: number;
  readonly fastDecisionMs: number;
  readonly textHelperMs: number;
  readonly baselineSettleMs: number;
}

interface RectValues {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface JsdomOptions {
  readonly url?: string;
  readonly runScripts?: "outside-only" | "dangerously";
  readonly pretendToBeVisual?: boolean;
}

interface JsdomInstance {
  readonly window: Window & typeof globalThis;
}

interface PageHandle {
  readonly window: Window & typeof globalThis;
  readonly document: Document;
  close(): void;
}

interface VerificationCheck {
  readonly name: string;
  readonly passed: boolean;
  readonly observed: string;
}

interface VerificationResult {
  readonly passed: boolean;
  readonly checks: readonly VerificationCheck[];
}

interface CdpActivity {
  cdpCalls: number;
  runtimeEvaluations: number;
  inputEvents: number;
  focusEmulationEnabled: number;
  focusEmulationDisabled: number;
}

interface BenchmarkCdpHandle {
  readonly cdp: UltrafastCdpClient;
  readonly activity: CdpActivity;
}

interface RuntimeEvaluateResponse<A> {
  readonly result?: { readonly value?: A };
  readonly exceptionDetails?: { readonly text: string } | null;
}

interface BaselineSelectOptionWire {
  readonly value: string;
  readonly label: string;
  readonly disabled: boolean;
}

interface BaselineControlWire {
  readonly ref: number;
  readonly id: string;
  readonly tag: string;
  readonly type: string;
  readonly role: string;
  readonly label: string;
  readonly value: string;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly options: readonly BaselineSelectOptionWire[];
  readonly rect: RectValues;
}

interface BaselineSnapshotWire {
  readonly url: string;
  readonly title: string;
  readonly text: string;
  readonly confirmation: string | null;
  readonly controls: readonly BaselineControlWire[];
}

interface BaselineActionBase {
  readonly target: string;
}

interface BaselineTypeAction extends BaselineActionBase {
  readonly operation: "TYPE_TEXT";
  readonly ref: number;
  readonly text: string;
}

interface BaselineClickAction extends BaselineActionBase {
  readonly operation: "CLICK";
  readonly ref: number;
}

interface BaselineSelectAction extends BaselineActionBase {
  readonly operation: "SELECT";
  readonly ref: number;
  readonly value: string;
}

interface BaselineDoneAction extends BaselineActionBase {
  readonly operation: "DONE";
}

type BaselineAction = BaselineTypeAction | BaselineClickAction | BaselineSelectAction | BaselineDoneAction;

interface BaselineStepReport {
  readonly step: number;
  readonly operation: "CLICK" | "TYPE_TEXT" | "SELECT" | "DONE";
  readonly target: string;
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly cdpExecuteMs: number;
  readonly settleMs: number;
  readonly totalLocalMs: number;
  readonly e2eMainAgentMs: number;
  readonly e2eSettleMs: number;
  readonly e2eTotalMs: number;
  readonly snapshotTextChars: number;
  readonly snapshotControls: number;
}

interface BaselineRunReport {
  readonly repeat: number;
  readonly ok: boolean;
  readonly mainAgentCalls: number;
  readonly domReads: number;
  readonly cdpCalls: number;
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly cdpExecuteMs: number;
  readonly settleMs: number;
  readonly localTotalMs: number;
  readonly e2eTotalMs: number;
  readonly initialSnapshotTextChars: number;
  readonly initialSnapshotControls: number;
  readonly fullTextIncludesOffscreen: boolean;
  readonly steps: readonly BaselineStepReport[];
  readonly verification: VerificationResult;
}

interface UltrafastStepReport {
  readonly step: number;
  readonly operation: UltrafastOperation;
  readonly targetIndex?: string;
  readonly confidence: number;
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly decisionProfileMs: number;
  readonly textHelperMs: number;
  readonly textHelperProfileMs: number;
  readonly cdpExecuteMs: number;
  readonly waitMs: number;
  readonly totalStepMs: number;
  readonly e2eTotalMs: number;
  readonly staleRetry: boolean;
}

interface UltrafastRunReport {
  readonly repeat: number;
  readonly ok: boolean;
  readonly status: "done" | "blocked";
  readonly message: string;
  readonly provider: string;
  readonly model: string;
  readonly mainAgentCalls: number;
  readonly decisionCalls: number;
  readonly textHelperCalls: number;
  readonly stepsExecuted: number;
  readonly cdpCalls: number;
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly textHelperMs: number;
  readonly cdpExecuteMs: number;
  readonly waitMs: number;
  readonly localTotalMs: number;
  readonly totalMsMeasured: number;
  readonly e2eTotalMs: number;
  readonly focusEmulationRestored: boolean;
  readonly snapshotsObserved: number;
  readonly visibleTextCharsMax: number;
  readonly controlsObservedMax: number;
  readonly visibleTextIncludesOffscreen: boolean;
  readonly steps: readonly UltrafastStepReport[];
  readonly verification: VerificationResult;
}

interface SnapshotDiagnostics {
  snapshotsObserved: number;
  maxVisibleTextChars: number;
  maxControls: number;
  visibleTextIncludesOffscreen: boolean;
}

interface LivePolicies {
  readonly decisionProvider: UltrafastDecisionProvider;
  readonly textHelper: UltrafastTextHelper & { clearPendingText?: () => void };
  readonly modelLabel: string;
}

interface SeriesSummary {
  readonly samples: number;
  readonly mean: number;
  readonly median: number;
  readonly min: number;
  readonly max: number;
}

interface ComponentSummary {
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly textHelperMs: number;
  readonly cdpExecuteMs: number;
  readonly waitMs: number;
  readonly localTotalMs: number;
}

interface BaselineSummary {
  readonly e2eTotalMs: SeriesSummary;
  readonly localTotalMs: SeriesSummary;
  readonly components: ComponentSummary;
  readonly mainAgentCalls: number;
  readonly fastDecisionCalls: number;
  readonly textHelperCalls: number;
  readonly domReads: number;
  readonly allPassed: boolean;
  readonly passedRuns: number;
  readonly initialTextChars: number;
  readonly initialControls: number;
  readonly textIncludesOffscreen: boolean;
}

interface UltrafastSummary {
  readonly e2eTotalMs: SeriesSummary;
  readonly localTotalMs: SeriesSummary;
  readonly totalMsMeasured: SeriesSummary;
  readonly components: ComponentSummary;
  readonly mainAgentCalls: number;
  readonly fastDecisionCalls: number;
  readonly textHelperCalls: number;
  readonly domReads: number;
  readonly allPassed: boolean;
  readonly passedRuns: number;
  readonly visibleTextCharsMax: number;
  readonly controlsMax: number;
  readonly textIncludesOffscreen: boolean;
  readonly focusEmulationRestored: boolean;
}

interface ComparisonSummary {
  readonly e2eSpeedupFactor: number;
  readonly e2eReductionPercent: number;
  readonly localSpeedupFactor: number;
  readonly localReductionPercent: number;
  readonly mainAgentCallReductionPercent: number;
}

interface BaselineStepAggregate {
  readonly step: number;
  readonly operation: BaselineStepReport["operation"];
  readonly target: string;
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly cdpExecuteMs: number;
  readonly settleMs: number;
  readonly totalLocalMs: number;
  readonly e2eMainAgentMs: number;
  readonly e2eSettleMs: number;
  readonly e2eTotalMs: number;
}

interface UltrafastStepAggregate {
  readonly step: number;
  readonly operation: UltrafastOperation;
  readonly targetIndex: string;
  readonly confidence: number;
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly decisionProfileMs: number;
  readonly textHelperMs: number;
  readonly textHelperProfileMs: number;
  readonly cdpExecuteMs: number;
  readonly waitMs: number;
  readonly totalStepMs: number;
  readonly e2eTotalMs: number;
  readonly staleRetries: number;
}

interface BenchmarkSummary {
  readonly baseline: BaselineSummary;
  readonly ultrafast: UltrafastSummary;
  readonly comparison: ComparisonSummary;
  readonly steps: {
    readonly baseline: readonly BaselineStepAggregate[];
    readonly ultrafast: readonly UltrafastStepAggregate[];
  };
}

interface BenchmarkReport {
  readonly generatedAt: string;
  readonly mode: "local-deterministic" | "live-ultrafast-policy";
  readonly runtime: { readonly bun: string | null; readonly node: string; readonly platform: string };
  readonly repeats: number;
  readonly warmupRuns: number;
  readonly scenario: {
    readonly name: string;
    readonly url: string;
    readonly viewport: { readonly width: number; readonly height: number };
    readonly interactiveActions: number;
    readonly decisions: number;
    readonly expected: {
      readonly fullName: string;
      readonly city: string;
      readonly planValue: string;
      readonly planLabel: string;
    };
  };
  readonly latencyProfileMs: LatencyProfile;
  readonly baselineRuns: readonly BaselineRunReport[];
  readonly ultrafastRuns: readonly UltrafastRunReport[];
  readonly summary: BenchmarkSummary;
  readonly markdown: string;
}

const {
  JSDOM,
}: {
  JSDOM: new (html: string, options?: JsdomOptions) => JsdomInstance;
} = createRequire(import.meta.url)("jsdom");

const DEFAULT_RECT: RectValues = { x: 10, y: 10, width: 80, height: 24 };

function readFlag(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((entry) => entry.startsWith(prefix))?.slice(prefix.length);
}

function numberFlag(name: string, fallback: number): number {
  const raw = readFlag(name);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid --${name} value: ${raw}`);
  return value;
}

const repeats = Math.max(1, Math.floor(numberFlag("repeats", 3)));
const liveMode = process.argv.includes("--live");
const profile: LatencyProfile = {
  mainAgentTurnMs: numberFlag("main-agent-ms", DEFAULT_PROFILE.mainAgentTurnMs),
  fastDecisionMs: numberFlag("decision-ms", DEFAULT_PROFILE.fastDecisionMs),
  textHelperMs: numberFlag("text-helper-ms", DEFAULT_PROFILE.textHelperMs),
  baselineSettleMs: numberFlag("baseline-settle-ms", DEFAULT_PROFILE.baselineSettleMs),
};

function buildFixtureHtml(): string {
  const paragraphs: string[] = [];
  for (let index = 0; index < 32; index += 1) {
    paragraphs.push(
      `<p data-rect="20,${1600 + index * 32},880,24">${OFFSCREEN_ARTICLE_MARKER} ${index + 1}. Travellers should review the itinerary, confirm baggage limits, check passport validity, and arrive at the terminal at least two hours before departure. Keep this paragraph below the fold to exercise viewport filtering.</p>`,
    );
  }
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${FIXTURE_TITLE}</title></head>
<body>
<header data-rect="0,0,1280,64"><h1>Travel Request Portal</h1><p>Complete all fields and submit your request.</p></header>
<form id="request-form" data-rect="20,80,760,420">
<label for="full-name">Full Name</label>
<input id="full-name" name="fullName" type="text" autocomplete="name" data-rect="160,110,320,36">
<label for="city-combo">Destination City</label>
<input id="city-combo" name="city" type="text" role="combobox" aria-autocomplete="list" aria-controls="city-options" aria-expanded="false" autocomplete="off" data-rect="160,162,320,36">
<div id="city-options" role="listbox" aria-label="City suggestions" data-rect="160,202,320,110"></div>
<label for="plan-select">Plan</label>
<select id="plan-select" name="plan" data-rect="160,320,320,36">
<option value="" selected disabled>Choose a plan</option>
<option value="standard">Standard</option>
<option value="business">Business</option>
<option value="first">First Class</option>
</select>
<label for="terms-check"><input id="terms-check" name="terms" type="checkbox" data-rect="160,372,24,24"> I accept the Terms</label>
<button id="submit-btn" type="submit" data-rect="160,412,220,40">Submit Request</button>
</form>
<div id="banner-slot" data-rect="20,520,760,140"></div>
<article id="long-article" data-rect="20,1600,880,1100">
<h2>Travel policy reference</h2>
${paragraphs.join("\n")}
</article>
<footer id="page-footer" data-rect="20,3000,1240,80"><p>${FOOTER_MARKER} OpenBot Travel Request benchmark footer.</p></footer>
</body>
</html>`;
}

const PAGE_BEHAVIOR_SCRIPT = `(() => {
  const cityInput = document.getElementById("city-combo");
  const cityOptions = document.getElementById("city-options");
  const form = document.getElementById("request-form");
  const banner = document.getElementById("banner-slot");
  const CITIES = ["Kyoto, Japan", "Lisbon, Portugal", "Osaka, Japan"];
  let cityTimer = null;
  cityInput.addEventListener("input", () => {
    if (cityTimer !== null) window.clearTimeout(cityTimer);
    cityOptions.innerHTML = "";
    const query = cityInput.value.trim().toLowerCase();
    cityInput.setAttribute("aria-expanded", query.length > 0 ? "true" : "false");
    if (query.length === 0) {
      cityTimer = null;
      return;
    }
    cityTimer = window.setTimeout(() => {
      cityTimer = null;
      const current = cityInput.value.trim().toLowerCase();
      if (current.length === 0) return;
      cityOptions.innerHTML = "";
      const matches = CITIES.filter((city) => city.toLowerCase().includes(current));
      matches.forEach((city, position) => {
        const option = document.createElement("div");
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.setAttribute("data-rect", "160," + (202 + position * 34) + ",320,30");
        option.textContent = city;
        option.addEventListener("click", () => {
          cityInput.value = city;
          cityOptions.innerHTML = "";
          cityInput.setAttribute("aria-expanded", "false");
          cityInput.dispatchEvent(new Event("change", { bubbles: true }));
        });
        cityOptions.appendChild(option);
      });
    }, ${CITY_OPTIONS_DELAY_MS});
  });
  const showMessage = (text) => {
    const message = document.createElement("p");
    message.setAttribute("role", "alert");
    message.setAttribute("data-rect", "20,520,760,48");
    message.textContent = text;
    banner.replaceChildren(message);
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const fullNameInput = document.getElementById("full-name");
    const planSelect = document.getElementById("plan-select");
    const termsInput = document.getElementById("terms-check");
    const fullName = fullNameInput.value.trim();
    const city = cityInput.value.trim();
    const planLabel = planSelect.selectedIndex >= 0 ? planSelect.options[planSelect.selectedIndex].label : "";
    const terms = termsInput.checked;
    if (!fullName || !city || planSelect.value === "" || !terms) {
      showMessage("Please complete every field before submitting.");
      return;
    }
    const section = document.createElement("section");
    section.id = "confirmation";
    section.setAttribute("role", "status");
    section.setAttribute("data-rect", "20,520,760,140");
    const lines = ["Booking confirmed", "Name: " + fullName, "Destination: " + city, "Plan: " + planLabel, "Terms accepted: yes"];
    lines.forEach((line, index) => {
      const element = document.createElement(index === 0 ? "h2" : "p");
      element.textContent = line;
      section.appendChild(element);
    });
    banner.replaceChildren(section);
  });
})();`;

const BASELINE_READ_EXPRESSION = `(() => {
  const nodes = window.__benchmarkBaselineNodes || (window.__benchmarkBaselineNodes = []);
  nodes.length = 0;
  const labelOf = (element) => {
    const labels = element.labels ? [...element.labels].map((label) => (label.textContent || "").trim()).join(" ") : "";
    return (element.getAttribute("aria-label") || labels || (element.textContent || "").trim() || element.getAttribute("placeholder") || element.id || element.tagName).trim();
  };
  const controls = [];
  for (const element of document.querySelectorAll("a[href],button,input,textarea,select,[role='option'],[role='button']")) {
    const rect = element.getBoundingClientRect();
    const ref = nodes.length;
    nodes.push(element);
    controls.push({
      ref,
      id: element.id || "",
      tag: element.tagName.toLowerCase(),
      type: (element.getAttribute("type") || "").toLowerCase(),
      role: (element.getAttribute("role") || "").trim(),
      label: labelOf(element),
      value: "value" in element ? String(element.value) : "",
      checked: "checked" in element ? Boolean(element.checked) : false,
      disabled: Boolean(element.disabled) || element.closest('[aria-disabled="true"]') !== null,
      options: element.tagName === "SELECT" ? [...element.options].map((option) => ({ value: option.value, label: (option.label || option.textContent || "").trim(), disabled: option.disabled || option.selected })) : [],
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    });
  }
  const confirmation = document.getElementById("confirmation");
  return {
    url: location.href,
    title: document.title,
    text: (document.body.innerText || document.body.textContent || "").trim(),
    confirmation: confirmation ? (confirmation.textContent || "").trim() : null,
    controls,
  };
})()`;

function cloneJson<A>(value: A) {
  return JSON.parse(JSON.stringify(value));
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

function rectOf(element: Element): RectValues {
  for (let current: Element | null = element; current !== null; current = current.parentElement) {
    const rect = parseDataRect(current);
    if (rect !== null) return rect;
  }
  return DEFAULT_RECT;
}

function hitTestElement(document: Document, x: number, y: number): Element | null {
  let hit: Element | null = null;
  for (const element of document.querySelectorAll("[data-rect]")) {
    const rect = rectOf(element);
    if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) hit = element;
  }
  return hit;
}

function createBenchmarkPage(): PageHandle {
  const dom = new JSDOM(buildFixtureHtml(), {
    url: FIXTURE_URL,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const window = dom.window;
  const document = window.document;
  Object.defineProperty(window, "innerWidth", { value: VIEWPORT.width, configurable: true });
  Object.defineProperty(window, "innerHeight", { value: VIEWPORT.height, configurable: true });
  Object.defineProperty(window, "scrollX", { value: 0, configurable: true });
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  Object.defineProperty(document.documentElement, "scrollHeight", { value: SCROLL_HEIGHT, configurable: true });
  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element): DOMRect {
    return toDomRect(rectOf(this));
  };
  window.Range.prototype.getBoundingClientRect = function getBoundingClientRect(this: Range): DOMRect {
    const parentNode = this.startContainer.parentNode;
    const parent = parentNode instanceof window.Element ? parentNode : null;
    return toDomRect(parent === null ? DEFAULT_RECT : rectOf(parent));
  };
  document.elementFromPoint = (x: number, y: number): Element | null => hitTestElement(document, x, y);
  window.eval(PAGE_BEHAVIOR_SCRIPT);
  return { window, document, close: () => window.close() };
}

function readParamString(params: UltrafastCdpParams | undefined, key: string): string | null {
  if (params === undefined) return null;
  const value = params[key];
  return typeof value === "string" ? value : null;
}

function readParamNumber(params: UltrafastCdpParams | undefined, key: string): number | null {
  if (params === undefined) return null;
  const value = params[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readParamBoolean(params: UltrafastCdpParams | undefined, key: string): boolean | null {
  if (params === undefined) return null;
  const value = params[key];
  return typeof value === "boolean" ? value : null;
}

function readParamStringArray(params: UltrafastCdpParams | undefined, key: string): readonly string[] {
  if (params === undefined) return [];
  const value = params[key];
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string");
}

function isSubmitControl(element: Element, window: Window & typeof globalThis): boolean {
  if (element instanceof window.HTMLButtonElement) {
    const type = (element.getAttribute("type") ?? "submit").toLowerCase();
    return type === "submit";
  }
  if (element instanceof window.HTMLInputElement) {
    const type = (element.getAttribute("type") ?? "text").toLowerCase();
    return type === "submit" || type === "image";
  }
  return false;
}

function createBenchmarkCdp(page: PageHandle): BenchmarkCdpHandle {
  const window = page.window;
  const document = page.document;
  const activity: CdpActivity = {
    cdpCalls: 0,
    runtimeEvaluations: 0,
    inputEvents: 0,
    focusEmulationEnabled: 0,
    focusEmulationDisabled: 0,
  };
  let pressedTarget: Element | null = null;
  let selectAllPending = false;
  let lastTextTarget: HTMLInputElement | HTMLTextAreaElement | null = null;

  const cdp: UltrafastCdpClient = {
    async sendCommand<T = UltrafastCdpParams>(method: string, params?: UltrafastCdpParams): Promise<T> {
      activity.cdpCalls += 1;
      if (method === "Runtime.evaluate") {
        activity.runtimeEvaluations += 1;
        const expression = readParamString(params, "expression") ?? "null";
        try {
          const evaluated = window.eval(expression);
          const value = readParamBoolean(params, "awaitPromise") === true ? await evaluated : evaluated;
          return cloneJson(value === undefined ? { result: {} } : { result: { value } });
        } catch (error) {
          return cloneJson({ exceptionDetails: { text: error instanceof Error ? error.message : String(error) } });
        }
      }
      if (method === "Emulation.setFocusEmulationEnabled") {
        if (readParamBoolean(params, "enabled") === true) activity.focusEmulationEnabled += 1;
        else activity.focusEmulationDisabled += 1;
        return cloneJson({});
      }
      if (method === "Input.dispatchMouseEvent") {
        activity.inputEvents += 1;
        const type = readParamString(params, "type");
        const x = readParamNumber(params, "x") ?? 0;
        const y = readParamNumber(params, "y") ?? 0;
        if (type === "mousePressed") {
          const hit = document.elementFromPoint(x, y);
          pressedTarget = hit;
          if (hit instanceof window.HTMLElement) {
            if (hit instanceof window.HTMLInputElement || hit instanceof window.HTMLTextAreaElement) {
              lastTextTarget = hit;
            }
            hit.focus();
          }
          if (hit !== null) {
            hit.dispatchEvent(
              new window.MouseEvent("mousedown", {
                bubbles: true,
                cancelable: true,
                clientX: x,
                clientY: y,
                button: 0,
              }),
            );
          }
        } else if (type === "mouseReleased") {
          const target = pressedTarget;
          pressedTarget = null;
          if (target?.isConnected) {
            target.dispatchEvent(
              new window.MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }),
            );
            if (isSubmitControl(target, window)) {
              const clickEvent = new window.MouseEvent("click", {
                bubbles: true,
                cancelable: true,
                clientX: x,
                clientY: y,
                button: 0,
              });
              target.dispatchEvent(clickEvent);
              const form = target.closest("form");
              if (!clickEvent.defaultPrevented && form instanceof window.HTMLFormElement) {
                form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
              }
            } else if (target instanceof window.HTMLElement) {
              target.click();
            }
          }
        }
        return cloneJson({});
      }
      if (method === "Input.dispatchKeyEvent") {
        activity.inputEvents += 1;
        const type = readParamString(params, "type");
        const commands = readParamStringArray(params, "commands");
        if (type === "keyDown" && commands.includes("selectAll")) {
          selectAllPending = true;
          const active = document.activeElement;
          if (active instanceof window.HTMLInputElement || active instanceof window.HTMLTextAreaElement) {
            lastTextTarget = active;
            try {
              active.setSelectionRange(0, active.value.length);
            } catch {}
          }
        }
        return cloneJson({});
      }
      if (method === "Input.insertText") {
        activity.inputEvents += 1;
        const text = readParamString(params, "text") ?? "";
        const active = document.activeElement;
        const target =
          active instanceof window.HTMLInputElement || active instanceof window.HTMLTextAreaElement
            ? active
            : lastTextTarget;
        if (target?.isConnected) {
          target.value = selectAllPending ? text : `${target.value}${text}`;
          target.dispatchEvent(new window.InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
        }
        selectAllPending = false;
        return cloneJson({});
      }
      return cloneJson({});
    },
  };
  return { cdp, activity };
}

function requiredBaselineControl(
  snapshot: BaselineSnapshotWire,
  predicate: (control: BaselineControlWire) => boolean,
  description: string,
): BaselineControlWire {
  const found = snapshot.controls.find(predicate);
  if (found === undefined) throw new Error(`Baseline planner could not find ${description}`);
  return found;
}

function planBaselineTurn(snapshot: BaselineSnapshotWire): BaselineAction {
  if (snapshot.confirmation !== null) return { operation: "DONE", target: "Confirmation banner" };
  const fullName = requiredBaselineControl(snapshot, (control) => control.id === "full-name", "the full name field");
  if (fullName.value !== EXPECTED_FULL_NAME) {
    return {
      operation: "TYPE_TEXT",
      ref: fullName.ref,
      text: EXPECTED_FULL_NAME,
      target: `Full Name (#full-name)`,
    };
  }
  const city = requiredBaselineControl(snapshot, (control) => control.id === "city-combo", "the city combobox");
  if (city.value !== EXPECTED_CITY_SELECTED) {
    const option = snapshot.controls.find(
      (control) => control.role === "option" && control.label.includes(EXPECTED_CITY),
    );
    if (option !== undefined) {
      return { operation: "CLICK", ref: option.ref, target: `Option (${option.label})` };
    }
    if (city.value !== EXPECTED_CITY) {
      return { operation: "TYPE_TEXT", ref: city.ref, text: EXPECTED_CITY, target: `Destination City (#city-combo)` };
    }
    throw new Error("Baseline planner expected city suggestions after settling the combobox");
  }
  const plan = requiredBaselineControl(snapshot, (control) => control.id === "plan-select", "the plan select");
  if (plan.value !== EXPECTED_PLAN_VALUE) {
    return { operation: "SELECT", ref: plan.ref, value: EXPECTED_PLAN_VALUE, target: `Plan (#plan-select)` };
  }
  const terms = requiredBaselineControl(snapshot, (control) => control.id === "terms-check", "the terms checkbox");
  if (!terms.checked) {
    return { operation: "CLICK", ref: terms.ref, target: `I accept the Terms (#terms-check)` };
  }
  const submit = requiredBaselineControl(snapshot, (control) => control.id === "submit-btn", "the submit button");
  return { operation: "CLICK", ref: submit.ref, target: `Submit Request (#submit-btn)` };
}

function controlCenter(control: BaselineControlWire): { readonly x: number; readonly y: number } {
  return {
    x: control.rect.x + control.rect.width / 2,
    y: control.rect.y + control.rect.height / 2,
  };
}

async function dispatchBaselineClick(cdp: UltrafastCdpClient, x: number, y: number): Promise<void> {
  await cdp.sendCommand("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await cdp.sendCommand("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}

async function executeBaselineAction(
  cdp: UltrafastCdpClient,
  action: Exclude<BaselineAction, BaselineDoneAction>,
  snapshot: BaselineSnapshotWire,
): Promise<void> {
  const control = snapshot.controls.find((entry) => entry.ref === action.ref);
  if (control === undefined) throw new Error(`Baseline action target ref ${action.ref} is missing`);
  if (action.operation === "SELECT") {
    const expression = `(() => {
      const element = window.__benchmarkBaselineNodes[${action.ref}];
      if (!element) return { ok: false };
      element.value = ${JSON.stringify(action.value)};
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, value: element.value };
    })()`;
    await cdp.sendCommand("Runtime.evaluate", { expression, returnByValue: true });
    return;
  }
  const center = controlCenter(control);
  await dispatchBaselineClick(cdp, center.x, center.y);
  if (action.operation !== "TYPE_TEXT") return;
  const modifiers = process.platform === "darwin" ? 4 : 2;
  await cdp.sendCommand("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "a",
    code: "KeyA",
    modifiers,
    commands: ["selectAll"],
  });
  await cdp.sendCommand("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers });
  await cdp.sendCommand("Input.insertText", { text: action.text });
}

function waitForDomQuiet(page: PageHandle, quietMs: number, capMs: number): Promise<number> {
  const started = performance.now();
  let lastMutation = started;
  const observer = new page.window.MutationObserver(() => {
    lastMutation = performance.now();
  });
  observer.observe(page.document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  return new Promise((resolveQuiet) => {
    const poll = (): void => {
      const now = performance.now();
      if (now - lastMutation >= quietMs || now - started >= capMs) {
        observer.disconnect();
        resolveQuiet(Math.max(0, now - started));
        return;
      }
      page.window.setTimeout(poll, 5);
    };
    page.window.setTimeout(poll, 5);
  });
}

async function runBaselineOnce(repeat: number, latencyProfile: LatencyProfile): Promise<BaselineRunReport> {
  const page = createBenchmarkPage();
  const { cdp, activity } = createBenchmarkCdp(page);
  const steps: BaselineStepReport[] = [];
  let mainAgentCalls = 0;
  let initialSnapshotTextChars = 0;
  let initialSnapshotControls = 0;
  let fullTextIncludesOffscreen = false;
  try {
    for (let turn = 1; turn <= MAX_BASELINE_TURNS; turn += 1) {
      const readStarted = performance.now();
      const response = await cdp.sendCommand<RuntimeEvaluateResponse<BaselineSnapshotWire>>("Runtime.evaluate", {
        expression: BASELINE_READ_EXPRESSION,
        returnByValue: true,
      });
      const domReadMs = performance.now() - readStarted;
      const snapshot = response.result?.value;
      if (snapshot === undefined) throw new Error("Baseline DOM read returned no snapshot");
      mainAgentCalls += 1;
      if (turn === 1) {
        initialSnapshotTextChars = snapshot.text.length;
        initialSnapshotControls = snapshot.controls.length;
        fullTextIncludesOffscreen =
          snapshot.text.includes(OFFSCREEN_ARTICLE_MARKER) && snapshot.text.includes(FOOTER_MARKER);
      }
      const decisionStarted = performance.now();
      const action = planBaselineTurn(snapshot);
      const decisionMs = performance.now() - decisionStarted;
      if (action.operation === "DONE") {
        steps.push({
          step: turn,
          operation: "DONE",
          target: action.target,
          domReadMs,
          decisionMs,
          cdpExecuteMs: 0,
          settleMs: 0,
          totalLocalMs: domReadMs + decisionMs,
          e2eMainAgentMs: latencyProfile.mainAgentTurnMs,
          e2eSettleMs: 0,
          e2eTotalMs: domReadMs + decisionMs + latencyProfile.mainAgentTurnMs,
          snapshotTextChars: snapshot.text.length,
          snapshotControls: snapshot.controls.length,
        });
        break;
      }
      const executeStarted = performance.now();
      await executeBaselineAction(cdp, action, snapshot);
      const cdpExecuteMs = performance.now() - executeStarted;
      const settleStarted = performance.now();
      await waitForDomQuiet(page, BASELINE_SETTLE_QUIET_MS, BASELINE_SETTLE_CAP_MS);
      const settleMs = performance.now() - settleStarted;
      steps.push({
        step: turn,
        operation: action.operation,
        target: action.target,
        domReadMs,
        decisionMs,
        cdpExecuteMs,
        settleMs,
        totalLocalMs: domReadMs + decisionMs + cdpExecuteMs + settleMs,
        e2eMainAgentMs: latencyProfile.mainAgentTurnMs,
        e2eSettleMs: latencyProfile.baselineSettleMs,
        e2eTotalMs:
          domReadMs +
          decisionMs +
          cdpExecuteMs +
          settleMs +
          latencyProfile.mainAgentTurnMs +
          latencyProfile.baselineSettleMs,
        snapshotTextChars: snapshot.text.length,
        snapshotControls: snapshot.controls.length,
      });
    }
    const lastStep = steps[steps.length - 1];
    if (lastStep === undefined || lastStep.operation !== "DONE") {
      throw new Error("Baseline loop did not reach the DONE verification turn");
    }
    const verification = verifyPage(page, true, `done after ${mainAgentCalls} Main Agent turns`);
    const report: BaselineRunReport = {
      repeat,
      ok: verification.passed,
      mainAgentCalls,
      domReads: steps.length,
      cdpCalls: activity.cdpCalls,
      domReadMs: roundTo(sumSteps(steps, (step) => step.domReadMs)),
      decisionMs: roundTo(sumSteps(steps, (step) => step.decisionMs)),
      cdpExecuteMs: roundTo(sumSteps(steps, (step) => step.cdpExecuteMs)),
      settleMs: roundTo(sumSteps(steps, (step) => step.settleMs)),
      localTotalMs: roundTo(sumSteps(steps, (step) => step.totalLocalMs)),
      e2eTotalMs: roundTo(sumSteps(steps, (step) => step.e2eTotalMs)),
      initialSnapshotTextChars,
      initialSnapshotControls,
      fullTextIncludesOffscreen,
      steps: steps.map(roundBaselineStep),
      verification,
    };
    return report;
  } finally {
    page.close();
  }
}

function roundBaselineStep(step: BaselineStepReport): BaselineStepReport {
  return {
    ...step,
    domReadMs: roundTo(step.domReadMs),
    decisionMs: roundTo(step.decisionMs),
    cdpExecuteMs: roundTo(step.cdpExecuteMs),
    settleMs: roundTo(step.settleMs),
    totalLocalMs: roundTo(step.totalLocalMs),
    e2eMainAgentMs: roundTo(step.e2eMainAgentMs),
    e2eSettleMs: roundTo(step.e2eSettleMs),
    e2eTotalMs: roundTo(step.e2eTotalMs),
  };
}

function findHeadControl(
  head: Readonly<Record<string, UltrafastVisibleControl>>,
  predicate: (control: UltrafastVisibleControl) => boolean,
): UltrafastVisibleControl | undefined {
  return Object.values(head).find(predicate);
}

function scriptedTextHelperAnswer(label: string): string {
  if (label === "Full Name") return EXPECTED_FULL_NAME;
  if (label === "Destination City") return EXPECTED_CITY;
  throw new Error(`Scripted text helper has no answer for field: ${label}`);
}

class ScriptedBenchmarkDecisionProvider implements UltrafastDecisionProvider {
  readonly name = SCRIPTED_PROVIDER_NAME;

  async decide(input: UltrafastDecisionInput): Promise<UltrafastDecision> {
    const started = performance.now();
    const snapshot = input.snapshot;
    const make = (
      operation: UltrafastOperation,
      targetIndex: string | undefined,
      confidence: number,
      reason: string,
    ): UltrafastDecision => ({
      operation,
      ...(targetIndex !== undefined ? { targetIndex } : {}),
      confidence,
      reason,
      provider: SCRIPTED_PROVIDER_NAME,
      model: SCRIPTED_MODEL_NAME,
      latencyMs: performance.now() - started,
    });
    if (snapshot.visibleText.includes("Booking confirmed")) {
      return make("DONE", undefined, 0.99, "Confirmation banner is visible.");
    }
    const fullName = findHeadControl(snapshot.heads.type_text_target, (control) => control.label === "Full Name");
    if (fullName === undefined) return make("BLOCKED", undefined, 0.9, "Full name field not found.");
    if ((fullName.value ?? "") !== EXPECTED_FULL_NAME) {
      return make("TYPE_TEXT", fullName.index, 0.98, "Type the full name.");
    }
    const city = findHeadControl(snapshot.heads.type_text_target, (control) => control.label === "Destination City");
    if (city === undefined) return make("BLOCKED", undefined, 0.9, "City combobox not found.");
    const cityValue = (city.value ?? "").trim();
    if (cityValue !== EXPECTED_CITY_SELECTED) {
      const option = findHeadControl(
        snapshot.heads.click_target,
        (control) => control.role === "option" && control.label.includes(EXPECTED_CITY),
      );
      if (option !== undefined) return make("CLICK", option.index, 0.97, "Select the matching city suggestion.");
      if (cityValue !== EXPECTED_CITY) return make("TYPE_TEXT", city.index, 0.97, "Type the destination city.");
      return make("WAIT", undefined, 0.8, "Wait for the city suggestions.");
    }
    const planOption = Object.values(snapshot.heads.select_target).find(
      (target) => target.control.label === "Plan" && target.option.value === EXPECTED_PLAN_VALUE,
    );
    if (planOption !== undefined) {
      return make("SELECT", planOption.option.index, 0.97, "Select the Business plan.");
    }
    const terms = findHeadControl(
      snapshot.heads.click_target,
      (control) => control.role === "checkbox" && control.label.includes("I accept"),
    );
    if (terms === undefined) return make("BLOCKED", undefined, 0.9, "Terms checkbox not found.");
    if (terms.checked !== "true") return make("CLICK", terms.index, 0.97, "Accept the terms checkbox.");
    const submit = findHeadControl(
      snapshot.heads.click_target,
      (control) => control.role === "button" && control.label === "Submit Request",
    );
    if (submit === undefined) return make("BLOCKED", undefined, 0.9, "Submit button not found.");
    return make("CLICK", submit.index, 0.97, "Submit the travel request.");
  }
}

class ScriptedBenchmarkTextHelper implements UltrafastTextHelper {
  async generateText(input: UltrafastTextHelperInput): Promise<UltrafastTextHelperResult> {
    const started = performance.now();
    const text = scriptedTextHelperAnswer(input.field.label);
    return { text, reused: false, latencyMs: performance.now() - started };
  }
}

function observeDecisionProvider(
  inner: UltrafastDecisionProvider,
  diagnostics: SnapshotDiagnostics,
): UltrafastDecisionProvider {
  return {
    name: inner.name,
    async decide(input, signal) {
      const snapshot = input.snapshot;
      diagnostics.snapshotsObserved += 1;
      diagnostics.maxVisibleTextChars = Math.max(diagnostics.maxVisibleTextChars, snapshot.visibleText.length);
      diagnostics.maxControls = Math.max(diagnostics.maxControls, snapshot.controls.length);
      if (snapshot.visibleText.includes(OFFSCREEN_ARTICLE_MARKER) || snapshot.visibleText.includes(FOOTER_MARKER)) {
        diagnostics.visibleTextIncludesOffscreen = true;
      }
      return inner.decide(input, signal);
    },
  };
}

function createLivePolicies(): LivePolicies {
  const env = process.env;
  const hasTypeSafeKey = (env.TYPESAFE_API_KEY ?? "").length > 0;
  const hasFallback =
    (env.ULTRAFAST_FALLBACK_BASE_URL ?? "").length > 0 && (env.ULTRAFAST_FALLBACK_MODEL ?? "").length > 0;
  if (!hasTypeSafeKey && !hasFallback) {
    throw new Error("--live requires TYPESAFE_API_KEY or ULTRAFAST_FALLBACK_BASE_URL with ULTRAFAST_FALLBACK_MODEL.");
  }
  const policy = createDefaultUltrafastPolicy(env);
  if (policy.textHelper === undefined) {
    throw new Error(
      "--live requires an OpenAI-compatible text helper: set ULTRAFAST_TEXT_BASE_URL and ULTRAFAST_TEXT_MODEL, or the fallback settings.",
    );
  }
  const modelLabel = hasTypeSafeKey
    ? (env.TYPESAFE_MODEL ?? "jev-latest")
    : (env.ULTRAFAST_FALLBACK_MODEL ?? "fallback-model");
  return { decisionProvider: policy.decisionProvider, textHelper: policy.textHelper, modelLabel };
}

function verifyPage(page: PageHandle, executionSucceeded: boolean, executionObserved: string): VerificationResult {
  const window = page.window;
  const document = page.document;
  const fullName = document.getElementById("full-name");
  const city = document.getElementById("city-combo");
  const plan = document.getElementById("plan-select");
  const terms = document.getElementById("terms-check");
  const confirmation = document.getElementById("confirmation");
  const fullNameValue = fullName instanceof window.HTMLInputElement ? fullName.value : "";
  const cityValue = city instanceof window.HTMLInputElement ? city.value : "";
  const planValue = plan instanceof window.HTMLSelectElement ? plan.value : "";
  const termsChecked = terms instanceof window.HTMLInputElement ? terms.checked : false;
  const confirmationText = confirmation !== null ? (confirmation.textContent ?? "").trim() : "";
  const observed = (needle: string): string => (confirmationText.includes(needle) ? needle : "<missing>");
  const checks: VerificationCheck[] = [
    { name: "Execution completed", passed: executionSucceeded, observed: executionObserved },
    { name: "Full Name value", passed: fullNameValue === EXPECTED_FULL_NAME, observed: fullNameValue || "<empty>" },
    {
      name: "Destination City value",
      passed: cityValue === EXPECTED_CITY_SELECTED,
      observed: cityValue || "<empty>",
    },
    { name: "Plan value", passed: planValue === EXPECTED_PLAN_VALUE, observed: planValue || "<empty>" },
    { name: "Terms checkbox checked", passed: termsChecked, observed: String(termsChecked) },
    {
      name: "Confirmation banner visible",
      passed: confirmation !== null && confirmationText.includes("Booking confirmed"),
      observed: observed("Booking confirmed"),
    },
    {
      name: "Confirmation includes Name",
      passed: confirmationText.includes(`Name: ${EXPECTED_FULL_NAME}`),
      observed: observed(`Name: ${EXPECTED_FULL_NAME}`),
    },
    {
      name: "Confirmation includes Destination",
      passed: confirmationText.includes(`Destination: ${EXPECTED_CITY_SELECTED}`),
      observed: observed(`Destination: ${EXPECTED_CITY_SELECTED}`),
    },
    {
      name: "Confirmation includes Plan",
      passed: confirmationText.includes(`Plan: ${EXPECTED_PLAN_LABEL}`),
      observed: observed(`Plan: ${EXPECTED_PLAN_LABEL}`),
    },
    {
      name: "Confirmation includes Terms",
      passed: confirmationText.includes("Terms accepted: yes"),
      observed: observed("Terms accepted: yes"),
    },
  ];
  return { passed: checks.every((check) => check.passed), checks };
}

async function runUltrafastOnce(
  repeat: number,
  latencyProfile: LatencyProfile,
  live: LivePolicies | null,
): Promise<UltrafastRunReport> {
  const page = createBenchmarkPage();
  const { cdp, activity } = createBenchmarkCdp(page);
  const diagnostics: SnapshotDiagnostics = {
    snapshotsObserved: 0,
    maxVisibleTextChars: 0,
    maxControls: 0,
    visibleTextIncludesOffscreen: false,
  };
  try {
    const scriptedProvider = new ScriptedBenchmarkDecisionProvider();
    const rawProvider: UltrafastDecisionProvider = live !== null ? live.decisionProvider : scriptedProvider;
    const decisionProvider = observeDecisionProvider(rawProvider, diagnostics);
    const textHelper: UltrafastTextHelper = live !== null ? live.textHelper : new ScriptedBenchmarkTextHelper();
    const result = await runUltrafastLoop(
      {
        tabId: "benchmark-tab",
        goal: GOAL,
        options: { maxSteps: 12, timeoutMs: 30_000, confidenceThreshold: 0.55 },
      },
      { cdp, decisionProvider, textHelper, manageFocusEmulation: true },
    );
    const steps: UltrafastStepReport[] = result.timings.map((timing) =>
      roundUltrafastStep(timing, latencyProfile, live === null),
    );
    const decisionProfileMs = live === null ? latencyProfile.fastDecisionMs : 0;
    const simulatedAdditions = steps.reduce((total, step) => {
      const textHelperProfileMs = live === null && step.operation === "TYPE_TEXT" ? latencyProfile.textHelperMs : 0;
      return total + decisionProfileMs + textHelperProfileMs;
    }, 0);
    const localTotalMs =
      result.totals.domReadMs +
      result.totals.decisionMs +
      result.totals.textHelperMs +
      result.totals.cdpExecuteMs +
      result.totals.waitMs;
    const e2eTotalMs = latencyProfile.mainAgentTurnMs + result.totalMs + simulatedAdditions;
    const verification = verifyPage(
      page,
      result.status === "done",
      result.status === "done" ? "status=done" : `status=${result.status} reason=${result.blockReason ?? "unknown"}`,
    );
    return {
      repeat,
      ok: result.status === "done" && verification.passed,
      status: result.status,
      message: result.message,
      provider: rawProvider.name,
      model: live !== null ? live.modelLabel : SCRIPTED_MODEL_NAME,
      mainAgentCalls: 1,
      decisionCalls: result.totals.decisionCalls,
      textHelperCalls: result.totals.textHelperCalls,
      stepsExecuted: result.stepsExecuted,
      cdpCalls: activity.cdpCalls,
      domReadMs: roundTo(result.totals.domReadMs),
      decisionMs: roundTo(result.totals.decisionMs),
      textHelperMs: roundTo(result.totals.textHelperMs),
      cdpExecuteMs: roundTo(result.totals.cdpExecuteMs),
      waitMs: roundTo(result.totals.waitMs),
      localTotalMs: roundTo(localTotalMs),
      totalMsMeasured: roundTo(result.totalMs),
      e2eTotalMs: roundTo(e2eTotalMs),
      focusEmulationRestored:
        activity.focusEmulationEnabled > 0 && activity.focusEmulationEnabled === activity.focusEmulationDisabled,
      snapshotsObserved: diagnostics.snapshotsObserved,
      visibleTextCharsMax: diagnostics.maxVisibleTextChars,
      controlsObservedMax: diagnostics.maxControls,
      visibleTextIncludesOffscreen: diagnostics.visibleTextIncludesOffscreen,
      steps,
      verification,
    };
  } finally {
    page.close();
  }
}

function roundUltrafastStep(
  timing: {
    readonly step: number;
    readonly operation: UltrafastOperation;
    readonly targetIndex?: string;
    readonly confidence: number;
    readonly domReadMs: number;
    readonly decisionMs: number;
    readonly textHelperMs: number;
    readonly cdpExecuteMs: number;
    readonly waitMs: number;
    readonly totalStepMs: number;
    readonly staleRetry?: boolean;
  },
  latencyProfile: LatencyProfile,
  simulatedLatency: boolean,
): UltrafastStepReport {
  const decisionProfileMs = simulatedLatency ? latencyProfile.fastDecisionMs : 0;
  const textHelperProfileMs = simulatedLatency && timing.operation === "TYPE_TEXT" ? latencyProfile.textHelperMs : 0;
  return {
    step: timing.step,
    operation: timing.operation,
    ...(timing.targetIndex !== undefined ? { targetIndex: timing.targetIndex } : {}),
    confidence: roundTo(timing.confidence, 4),
    domReadMs: roundTo(timing.domReadMs),
    decisionMs: roundTo(timing.decisionMs),
    decisionProfileMs,
    textHelperMs: roundTo(timing.textHelperMs),
    textHelperProfileMs,
    cdpExecuteMs: roundTo(timing.cdpExecuteMs),
    waitMs: roundTo(timing.waitMs),
    totalStepMs: roundTo(timing.totalStepMs),
    e2eTotalMs: roundTo(timing.totalStepMs + decisionProfileMs + textHelperProfileMs),
    staleRetry: timing.staleRetry === true,
  };
}

function roundTo(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function sumSteps<A>(steps: readonly A[], selector: (step: A) => number): number {
  return steps.reduce((total, step) => total + selector(step), 0);
}

function meanOf(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function medianOf(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? 0;
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

function summarize(values: readonly number[]): SeriesSummary {
  if (values.length === 0) return { samples: 0, mean: 0, median: 0, min: 0, max: 0 };
  return {
    samples: values.length,
    mean: roundTo(meanOf(values)),
    median: roundTo(medianOf(values)),
    min: roundTo(Math.min(...values)),
    max: roundTo(Math.max(...values)),
  };
}

function aggregateBaselineSteps(runs: readonly BaselineRunReport[]): BaselineStepAggregate[] {
  const maxSteps = runs.reduce((maximum, run) => Math.max(maximum, run.steps.length), 0);
  const aggregates: BaselineStepAggregate[] = [];
  for (let index = 0; index < maxSteps; index += 1) {
    const entries = runs
      .map((run) => run.steps[index])
      .filter((step): step is BaselineStepReport => step !== undefined);
    const first = entries[0];
    if (first === undefined) continue;
    aggregates.push({
      step: first.step,
      operation: first.operation,
      target: first.target,
      domReadMs: roundTo(medianOf(entries.map((entry) => entry.domReadMs))),
      decisionMs: roundTo(medianOf(entries.map((entry) => entry.decisionMs))),
      cdpExecuteMs: roundTo(medianOf(entries.map((entry) => entry.cdpExecuteMs))),
      settleMs: roundTo(medianOf(entries.map((entry) => entry.settleMs))),
      totalLocalMs: roundTo(medianOf(entries.map((entry) => entry.totalLocalMs))),
      e2eMainAgentMs: roundTo(medianOf(entries.map((entry) => entry.e2eMainAgentMs))),
      e2eSettleMs: roundTo(medianOf(entries.map((entry) => entry.e2eSettleMs))),
      e2eTotalMs: roundTo(medianOf(entries.map((entry) => entry.e2eTotalMs))),
    });
  }
  return aggregates;
}

function aggregateUltrafastSteps(runs: readonly UltrafastRunReport[]): UltrafastStepAggregate[] {
  const maxSteps = runs.reduce((maximum, run) => Math.max(maximum, run.steps.length), 0);
  const aggregates: UltrafastStepAggregate[] = [];
  for (let index = 0; index < maxSteps; index += 1) {
    const entries = runs
      .map((run) => run.steps[index])
      .filter((step): step is UltrafastStepReport => step !== undefined);
    const first = entries[0];
    if (first === undefined) continue;
    aggregates.push({
      step: first.step,
      operation: first.operation,
      targetIndex: first.targetIndex ?? "",
      confidence: roundTo(medianOf(entries.map((entry) => entry.confidence)), 4),
      domReadMs: roundTo(medianOf(entries.map((entry) => entry.domReadMs))),
      decisionMs: roundTo(medianOf(entries.map((entry) => entry.decisionMs))),
      decisionProfileMs: roundTo(medianOf(entries.map((entry) => entry.decisionProfileMs))),
      textHelperMs: roundTo(medianOf(entries.map((entry) => entry.textHelperMs))),
      textHelperProfileMs: roundTo(medianOf(entries.map((entry) => entry.textHelperProfileMs))),
      cdpExecuteMs: roundTo(medianOf(entries.map((entry) => entry.cdpExecuteMs))),
      waitMs: roundTo(medianOf(entries.map((entry) => entry.waitMs))),
      totalStepMs: roundTo(medianOf(entries.map((entry) => entry.totalStepMs))),
      e2eTotalMs: roundTo(medianOf(entries.map((entry) => entry.e2eTotalMs))),
      staleRetries: entries.filter((entry) => entry.staleRetry).length,
    });
  }
  return aggregates;
}

function buildSummary(baselineRuns: readonly BaselineRunReport[], ultrafastRuns: readonly UltrafastRunReport[]) {
  const baselineComponents: ComponentSummary = {
    domReadMs: roundTo(meanOf(baselineRuns.map((run) => run.domReadMs))),
    decisionMs: roundTo(meanOf(baselineRuns.map((run) => run.decisionMs))),
    textHelperMs: 0,
    cdpExecuteMs: roundTo(meanOf(baselineRuns.map((run) => run.cdpExecuteMs))),
    waitMs: roundTo(meanOf(baselineRuns.map((run) => run.settleMs))),
    localTotalMs: roundTo(meanOf(baselineRuns.map((run) => run.localTotalMs))),
  };
  const ultrafastComponents: ComponentSummary = {
    domReadMs: roundTo(meanOf(ultrafastRuns.map((run) => run.domReadMs))),
    decisionMs: roundTo(meanOf(ultrafastRuns.map((run) => run.decisionMs))),
    textHelperMs: roundTo(meanOf(ultrafastRuns.map((run) => run.textHelperMs))),
    cdpExecuteMs: roundTo(meanOf(ultrafastRuns.map((run) => run.cdpExecuteMs))),
    waitMs: roundTo(meanOf(ultrafastRuns.map((run) => run.waitMs))),
    localTotalMs: roundTo(meanOf(ultrafastRuns.map((run) => run.localTotalMs))),
  };
  const baselinePassed = baselineRuns.filter((run) => run.ok).length;
  const ultrafastPassed = ultrafastRuns.filter((run) => run.ok).length;
  const baselineFirst = baselineRuns[0];
  const ultrafastFirst = ultrafastRuns[0];
  const baselineMainAgentCalls = baselineFirst?.mainAgentCalls ?? 0;
  const baselineE2e = summarize(baselineRuns.map((run) => run.e2eTotalMs));
  const ultrafastE2e = summarize(ultrafastRuns.map((run) => run.e2eTotalMs));
  const baselineLocal = summarize(baselineRuns.map((run) => run.localTotalMs));
  const ultrafastLocal = summarize(ultrafastRuns.map((run) => run.localTotalMs));
  const baseline: BaselineSummary = {
    e2eTotalMs: baselineE2e,
    localTotalMs: baselineLocal,
    components: baselineComponents,
    mainAgentCalls: baselineMainAgentCalls,
    fastDecisionCalls: 0,
    textHelperCalls: 0,
    domReads: baselineFirst?.domReads ?? 0,
    allPassed: baselineRuns.length > 0 && baselinePassed === baselineRuns.length,
    passedRuns: baselinePassed,
    initialTextChars: roundTo(medianOf(baselineRuns.map((run) => run.initialSnapshotTextChars)), 0),
    initialControls: roundTo(medianOf(baselineRuns.map((run) => run.initialSnapshotControls)), 0),
    textIncludesOffscreen: baselineRuns.some((run) => run.fullTextIncludesOffscreen),
  };
  const ultrafast: UltrafastSummary = {
    e2eTotalMs: ultrafastE2e,
    localTotalMs: ultrafastLocal,
    totalMsMeasured: summarize(ultrafastRuns.map((run) => run.totalMsMeasured)),
    components: ultrafastComponents,
    mainAgentCalls: ultrafastFirst?.mainAgentCalls ?? 0,
    fastDecisionCalls: ultrafastFirst?.decisionCalls ?? 0,
    textHelperCalls: ultrafastFirst?.textHelperCalls ?? 0,
    domReads: ultrafastFirst?.snapshotsObserved ?? 0,
    allPassed: ultrafastRuns.length > 0 && ultrafastPassed === ultrafastRuns.length,
    passedRuns: ultrafastPassed,
    visibleTextCharsMax: roundTo(medianOf(ultrafastRuns.map((run) => run.visibleTextCharsMax)), 0),
    controlsMax: roundTo(medianOf(ultrafastRuns.map((run) => run.controlsObservedMax)), 0),
    textIncludesOffscreen: ultrafastRuns.some((run) => run.visibleTextIncludesOffscreen),
    focusEmulationRestored: ultrafastRuns.length > 0 && ultrafastRuns.every((run) => run.focusEmulationRestored),
  };
  const e2eSpeedupFactor = ultrafastE2e.mean > 0 ? baselineE2e.mean / ultrafastE2e.mean : 0;
  const e2eReductionPercent = baselineE2e.mean > 0 ? (1 - ultrafastE2e.mean / baselineE2e.mean) * 100 : 0;
  const localSpeedupFactor = ultrafastLocal.mean > 0 ? baselineLocal.mean / ultrafastLocal.mean : 0;
  const localReductionPercent = baselineLocal.mean > 0 ? (1 - ultrafastLocal.mean / baselineLocal.mean) * 100 : 0;
  const mainAgentCallReductionPercent =
    baselineMainAgentCalls > 0 ? (1 - (ultrafastFirst?.mainAgentCalls ?? 0) / baselineMainAgentCalls) * 100 : 0;
  const comparison: ComparisonSummary = {
    e2eSpeedupFactor: roundTo(e2eSpeedupFactor, 2),
    e2eReductionPercent: roundTo(e2eReductionPercent, 1),
    localSpeedupFactor: roundTo(localSpeedupFactor, 2),
    localReductionPercent: roundTo(localReductionPercent, 1),
    mainAgentCallReductionPercent: roundTo(mainAgentCallReductionPercent, 1),
  };
  const summary: BenchmarkSummary = {
    baseline,
    ultrafast,
    comparison,
    steps: {
      baseline: aggregateBaselineSteps(baselineRuns),
      ultrafast: aggregateUltrafastSteps(ultrafastRuns),
    },
  };
  return summary;
}

function formatMs(value: number): string {
  return value.toFixed(2);
}

function speedupLabel(factor: number, reductionPercent: number): string {
  if (factor >= 1) return `${factor.toFixed(2)}x faster (-${reductionPercent.toFixed(1)}%)`;
  return `${factor.toFixed(2)}x slower (+${Math.abs(reductionPercent).toFixed(1)}%)`;
}

function markdownTable(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  const lines = [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.join(" | ")} |`),
  ];
  return lines.join("\n");
}

function buildMarkdown(
  report: Omit<BenchmarkReport, "markdown">,
  firstBaseline: BaselineRunReport | undefined,
  firstUltrafast: UltrafastRunReport | undefined,
): string {
  const summary = report.summary;
  const baselineSummary = summary.baseline;
  const ultrafastSummary = summary.ultrafast;
  const comparison = summary.comparison;
  const sections: string[] = [];
  sections.push("# Browser Ultrafast Loop Benchmark");
  sections.push(
    [
      `- Generated: ${report.generatedAt}`,
      `- Runtime: Bun ${report.runtime.bun ?? "n/a"} / Node ${report.runtime.node} / ${report.runtime.platform}`,
      `- Mode: ${report.mode}`,
      `- Repeats: ${report.repeats} (plus ${report.warmupRuns} discarded warm-up pass)`,
      `- Scenario: ${report.scenario.name} (${report.scenario.interactiveActions} interactive actions + DONE verification = ${report.scenario.decisions} decisions)`,
      `- Latency profile (ms): Main Agent LLM ${report.latencyProfileMs.mainAgentTurnMs}/turn, Fast Decision ${report.latencyProfileMs.fastDecisionMs}/step, Text Helper ${report.latencyProfileMs.textHelperMs}/TYPE_TEXT, Baseline settle ${report.latencyProfileMs.baselineSettleMs}/step`,
      "- Baseline E2E model: (N + 1) Main Agent turns x Main Agent latency + measured full DOM reads + measured action CDP execute + Baseline settle per action.",
      "- Ultrafast E2E model: 1 Main Agent run_goal call + per-step Fast Decision latency (+ Text Helper latency on TYPE_TEXT only) + measured DOM read, guarded CDP execute and conditional wait, using the real ultrafast-dom.ts and ultrafast-runner.ts code paths.",
      report.mode === "live-ultrafast-policy"
        ? "- Live mode: Ultrafast decisions and text helper call the configured model endpoints; the single Main Agent turn and the Baseline remain profile-projected."
        : "- Local deterministic mode: decision and text helper providers are deterministic and add no sleep; their model latency is added only in the E2E projection.",
    ].join("\n"),
  );
  sections.push("## End-to-End Latency Comparison (mean over repeats)");
  sections.push(
    markdownTable(
      ["Metric", "Baseline (single-step tool loop)", "Ultrafast (run_goal)", "Improvement"],
      [
        [
          "End-to-end latency, mean (ms)",
          formatMs(baselineSummary.e2eTotalMs.mean),
          formatMs(ultrafastSummary.e2eTotalMs.mean),
          speedupLabel(comparison.e2eSpeedupFactor, comparison.e2eReductionPercent),
        ],
        [
          "End-to-end latency, median (ms)",
          formatMs(baselineSummary.e2eTotalMs.median),
          formatMs(ultrafastSummary.e2eTotalMs.median),
          speedupLabel(comparison.e2eSpeedupFactor, comparison.e2eReductionPercent),
        ],
        [
          "Main Agent LLM calls",
          String(baselineSummary.mainAgentCalls),
          String(ultrafastSummary.mainAgentCalls),
          `-${comparison.mainAgentCallReductionPercent.toFixed(1)}%`,
        ],
        [
          "Fast decision calls",
          String(baselineSummary.fastDecisionCalls),
          String(ultrafastSummary.fastDecisionCalls),
          `+${ultrafastSummary.fastDecisionCalls - baselineSummary.fastDecisionCalls}`,
        ],
        [
          "Text helper calls",
          String(baselineSummary.textHelperCalls),
          String(ultrafastSummary.textHelperCalls),
          `+${ultrafastSummary.textHelperCalls - baselineSummary.textHelperCalls}`,
        ],
        ["DOM reads", String(baselineSummary.domReads), String(ultrafastSummary.domReads), "0"],
        [
          "Local engine overhead, mean (ms, measured)",
          formatMs(baselineSummary.localTotalMs.mean),
          formatMs(ultrafastSummary.localTotalMs.mean),
          speedupLabel(comparison.localSpeedupFactor, comparison.localReductionPercent),
        ],
        [
          "Correctness",
          `${baselineSummary.allPassed ? "PASS" : "FAIL"} (${baselineSummary.passedRuns}/${report.repeats})`,
          `${ultrafastSummary.allPassed ? "PASS" : "FAIL"} (${ultrafastSummary.passedRuns}/${report.repeats})`,
          "",
        ],
      ],
    ),
  );
  sections.push("## Local Engine Overhead (measured, simulated model latency = 0 ms)");
  sections.push(
    "Measured with the jsdom-backed CDP adapter. These values include jsdom script compilation and style computation, not browser-native Chromium/CDP cost; model latency is excluded. The Ultrafast snapshot runs its one-shot page-side viewport reader on every step, while the Baseline read serializes all off-screen content.",
  );
  sections.push(
    markdownTable(
      ["Component, mean (ms)", "Baseline", "Ultrafast"],
      [
        ["DOM read", formatMs(baselineSummary.components.domReadMs), formatMs(ultrafastSummary.components.domReadMs)],
        [
          "Decision (measured local compute)",
          formatMs(baselineSummary.components.decisionMs),
          formatMs(ultrafastSummary.components.decisionMs),
        ],
        [
          "Text helper (measured local compute)",
          formatMs(baselineSummary.components.textHelperMs),
          formatMs(ultrafastSummary.components.textHelperMs),
        ],
        [
          "CDP execute (+ verify/freshness)",
          formatMs(baselineSummary.components.cdpExecuteMs),
          formatMs(ultrafastSummary.components.cdpExecuteMs),
        ],
        [
          "Wait / settle (measured)",
          formatMs(baselineSummary.components.waitMs),
          formatMs(ultrafastSummary.components.waitMs),
        ],
        [
          "Total measured engine overhead",
          formatMs(baselineSummary.components.localTotalMs),
          formatMs(ultrafastSummary.components.localTotalMs),
        ],
      ],
    ),
  );
  sections.push("## Per-Step Breakdown — Ultrafast (run_goal, median over repeats)");
  sections.push(
    markdownTable(
      [
        "Step",
        "Operation",
        "Target",
        "Confidence",
        "domReadMs",
        "decisionMs (measured / E2E)",
        "textHelperMs (measured / E2E)",
        "cdpExecuteMs",
        "waitMs",
        "totalStepMs (measured)",
        "E2E step (ms)",
      ],
      summary.steps.ultrafast.map((step) => [
        String(step.step),
        step.operation,
        step.targetIndex === "" ? "-" : step.targetIndex,
        step.confidence.toFixed(2),
        formatMs(step.domReadMs),
        `${formatMs(step.decisionMs)} / ${formatMs(step.decisionMs + step.decisionProfileMs)}`,
        `${formatMs(step.textHelperMs)} / ${formatMs(step.textHelperMs + step.textHelperProfileMs)}`,
        formatMs(step.cdpExecuteMs),
        formatMs(step.waitMs),
        formatMs(step.totalStepMs),
        formatMs(step.e2eTotalMs),
      ]),
    ),
  );
  sections.push("## Per-Step Breakdown — Baseline (single-step tool loop, median over repeats)");
  sections.push(
    markdownTable(
      [
        "Step",
        "Operation",
        "Target",
        "domReadMs",
        "decisionMs (measured)",
        "Main Agent turn (ms)",
        "cdpExecuteMs",
        "settleMs (measured / E2E)",
        "totalLocalMs",
        "E2E step (ms)",
      ],
      summary.steps.baseline.map((step) => [
        String(step.step),
        step.operation,
        step.target,
        formatMs(step.domReadMs),
        formatMs(step.decisionMs),
        formatMs(step.e2eMainAgentMs),
        formatMs(step.cdpExecuteMs),
        `${formatMs(step.settleMs)} / ${formatMs(step.e2eSettleMs)}`,
        formatMs(step.totalLocalMs),
        formatMs(step.e2eTotalMs),
      ]),
    ),
  );
  sections.push("## DOM Payload Filtering Evidence");
  sections.push(
    markdownTable(
      ["Metric", "Baseline full DOM read", "Ultrafast viewport snapshot"],
      [
        [
          "Text characters exposed",
          String(baselineSummary.initialTextChars),
          String(ultrafastSummary.visibleTextCharsMax),
        ],
        ["Controls exposed", String(baselineSummary.initialControls), String(ultrafastSummary.controlsMax)],
        [
          "Includes off-screen article/footer markers",
          baselineSummary.textIncludesOffscreen ? "yes" : "no",
          ultrafastSummary.textIncludesOffscreen ? "yes" : "no",
        ],
        ["Focus emulation restored", "n/a", ultrafastSummary.focusEmulationRestored ? "yes" : "no"],
      ],
    ),
  );
  sections.push("## Correctness Verification (final DOM state)");
  const baselineChecks = firstBaseline?.verification.checks ?? [];
  const ultrafastChecks = firstUltrafast?.verification.checks ?? [];
  sections.push(
    markdownTable(
      ["Check", "Baseline", "Ultrafast (run_goal)"],
      baselineChecks.map((check) => {
        const other = ultrafastChecks.find((entry) => entry.name === check.name);
        return [
          check.name,
          `${check.passed ? "PASS" : "FAIL"} (${check.observed})`,
          other !== undefined ? `${other.passed ? "PASS" : "FAIL"} (${other.observed})` : "<missing>",
        ];
      }),
    ),
  );
  return sections.join("\n\n");
}

async function main(): Promise<void> {
  const live = liveMode ? createLivePolicies() : null;
  const generatedAt = new Date().toISOString();
  const baselineRuns: BaselineRunReport[] = [];
  const ultrafastRuns: UltrafastRunReport[] = [];
  await runBaselineOnce(0, profile);
  await runUltrafastOnce(0, profile, live);
  for (let repeat = 1; repeat <= repeats; repeat += 1) {
    baselineRuns.push(await runBaselineOnce(repeat, profile));
    ultrafastRuns.push(await runUltrafastOnce(repeat, profile, live));
  }
  const summary = buildSummary(baselineRuns, ultrafastRuns);
  const reportBase: Omit<BenchmarkReport, "markdown"> = {
    generatedAt,
    mode: liveMode ? "live-ultrafast-policy" : "local-deterministic",
    runtime: {
      bun: process.versions.bun ?? null,
      node: process.version,
      platform: `${process.platform}-${process.arch}`,
    },
    repeats,
    warmupRuns: 1,
    scenario: {
      name: "Multi-step travel request HTML form with async combobox suggestions and off-screen article text",
      url: FIXTURE_URL,
      viewport: { width: VIEWPORT.width, height: VIEWPORT.height },
      interactiveActions: 6,
      decisions: 7,
      expected: {
        fullName: EXPECTED_FULL_NAME,
        city: EXPECTED_CITY_SELECTED,
        planValue: EXPECTED_PLAN_VALUE,
        planLabel: EXPECTED_PLAN_LABEL,
      },
    },
    latencyProfileMs: profile,
    baselineRuns,
    ultrafastRuns,
    summary,
  };
  const markdown = buildMarkdown(reportBase, baselineRuns[0], ultrafastRuns[0]);
  const report: BenchmarkReport = { ...reportBase, markdown };
  await mkdir(REPORT_DIR, { recursive: true });
  await writeFile(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  process.stdout.write(`${markdown}\n\nReport: ${REPORT_PATH}\n`);
  if (!summary.baseline.allPassed || !summary.ultrafast.allPassed) process.exitCode = 1;
}

await main();
