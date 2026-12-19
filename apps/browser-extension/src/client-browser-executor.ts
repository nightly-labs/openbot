import { loaderCirclePath, mousePointerPath } from "@openbot/brand/icons";
import { type DynamicRecord, isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import {
  CLIENT_BROWSER_LIMITS,
  type ClientBrowserCommand,
  type ClientBrowserFailureCode,
  type ClientBrowserResult,
  type ClientBrowserTarget,
  type ClientTab,
} from "@openbot/contracts/team-protocol/client-browser-v1";
import type { AskKind, OverlayLabels } from "./client-browser-messages";

const ATTACH_IDLE_MS = 30_000;
const LOAD_WAIT_MS = 15_000;
const SETTLE_QUIET_MS = 100;
const SETTLE_BUSY_MS = 800;
const SETTLE_POLL_MS = 25;
const NAVIGATION_START_MS = 2_000;
const SCROLL_WAIT_MS = 1_000;
const SCROLL_POLL_MS = 50;
const SCROLL_START_MS = 300;
const TEXT_POLL_MS = 100;
const PAGE_WORK = new Set(["Document", "XHR", "Fetch"]);
const NETWORK_NO_BODIES = { maxTotalBufferSize: 0, maxResourceBufferSize: 0 };
const SCREENSHOT_WAIT_MS = 15_000;
const SEND_WAIT_MS = 20_000;
const TAB_NOT_ANSWERING =
  "The tab did not answer in time, so OpenBot stopped this action. The action may have happened: read the page before you try again.";
const OTHER_EXTENSION_REFUSAL = /Cannot access a chrome-extension:\/\/ URL of different extension/iu;
const OTHER_EXTENSION_BLOCKS =
  'Another Chrome extension shows its own part inside this page, so Chrome does not let OpenBot read or use the page. Do not try again now. Tell the person: in Chrome, click the Extensions button (the puzzle piece) next to the address bar, and turn off the other extensions for this site one at a time, or set their site access to "When you click the extension". Password managers and writing helpers often do this. Then reload the page. Try again only after the person says that it is done.';
const SNAPSHOT_TEXT = 40_000;
const SNAPSHOT_ELEMENTS = 400;
const FRAME_WAIT_MS = 5_000;
const MAX_FRAMES = 12;
const FRAME_BUDGET_MS = 30_000;
const FRAME_ATTACH = { autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: "iframe" }] };
const DIALOG_TEXT = 500;
const DIALOG_TITLE = 200;
const CONTROL_RETRY_MS = 500;
const USER_CONTROL_IDLE_MS = 120_000;
const USER_CONTROL_ENDED =
  "The person took control of this tab and then gave it back. They may have changed the page. This action did not run. Take a new snapshot before you act on this tab again.";
const USER_CONTROL_HELD =
  "The person still controls this tab, so this action did not run. Do not act on this tab now. To wait more, call a browser tool on this tab again: it waits until the person gives control back.";

interface Frame {
  id: string;
  url: string;
  origin: string;
  parent: string | undefined;
  session: string | undefined;
}

export class BrowserCommandError extends Error {
  constructor(
    readonly code: ClientBrowserFailureCode,
    message: string,
  ) {
    super(message);
  }
}

export interface CommandContext {
  groupId: number | null;
  allow: (kind: AskKind, url: string, detail: string) => Promise<void>;
  addToGroup: (tabId: number) => Promise<void>;
  watchDownloads: <T>(
    url: string,
    allowed: boolean,
    action: () => Promise<T>,
  ) => Promise<{ value: T; downloads: string[] }>;
  labels: OverlayLabels;
}

interface Attached {
  idle: ReturnType<typeof setTimeout> | undefined;
  takesInput: boolean;
}

interface OpenDialog {
  type: string;
  message: string;
  openedAt: number;
}

const attached = new Map<number, Attached>();
const dialogs = new Map<number, OpenDialog>();
const dialogWatchers = new Map<number, Set<(dialog: OpenDialog) => void>>();
const running = new Map<number, number>();
const pageWatchers = new Map<number, number>();
let overlayLabels: OverlayLabels = { working: "", takeOver: "", userControl: "", done: "" };
const userControl = new Map<number, Set<() => void>>();
const tabLabels = new Map<number, OverlayLabels>();
const mustLookAgain = new Set<number>();
const LOOKS = new Set<ClientBrowserCommand["kind"]>(["snapshot", "screenshot", "wait_for"]);
const controlWatchers = new Set<number>();
let groupTab: (tabId: number) => Promise<void> = async () => undefined;
const revisions = new Map<number, number>();
const frameSessions = new Map<number, Set<string>>();
const frameRefs = new Map<number, Map<string, Frame>>();

export const isWebUrl = (url: string | undefined): url is string => Boolean(url && /^https?:\/\//iu.test(url));

function looksLikeGrant(url: string | undefined): boolean {
  if (!url || !URL.canParse(url)) return false;
  const parsed = new URL(url);
  return /authori[sz]e|oauth/iu.test(parsed.pathname) && parsed.searchParams.has("client_id");
}

function clientTab(tab: chrome.tabs.Tab): ClientTab | null {
  if (tab.id === undefined) return null;
  return {
    id: String(tab.id),
    url: (tab.url ?? "").slice(0, CLIENT_BROWSER_LIMITS.url),
    title: (tab.title ?? "").slice(0, CLIENT_BROWSER_LIMITS.title),
    active: tab.active,
  };
}

export function installExecutor(): void {
  chrome.debugger.onDetach.addListener((source) => {
    if (source.tabId !== undefined) forget(source.tabId);
  });
  chrome.tabs.onRemoved.addListener((tabId) => {
    forget(tabId);
    revisions.delete(tabId);
    mustLookAgain.delete(tabId);
    tabLabels.delete(tabId);
  });
  chrome.debugger.onEvent.addListener((source, method, params) => {
    const { tabId } = source;
    if (tabId === undefined || !attached.has(tabId) || !isDynamicRecord(params)) return;
    if (method === "Page.frameNavigated") forgetNavigatedWorlds(tabId, source.sessionId, params);
    if (method === "Page.javascriptDialogOpening") return dialogOpened(tabId, params);
    if (method === "Page.javascriptDialogClosed" || topFrameNavigated(source.sessionId, method, params))
      return dialogClosed(tabId);
    if (!isString(params.sessionId)) return;
    const sessions = frameSessions.get(tabId) ?? new Set<string>();
    frameSessions.set(tabId, sessions);
    if (method === "Target.detachedFromTarget") sessions.delete(params.sessionId);
    if (method !== "Target.attachedToTarget" || !isDynamicRecord(params.targetInfo)) return;
    if (params.targetInfo.type !== "iframe") return;
    sessions.add(params.sessionId);
    if (attached.get(tabId)?.takesInput) emulateFocus(tabId, params.sessionId);
    void chrome.debugger.sendCommand({ tabId, sessionId: params.sessionId }, "Page.enable").catch(() => undefined);
    void chrome.debugger
      .sendCommand({ tabId, sessionId: params.sessionId }, "Target.setAutoAttach", FRAME_ATTACH)
      .catch(() => undefined);
  });
}

const worlds = new Map<string, number>();

function dialogOpened(tabId: number, params: DynamicRecord): void {
  if (dialogs.has(tabId)) return;
  const dialog = {
    type: isString(params.type) ? params.type : "page",
    message: isString(params.message) ? params.message.slice(0, DIALOG_TEXT) : "",
    openedAt: Date.now(),
  };
  dialogs.set(tabId, dialog);
  const entry = attached.get(tabId);
  if (entry) {
    clearTimeout(entry.idle);
    entry.idle = undefined;
  }
  for (const notify of dialogWatchers.get(tabId) ?? []) notify(dialog);
}

function dialogClosed(tabId: number): void {
  if (!dialogs.delete(tabId)) return;
  if (!running.has(tabId)) release(tabId);
}

function topFrameNavigated(sessionId: string | undefined, method: string, params: DynamicRecord): boolean {
  if (sessionId !== undefined || method !== "Page.frameNavigated" || !isDynamicRecord(params.frame)) return false;
  return params.frame.parentId === undefined;
}

function forgetNavigatedWorlds(tabId: number, sessionId: string | undefined, params: DynamicRecord): void {
  const frameId = isDynamicRecord(params.frame) && isString(params.frame.id) ? params.frame.id : null;
  if (topFrameNavigated(sessionId, "Page.frameNavigated", params)) forgetWorlds(tabId);
  else if (frameId) worlds.delete(`${tabId}:${sessionId ?? ""}:${frameId}`);
}

function forgetWorlds(tabId: number): void {
  for (const key of worlds.keys()) if (key.split(":")[0] === String(tabId)) worlds.delete(key);
}

function watchDialog(tabId: number, notify: (dialog: OpenDialog) => void): () => void {
  const watchers = dialogWatchers.get(tabId) ?? new Set();
  dialogWatchers.set(tabId, watchers);
  watchers.add(notify);
  return () => {
    watchers.delete(notify);
    if (!watchers.size && dialogWatchers.get(tabId) === watchers) dialogWatchers.delete(tabId);
  };
}

function dialogBlocksText(dialog: OpenDialog, title: string, reached: boolean): string {
  const step = reached
    ? "It opened while this action ran, so the action may have reached the page."
    : "This action did not run.";
  const article = /^[aeiou]/iu.test(dialog.type) ? "An" : "A";
  return `${article} ${dialog.type} dialog is open in this Chrome tab, and Chrome stops the tab until somebody answers it. ${step} An agent cannot answer it on a Chrome tab. Do not try again now. Tell the person what the dialog asks, and ask them to answer it in that tab. Try again only after the person says that it is done, and read the page first. Tab: ${JSON.stringify(title.slice(0, DIALOG_TITLE))}. Dialog text: ${JSON.stringify(dialog.message)}`;
}

function forget(tabId: number): void {
  clearTimeout(attached.get(tabId)?.idle);
  attached.delete(tabId);
  dialogs.delete(tabId);
  frameSessions.delete(tabId);
  frameRefs.delete(tabId);
  pageWatchers.delete(tabId);
  forgetWorlds(tabId);
  endUserControl(tabId);
}

function endUserControl(tabId: number): boolean {
  const waiters = userControl.get(tabId);
  if (!waiters) return false;
  userControl.delete(tabId);
  mustLookAgain.add(tabId);
  for (const wake of waiters) wake();
  return true;
}

function takeControl(tabId: number): void {
  if (userControl.has(tabId)) return;
  userControl.set(tabId, new Set());
  if (!running.has(tabId)) release(tabId);
  void overlay(tabId, "show").catch(() => undefined);
}

function giveControlBack(tabId: number): void {
  if (!endUserControl(tabId)) return;
  void overlay(tabId, "show").catch(() => undefined);
  if (!running.has(tabId)) release(tabId);
}

function agentControls(tabId: number): void {
  if (userControl.has(tabId)) throw new TabHeld("failed", USER_CONTROL_HELD);
}

async function waitWhileHeld(command: ClientBrowserCommand, deadline: number): Promise<string | null> {
  if (command.kind === "open") return null;
  const id = Number(command.tabId);
  if (!userControl.has(id)) return null;
  const entry = attached.get(id);
  if (entry) {
    clearTimeout(entry.idle);
    entry.idle = undefined;
  }
  void overlay(id, "show").catch(() => undefined);
  const text = await waitForUser(id, deadline);
  if (!running.has(id)) release(id);
  return text ?? USER_CONTROL_ENDED;
}

export async function runOutsideHolds<T>(
  command: ClientBrowserCommand,
  deadline: number,
  run: () => Promise<T>,
): Promise<T> {
  for (;;) {
    const waited = await waitWhileHeld(command, deadline);
    if (waited) throw new BrowserCommandError("failed", waited);
    try {
      return await run();
    } catch (error) {
      if (!(error instanceof TabHeld)) throw error;
    }
  }
}

async function waitForUser(tabId: number, deadline: number): Promise<string | null> {
  const waiters = userControl.get(tabId);
  if (!waiters) return null;
  let wake: () => void = () => undefined;
  const ended = await new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), Math.max(0, deadline - Date.now()));
    wake = () => {
      clearTimeout(timer);
      resolve(true);
    };
    waiters.add(wake);
  });
  waiters.delete(wake);
  return ended ? USER_CONTROL_ENDED : USER_CONTROL_HELD;
}

