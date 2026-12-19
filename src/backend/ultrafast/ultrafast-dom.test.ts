import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  buildTargetHeads,
  checkExpectedSelectorsHidden,
  checkExpectedSelectorsVisible,
  checkSnapshotFreshness,
  executeUltrafastClick,
  executeUltrafastScroll,
  executeUltrafastSelect,
  executeUltrafastTypeText,
  extractUltrafastDom,
  readUltrafastSnapshot,
  scrollOffscreenGoalControlIntoView,
  scrollTextIntoView,
  verifyTargetBeforeExecute,
  waitAfterUltrafastAction,
  waitForOverlayAnimationsToSettle,
} from "./ultrafast-dom";
import type {
  UltrafastCdpClient,
  UltrafastCdpParams,
  UltrafastTargetVerification,
  UltrafastVisibleControl,
} from "./ultrafast-types";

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

interface PageOptions {
  readonly html: string;
  readonly url: string;
  readonly title?: string;
  readonly viewport?: { readonly width: number; readonly height: number };
  readonly scrollY?: number;
  readonly scrollHeight?: number;
  readonly manualTimers?: boolean;
  readonly manualFrames?: boolean;
}

interface RecordedCall {
  readonly method: string;
  readonly params: UltrafastCdpParams | undefined;
}

interface RecordedTimer {
  readonly id: number;
  readonly delay: number;
  readonly callback: () => void;
  cleared: boolean;
}

interface PageHarness {
  readonly window: Window & typeof globalThis;
  readonly document: Document;
  readonly cdp: UltrafastCdpClient;
  readonly calls: readonly RecordedCall[];
  readonly timers: readonly RecordedTimer[];
  hitTest: (x: number, y: number) => Element | null;
  runFrame: () => void;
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

function createPage(options: PageOptions): PageHarness {
  const dom = new JSDOM(
    `<!doctype html><html><head><meta charset="utf-8"><title>${options.title ?? ""}</title></head><body>${options.html}</body></html>`,
    { url: options.url, runScripts: "outside-only", pretendToBeVisual: true },
  );
  const window = dom.window;
  const document = window.document;
  const viewport = options.viewport ?? { width: 800, height: 600 };
  Object.defineProperty(window, "innerWidth", { value: viewport.width, configurable: true });
  Object.defineProperty(window, "innerHeight", { value: viewport.height, configurable: true });
  Object.defineProperty(window, "scrollX", { value: 0, configurable: true });
  Object.defineProperty(window, "scrollY", { value: options.scrollY ?? 0, configurable: true });
  Object.defineProperty(document.documentElement, "scrollHeight", {
    value: options.scrollHeight ?? viewport.height,
    configurable: true,
  });

  const rectOf = (element: Element): RectValues => parseDataRect(element) ?? DEFAULT_RECT;
  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element): DOMRect {
    return toDomRect(rectOf(this));
  };
  window.Range.prototype.getBoundingClientRect = function getBoundingClientRect(this: Range): DOMRect {
    const parentNode = this.startContainer.parentNode;
    const parent = parentNode instanceof window.Element ? parentNode : null;
    return toDomRect(parent === null ? DEFAULT_RECT : rectOf(parent));
  };

  const frameQueue: FrameRequestCallback[] = [];
  if (options.manualFrames === true) {
    Object.defineProperty(window, "requestAnimationFrame", {
      configurable: true,
      value: (callback: FrameRequestCallback): number => {
        frameQueue.push(callback);
        return frameQueue.length;
      },
    });
    Object.defineProperty(window, "cancelAnimationFrame", { configurable: true, value: (): void => {} });
  }
  const runFrame = (): void => {
    for (const callback of frameQueue.splice(0)) callback(0);
  };

  const timers: RecordedTimer[] = [];
  if (options.manualTimers === true) {
    let nextTimerId = 1;
    const active = new Map<number, RecordedTimer>();
    Object.defineProperty(window, "setTimeout", {
      configurable: true,
      value: (handler: () => void, delay?: number): number => {
        const record: RecordedTimer = { id: nextTimerId, delay: delay ?? 0, callback: handler, cleared: false };
        active.set(record.id, record);
        timers.push(record);
        nextTimerId += 1;
        return record.id;
      },
    });
    Object.defineProperty(window, "clearTimeout", {
      configurable: true,
      value: (id: number): void => {
        const record = active.get(id);
        if (record !== undefined) {
          record.cleared = true;
          active.delete(id);
        }
      },
    });
  }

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
    window,
    document,
    cdp,
    calls,
    timers,
    hitTest,
    runFrame,
    setElementFromPoint: (handler) => {
      elementFromPointHandler = handler;
    },
  };
}

function control(
  index: string,
  nodeId: number,
  role: string,
  label: string,
  operations: readonly ("CLICK" | "TYPE_TEXT" | "SELECT")[],
  options?: readonly { readonly index: string; readonly value: string; readonly label: string }[],
): UltrafastVisibleControl {
  return {
    index,
    nodeId,
    role,
    label,
    rect: { x: 0, y: 0, width: 80, height: 24 },
    operations,
    ...(options === undefined ? {} : { options }),
  };
}