function watchControl(tabId: number): void {
  if (controlWatchers.has(tabId)) return;
  controlWatchers.add(tabId);
  void (async () => {
    while (attached.has(tabId)) {
      const action = await nextControlAction(tabId);
      if (!attached.has(tabId)) return;
      if (action === "take") takeControl(tabId);
      else if (action === "release") giveControlBack(tabId);
      else {
        await sleep(CONTROL_RETRY_MS);
        if (userControl.has(tabId) && attached.has(tabId)) await overlay(tabId, "show").catch(() => undefined);
      }
    }
  })().finally(() => controlWatchers.delete(tabId));
}

async function nextControlAction(tabId: number): Promise<string> {
  const contextId = await world(tabId, false).catch(() => null);
  if (contextId === null) return "";
  const answer = await chrome.debugger
    .sendCommand({ tabId }, "Runtime.evaluate", {
      expression: `(${pageControlNext.toString()})(null)`,
      contextId,
      returnByValue: true,
      awaitPromise: true,
    })
    .catch(() => null);
  const value = isDynamicRecord(answer) && isDynamicRecord(answer.result) ? answer.result.value : null;
  return isDynamicRecord(value) && isString(value.action) ? value.action : "";
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

type ProtocolParams = chrome.debugger.Params;

class TabNotAnswering extends BrowserCommandError {}

class FrameNotAnswering extends BrowserCommandError {}

class OtherExtensionBlocks extends BrowserCommandError {}

export class TabHeld extends BrowserCommandError {}

class DialogBlocks extends BrowserCommandError {
  constructor(readonly dialog: OpenDialog) {
    super("failed", "A page dialog blocks the tab.");
  }
}

function refusalOrFailure(error: unknown, prefix: string): BrowserCommandError {
  const text = errorText(error);
  if (OTHER_EXTENSION_REFUSAL.test(text)) return new OtherExtensionBlocks("failed", OTHER_EXTENSION_BLOCKS);
  return new BrowserCommandError("failed", `${prefix}${text}`);
}

const endsCommand = (error: unknown) =>
  error instanceof TabNotAnswering || error instanceof OtherExtensionBlocks || error instanceof DialogBlocks;

const waitFor = (session: string | undefined) => (session ? FRAME_WAIT_MS : SEND_WAIT_MS);

function quiet(error: unknown): null {
  if (endsCommand(error)) throw error;
  return null;
}

function emulateFocus(tabId: number, sessionId: string): void {
  void chrome.debugger
    .sendCommand({ tabId, sessionId }, "Emulation.setFocusEmulationEnabled", { enabled: true })
    .catch(() => undefined);
}

async function letGo(tabId: number): Promise<void> {
  forget(tabId);
  await chrome.debugger.detach({ tabId }).catch(() => undefined);
}

async function send(
  tabId: number,
  method: string,
  params?: ProtocolParams,
  waitMs = SEND_WAIT_MS,
  sessionId?: string,
): Promise<DynamicRecord> {
  const open = dialogs.get(tabId);
  if (open) throw new DialogBlocks(open);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopWatching: () => void = () => undefined;
  const silent = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new TabNotAnswering("failed", TAB_NOT_ANSWERING)), waitMs);
    stopWatching = watchDialog(tabId, (dialog) => reject(new DialogBlocks(dialog)));
  });
  let answer: unknown;
  try {
    const target = sessionId ? { tabId, sessionId } : { tabId };
    answer = await Promise.race([chrome.debugger.sendCommand(target, method, params), silent]);
  } catch (error) {
    if (error instanceof DialogBlocks) throw error;
    if (!(error instanceof TabNotAnswering)) throw refusalOrFailure(error, `${method} failed: `);
    if (sessionId) throw new FrameNotAnswering("failed", `${method} failed: the frame did not answer.`);
    await letGo(tabId);
    throw error;
  } finally {
    clearTimeout(timer);
    stopWatching();
  }
  return isDynamicRecord(answer) ? answer : {};
}

async function attach(tabId: number): Promise<Attached> {
  await groupTab(tabId).catch(() => undefined);
  let entry = attached.get(tabId);
  if (!entry) {
    await chrome.debugger.attach({ tabId }, "1.3").catch((error: unknown) => {
      throw refusalOrFailure(error, "Chrome could not attach to the tab: ");
    });
    entry = { idle: undefined, takesInput: false };
    attached.set(tabId, entry);
    await send(tabId, "Page.enable");
    await send(tabId, "Target.setAutoAttach", FRAME_ATTACH).catch((error: unknown) => {
      if (endsCommand(error)) throw error;
    });
  }
  clearTimeout(entry.idle);
  entry.idle = undefined;
  await overlay(tabId, "show");
  watchControl(tabId);
  return entry;
}

async function attachForInput(tabId: number): Promise<void> {
  const entry = await attach(tabId);
  if (entry.takesInput) return;
  entry.takesInput = true;
  await send(tabId, "Emulation.setFocusEmulationEnabled", { enabled: true }).catch((error: unknown) => {
    if (endsCommand(error)) throw error;
  });
  for (const sessionId of frameSessions.get(tabId) ?? []) emulateFocus(tabId, sessionId);
}

type OverlayStep = Parameters<typeof pageOverlay>[0]["step"];

async function overlay(tabId: number, step: OverlayStep, x = 0, y = 0): Promise<void> {
  const control = userControl.has(tabId) ? "user" : "agent";
  const labels = tabLabels.get(tabId) ?? overlayLabels;
  const iconPath = control === "user" ? mousePointerPath : loaderCirclePath;
  await inPage(tabId, pageOverlay, { step, x, y, control, iconPath, ...labels }).catch((error: unknown) => {
    if (endsCommand(error)) throw error;
  });
}

function release(tabId: number): void {
  const entry = attached.get(tabId);
  if (!entry) return;
  clearTimeout(entry.idle);
  const wait = dialogs.has(tabId) ? undefined : userControl.has(tabId) ? USER_CONTROL_IDLE_MS : ATTACH_IDLE_MS;
  entry.idle = wait === undefined ? undefined : setTimeout(() => void detach(tabId), wait);
}

async function detach(tabId: number): Promise<void> {
  if (attached.has(tabId)) await overlay(tabId, "remove").catch(() => undefined);
  await letGo(tabId);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function world(tabId: number, fresh: boolean, frame?: Frame): Promise<number> {
  const key = frame ? `${tabId}:${frame.session ?? ""}:${frame.id}` : String(tabId);
  const kept = worlds.get(key);
  if (!fresh && kept !== undefined) return kept;
  let frameId = frame?.id;
  if (!frameId) {
    const tree = await send(tabId, "Page.getFrameTree");
    const root = isDynamicRecord(tree.frameTree) ? tree.frameTree.frame : null;
    frameId = isDynamicRecord(root) && isString(root.id) ? root.id : undefined;
  }
  if (!frameId) throw new BrowserCommandError("failed", "The page has no frame yet.");
  const waitMs = waitFor(frame?.session);
  const params = { frameId, worldName: "openbot" };
  const created = await send(tabId, "Page.createIsolatedWorld", params, waitMs, frame?.session);
  if (!isNumber(created.executionContextId))
    throw new BrowserCommandError("failed", "Chrome did not make a script context for the page.");
  worlds.set(key, created.executionContextId);
  return created.executionContextId;
}

async function inPage<I>(tabId: number, script: (input: I) => object, input: I, frame?: Frame): Promise<DynamicRecord> {
  const evaluate = async (fresh: boolean) =>
    send(
      tabId,
      "Runtime.evaluate",
      {
        expression: `(${script.toString()})(${JSON.stringify(input)})`,
        contextId: await world(tabId, fresh, frame),
        returnByValue: true,
        awaitPromise: true,
      },
      waitFor(frame?.session),
      frame?.session,
    );
  const answer = await evaluate(false).catch((error: unknown) => {
    if (endsCommand(error) || error instanceof FrameNotAnswering) throw error;
    return evaluate(true);
  });
  if (isDynamicRecord(answer.exceptionDetails)) {
    const detail = isString(answer.exceptionDetails.text) ? answer.exceptionDetails.text : "";
    throw new BrowserCommandError("failed", `The page script failed. ${detail}`.trim());
  }
  const value = isDynamicRecord(answer.result) ? answer.result.value : null;
  if (!isDynamicRecord(value)) throw new BrowserCommandError("failed", "The page did not answer.");
  return value;
}

async function waitForLoad(tabId: number): Promise<chrome.tabs.Tab> {
  const deadline = Date.now() + LOAD_WAIT_MS;
  await sleep(250);
  for (;;) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) throw new BrowserCommandError("not-found", "The tab closed.");
    if (tab.status !== "loading" || Date.now() > deadline) return tab;
    await sleep(200);
  }
}

interface PageActivity {
  navigating: boolean;
  committed: boolean;
  domReady: boolean;
  requests: Map<string, string>;
  finished: Set<string>;
  changedAt: number;
  since: number;
}

async function mainFrameId(tabId: number): Promise<string | undefined> {
  const tree = await send(tabId, "Page.getFrameTree").catch(quiet);
  const root = isDynamicRecord(tree?.frameTree) ? tree.frameTree.frame : null;
  return isDynamicRecord(root) && isString(root.id) ? root.id : undefined;
}

async function watchPage(
  tabId: number,
  start: Pick<PageActivity, "navigating" | "committed">,
): Promise<{ activity: PageActivity; stop: () => void }> {
  const mainFrame = await mainFrameId(tabId);
  const now = Date.now();
  const activity: PageActivity = {
    ...start,
    domReady: false,
    requests: new Map(),
    finished: new Set(),
    changedAt: now,
    since: now,
  };
  const touch = () => {
    activity.changedAt = Date.now();
  };
  const onEvent: chrome.debugger.EventListener = (source, method, params) => {
    if (source.tabId !== tabId || source.sessionId !== undefined || !isDynamicRecord(params)) return;
    if (method === "Network.requestWillBeSent" && isString(params.requestId) && isString(params.type)) {
      if (!PAGE_WORK.has(params.type)) return;
      const url = isDynamicRecord(params.request) && isString(params.request.url) ? params.request.url : "";
      if (params.type === "Document") {
        if (params.frameId !== mainFrame) return;
        activity.navigating = true;
      } else if (activity.finished.has(url)) return;
      activity.requests.set(params.requestId, url);
      return touch();
    }
    if ((method === "Network.loadingFinished" || method === "Network.loadingFailed") && isString(params.requestId)) {
      const url = activity.requests.get(params.requestId);
      if (url === undefined) return;
      activity.requests.delete(params.requestId);
      activity.finished.add(url);
      return touch();
    }
    if (method === "Page.frameStartedLoading" && params.frameId === mainFrame) {
      activity.navigating = true;
      return touch();
    }
    if (method === "Page.navigatedWithinDocument" && params.frameId === mainFrame) {
      activity.navigating = true;
      return touch();
    }
    if (topFrameNavigated(source.sessionId, method, params)) {
      Object.assign(activity, { navigating: true, committed: true, domReady: false, since: Date.now() });
      return touch();
    }
    if (method === "Page.domContentEventFired" && activity.committed) {
      Object.assign(activity, { domReady: true, since: Date.now() });
      touch();
    }
  };
  const onUpdated: chrome.tabs.TabUpdatedListener = (id, change) => {
    if (id !== tabId || (change.status !== "loading" && change.url === undefined)) return;
    activity.navigating = true;
    touch();
  };
  pageWatchers.set(tabId, (pageWatchers.get(tabId) ?? 0) + 1);
  try {
    await send(tabId, "Network.enable", NETWORK_NO_BODIES).catch(quiet);
  } catch (error) {
    releasePageWatcher(tabId);
    throw error;
  }
  chrome.debugger.onEvent.addListener(onEvent);
  chrome.tabs.onUpdated.addListener(onUpdated);
  return {
    activity,
    stop: () => {
      chrome.debugger.onEvent.removeListener(onEvent);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      releasePageWatcher(tabId);
    },
  };
}

function releasePageWatcher(tabId: number): void {
  const left = (pageWatchers.get(tabId) ?? 1) - 1;
  if (left > 0) {
    pageWatchers.set(tabId, left);
    return;
  }
  pageWatchers.delete(tabId);
  void chrome.debugger.sendCommand({ tabId }, "Network.disable").catch(() => undefined);
}

async function settle(tabId: number, activity: PageActivity, navigationStartsBy = 0): Promise<chrome.tabs.Tab> {
  const deadline = Date.now() + LOAD_WAIT_MS;
  for (;;) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) throw new BrowserCommandError("not-found", "The tab closed.");
    const now = Date.now();
    if (now > deadline || dialogs.has(tabId)) return tab;
    const quietNetwork = activity.requests.size === 0 && now - activity.changedAt >= SETTLE_QUIET_MS;
    const calm = quietNetwork || now - activity.since >= SETTLE_BUSY_MS;
    const awaitingNavigation = !activity.navigating && now < navigationStartsBy;
    if (!awaitingNavigation && calm && (!activity.navigating || tab.status !== "loading" || activity.domReady))
      return tab;
    await sleep(SETTLE_POLL_MS);
  }
}

async function afterAction<T>(
  tabId: number,
  action: () => Promise<T>,
  startsNavigation = false,
): Promise<{ value: T; tab: chrome.tabs.Tab }> {
  const watch = await watchPage(tabId, { navigating: false, committed: false });
  try {
    const value = await action();
    const done = Date.now();
    Object.assign(watch.activity, { changedAt: done, since: done });
    return { value, tab: await settle(tabId, watch.activity, startsNavigation ? done + NAVIGATION_START_MS : 0) };
  } finally {
    watch.stop();
  }
}

async function newTabLoaded(tabId: number): Promise<chrome.tabs.Tab> {
  const attachedNow = await attach(tabId).then(
    () => true,
    (error: unknown) => {
      if (endsCommand(error)) throw error;
      return false;
    },
  );
  if (!attachedNow) return waitForLoad(tabId);
  try {
    const watch = await watchPage(tabId, { navigating: true, committed: true });
    try {
      watch.activity.domReady ||= await documentReady(tabId);
      return await settle(tabId, watch.activity);
    } finally {
      watch.stop();
    }
  } finally {
    release(tabId);
  }
}

async function navigated(tabId: number, action: () => Promise<void>): Promise<chrome.tabs.Tab> {
  const attachedNow = await attach(tabId).then(
    () => true,
    (error: unknown) => {
      if (endsCommand(error)) throw error;
      return false;
    },
  );
  if (attachedNow) return (await afterAction(tabId, action, true)).tab;
  await action();
  return waitForLoad(tabId);
}

async function scrollStopped(
  tabId: number,
  before: { x: number; y: number },
): Promise<Awaited<ReturnType<typeof viewport>>> {
  const started = Date.now();
  let last = before;
  for (;;) {
    await sleep(SCROLL_POLL_MS);
    const now = await viewport(tabId);
    const still = now.x === last.x && now.y === last.y;
    const moved = now.x !== before.x || now.y !== before.y;
    const elapsed = Date.now() - started;
    if ((still && (moved || elapsed >= SCROLL_START_MS)) || elapsed >= SCROLL_WAIT_MS) return now;
    last = now;
  }
}

async function documentReady(tabId: number): Promise<boolean> {
  const answer = await inPage(tabId, pageReady, null).catch(quiet);
  return answer?.ready === true;
}

async function sharedTab(tabId: string): Promise<{ id: number; tab: chrome.tabs.Tab }> {
  const id = Number(tabId);
  const tab = Number.isSafeInteger(id) ? await chrome.tabs.get(id).catch(() => null) : null;
  if (!tab) throw new BrowserCommandError("not-found", "The tab is closed.");
  if (!isWebUrl(tab.url)) throw new BrowserCommandError("failed", "Agents can use only web pages (http and https).");
  return { id, tab };
}

function result(text: string, tab: chrome.tabs.Tab | null, image: string | null = null): ClientBrowserResult {
  return { text: text.slice(0, CLIENT_BROWSER_LIMITS.resultText), image, tab: tab ? clientTab(tab) : null };
}

function targetWords(target: ClientBrowserTarget): string {
  if ("ref" in target) return `[${target.ref}]`;
  if ("css" in target) return target.css;
  if ("text" in target) return `"${target.text}"`;
  return `(${target.x}, ${target.y})`;
}