function createRecordingCdp(): { readonly cdp: UltrafastCdpClient; readonly calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  return {
    calls,
    cdp: {
      async sendCommand<T = UltrafastCdpParams>(method: string, params?: UltrafastCdpParams): Promise<T> {
        calls.push({ method, params });
        return cloneJson({});
      },
    },
  };
}

function requireVerified(result: UltrafastTargetVerification) {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

async function settledValue<T>(pending: Promise<T>): Promise<T | "pending"> {
  return Promise.race([pending, Promise.resolve("pending" as const)]);
}

describe("buildTargetHeads", () => {
  it("groups controls into mutually exclusive click, type_text and select target heads", () => {
    const controls: readonly UltrafastVisibleControl[] = [
      control("1", 1, "button", "Save", ["CLICK"]),
      control("2", 2, "textbox", "Name", ["CLICK", "TYPE_TEXT"]),
      control(
        "3",
        3,
        "combobox",
        "Country",
        ["SELECT"],
        [
          { index: "3:0", value: "tw", label: "Taiwan" },
          { index: "3:1", value: "jp", label: "Japan" },
        ],
      ),
    ];

    const heads = buildTargetHeads(controls);

    expect(Object.keys(heads.click_target)).toEqual(["1", "2"]);
    expect(Object.keys(heads.type_text_target)).toEqual(["2"]);
    expect(Object.keys(heads.select_target)).toEqual(["3:0", "3:1"]);
    expect(heads.click_target["1"]).toBe(controls[0]);
    expect(heads.click_target["2"]).toBe(controls[1]);
    expect(heads.type_text_target["2"]).toBe(controls[1]);
    expect(heads.select_target["3:1"]?.control).toBe(controls[2]);
    expect(heads.select_target["3:1"]?.option).toEqual({ index: "3:1", value: "jp", label: "Japan" });
    expect(heads.click_target["3"]).toBeUndefined();
    expect(heads.type_text_target["1"]).toBeUndefined();
    expect(heads.type_text_target["3"]).toBeUndefined();
    expect(heads.select_target["3"]).toBeUndefined();
  });

  it("adds no select target for a select control without options", () => {
    const heads = buildTargetHeads([control("1", 7, "combobox", "Empty", ["SELECT"])]);
    expect(heads.click_target).toEqual({});
    expect(heads.type_text_target).toEqual({});
    expect(heads.select_target).toEqual({});
  });
});

describe("readUltrafastSnapshot", () => {
  it("reads the page with one atomic Runtime.evaluate call and never enables Runtime", async () => {
    const page = createPage({
      html: '<button data-rect="20,30,100,40">Run</button>',
      url: "https://shop.example.test/cart",
      title: "Cart",
    });

    const snapshot = await readUltrafastSnapshot(page.cdp);

    expect(page.calls).toHaveLength(1);
    expect(page.calls[0]?.method).toBe("Runtime.evaluate");
    expect(page.calls.some((call) => call.method === "Runtime.enable")).toBe(false);
    expect(page.calls[0]?.params?.returnByValue).toBe(true);
    expect(String(page.calls[0]?.params?.expression)).toContain("readPageState()");
    expect(snapshot.url).toBe("https://shop.example.test/cart");
    expect(snapshot.title).toBe("Cart");
    expect(snapshot.viewport).toEqual({ width: 800, height: 600 });
    expect(snapshot.controls.map((entry) => entry.label)).toEqual(["Run"]);
    expect(snapshot.heads.click_target["1"]?.label).toBe("Run");
    expect(snapshot.availableControls).toEqual(["WAIT"]);
    expect(snapshot.securityFlags).toEqual({
      hasPasswordField: false,
      hasLoginForm: false,
      hasOpaqueSurface: false,
    });
  });

  it("excludes sensitive, hidden and file fields from controls, heads, visible text and pageKey", async () => {
    const page = createPage({
      html: `
        <form id="login">
          <input id="email" type="email" aria-label="Email" value="user@example.test" data-rect="10,10,200,30">
          <input id="password" type="password" aria-label="Password" value="hunter2" data-rect="10,50,200,30">
        </form>
        <input id="card" autocomplete="cc-number" aria-label="Card number" value="4242424242424242" data-rect="10,90,200,30">
        <input id="hidden" type="hidden" value="hidden-secret">
        <input id="upload" type="file" aria-label="Upload" data-rect="10,130,200,30">
        <textarea id="note" autocomplete="cc-number" data-rect="10,170,200,30">card-secret-text</textarea>
        <p data-rect="10,220,300,30">Welcome shopper</p>
        <button id="submit" type="button" data-rect="10,260,120,30">Submit</button>
      `,
      url: "https://shop.example.test/login",
      title: "Sign in",
    });

    const snapshot = await readUltrafastSnapshot(page.cdp);

    expect(snapshot.controls.map((entry) => entry.label)).toEqual(["Email", "Submit"]);
    expect(Object.keys(snapshot.heads.click_target)).toEqual(["1", "2"]);
    expect(Object.keys(snapshot.heads.type_text_target)).toEqual(["1"]);
    expect(Object.keys(snapshot.heads.select_target)).toEqual([]);
    expect(snapshot.securityFlags.hasPasswordField).toBe(true);
    expect(snapshot.securityFlags.hasLoginForm).toBe(true);
    expect(snapshot.visibleText).toContain("Welcome shopper");
    expect(snapshot.pageKey).toContain("user@example.test");

    const serialized = JSON.stringify(snapshot);
    for (const secret of ["hunter2", "4242424242424242", "hidden-secret", "card-secret-text"]) {
      expect(serialized).not.toContain(secret);
    }
    expect(snapshot.pageKey).not.toContain("hunter2");
    expect(snapshot.pageKey).not.toContain("4242424242424242");
  });

  it("detects a login form from a password field paired with an email field outside a form element", async () => {
    const page = createPage({
      html: `
        <section>
          <input type="email" aria-label="Email" data-rect="10,10,200,30">
          <input type="password" aria-label="Password" data-rect="10,50,200,30">
        </section>
      `,
      url: "https://shop.example.test/login",
    });

    const snapshot = await readUltrafastSnapshot(page.cdp);

    expect(snapshot.controls.map((entry) => entry.label)).toEqual(["Email"]);
    expect(snapshot.securityFlags.hasPasswordField).toBe(true);
    expect(snapshot.securityFlags.hasLoginForm).toBe(true);
  });

  it("filters controls outside the viewport, disabled, aria-disabled, aria-hidden and display none", async () => {
    const page = createPage({
      html: `
        <button data-rect="10,10,100,30">Visible</button>
        <button data-rect="-120,10,100,30">Left</button>
        <button data-rect="10,600,100,30">Below</button>
        <button data-rect="10,120,100,30" disabled>Disabled</button>
        <div aria-disabled="true"><button data-rect="10,160,100,30">AriaDisabled</button></div>
        <div aria-hidden="true"><button data-rect="10,200,100,30">AriaHidden</button></div>
        <button data-rect="10,240,100,30" style="display:none">DisplayNone</button>
        <input type="text" aria-label="Field" data-rect="10,280,200,30">
      `,
      url: "https://shop.example.test/controls",
      viewport: { width: 800, height: 600 },
    });

    const snapshot = await readUltrafastSnapshot(page.cdp);

    expect(snapshot.controls.map((entry) => entry.label)).toEqual(["Visible", "Field"]);
    expect(Object.keys(snapshot.heads.click_target)).toEqual(["1", "2"]);
    expect(Object.keys(snapshot.heads.type_text_target)).toEqual(["2"]);
  });

  it("computes available scroll operations from scroll position and page height", async () => {
    const top = await readUltrafastSnapshot(
      createPage({
        html: '<button data-rect="10,10,100,30">Top</button>',
        url: "https://shop.example.test/long",
        scrollY: 0,
        scrollHeight: 2000,
      }).cdp,
    );
    const middle = await readUltrafastSnapshot(
      createPage({
        html: '<button data-rect="10,10,100,30">Middle</button>',
        url: "https://shop.example.test/long",
        scrollY: 300,
        scrollHeight: 2000,
      }).cdp,
    );
    const bottom = await readUltrafastSnapshot(
      createPage({
        html: '<button data-rect="10,10,100,30">Bottom</button>',
        url: "https://shop.example.test/long",
        scrollY: 1500,
        scrollHeight: 2000,
      }).cdp,
    );
    const short = await readUltrafastSnapshot(
      createPage({
        html: '<button data-rect="10,10,100,30">Short</button>',
        url: "https://shop.example.test/short",
        scrollY: 0,
        scrollHeight: 600,
      }).cdp,
    );

    expect(top.availableControls).toEqual(["SCROLL_DOWN", "WAIT"]);
    expect(middle.availableControls).toEqual(["SCROLL_DOWN", "SCROLL_UP", "WAIT"]);
    expect(bottom.availableControls).toEqual(["SCROLL_UP", "WAIT"]);
    expect(short.availableControls).toEqual(["WAIT"]);
  });

  it("returns an empty snapshot when Runtime.evaluate reports an exception", async () => {
    const calls: RecordedCall[] = [];
    const cdp: UltrafastCdpClient = {
      async sendCommand<T = UltrafastCdpParams>(method: string, params?: UltrafastCdpParams): Promise<T> {
        calls.push({ method, params });
        return cloneJson({ exceptionDetails: { text: "Error: detached" } });
      },
    };

    const snapshot = await readUltrafastSnapshot(cdp);

    expect(calls).toHaveLength(1);
    expect(snapshot.url).toBe("");
    expect(snapshot.controls).toEqual([]);
    expect(snapshot.availableControls).toEqual(["WAIT"]);
  });
});

describe("checkSnapshotFreshness", () => {
  it("reports fresh until the page marker changes and false when evaluation fails", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,100,30">Save</button>',
      url: "https://shop.example.test/form",
      title: "Form",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);

    expect(await checkSnapshotFreshness(page.cdp, snapshot)).toBe(true);

    page.document.title = "Changed";
    expect(await checkSnapshotFreshness(page.cdp, snapshot)).toBe(false);

    const failingCdp: UltrafastCdpClient = {
      async sendCommand<T = UltrafastCdpParams>(method: string, params?: UltrafastCdpParams): Promise<T> {
        if (method === "Runtime.evaluate" && params !== undefined) throw new Error("detached");
        return cloneJson({});
      },
    };
    expect(await checkSnapshotFreshness(failingCdp, snapshot)).toBe(false);
  });
});