export async function runCommand(command: ClientBrowserCommand, context: CommandContext): Promise<ClientBrowserResult> {
  overlayLabels = context.labels;
  if (command.kind === "open") return openTab(command.url, context);
  groupTab = context.addToGroup;
  const { id, tab } = await sharedTab(command.tabId);
  tabLabels.set(id, context.labels);
  const url = tab.url ?? "";
  const started = Date.now();
  running.set(id, (running.get(id) ?? 0) + 1);
  try {
    agentControls(id);
    if (mustLookAgain.has(id) && !LOOKS.has(command.kind)) throw new BrowserCommandError("failed", USER_CONTROL_ENDED);
    const open = command.kind === "close_tab" ? undefined : dialogs.get(id);
    if (open) throw new DialogBlocks(open);
    switch (command.kind) {
      case "navigate":
        return await navigate(id, url, command, context);
      case "snapshot": {
        await context.allow("site", url, "");
        const read = await snapshot(id);
        mustLookAgain.delete(id);
        return read;
      }
      case "screenshot": {
        await context.allow("site", url, "");
        const seen = await screenshot(id, tab);
        mustLookAgain.delete(id);
        return seen;
      }
      case "click":
        return await click(id, url, command.target, context);
      case "type":
        return await typeText(id, url, command, context);
      case "press":
        await context.allow("site", url, command.key);
        if (looksLikeGrant(url)) await context.allow("sign-in", url, command.key);
        await attachForInput(id);
        if (typesText(command.key)) {
          const { field, frame } = await focusedIn(id);
          await allowFrame(url, frame, command.key, context);
          const site = frameSite(frame, url);
          if (field.password === true) await context.allow("password", site, command.key);
          else if (field.payment === true || (await focusInClosedShadow(id, frame)))
            await context.allow("payment", site, command.key);
        }
        agentControls(id);
        return result(`Pressed ${command.key}.`, (await afterAction(id, () => pressKey(id, command.key))).tab);
      case "scroll":
        await context.allow("site", url, "");
        return await scroll(id, command.deltaX, command.deltaY);
      case "wait_for":
        if ("ms" in command) {
          await sleep(command.ms);
          return result(`Waited ${Math.round(command.ms)} ms.`, await chrome.tabs.get(id));
        }
        await context.allow("site", url, "");
        return await waitForText(id, command.text);
      case "close_tab":
        await context.allow("site", url, "");
        agentControls(id);
        await chrome.tabs.remove(id);
        return result("Closed the tab.", null);
    }
  } catch (error) {
    if (!(error instanceof DialogBlocks)) throw error;
    const reached = error.dialog.openedAt >= started;
    throw new BrowserCommandError("failed", dialogBlocksText(error.dialog, tab.title ?? "", reached));
  } finally {
    const left = (running.get(id) ?? 1) - 1;
    if (left > 0) running.set(id, left);
    else running.delete(id);
    release(id);
  }
}

async function openTab(url: string, context: CommandContext): Promise<ClientBrowserResult> {
  await context.allow("site", url, url);
  if (looksLikeGrant(url)) await context.allow("sign-in", url, url);
  const group = context.groupId === null ? null : await chrome.tabGroups.get(context.groupId).catch(() => null);
  const created = await chrome.tabs.create(
    group ? { url, windowId: group.windowId, active: true } : { url, active: true },
  );
  if (created.id === undefined) throw new BrowserCommandError("failed", "Chrome did not open the tab.");
  tabLabels.set(created.id, context.labels);
  await context.addToGroup(created.id);
  const tab = await newTabLoaded(created.id);
  return result(`Opened ${tab.url ?? url} in a new tab of the OpenBot group.`, tab);
}

async function navigate(
  id: number,
  url: string,
  command: Extract<ClientBrowserCommand, { kind: "navigate" }>,
  context: CommandContext,
): Promise<ClientBrowserResult> {
  if ("url" in command) {
    await context.allow("site", url, command.url);
    if (!URL.canParse(command.url) || new URL(command.url).origin !== new URL(url).origin)
      await context.allow("site", command.url, command.url);
    if (looksLikeGrant(command.url)) await context.allow("sign-in", command.url, command.url);
  } else await context.allow("site", url, command.direction);
  const tab = await navigated(id, async () => {
    agentControls(id);
    if ("url" in command) await chrome.tabs.update(id, { url: command.url });
    else if (command.direction === "back") await chrome.tabs.goBack(id);
    else if (command.direction === "forward") await chrome.tabs.goForward(id);
    else await chrome.tabs.reload(id);
  });
  return result(`The tab is at ${tab.url ?? ""}. Title: ${tab.title ?? ""}`, tab);
}

async function listFrames(tabId: number): Promise<Map<string, Frame>> {
  const frames = new Map<string, Frame>();
  const sessions = [undefined, ...(frameSessions.get(tabId) ?? [])];
  const trees = await Promise.all(
    sessions.map((session) => send(tabId, "Page.getFrameTree", undefined, waitFor(session), session).catch(quiet)),
  );
  for (const [index, tree] of trees.entries()) {
    const session = sessions[index];
    const pending: unknown[] = tree ? [tree.frameTree] : [];
    for (let node = pending.shift(); node !== undefined; node = pending.shift()) {
      if (!isDynamicRecord(node) || !isDynamicRecord(node.frame)) continue;
      const { id, url, parentId, securityOrigin } = node.frame;
      const parent = isString(parentId) ? parentId : frames.get(String(id))?.parent;
      const origin = isString(securityOrigin) ? securityOrigin : "";
      if (isString(id) && isString(url)) frames.set(id, { id, url, origin, parent, session });
      if (Array.isArray(node.childFrames)) pending.push(...node.childFrames);
    }
  }
  for (const frame of frames.values())
    if (!isWebUrl(frame.origin) && frame.url.startsWith("about:") && frame.parent !== undefined)
      frame.origin = frames.get(frame.parent)?.origin ?? frame.origin;
  return frames;
}

function ownerBox(this: Element) {
  const box = this.getBoundingClientRect();
  const style = getComputedStyle(this);
  return {
    x: box.left + this.clientLeft + Number.parseFloat(style.paddingLeft),
    y: box.top + this.clientTop + Number.parseFloat(style.paddingTop),
    width: this.clientWidth,
    height: this.clientHeight,
    scaled:
      this instanceof HTMLElement &&
      (Math.abs(box.width - this.offsetWidth) > 1.5 || Math.abs(box.height - this.offsetHeight) > 1.5),
  };
}

async function frameBox(tabId: number, frame: Frame, frames: Map<string, Frame>) {
  const box = { x: 0, y: 0, width: 0, height: 0, scaled: false };
  for (let current = frame; current.parent !== undefined; ) {
    const parent = frames.get(current.parent);
    if (!parent) return null;
    const call = (method: string, params: ProtocolParams) =>
      send(tabId, method, params, waitFor(parent.session), parent.session);
    const { backendNodeId } = await call("DOM.getFrameOwner", { frameId: current.id });
    if (!isNumber(backendNodeId)) return null;
    const parentWorld = parent.parent === undefined ? undefined : parent;
    const resolveOwner = async (fresh: boolean) =>
      call("DOM.resolveNode", { backendNodeId, executionContextId: await world(tabId, fresh, parentWorld) });
    const node = await resolveOwner(false).catch((error: unknown) => {
      if (endsCommand(error) || error instanceof FrameNotAnswering) throw error;
      return resolveOwner(true);
    });
    const objectId = isDynamicRecord(node.object) ? node.object.objectId : null;
    if (!isString(objectId)) return null;
    const placed = await call("Runtime.callFunctionOn", {
      objectId,
      functionDeclaration: ownerBox.toString(),
      returnByValue: true,
    });
    const value = isDynamicRecord(placed.result) ? placed.result.value : null;
    if (!isDynamicRecord(value) || !isNumber(value.x) || !isNumber(value.y)) return null;
    if (current === frame && isNumber(value.width) && isNumber(value.height)) {
      box.width = value.width;
      box.height = value.height;
    }
    box.x += value.x;
    box.y += value.y;
    box.scaled ||= value.scaled === true;
    current = parent;
  }
  return box;
}

interface Targeted {
  frame: Frame | undefined;
  target: ClientBrowserTarget;
  reached: boolean;
}

async function pointFrame(id: number, point: { x: number; y: number }): Promise<Targeted> {
  await attach(id);
  let found: Targeted = { frame: undefined, target: point, reached: true };
  let frames: Map<string, Frame> | undefined;
  for (let depth = 0; depth < MAX_FRAMES; depth++) {
    const { frame, target } = found;
    if (!("x" in target)) return found;
    const owner = await nodeAt(id, frame, target).catch((error: unknown) => {
      if (!frame || endsCommand(error)) throw error;
      return null;
    });
    if (!owner) return { ...found, reached: !frame };
    if (!isString(owner.frameId) || (owner.nodeName !== "IFRAME" && owner.nodeName !== "FRAME")) return found;
    frames ??= await listFrames(id);
    const inner = frames.get(owner.frameId);
    const box = inner ? await frameBox(id, inner, frames).catch(quiet) : null;
    const x = point.x - (box?.x ?? 0);
    const y = point.y - (box?.y ?? 0);
    if (!inner || !box || box.scaled || x < 0 || y < 0 || x >= box.width || y >= box.height)
      return { ...found, reached: false };
    found = { frame: inner, target: { x, y }, reached: true };
  }
  return { ...found, reached: false };
}

async function targetIn(id: number, target: ClientBrowserTarget): Promise<Targeted> {
  if ("x" in target) return pointFrame(id, target);
  const frame = "ref" in target ? frameRefs.get(id)?.get(target.ref) : undefined;
  return { frame, target, reached: true };
}

const frameSite = (frame: Frame | undefined, url: string) =>
  frame && isWebUrl(frame.origin) ? frame.origin : frame && isWebUrl(frame.url) ? frame.url : url;

async function allowFrame(url: string, frame: Frame | undefined, detail: string, context: CommandContext) {
  if (!frame) return;
  const site = frameSite(frame, url);
  if (new URL(site).origin !== new URL(url).origin) await context.allow("site", site, detail);
  if (looksLikeGrant(frame.url)) await context.allow("sign-in", frame.url, detail);
}

async function frameSections(id: number, budget: { start: number; elements: number; text: number }) {
  const frames = await listFrames(id);
  const refs = new Map<string, Frame>();
  frameRefs.set(id, refs);
  const lines: string[] = [];
  const children = [...frames.values()].filter(
    (frame) => frame.parent !== undefined && (frame.url.startsWith("about:") || isWebUrl(frame.url)),
  );
  const deadline = Date.now() + FRAME_BUDGET_MS;
  let read = 0;
  let left = 0;
  for (const [index, frame] of children.entries()) {
    if (read === MAX_FRAMES || Date.now() > deadline) {
      left = children.length - index;
      break;
    }
    const box = await frameBox(id, frame, frames).catch(quiet);
    if (box && (box.width < 1 || box.height < 1)) continue;
    read += 1;
    const name = isWebUrl(frame.url) ? new URL(frame.url).origin : "an embedded document";
    const input = { ...budget, interactive: INTERACTIVE };
    const value =
      budget.elements > 0 && budget.text > 0 ? await inPage(id, pageSnapshot, input, frame).catch(quiet) : null;
    if (!value || !isString(value.elements) || !isString(value.text) || !isNumber(value.count)) {
      lines.push("", `Frame from ${name}: not read.`);
      continue;
    }
    for (let ref = 1; ref <= value.count; ref++) refs.set(`e${budget.start + ref}`, frame);
    budget.start += value.count;
    budget.elements -= value.count;
    budget.text -= value.text.length;
    const place = box
      ? ` at (${Math.round(box.x)}, ${Math.round(box.y)}), ${Math.round(box.width)}×${Math.round(box.height)} px`
      : "";
    lines.push("", `Frame from ${name}${place}:`, "Interactive elements:", value.elements || "(none)");
    lines.push("", "Page text:", value.text || "(none)");
  }
  if (left > 0) lines.push("", `${left} more frames were not read.`);
  return lines;
}

async function snapshot(id: number): Promise<ClientBrowserResult> {
  await attach(id);
  const value = await inPage(id, pageSnapshot, {
    text: SNAPSHOT_TEXT,
    elements: SNAPSHOT_ELEMENTS,
    interactive: INTERACTIVE,
    start: 0,
  });
  if (
    !isString(value.title) ||
    !isString(value.url) ||
    !isString(value.elements) ||
    !isString(value.text) ||
    !isNumber(value.count) ||
    !isNumber(value.scrollY) ||
    !isNumber(value.height) ||
    !isNumber(value.viewport)
  )
    throw new BrowserCommandError("failed", "The page gave no snapshot.");
  const frames = await frameSections(id, {
    start: value.count,
    elements: SNAPSHOT_ELEMENTS - value.count,
    text: SNAPSHOT_TEXT - value.text.length,
  });
  const revision = (revisions.get(id) ?? 0) + 1;
  revisions.set(id, revision);
  const text = [
    `Title: ${value.title}`,
    `URL: ${value.url}`,
    `Snapshot revision: ${revision}. A ref target: {"kind":"ref","ref":"e1","revision":${revision}}.`,
    `Scroll: ${value.scrollY} of ${Math.max(0, value.height - value.viewport)} px.`,
    "",
    "Interactive elements:",
    value.elements || "(none)",
    "",
    "Page text:",
    value.text,
    ...frames,
  ].join("\n");
  return result(text, await chrome.tabs.get(id));
}

async function viewport(id: number): Promise<{ x: number; y: number; width: number; height: number; page: number }> {
  const value = await inPage(id, pageViewport, null);
  if (
    !isNumber(value.x) ||
    !isNumber(value.y) ||
    !isNumber(value.width) ||
    !isNumber(value.height) ||
    !isNumber(value.page)
  )
    throw new BrowserCommandError("failed", "The page did not give its size.");
  return { x: value.x, y: value.y, width: value.width, height: value.height, page: value.page };
}

async function screenshot(id: number, tab: chrome.tabs.Tab): Promise<ClientBrowserResult> {
  if (!tab.active) await chrome.tabs.update(id, { active: true });
  await attach(id);
  const size = await viewport(id);
  await overlay(id, "hide");
  try {
    return await capture(id, size);
  } finally {
    await overlay(id, "show").catch(() => undefined);
  }
}

async function capture(
  id: number,
  size: { x: number; y: number; width: number; height: number },
): Promise<ClientBrowserResult> {
  for (const step of [
    { quality: 70, scale: 1 },
    { quality: 50, scale: 1 },
    { quality: 50, scale: 0.6 },
    { quality: 40, scale: 0.4 },
  ]) {
    const params: ProtocolParams =
      step.scale === 1
        ? { format: "jpeg", quality: step.quality }
        : {
            format: "jpeg",
            quality: step.quality,
            clip: { x: size.x, y: size.y, width: size.width, height: size.height, scale: step.scale },
          };
    const answer = await send(id, "Page.captureScreenshot", params, SCREENSHOT_WAIT_MS).catch((error: unknown) => {
      if (!(error instanceof TabNotAnswering)) throw error;
      throw new BrowserCommandError("failed", "The tab did not paint. Ask the person to show the tab.");
    });
    const data = isString(answer.data) ? answer.data : "";
    if (data && data.length <= CLIENT_BROWSER_LIMITS.image) {
      const scaled = step.scale === 1 ? "" : `, scaled to ${Math.round(step.scale * 100)} %`;
      return result(
        `Screenshot of the visible page, ${size.width}×${size.height} CSS px${scaled}.`,
        await chrome.tabs.get(id),
        data,
      );
    }
  }
  throw new BrowserCommandError("failed", "The screenshot is too large.");
}

interface Located {
  x: number;
  y: number;
  label: string;
  href: string;
  download: boolean;
  password: boolean;
  payment: boolean;
  receiver: string;
}

const PAGE_CHANGED = "The page changed before the typing started. Take a new snapshot.";

const samePlace = (before: Targeted, after: Targeted) =>
  before.frame?.id === after.frame?.id &&
  "x" in before.target &&
  "x" in after.target &&
  Math.abs(before.target.x - after.target.x) <= 1 &&
  Math.abs(before.target.y - after.target.y) <= 1;

const FRAME_POINT_UNREACHABLE =
  "The point is inside an embedded frame that OpenBot cannot reach. Take a new snapshot and type with the ref of the field in that frame.";

async function locate(
  id: number,
  { frame, target }: Targeted,
  focus: boolean,
  typing: boolean,
  words: string,
): Promise<Located> {
  const gone = `No element matches ${words}. Take a new snapshot.`;
  const strict = typing && frame !== undefined && "x" in target;
  const input = { target, focus, typing, strict, interactive: INTERACTIVE };
  const value: DynamicRecord = await inPage(id, pageLocate, input, frame).catch((error: unknown) => {
    if (!frame || endsCommand(error)) throw error;
    return { found: false, reason: gone };
  });
  if (value.found !== true) throw new BrowserCommandError("failed", isString(value.reason) ? value.reason : gone);
  const box = frame ? await frameBox(id, frame, await listFrames(id)).catch(quiet) : null;
  if (frame && !box) throw new BrowserCommandError("failed", gone);
  const { x, y, label, href, download, password, payment, receiver } = value;
  if (
    !isNumber(x) ||
    !isNumber(y) ||
    !isString(label) ||
    !isString(href) ||
    !isBoolean(download) ||
    !isBoolean(password) ||
    !isBoolean(payment) ||
    !isString(receiver)
  )
    throw new BrowserCommandError("failed", "The page did not answer.");
  return { x: x + (box?.x ?? 0), y: y + (box?.y ?? 0), label, href, download, password, payment, receiver };
}