describe("verifyTargetBeforeExecute", () => {
  it("returns live center coordinates and the combobox flag for a valid target", async () => {
    const page = createPage({
      html: `
        <button data-rect="100,200,80,40">Go</button>
        <input role="combobox" aria-label="City" data-rect="10,10,200,30">
      `,
      url: "https://shop.example.test/verify",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);

    const click = requireVerified(await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", "1"));
    expect(click).toEqual({
      ok: true,
      nodeId: snapshot.controls[0]?.nodeId,
      x: 140,
      y: 220,
      isCombobox: false,
    });

    const typeText = requireVerified(await verifyTargetBeforeExecute(page.cdp, snapshot, "TYPE_TEXT", "2"));
    expect(typeText).toEqual({
      ok: true,
      nodeId: snapshot.controls[1]?.nodeId,
      x: 110,
      y: 25,
      isCombobox: true,
    });
  });

  it("rejects a missing target index as a non-stale failure without evaluating the page", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,100,30">Go</button>',
      url: "https://shop.example.test/missing",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const callsBefore = page.calls.length;

    const result = await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", "99");

    expect(result).toEqual({ ok: false, stale: false, reason: "Target index not found in head" });
    expect(page.calls).toHaveLength(callsBefore);
  });

  it("rejects an occluded target as stale and names the occluding element", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,100,30">Go</button>',
      url: "https://shop.example.test/occluded",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const occluder = page.document.createElement("div");
    occluder.className = "MuiStack-root modal-mask";
    page.setElementFromPoint(() => occluder);

    const result = await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", "1");

    expect(result).toEqual({
      ok: false,
      stale: true,
      reason: "Target is occluded by div.MuiStack-root.modal-mask",
      occluder: "div.MuiStack-root.modal-mask",
    });
  });

  it("rejects when the pageKey changed after the snapshot", async () => {
    const page = createPage({
      html: `
        <button data-rect="10,10,100,30">Go</button>
        <input id="name" type="text" aria-label="Name" value="before" data-rect="10,60,200,30">
      `,
      url: "https://shop.example.test/stale",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const input = page.document.querySelector<HTMLInputElement>("#name");
    if (input === null) throw new Error("Input fixture is missing");
    input.value = "after";

    const result = await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", "1");

    expect(result).toEqual({ ok: false, stale: true, reason: "Page changed since snapshot" });
  });

  it("rejects when the target guard changed but the pageKey stayed the same", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,100,30">Save</button>',
      url: "https://shop.example.test/guard",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const button = page.document.querySelector<HTMLButtonElement>("button");
    if (button === null) throw new Error("Button fixture is missing");
    button.textContent = "Delete";

    const result = await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", "1");

    expect(result).toEqual({ ok: false, stale: true, reason: "Target changed since snapshot" });
  });

  it("rejects a disconnected target as stale", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,100,30">Go</button>',
      url: "https://shop.example.test/disconnected",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const button = page.document.querySelector<HTMLButtonElement>("button");
    if (button === null) throw new Error("Button fixture is missing");
    button.remove();

    const result = await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", "1");

    expect(result).toEqual({ ok: false, stale: true, reason: "Target is no longer connected" });
  });

  it("verifies a select option target and carries its option value", async () => {
    const page = createPage({
      html: `
        <select aria-label="Country" data-rect="10,10,200,30">
          <option value="tw" selected>Taiwan</option>
          <option value="jp">Japan</option>
        </select>
      `,
      url: "https://shop.example.test/select",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);

    expect(Object.keys(snapshot.heads.select_target)).toEqual(["1:1"]);
    const result = requireVerified(await verifyTargetBeforeExecute(page.cdp, snapshot, "SELECT", "1:1"));
    expect(result).toEqual({
      ok: true,
      nodeId: snapshot.controls[0]?.nodeId,
      x: 110,
      y: 25,
      isCombobox: false,
      optionValue: "jp",
    });
  });
});

describe("ultrafast action primitives", () => {
  it("dispatches a left mouse press and release for click", async () => {
    const { cdp, calls } = createRecordingCdp();
    await executeUltrafastClick(cdp, 120.5, 45.25);
    expect(calls).toEqual([
      {
        method: "Input.dispatchMouseEvent",
        params: { type: "mousePressed", x: 120.5, y: 45.25, button: "left", clickCount: 1 },
      },
      {
        method: "Input.dispatchMouseEvent",
        params: { type: "mouseReleased", x: 120.5, y: 45.25, button: "left", clickCount: 1 },
      },
    ]);
  });

  it("clicks, selects all text and inserts the text for type text", async () => {
    const { cdp, calls } = createRecordingCdp();
    const modifiers = process.platform === "darwin" ? 4 : 2;
    await executeUltrafastTypeText(cdp, 10, 20, "Ada Lovelace");
    expect(calls.map((call) => call.method)).toEqual([
      "Input.dispatchMouseEvent",
      "Input.dispatchMouseEvent",
      "Input.dispatchKeyEvent",
      "Input.dispatchKeyEvent",
      "Input.insertText",
    ]);
    expect(calls[2]?.params).toEqual({
      type: "keyDown",
      key: "a",
      code: "KeyA",
      modifiers,
      commands: ["selectAll"],
    });
    expect(calls[3]?.params).toEqual({ type: "keyUp", key: "a", code: "KeyA", modifiers });
    expect(calls[4]?.params).toEqual({ text: "Ada Lovelace" });
  });

  it("updates the select value, dispatches input and change events and rejects unavailable options", async () => {
    const page = createPage({
      html: `
        <select aria-label="Country" data-rect="10,10,200,30">
          <option value="tw" selected>Taiwan</option>
          <option value="jp">Japan</option>
        </select>
      `,
      url: "https://shop.example.test/select",
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const selectElement = page.document.querySelector<HTMLSelectElement>("select");
    if (selectElement === null) throw new Error("Select fixture is missing");
    const nodeId = snapshot.controls[0]?.nodeId;
    if (nodeId === undefined) throw new Error("Select control is missing");
    let inputEvents = 0;
    let changeEvents = 0;
    selectElement.addEventListener("input", () => {
      inputEvents += 1;
    });
    selectElement.addEventListener("change", () => {
      changeEvents += 1;
    });

    await executeUltrafastSelect(page.cdp, nodeId, "jp");

    expect(selectElement.value).toBe("jp");
    expect(inputEvents).toBe(1);
    expect(changeEvents).toBe(1);
    await expect(executeUltrafastSelect(page.cdp, nodeId, "missing")).rejects.toThrow("Option is not available");
  });

  it("dispatches a centered mouse wheel scaled to viewport height in both directions", async () => {
    const { cdp, calls } = createRecordingCdp();
    await executeUltrafastScroll(cdp, "DOWN", { width: 800, height: 600 });
    await executeUltrafastScroll(cdp, "UP", { width: 800, height: 600 });
    await executeUltrafastScroll(cdp, "DOWN", { width: 1200, height: 1489 });
    await executeUltrafastScroll(cdp, "DOWN", { width: 800, height: 0 });
    expect(calls).toEqual([
      {
        method: "Input.dispatchMouseEvent",
        params: { type: "mouseWheel", x: 400, y: 300, deltaX: 0, deltaY: 480 },
      },
      {
        method: "Input.dispatchMouseEvent",
        params: { type: "mouseWheel", x: 400, y: 300, deltaX: 0, deltaY: -480 },
      },
      {
        method: "Input.dispatchMouseEvent",
        params: { type: "mouseWheel", x: 600, y: 745, deltaX: 0, deltaY: 1191 },
      },
      {
        method: "Input.dispatchMouseEvent",
        params: { type: "mouseWheel", x: 400, y: 0, deltaX: 0, deltaY: 560 },
      },
    ]);
  });

  it("waits two animation frames for a non-combobox action and caps the timer at 50 ms", async () => {
    const page = createPage({
      html: '<button data-rect="10,10,100,30">Go</button>',
      url: "https://shop.example.test/wait",
      manualTimers: true,
      manualFrames: true,
    });

    const pending = waitAfterUltrafastAction(page.cdp, { isComboboxType: false });

    expect(page.calls).toHaveLength(1);
    expect(page.calls[0]?.method).toBe("Runtime.evaluate");
    expect(page.calls[0]?.params?.returnByValue).toBe(true);
    expect(page.calls[0]?.params?.awaitPromise).toBe(true);
    expect(String(page.calls[0]?.params?.expression)).toContain('"waitCapMs":120');
    expect(page.timers).toHaveLength(1);
    expect(page.timers[0]?.delay).toBe(120);

    expect(await settledValue(pending)).toBe("pending");
    page.runFrame();
    expect(await settledValue(pending)).toBe("pending");
    page.runFrame();
    expect(await settledValue(pending)).toBe("pending");
    page.runFrame();
    const elapsed = await pending;

    expect(typeof elapsed).toBe("number");
    expect(elapsed).toBeGreaterThanOrEqual(0);
    expect(page.timers[0]?.cleared).toBe(true);
  });

  it("waits the 200 ms cap for a combobox until a visible option appears or the timer fires", async () => {
    const page = createPage({
      html: '<input role="combobox" aria-label="City" data-rect="10,10,200,30">',
      url: "https://shop.example.test/combobox",
      manualTimers: true,
      manualFrames: true,
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const nodeId = snapshot.controls[0]?.nodeId;
    if (nodeId === undefined) throw new Error("Combobox control is missing");

    const pending = waitAfterUltrafastAction(page.cdp, { isComboboxType: true, nodeId });
    const waitCall = page.calls[1];
    expect(String(waitCall?.params?.expression)).toContain('"waitCapMs":200');
    expect(page.timers).toHaveLength(1);
    expect(page.timers[0]?.delay).toBe(200);

    page.runFrame();
    page.runFrame();
    expect(await settledValue(pending)).toBe("pending");
    expect(page.timers[0]?.cleared).toBe(false);

    page.timers[0]?.callback();
    const elapsed = await pending;
    expect(typeof elapsed).toBe("number");
    expect(elapsed).toBeGreaterThanOrEqual(0);
    expect(page.timers[0]?.cleared).toBe(true);
  });

  it("resolves a combobox wait after two animation frames when a visible option is present", async () => {
    const page = createPage({
      html: `
        <input role="combobox" aria-label="City" aria-controls="city-options" data-rect="10,10,200,30">
        <div id="city-options"><div role="option" data-rect="10,50,200,30">Taipei</div></div>
      `,
      url: "https://shop.example.test/combobox-option",
      manualTimers: true,
      manualFrames: true,
      viewport: { width: 800, height: 600 },
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const field = snapshot.controls.find((entry) => entry.role === "combobox");
    if (field === undefined) throw new Error("Combobox control is missing");

    const pending = waitAfterUltrafastAction(page.cdp, { isComboboxType: true, nodeId: field.nodeId });
    expect(page.timers[0]?.delay).toBe(200);

    page.runFrame();
    expect(await settledValue(pending)).toBe("pending");
    page.runFrame();
    const elapsed = await pending;

    expect(typeof elapsed).toBe("number");
    expect(page.timers[0]?.cleared).toBe(true);
  });

  it("keeps unlabeled select labels concise instead of concatenating every option", async () => {
    const page = createPage({
      html: `
        <select data-rect="10,10,160,32">
          <option value="all">所有區域</option>
          <option value="cw" selected>中西區</option>
          <option value="wc">灣仔區</option>
        </select>
      `,
      url: "https://cinema.example.test/districts",
      viewport: { width: 800, height: 600 },
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const selectControl = snapshot.controls[0];
    expect(selectControl?.label).toBe("中西區");
    expect(selectControl?.currentValue).toBe("中西區");
    expect(selectControl?.options?.map((option) => option.label)).toEqual(["所有區域", "灣仔區"]);
  });

  it("captures custom non-ARIA clickable dropdown items while excluding large pointer containers", async () => {
    const page = createPage({
      html: `
        <div style="cursor: pointer" data-rect="0,0,760,400">
          <a data-rect="10,10,90,28">所有區域</a>
          <li style="cursor: pointer" data-rect="10,45,90,28">灣仔區</li>
          <div onclick="pick()" data-rect="10,80,90,28">東區</div>
        </div>
      `,
      url: "https://cinema.example.test/custom-dropdown",
      viewport: { width: 800, height: 600 },
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const labels = snapshot.controls.map((control) => control.label);
    expect(labels).toContain("所有區域");
    expect(labels).toContain("灣仔區");
    expect(labels).toContain("東區");
    expect(snapshot.controls).toHaveLength(3);
  });

  it("marks dropdown trigger clicks with aria-haspopup as combobox waits", async () => {
    const page = createPage({
      html: `<button aria-haspopup="listbox" aria-expanded="false" data-rect="10,10,120,30">中西區</button>`,
      url: "https://cinema.example.test/dropdown-trigger",
      viewport: { width: 800, height: 600 },
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const triggerIndex = snapshot.controls[0]?.index;
    if (triggerIndex === undefined) throw new Error("Trigger control is missing");

    const verification = await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", triggerIndex);
    expect(verification.ok).toBe(true);
    if (verification.ok) {
      expect(verification.isCombobox).toBe(true);
    }
  });

  it("captures custom filter dropdowns containing expand_more icon and hidden inputs without cursor pointer", async () => {
    const page = createPage({
      html: `
        <div class="filter-bar" data-rect="10,10,140,34">
          <span data-rect="12,14,80,24">所有地區</span>
          <span class="material-icons" data-rect="100,14,24,24">expand_more</span>
          <input type="hidden" value="all">
        </div>
      `,
      url: "https://cinema.example.test/filter-bar",
      viewport: { width: 800, height: 600 },
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const filter = snapshot.controls.find((control) => control.label === "所有地區");
    expect(filter).toBeDefined();
    if (filter !== undefined) {
      const verification = await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", filter.index);
      expect(verification.ok).toBe(true);
      if (verification.ok) {
        expect(verification.isCombobox).toBe(true);
      }
    }
  });

  it("captures opened floating dropdown options (li/div without button, role, or cursor pointer)", async () => {
    const page = createPage({
      html: `
        <div class="district-dropdown" style="position: fixed; z-index: 100" data-rect="10,48,220,160">
          <ul data-rect="10,48,220,160">
            <li data-rect="10,48,220,36">香港</li>
            <li data-rect="10,84,220,36">九龍</li>
            <li data-rect="10,120,220,36">新界</li>
            <li data-rect="10,156,220,36">澳門</li>
          </ul>
        </div>
      `,
      url: "https://cinema.example.test/opened-dropdown",
      viewport: { width: 800, height: 600 },
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const labels = snapshot.controls.map((control) => control.label);
    expect(labels).toEqual(expect.arrayContaining(["香港", "九龍", "新界", "澳門"]));
    const hk = snapshot.controls.find((control) => control.label === "香港");
    expect(hk?.role).toBe("option");
    expect(hk?.operations).toEqual(["CLICK"]);
  });

  it("scrolls an off-screen control matching the goal into view", async () => {
    const page = createPage({
      html: `
        <button data-rect="10,10,100,30">Top</button>
        <div class="filter-bar" data-rect="10,950,140,34">
          <span data-rect="12,954,80,24">所有地區</span>
          <span class="material-icons" data-rect="100,954,24,24">expand_more</span>
        </div>
      `,
      url: "https://cinema.example.test/offscreen-goal",
      viewport: { width: 800, height: 600 },
      scrollHeight: 1600,
    });
    let scrolledTarget: Element | null = null;
    const filterBar = page.document.querySelector(".filter-bar");
    if (filterBar !== null) {
      Object.defineProperty(filterBar, "scrollIntoView", {
        configurable: true,
        value: () => {
          scrolledTarget = filterBar;
        },
      });
    }
    const scrolled = await scrollOffscreenGoalControlIntoView(page.cdp, "打開「所有地區」選單並揀香港");
    expect(scrolled).toBe(true);
    expect(scrolledTarget).toBe(filterBar);
  });

  it("waits for a closing dialog animation to settle after clicking a button inside role=dialog", async () => {
    const page = createPage({
      html: `
        <div id="calendar-dialog" role="dialog" data-rect="100,100,320,260">
          <button id="done-btn" data-rect="300,310,80,32">完成</button>
        </div>
      `,
      url: "https://flights.example.test/calendar",
      viewport: { width: 800, height: 600 },
    });
    const snapshot = await readUltrafastSnapshot(page.cdp);
    const doneBtn = snapshot.controls.find((control) => control.label === "完成");
    expect(doneBtn).toBeDefined();
    const dialog = page.document.querySelector("#calendar-dialog");
    expect(dialog).not.toBeNull();
    let animating = true;
    if (dialog !== null) {
      Object.defineProperty(dialog, "getAnimations", {
        configurable: true,
        value: () =>
          animating
            ? [
                {
                  playState: "running",
                  effect: { getTiming: () => ({ duration: 280 }) },
                },
              ]
            : [],
      });
    }
    setTimeout(() => {
      animating = false;
    }, 180);
    const waitMs = await waitAfterUltrafastAction(page.cdp, {
      isComboboxType: false,
      isDropdownClick: false,
      nodeId: doneBtn?.nodeId,
    });
    expect(animating).toBe(false);
    expect(waitMs).toBeGreaterThanOrEqual(160);
  });

  it("waits for running overlay animations to settle before resolving", async () => {
    const page = createPage({
      html: '<div role="dialog" data-rect="100,100,320,260"></div>',
      url: "https://flights.example.test/overlay-animation",
      manualTimers: true,
      manualFrames: true,
    });
    let animating = true;
    Object.defineProperty(page.document, "getAnimations", {
      configurable: true,
      value: () =>
        animating
          ? [
              {
                playState: "running",
                effect: { getTiming: () => ({ duration: 280 }) },
              },
            ]
          : [],
    });

    const pending = waitForOverlayAnimationsToSettle(page.cdp, 600);

    expect(page.calls).toHaveLength(1);
    expect(page.calls[0]?.method).toBe("Runtime.evaluate");
    expect(page.calls[0]?.params?.awaitPromise).toBe(true);
    expect(String(page.calls[0]?.params?.expression)).toContain("600");
    expect(page.timers[0]?.delay).toBe(600);
    expect(await settledValue(pending)).toBe("pending");

    page.runFrame();
    expect(await settledValue(pending)).toBe("pending");

    animating = false;
    page.runFrame();
    const elapsed = await pending;
    expect(typeof elapsed).toBe("number");
    expect(elapsed).toBeGreaterThanOrEqual(0);
    expect(page.timers[0]?.cleared).toBe(true);
  });

  it("caps the overlay animation wait when an animation keeps running", async () => {
    const page = createPage({
      html: '<div role="dialog" data-rect="100,100,320,260"></div>',
      url: "https://flights.example.test/overlay-animation-cap",
      manualTimers: true,
      manualFrames: true,
    });
    Object.defineProperty(page.document, "getAnimations", {
      configurable: true,
      value: () => [
        {
          playState: "running",
          effect: { getTiming: () => ({ duration: 280 }) },
        },
      ],
    });

    const pending = waitForOverlayAnimationsToSettle(page.cdp, 400);

    expect(page.timers[0]?.delay).toBe(400);
    page.runFrame();
    expect(await settledValue(pending)).toBe("pending");

    page.timers[0]?.callback();
    const elapsed = await pending;
    expect(typeof elapsed).toBe("number");
    expect(elapsed).toBeGreaterThanOrEqual(0);
  });

  it("captures link hrefs, page signals (activeTabs/alerts), and sibling occlusion details", async () => {
    const page = createPage({
      html: `
        <nav data-rect="0,0,400,40">
          <a href="/mac" aria-current="page" data-rect="10,5,80,30">Mac</a>
          <button data-rect="10,5,80,30">Mac menu</button>
        </nav>
        <div role="tab" aria-selected="true" data-rect="10,50,100,30">19/12</div>
        <div role="alert" data-rect="10,90,200,30">Saved successfully</div>
      `,
      url: "https://shop.example.test/mac",
    });
    const navLink = page.document.querySelector("a");
    page.setElementFromPoint(() => navLink);

    const snapshot = await readUltrafastSnapshot(page.cdp);
    expect(snapshot.controls.find((c) => c.label === "Mac")?.href).toBe("/mac");
    expect(snapshot.signals?.activeTabs).toEqual(expect.arrayContaining(["Mac", "19/12"]));
    expect(snapshot.signals?.alerts).toEqual(["Saved successfully"]);

    const menuButton = snapshot.controls.find((c) => c.label === "Mac menu");
    expect(menuButton).toBeDefined();
    if (menuButton !== undefined) {
      const verification = await verifyTargetBeforeExecute(page.cdp, snapshot, "CLICK", menuButton.index);
      expect(verification).toMatchObject({
        ok: false,
        stale: true,
        occluder: "a",
        occluderText: "Mac",
        sameContainerSibling: true,
      });
    }
  });

  it("extracts sanitized DOM, text, links, and tables and checks expected selectors", async () => {
    const page = createPage({
      html: `
        <h1 data-rect="10,0,200,20">Plan Comparison</h1>
        <section id="results" data-rect="10,10,400,200">
          <script>window.evil = 1;</script>
          <style>.hidden-inline { color: red; }</style>
          <svg data-rect="10,10,20,20"><circle r="5"></circle></svg>
          <input type="password" value="topsecret" data-rect="10,10,100,20">
          <table class="showtimes" data-rect="10,40,380,100">
            <tr data-rect="10,40,380,25"><th>Movie</th><th>Time</th></tr>
            <tr data-rect="10,65,380,25"><td><style>.mw-parser-output .plainlist{list-style:none}</style>Interstellar</td><td>10:30</td></tr>
          </table>
          <a href="/book/1" data-rect="10,150,120,25">Book 10:30</a>
          <a href="/book/2" data-rect="10,175,120,25">Book 12:45</a>
          <a href="/book/3" data-rect="10,200,120,25">Book 15:00</a>
          <a href="/book/4" data-rect="10,225,120,25">Book 17:15</a>
          <a href="/book/5" data-rect="10,250,120,25">Book 19:30</a>
          <a href="/book/6" data-rect="10,275,120,25">Book 21:45</a>
        </section>
      `,
      url: "https://cinema.example.test/showtimes",
    });

    const cleanHtml = await extractUltrafastDom(page.cdp, { selectors: ["#results"], mode: "clean_html" });
    expect(cleanHtml).toHaveLength(1);
    expect(cleanHtml[0]?.html).toContain("Interstellar");
    expect(cleanHtml[0]?.html).not.toContain("script");
    expect(cleanHtml[0]?.html).not.toContain("style");
    expect(cleanHtml[0]?.html).not.toContain("<svg");
    expect(cleanHtml[0]?.html).not.toContain("topsecret");

    const plainText = await extractUltrafastDom(page.cdp, { selectors: ["#results"], mode: "text" });
    expect(plainText[0]?.text).toContain("Interstellar");
    expect(plainText[0]?.text).not.toContain("window.evil");
    expect(plainText[0]?.text).not.toContain("hidden-inline");

    const headingMatch = await extractUltrafastDom(page.cdp, { containsText: ["Plan Comparison"], mode: "text" });
    expect(headingMatch).toHaveLength(1);
    expect(headingMatch[0]?.tag).toBe("h1");

    const tables = await extractUltrafastDom(page.cdp, { containsText: ["10:30"], mode: "tables" });
    expect(tables[0]?.rows).toEqual([
      ["Movie", "Time"],
      ["Interstellar", "10:30"],
    ]);

    const truncatedLinks = await extractUltrafastDom(page.cdp, {
      selectors: ["#results"],
      mode: "links",
      maxChars: 200,
    });
    expect(truncatedLinks[0]?.truncated).toBe(true);
    expect((truncatedLinks[0]?.links?.length ?? 0) < 6).toBe(true);
    expect(JSON.stringify(truncatedLinks[0]?.links).length).toBeLessThanOrEqual(200);

    expect(await checkExpectedSelectorsVisible(page.cdp, ["table.showtimes"])).toBe(true);
    expect(await checkExpectedSelectorsVisible(page.cdp, ["table.missing"])).toBe(false);
    expect(await checkExpectedSelectorsHidden(page.cdp, ["table.missing"])).toBe(true);
    expect(await checkExpectedSelectorsHidden(page.cdp, ["table.showtimes"])).toBe(false);
  });

  it("scrolls off-screen text into view and deduplicates identical same-parent controls", async () => {
    const page = createPage({
      html: `
        <div role="tablist" data-rect="10,10,300,40">
          <button role="tab" data-rect="10,10,100,30">20/12 Sun</button>
          <button role="tab" data-rect="120,10,100,30">20/12 Sun</button>
        </div>
        <h2 id="cinema" data-rect="10,5000,300,40">Golden Scene Cinema</h2>
      `,
      url: "https://cinema.example.test/dates",
    });
    let scrolled = false;
    const heading = page.document.getElementById("cinema");
    if (heading !== null) {
      heading.scrollIntoView = () => {
        scrolled = true;
      };
    }

    const snapshot = await readUltrafastSnapshot(page.cdp);
    expect(snapshot.controls.filter((c) => c.label === "20/12 Sun")).toHaveLength(1);

    const didScroll = await scrollTextIntoView(page.cdp, "Golden Scene Cinema");
    expect(didScroll).toBe(true);
    expect(scrolled).toBe(true);
  });
});