async function mouseClick(id: number, x: number, y: number): Promise<void> {
  await send(id, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await send(id, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
  await send(id, "Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x,
    y,
    button: "left",
    buttons: 0,
    clickCount: 1,
  });
}

async function click(
  id: number,
  url: string,
  target: ClientBrowserTarget,
  context: CommandContext,
): Promise<ClientBrowserResult> {
  const words = targetWords(target);
  await context.allow("site", url, words);
  const targeted = await targetIn(id, target);
  await allowFrame(url, targeted.frame, words, context);
  await attachForInput(id);
  const found = await locate(id, targeted, false, false, words).catch((error: unknown) => {
    if (!targeted.frame || !("x" in target) || endsCommand(error)) throw error;
    return locate(id, { frame: undefined, target, reached: true }, false, false, words);
  });
  const { x, y } = "x" in target ? target : found;
  if (looksLikeGrant(url) || looksLikeGrant(found.href)) await context.allow("sign-in", url, found.label);
  if (found.download) await context.allow("download", url, found.href || found.label);
  await overlay(id, "click", x, y);
  agentControls(id);
  const {
    value: { tab },
    downloads,
  } = await context.watchDownloads(url, found.download, () => afterAction(id, () => mouseClick(id, x, y)));
  const moved = tab.url && tab.url !== url ? ` The tab is now at ${tab.url}.` : "";
  const files = downloads.length ? ` ${downloads.join(" ")}` : "";
  return result(`Clicked ${found.label}.${moved}${files}`, tab);
}

async function typeText(
  id: number,
  url: string,
  command: Extract<ClientBrowserCommand, { kind: "type" }>,
  context: CommandContext,
): Promise<ClientBrowserResult> {
  const words = targetWords(command.target);
  await context.allow("site", url, words);
  const targeted = await targetIn(id, command.target);
  if (!targeted.reached) throw new BrowserCommandError("failed", FRAME_POINT_UNREACHABLE);
  const { frame } = targeted;
  await allowFrame(url, frame, words, context);
  await attachForInput(id);
  const found = await locate(id, targeted, false, true, words);
  const site = frameSite(frame, url);
  if (found.password) await context.allow("password", site, found.label);
  else if (found.payment) await context.allow("payment", site, found.label);
  if (looksLikeGrant(url)) await context.allow("sign-in", url, found.label);
  await overlay(id, "point", found.x, found.y);
  agentControls(id);
  if ("x" in command.target && !samePlace(targeted, await targetIn(id, command.target)))
    throw new BrowserCommandError("failed", PAGE_CHANGED);
  const typing = await locate(id, targeted, true, true, words);
  if (typing.label !== found.label || typing.password !== found.password || typing.payment !== found.payment)
    throw new BrowserCommandError("failed", PAGE_CHANGED);
  if (typing.receiver === "none")
    throw new BrowserCommandError(
      "failed",
      `${found.label} did not take the focus, so nothing was typed. Take a new snapshot and type into the text field itself.`,
    );
  if (command.text) await send(id, "Input.insertText", { text: command.text });
  else await pressKey(id, "Backspace");
  const checked =
    typing.receiver === "unchecked"
      ? null
      : await inPage(id, pageTyped, { text: command.text }, frame).catch((error: unknown) => {
          if (endsCommand(error)) throw error;
          return null;
        });
  if (checked?.reached === false)
    throw new BrowserCommandError(
      "failed",
      `The text did not reach ${found.label}. Take a new snapshot before you type again.`,
    );
  const tab = command.submit ? (await afterAction(id, () => pressKey(id, "Enter"))).tab : await chrome.tabs.get(id);
  const moved =
    typing.receiver === "other" ? " The page moved the focus to another text field, and the text went there." : "";
  const unchecked = checked?.reached === true ? "" : " OpenBot could not read the field back to check the text.";
  return result(
    `Typed ${command.text.length} characters into ${found.label}${command.submit ? " and pressed Enter" : ""}.${moved}${unchecked}`,
    tab,
  );
}

async function scroll(id: number, deltaX: number, deltaY: number): Promise<ClientBrowserResult> {
  await attachForInput(id);
  agentControls(id);
  const before = await viewport(id);
  await send(id, "Input.dispatchMouseEvent", {
    type: "mouseWheel",
    x: Math.round(before.width / 2),
    y: Math.round(before.height / 2),
    deltaX,
    deltaY,
  });
  const after = await scrollStopped(id, before);
  return result(
    `Scrolled to ${Math.round(after.y)} of ${Math.max(0, Math.round(after.page - after.height))} px.`,
    await chrome.tabs.get(id),
  );
}

async function waitForText(id: number, text: string): Promise<ClientBrowserResult> {
  await attach(id);
  const deadline = Date.now() + CLIENT_BROWSER_LIMITS.waitMs;
  for (;;) {
    if ((await inPage(id, pageHasText, text)).found === true)
      return result(`The page shows "${text}".`, await chrome.tabs.get(id));
    if (Date.now() > deadline) throw new BrowserCommandError("failed", `The page did not show "${text}" in 30 s.`);
    await sleep(TEXT_POLL_MS);
  }
}

const NAMED_KEYS: Record<string, { code: string; keyCode: number; text?: string }> = {
  Enter: { code: "Enter", keyCode: 13, text: "\r" },
  Tab: { code: "Tab", keyCode: 9 },
  Escape: { code: "Escape", keyCode: 27 },
  Backspace: { code: "Backspace", keyCode: 8 },
  Delete: { code: "Delete", keyCode: 46 },
  ArrowUp: { code: "ArrowUp", keyCode: 38 },
  ArrowDown: { code: "ArrowDown", keyCode: 40 },
  ArrowLeft: { code: "ArrowLeft", keyCode: 37 },
  ArrowRight: { code: "ArrowRight", keyCode: 39 },
  Home: { code: "Home", keyCode: 36 },
  End: { code: "End", keyCode: 35 },
  PageUp: { code: "PageUp", keyCode: 33 },
  PageDown: { code: "PageDown", keyCode: 34 },
  Space: { code: "Space", keyCode: 32, text: " " },
};
const MODIFIERS: Record<string, number> = { Alt: 1, Control: 2, Ctrl: 2, Meta: 4, Cmd: 4, Shift: 8 };

function typesText(key: string): boolean {
  const main = key.split("+").pop() || "+";
  const named = NAMED_KEYS[main === " " ? "Space" : main];
  return named ? named.text !== undefined : true;
}

async function focusedIn(id: number): Promise<{ field: DynamicRecord; frame: Frame | undefined }> {
  let field = await inPage(id, focusedField, {});
  let frame: Frame | undefined;
  const frames = field.frame === true ? await listFrames(id) : new Map<string, Frame>();
  for (let depth = 0; field.frame === true && depth < MAX_FRAMES; depth++) {
    const owner = await focusedNode(id, frame).catch(quiet);
    const inner = owner && isString(owner.frameId) ? frames.get(owner.frameId) : undefined;
    const next = inner ? await inPage(id, focusedField, {}, inner).catch(quiet) : null;
    if (!inner || !next) break;
    field = next;
    frame = inner;
  }
  return { field, frame };
}

const focusedNode = (tabId: number, frame: Frame | undefined) =>
  describeNode(
    tabId,
    frame,
    "(() => { let field = document.activeElement; while (field?.shadowRoot?.activeElement) field = field.shadowRoot.activeElement; return field; })()",
  );

const nodeAt = (tabId: number, frame: Frame | undefined, point: { x: number; y: number }) =>
  describeNode(tabId, frame, `(${pageElementAt.toString()})(${JSON.stringify(point)})`);

async function describeNode(
  tabId: number,
  frame: Frame | undefined,
  expression: string,
): Promise<DynamicRecord | null> {
  const waitMs = waitFor(frame?.session);
  const evaluate = async (fresh: boolean) =>
    send(
      tabId,
      "Runtime.evaluate",
      { expression, contextId: await world(tabId, fresh, frame) },
      waitMs,
      frame?.session,
    );
  const focused = await evaluate(false).catch((error: unknown) => {
    if (endsCommand(error) || error instanceof FrameNotAnswering) throw error;
    return evaluate(true);
  });
  const objectId = isDynamicRecord(focused.result) ? focused.result.objectId : null;
  if (!isString(objectId)) return null;
  const params = { objectId, depth: 1, pierce: true };
  const described = await send(tabId, "DOM.describeNode", params, waitMs, frame?.session).catch(quiet);
  return described && isDynamicRecord(described.node) ? described.node : null;
}

async function focusInClosedShadow(tabId: number, frame: Frame | undefined): Promise<boolean> {
  const roots = (await focusedNode(tabId, frame))?.shadowRoots;
  return Array.isArray(roots) && roots.some((root) => isDynamicRecord(root) && root.shadowRootType === "closed");
}

function focusedField() {
  let field = document.activeElement;
  while (field?.shadowRoot?.activeElement) field = field.shadowRoot.activeElement;
  const tokens = (field?.getAttribute("autocomplete") ?? "").split(/\s+/);
  const frame = field instanceof HTMLIFrameElement || field instanceof HTMLFrameElement;
  return {
    password: field instanceof HTMLInputElement && field.type === "password",
    payment: frame || field instanceof HTMLObjectElement || tokens.some((token) => token.startsWith("cc-")),
    frame,
  };
}

async function pressKey(id: number, key: string): Promise<void> {
  const parts = key.split("+");
  const main = parts.pop() || "+";
  let modifiers = 0;
  for (const part of parts) {
    const bit = MODIFIERS[part];
    if (bit === undefined) throw new BrowserCommandError("failed", `Unknown modifier: ${part}.`);
    modifiers |= bit;
  }
  const named = NAMED_KEYS[main === " " ? "Space" : main];
  let event: { key: string; code: string; keyCode: number; text?: string };
  if (named) event = { key: main === "Space" ? " " : main, ...named };
  else if ([...main].length === 1) {
    const upper = main.toUpperCase();
    const letter = /^[A-Z]$/u.test(upper);
    const digit = /^\d$/u.test(main);
    const code = letter ? `Key${upper}` : digit ? `Digit${main}` : "";
    event = { key: main, code, keyCode: letter || digit ? upper.charCodeAt(0) : 0, text: main };
  } else throw new BrowserCommandError("failed", `Unknown key: ${main}.`);
  const text = modifiers & (2 | 4) ? undefined : event.text;
  const base = { modifiers, key: event.key, code: event.code, windowsVirtualKeyCode: event.keyCode };
  await send(id, "Input.dispatchKeyEvent", text ? { ...base, type: "keyDown", text } : { ...base, type: "rawKeyDown" });
  await send(id, "Input.dispatchKeyEvent", { ...base, type: "keyUp" });
}

const INTERACTIVE =
  "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=checkbox], [role=radio], [role=tab], [role=menuitem], [role=option], [role=switch], [role=textbox], [role=combobox], [role=searchbox], [contenteditable=''], [contenteditable=true]";

function pageSnapshot(input: { text: number; elements: number; interactive: string; start: number }) {
  const clean = (value: string, max: number) => {
    const text = value.replace(/\s+/g, " ").trim();
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };
  const refs = new Map<string, WeakRef<Element>>();
  globalThis.openbotRefs = refs;
  const lines: string[] = [];
  let count = 0;
  for (const element of document.querySelectorAll(input.interactive)) {
    if (count >= input.elements) break;
    if (!(element instanceof HTMLElement)) continue;
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    if (box.width < 1 || box.height < 1 || style.visibility === "hidden" || style.display === "none") continue;
    count += 1;
    const ref = `e${input.start + count}`;
    refs.set(ref, new WeakRef(element));
    const field = element instanceof HTMLInputElement ? element : null;
    const tag = element.tagName.toLowerCase();
    const role = element.getAttribute("role") ?? (tag === "a" ? "link" : field ? `input ${field.type}` : tag);
    const tokens = (element.getAttribute("autocomplete") ?? "").split(/\s+/);
    const password = field?.type === "password";
    const payment = tokens.some((token) => token.startsWith("cc-"));
    const name = clean(
      element.getAttribute("aria-label") ||
        (field?.labels?.[0]?.innerText ?? "") ||
        element.innerText ||
        element.getAttribute("placeholder") ||
        element.getAttribute("title") ||
        (field && (field.type === "submit" || field.type === "button") ? field.value : ""),
      120,
    );
    let value = "";
    if (field && !password && !payment && field.type !== "submit" && field.type !== "button") {
      value = field.type === "checkbox" || field.type === "radio" ? "" : clean(field.value, 80);
    } else if (element instanceof HTMLTextAreaElement && !payment) value = clean(element.value, 80);
    else if (element instanceof HTMLSelectElement) value = clean(element.selectedOptions[0]?.text ?? "", 80);
    const flags = [
      password ? "password field" : "",
      payment ? "payment field" : "",
      field?.checked ? "checked" : "",
      element.matches(":disabled") ? "disabled" : "",
    ].filter(Boolean);
    const href = element instanceof HTMLAnchorElement ? ` -> ${element.href.slice(0, 200)}` : "";
    lines.push(
      `[${ref}] ${role} "${name}"${value ? ` value="${value}"` : ""}${flags.length ? ` (${flags.join(", ")})` : ""}${href}`,
    );
  }
  const text = (document.body?.innerText ?? "").replace(/\n{3,}/g, "\n\n").trim();
  return {
    title: document.title,
    url: location.href,
    elements: lines.join("\n"),
    count,
    text: text.length > input.text ? `${text.slice(0, input.text)}…` : text,
    scrollY: Math.round(window.scrollY),
    height: document.documentElement.scrollHeight,
    viewport: window.innerHeight,
  };
}

function pageOverlay(input: {
  iconPath: string;
  step: "show" | "hide" | "remove" | "point" | "click";
  x: number;
  y: number;
  control: "agent" | "user";
  working: string;
  takeOver: string;
  userControl: string;
  done: string;
}) {
  const TAG = "openbot-agent-overlay";
  const ACCENT = "214 173 242";
  const EDGE = "217 138 201";
  const INK = "#040007";
  const LIFE_MS = 36_000;
  const USER_LIFE_MS = 120_000;
  const ISLAND_SLOP_PX = 8;
  const PRESS_MS = 5_000;
  const PRESS_SLOP_PX = 2;
  const FONT = '-apple-system, BlinkMacSystemFont, "Inter Variable", "Segoe UI", sans-serif';
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let host = document.querySelector<HTMLElement>(TAG);
  if (input.step === "remove") {
    host?.remove();
    return { done: true };
  }
  if (host && globalThis.openbotOverlayHost !== host) {
    host.remove();
    host = null;
  }
  const queue = globalThis.openbotControlQueue ?? [];
  globalThis.openbotControlQueue = queue;
  const ask = (action: "take" | "release") => {
    queue.push(action);
    globalThis.openbotControlWake?.();
  };
  if (!globalThis.openbotControlListening) {
    globalThis.openbotControlListening = true;
    window.addEventListener(
      "pointerdown",
      (event) => {
        const current = globalThis.openbotOverlayHost;
        if (!event.isTrusted || !current?.isConnected || current.dataset.control !== "agent") return;
        if (current.style.display === "none" || event.composedPath().includes(current)) return;
        if (current.getAnimations().some((animation) => animation.id === "life" && animation.playState === "finished"))
          return;
        const press = globalThis.openbotAgentPress;
        const near = (a: number, b: number) => Math.abs(a - b) <= PRESS_SLOP_PX;
        if (press && Date.now() < press.until && near(event.clientX, press.x) && near(event.clientY, press.y)) {
          globalThis.openbotAgentPress = undefined;
          return;
        }
        ask("take");
      },
      true,
    );
  }
  if (!host) {
    const created = document.createElement(TAG);
    host = created;
    globalThis.openbotOverlayHost = created;
    Object.assign(created.style, { position: "fixed", inset: "0", zIndex: "2147483647", pointerEvents: "none" });
    const root = created.attachShadow({ mode: "open" });
    const glow = document.createElement("div");
    glow.id = "glow";
    Object.assign(glow.style, {
      position: "fixed",
      inset: "0",
      backgroundImage: ["to right", "to left", "to bottom", "to top"]
        .map((side) => `linear-gradient(${side}, rgb(${EDGE} / 0.42), rgb(${ACCENT} / 0.14) 28px, transparent 72px)`)
        .join(", "),
    });
    if (!reduced)
      glow.animate([{ opacity: 1 }, { opacity: 0.7 }, { opacity: 1 }], {
        duration: 2600,
        easing: "ease-in-out",
        iterations: Infinity,
      });
    const island = document.createElement("div");
    island.id = "island";
    Object.assign(island.style, {
      position: "fixed",
      bottom: "16px",
      left: "50%",
      transform: "translateX(-50%)",
      boxSizing: "border-box",
      display: "flex",
      alignItems: "center",
      gap: "6px",
      maxWidth: "calc(100vw - 32px)",
      padding: "4px 4px 4px 8px",
      border: "1px solid rgb(255 255 255 / 0.18)",
      borderRadius: "999px",
      background: "rgb(33 33 33 / 0.92)",
      backdropFilter: "blur(16px)",
      boxShadow: "0 12px 32px rgb(0 0 0 / 0.2)",
      color: "#dcdcdc",
      font: `400 13px/1.2 ${FONT}`,
      whiteSpace: "nowrap",
      pointerEvents: "auto",
    });
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    Object.assign(status.style, {
      display: "inline-flex",
      minWidth: "0",
      overflow: "hidden",
      alignItems: "center",
      gap: "6px",
    });
    const svg = "http://www.w3.org/2000/svg";
    const icon = document.createElementNS(svg, "svg");
    icon.id = "icon";
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("viewBox", "0 0 20 20");
    const iconAttributes = {
      width: "14",
      height: "14",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.65",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    };
    for (const [name, value] of Object.entries(iconAttributes)) icon.setAttribute(name, value);
    Object.assign(icon.style, { flex: "none", color: "#979797" });
    const iconPath = document.createElementNS(svg, "path");
    iconPath.id = "icon-path";
    icon.append(iconPath);
    const label = document.createElement("span");
    label.id = "label";
    Object.assign(label.style, { overflow: "hidden", textOverflow: "ellipsis" });
    status.append(icon, label);
    const handoff = document.createElement("button");
    handoff.id = "handoff";
    handoff.type = "button";
    const rest = { background: "transparent", color: "#dcdcdc" };
    Object.assign(handoff.style, {
      flex: "none",
      marginInlineStart: "auto",
      height: "24px",
      padding: "0 8px",
      border: "1px solid transparent",
      borderRadius: "999px",
      font: `500 13px/1 ${FONT}`,
      cursor: "pointer",
      ...rest,
    });
    handoff.addEventListener("pointerenter", () =>
      Object.assign(handoff.style, { background: "rgb(255 255 255 / 0.12)", color: "#ffffff" }),
    );
    handoff.addEventListener("pointerleave", () => Object.assign(handoff.style, rest));
    handoff.addEventListener("click", (event) => {
      if (event.isTrusted) ask(created.dataset.control === "user" ? "release" : "take");
    });
    island.append(status, handoff);
    const cursor = document.createElementNS(svg, "svg");
    cursor.id = "cursor";
    cursor.setAttribute("width", "24");
    cursor.setAttribute("height", "24");
    cursor.setAttribute("viewBox", "0 0 24 24");
    Object.assign(cursor.style, {
      position: "fixed",
      left: "0",
      top: "0",
      display: "none",
      filter: "drop-shadow(0 2px 3px rgb(0 0 0 / 0.35))",
    });
    const arrow = document.createElementNS(svg, "path");
    arrow.setAttribute("d", "M3 2 L20 11.2 L12.6 12.9 L9.2 20 Z");
    arrow.setAttribute("fill", `rgb(${ACCENT})`);
    arrow.setAttribute("stroke", INK);
    arrow.setAttribute("stroke-width", "1.6");
    arrow.setAttribute("stroke-linejoin", "round");
    cursor.append(arrow);
    root.append(glow, island, cursor);
    document.documentElement.append(created);
    if (!reduced) created.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
  }
  const root = host.shadowRoot;
  if (!root) return { done: false };
  host.style.display = input.step === "hide" ? "none" : "block";
  if (input.step === "hide") return { done: true };
  const user = input.control === "user";
  host.dataset.control = input.control;
  const glow = root.getElementById("glow");
  const island = root.getElementById("island");
  const icon = root.getElementById("icon");
  const iconPath = root.getElementById("icon-path");
  const label = root.getElementById("label");
  const handoff = root.getElementById("handoff");
  const cursor = root.getElementById("cursor");
  if (
    !glow ||
    !island ||
    !(icon instanceof SVGElement) ||
    !iconPath ||
    !label ||
    !handoff ||
    !(cursor instanceof SVGElement)
  )
    return { done: false };
  glow.style.display = user ? "none" : "block";
  iconPath.setAttribute("d", input.iconPath);
  label.textContent = user ? input.userControl : input.working;
  handoff.textContent = user ? input.done : input.takeOver;
  const spinning = icon.getAnimations().length > 0;
  if (user) for (const animation of icon.getAnimations()) animation.cancel();
  else if (!reduced && !spinning)
    icon.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], {
      duration: 1000,
      iterations: Infinity,
    });
  for (const animation of host.getAnimations()) if (animation.id === "life") animation.cancel();
  const life = host.animate([{ opacity: 1 }, { opacity: 1, offset: 0.98 }, { opacity: 0 }], {
    duration: user ? USER_LIFE_MS : LIFE_MS,
    fill: "forwards",
  });
  life.id = "life";
  island.style.pointerEvents = "auto";
  life.onfinish = () => {
    island.style.pointerEvents = "none";
  };
  const bar = island.getBoundingClientRect();
  const underBar =
    input.x >= bar.left - ISLAND_SLOP_PX &&
    input.x <= bar.right + ISLAND_SLOP_PX &&
    input.y >= bar.top - ISLAND_SLOP_PX &&
    input.y <= bar.bottom + ISLAND_SLOP_PX;
  island.style.visibility = !user && input.step !== "show" && underBar ? "hidden" : "visible";
  if (user) {
    cursor.style.display = "none";
    return { done: true };
  }
  if (input.step === "show") return { done: true };
  if (input.step === "click") globalThis.openbotAgentPress = { x: input.x, y: input.y, until: Date.now() + PRESS_MS };
  const to = `translate(${input.x - 3}px, ${input.y - 2}px)`;
  const from =
    cursor.style.display === "none"
      ? `translate(${input.x - 3 - 60}px, ${input.y - 2 + 40}px)`
      : cursor.style.transform;
  cursor.style.display = "block";
  cursor.style.transform = to;
  const arrived =
    !reduced && !document.hidden && from !== to
      ? cursor
          .animate([{ transform: from }, { transform: to }], {
            duration: 150,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          })
          .finished.catch(() => undefined)
      : Promise.resolve();
  if (input.step === "click")
    void arrived.then(() => {
      const ripple = document.createElement("div");
      Object.assign(ripple.style, {
        position: "fixed",
        left: `${input.x - 14}px`,
        top: `${input.y - 14}px`,
        width: "28px",
        height: "28px",
        borderRadius: "50%",
        border: `2px solid rgb(${ACCENT})`,
        background: `rgb(${ACCENT} / 0.3)`,
        boxShadow: `0 0 0 1px ${INK}`,
      });
      root.append(ripple);
      const press = reduced
        ? ripple.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 })
        : ripple.animate(
            [
              { transform: "scale(0.3)", opacity: 1 },
              { transform: "scale(1.6)", opacity: 0 },
            ],
            { duration: 450, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          );
      press.onfinish = () => ripple.remove();
    });
  return { done: true };
}

function pageControlNext(_input: null) {
  const queue = globalThis.openbotControlQueue ?? [];
  globalThis.openbotControlQueue = queue;
  const next = () => ({ action: queue.shift() ?? "" });
  if (queue.length) return Promise.resolve(next());
  return new Promise<{ action: string }>((resolve) => {
    globalThis.openbotControlWake = () => {
      globalThis.openbotControlWake = undefined;
      resolve(next());
    };
  });
}

function pageReady(_input: null) {
  return { ready: document.readyState !== "loading" && /^https?:/u.test(location.href) };
}

function pageViewport(_input: null) {
  return {
    x: window.scrollX,
    y: window.scrollY,
    width: window.innerWidth,
    height: window.innerHeight,
    page: document.documentElement.scrollHeight,
  };
}

function pageHasText(text: string) {
  return { found: (document.body?.innerText ?? "").toLowerCase().includes(text.toLowerCase()) };
}

function pageElementAt(point: { x: number; y: number }) {
  let element =
    document.elementsFromPoint(point.x, point.y).find((found) => found.localName !== "openbot-agent-overlay") ?? null;
  while (element?.shadowRoot) {
    const inner = element.shadowRoot.elementFromPoint(point.x, point.y);
    if (!inner || inner === element) break;
    element = inner;
  }
  return element;
}

function pageTyped(input: { text: string }) {
  const state = globalThis.openbotTyping;
  globalThis.openbotTyping = undefined;
  const node = state?.node.deref();
  if (!state || !node?.isConnected) return { reached: null };
  let host = node;
  while (host.parentElement?.matches(":read-write")) host = host.parentElement;
  const control = node.matches("input, textarea") && "value" in node && typeof node.value === "string";
  const after = control ? String(node.value) : (host.textContent ?? "");
  const flat = (value: string) => value.replace(/\s+/g, " ").trim();
  if (!input.text) return { reached: after !== state.before || flat(after) === "" };
  if (after !== state.before || flat(after).includes(flat(input.text))) return { reached: true };
  return { reached: control ? false : null };
}

function pageLocate(input: {
  target: ClientBrowserTarget;
  focus: boolean;
  typing: boolean;
  strict: boolean;
  interactive: string;
}) {
  const { target } = input;
  const visible = (element: Element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return box.width >= 1 && box.height >= 1 && style.visibility !== "hidden" && style.display !== "none";
  };
  const nameOf = (element: Element) =>
    (
      element.getAttribute("aria-label") ||
      (element instanceof HTMLElement ? element.innerText : "") ||
      (element instanceof HTMLInputElement ? element.value || element.placeholder : "") ||
      element.getAttribute("title") ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim();
  let element: Element | null = null;
  if ("ref" in target) {
    const found = globalThis.openbotRefs?.get(target.ref)?.deref();
    element = found?.isConnected ? found : null;
  } else if ("css" in target) {
    try {
      element = document.querySelector(target.css);
    } catch {
      return { found: false, reason: "The CSS selector is not valid." };
    }
  } else if ("text" in target) {
    const wanted = target.text.replace(/\s+/g, " ").trim().toLowerCase();
    let loose: Element | null = null;
    for (const candidate of document.querySelectorAll(input.interactive)) {
      if (!visible(candidate)) continue;
      const name = nameOf(candidate).toLowerCase();
      if (name === wanted) {
        element = candidate;
        break;
      }
      if (!loose && name.includes(wanted)) loose = candidate;
    }
    element ??= loose;
    if (!element && document.body) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (parent && visible(parent) && (node.textContent ?? "").toLowerCase().includes(wanted)) {
          element = parent.closest(input.interactive) ?? parent;
          break;
        }
      }
    }
  } else {
    element =
      document.elementsFromPoint(target.x, target.y).find((found) => found.localName !== "openbot-agent-overlay") ??
      null;
    while (element?.shadowRoot) {
      const inner = element.shadowRoot.elementFromPoint(target.x, target.y);
      if (!inner || inner === element) break;
      element = inner;
    }
  }
  if (!element) return { found: false };
  const fields = "input, textarea, select, [contenteditable=''], [contenteditable=true]";
  let field = element.matches(fields) ? element : (element.querySelector(fields) ?? element.closest(fields) ?? element);
  while (!field.matches(fields) && field.shadowRoot) {
    const inner = field.shadowRoot.querySelector(fields);
    if (!inner) break;
    field = inner;
  }
  const opaque = (node: Element) =>
    node instanceof HTMLIFrameElement ||
    node instanceof HTMLFrameElement ||
    node instanceof HTMLObjectElement ||
    (!field.matches(fields) && node.tagName.includes("-") && !node.shadowRoot);
  const role = element.getAttribute("role") ?? element.tagName.toLowerCase();
  const name = nameOf(element).slice(0, 80);
  const label = name ? `${role} "${name}"` : role;
  const frameElement = field instanceof HTMLIFrameElement || field instanceof HTMLFrameElement ? field : null;
  if (input.typing && frameElement && !frameElement.contentDocument)
    return {
      found: false,
      reason: `${label} is an embedded frame. Take a new snapshot and type with the ref of the field inside it.`,
    };
  if (input.strict && !frameElement && !field.matches(":read-write, select") && !opaque(field))
    return {
      found: false,
      reason: `${label} does not take text. Take a new snapshot and type into the text field itself.`,
    };
  const tokens = (field.getAttribute("autocomplete") ?? "").split(/\s+/);
  const link = element.closest("a[href]");
  let x = 0;
  let y = 0;
  if ("x" in target) {
    x = target.x;
    y = target.y;
  } else {
    element.scrollIntoView({ block: "center", inline: "center" });
    const box = element.getBoundingClientRect();
    x = box.left + box.width / 2;
    y = box.top + box.height / 2;
  }
  if (input.focus && field instanceof HTMLElement) {
    field.focus();
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.select();
    else if (field.isContentEditable) {
      const range = document.createRange();
      range.selectNodeContents(field);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }
  let receiver = "unchecked";
  if (input.focus && input.typing && (frameElement || field.matches(":read-write"))) {
    let active = frameElement ? (frameElement.contentDocument?.activeElement ?? null) : document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    const sensitive =
      active?.matches("input[type=password]") ||
      (active?.getAttribute("autocomplete") ?? "").split(/\s+/).some((token) => token.startsWith("cc-"));
    const writable = active?.matches(":read-write") === true && !sensitive;
    const holds =
      !frameElement &&
      active !== null &&
      (active === field || field.contains(active) || (active.matches(":read-write") && active.contains(field)));
    receiver = holds ? "field" : !writable ? "none" : frameElement ? "frame" : "other";
    globalThis.openbotTyping = undefined;
    if (active && receiver !== "none" && !sensitive) {
      let host = active;
      while (host.parentElement?.matches(":read-write")) host = host.parentElement;
      const before =
        active.matches("input, textarea") && "value" in active ? String(active.value) : (host.textContent ?? "");
      globalThis.openbotTyping = { node: new WeakRef(active), before };
    }
  }
  return {
    found: true,
    receiver,
    x: Math.round(x),
    y: Math.round(y),
    label,
    href: link instanceof HTMLAnchorElement ? link.href : "",
    download: link instanceof HTMLAnchorElement && link.hasAttribute("download"),
    password: field instanceof HTMLInputElement && field.type === "password",
    payment: [element, field].some(opaque) || tokens.some((token) => token.startsWith("cc-")),
  };
}
