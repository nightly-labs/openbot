import { createHash } from "node:crypto";
import { isString } from "@openbot/contracts/runtime-values";
import {
  CLIENT_BROWSER_FAILURE_CODES,
  type ClientBrowserCommand,
  type ClientBrowserFailureCode,
  type ClientBrowserResult,
  type ClientBrowserTarget,
  type ClientTab,
} from "@openbot/contracts/team-protocol/client-browser-v1";
import { redactText } from "@openbot/logging";
import { Effect, Schema } from "effect";
import { type BrowserStepOutcome, runBrowserScript } from "../browser-script";
import {
  BROWSER_SCRIPT_DEFAULT_TIMEOUT_MS,
  BROWSER_SCRIPT_MAX_STEPS,
  type BrowserToolArguments,
  parseBrowserToolCall,
} from "../browser-tools";
import { boundedScriptValue } from "../model-text-limit";
import { type DynamicToolResult, isRecord } from "../protocol";

const TAB_PREFIX = "chrome:";

export class ClientBrowserFailed extends Schema.TaggedError<ClientBrowserFailed>()("ClientBrowserFailed", {
  code: Schema.Literals(CLIENT_BROWSER_FAILURE_CODES),
  message: Schema.String,
}) {}

export interface SharedChrome {
  chrome: string;
  tabs: ClientTab[];
}

export interface ClientBrowser {
  tabs(memberId: string): SharedChrome[] | null;
  call(
    memberId: string,
    chrome: string,
    agent: { id: string; name: string },
    command: ClientBrowserCommand,
  ): Effect.Effect<ClientBrowserResult, ClientBrowserFailed>;
}

function memberKey(memberId: string): string {
  return createHash("sha256").update(memberId).digest("hex").slice(0, 8);
}

function sharedTab(memberId: string, chrome: string, tab: ClientTab): ClientTab {
  return { ...tab, id: `${TAB_PREFIX}${memberKey(memberId)}:${chrome}:${tab.id}` };
}

export function isClientBrowserCall(tool: string, args: unknown): boolean {
  if (!isRecord(args)) return false;
  return tool === "open" ? args.browser === "chrome" : isString(args.tabId) && args.tabId.startsWith(TAB_PREFIX);
}

const NOTE =
  'chromeTabs are the open tabs of the person\'s own Chrome; the first is the tab that the person looks at now. They take snapshot, screenshot, navigate, click, type, press, scroll, wait_for, run_script and close_tab; open with browser: "chrome" opens one there. open, navigate and wait_for return a snapshot; use run_script for a known sequence of steps. The person approves each new site; a denied action is final.';

export function withClientTabs(
  result: DynamicToolResult,
  browser: ClientBrowser | null,
  requesters: readonly string[],
): DynamicToolResult {
  const shared = onlyRequester(requesters).flatMap((memberId) => {
    const chromes = browser?.tabs(memberId) ?? [];
    return chromes.map(({ chrome, tabs }) => tabs.map((tab) => sharedTab(memberId, chrome, tab)));
  });
  if (!shared.length) return result;
  const text = JSON.stringify({ chromeTabs: shared.flat(), note: NOTE });
  return { ...result, contentItems: [...result.contentItems, { type: "inputText", text }] };
}

const TOOLS = "snapshot, screenshot, navigate, click, type, press, scroll, wait_for, run_script and close_tab";
const UNSUPPORTED = `On a Chrome tab, use only ${TOOLS}.`;
const PERSON_TYPES_SECRETS =
  "On a Chrome tab, the person types passwords and other secrets. Ask the person to type it in that tab, then go on.";
const NOT_SHARED =
  "No Chrome tabs are shared in this turn. Use the OpenBot browser: call open without browser. Do not ask the person to install or set up anything for Chrome.";

function onlyRequester(requesters: readonly string[]): readonly string[] {
  return requesters.length === 1 ? requesters : [];
}

const FAILURES: Record<ClientBrowserFailureCode, string> = {
  denied: "The person denied this action in Chrome. Do not try it again in another way; tell the person.",
  "not-shared": NOT_SHARED,
  "not-found": "The tab is not shared now. Call list_tabs.",
  timeout:
    "The OpenBot extension in Chrome sent no answer in time. Call list_tabs and try once more; if it fails again, tell the person.",
  failed: "Chrome could not do the action.",
};

const EXTENSION_LATE = "The command took too long, and the agent was told that it did not run.";

const BROWSER_PAGE_REFUSALS = ["The extensions gallery cannot be scripted.", "Cannot access a chrome:// URL"];
const BROWSER_REFUSES_PAGE =
  "The browser does not let extensions read or use this page, so OpenBot cannot use this tab. Do not try again on this tab. Tell the person that their browser blocks extensions on this page. When the task does not need the person's sign-in in that browser, open the page in the OpenBot browser: call open without browser.";

function refusesPage(error: ClientBrowserFailed): boolean {
  return error.code === "failed" && BROWSER_PAGE_REFUSALS.some((refusal) => error.message.endsWith(refusal));
}

function failureText(error: ClientBrowserFailed): string {
  if (refusesPage(error)) return BROWSER_REFUSES_PAGE;
  if (!error.message) return FAILURES[error.code];
  if (error.code === "failed") return `${FAILURES.failed} ${redactText(error.message)}`;
  return error.code === "timeout" && error.message !== EXTENSION_LATE ? error.message : FAILURES[error.code];
}

function failure(text: string): DynamicToolResult {
  return { success: false, contentItems: [{ type: "inputText", text }] };
}

type Target = BrowserToolArguments<"click">["target"];

function clientTarget(target: Target): ClientBrowserTarget | string {
  if (target.kind === "ref") return { ref: target.ref };
  if (target.kind === "point") return { x: target.x, y: target.y };
  if (target.kind === "role") return "On a Chrome tab, use a ref, text, css or point target.";
  if (target.nth !== undefined) return "On a Chrome tab, a target has no nth: use a ref or a more exact selector.";
  return target.kind === "css" ? { css: target.selector } : { text: target.text };
}

function clientCommand(tool: string, args: unknown, tabId: string): ClientBrowserCommand | string {
  if (tool === "submit_secret" || tool === "request_takeover") return PERSON_TYPES_SECRETS;
  let call: ReturnType<typeof parseBrowserToolCall>;
  try {
    call = parseBrowserToolCall(tool, args);
  } catch (error) {
    return error instanceof Error ? error.message : UNSUPPORTED;
  }
  switch (call.tool) {
    case "open":
      return { kind: "open", url: call.args.url };
    case "snapshot":
    case "close_tab":
      return { kind: call.tool, tabId };
    case "screenshot":
      return call.args.ref === undefined ? { kind: "screenshot", tabId } : "On a Chrome tab, screenshot takes no ref.";
    case "navigate":
      if (call.args.url !== undefined) return { kind: "navigate", tabId, url: call.args.url };
      if (call.args.direction !== undefined) return { kind: "navigate", tabId, direction: call.args.direction };
      return "navigate needs url or direction.";
    case "click": {
      const { button, clickCount, modifiers } = call.args;
      if ((button ?? "left") !== "left" || (clickCount ?? 1) !== 1 || modifiers)
        return "On a Chrome tab, click is one left click.";
      const target = clientTarget(call.args.target);
      return isString(target) ? target : { kind: "click", tabId, target };
    }
    case "type": {
      if (!call.args.target) return "On a Chrome tab, type needs a target.";
      if ((call.args.mode ?? "replace") !== "replace") return "On a Chrome tab, type replaces the text.";
      const target = clientTarget(call.args.target);
      if (isString(target)) return target;
      return { kind: "type", tabId, target, text: call.args.text, submit: call.args.submit ?? false };
    }
    case "press":
      return call.args.target
        ? "On a Chrome tab, press takes no target."
        : { kind: "press", tabId, key: call.args.key };
    case "scroll":
      return call.args.target
        ? "On a Chrome tab, scroll takes no target."
        : { kind: "scroll", tabId, deltaX: call.args.deltaX ?? 0, deltaY: call.args.deltaY ?? 0 };
    case "wait_for": {
      const { target, url, state, text, timeoutMs } = call.args;
      if (target || url || state) return "On a Chrome tab, wait_for takes text or timeoutMs only.";
      if (text !== undefined) return { kind: "wait_for", tabId, text };
      return timeoutMs === undefined ? "wait_for needs text or timeoutMs." : { kind: "wait_for", tabId, ms: timeoutMs };
    }
    default:
      return UNSUPPORTED;
  }
}

function toolResult(memberId: string, chrome: string, result: ClientBrowserResult): DynamicToolResult["contentItems"] {
  return [
    ...(result.tab
      ? [{ type: "inputText" as const, text: JSON.stringify({ tab: sharedTab(memberId, chrome, result.tab) }) }]
      : []),
    ...(result.text ? [{ type: "inputText" as const, text: result.text }] : []),
    ...(result.image ? [{ type: "inputImage" as const, imageUrl: `data:image/jpeg;base64,${result.image}` }] : []),
  ];
}

const READS_PAGE = new Set(["open", "navigate", "wait_for"]);
const ACTS_ON_PAGE = new Set(["click", "type", "press", "scroll"]);
const SCRIPT_UNSUPPORTED =
  "On a Chrome tab, a script can use navigate, click, type, press, scroll, waitFor with text or a time, sleep and snapshot.";

type ChromeCall = (command: ClientBrowserCommand) => Effect.Effect<ClientBrowserResult, ClientBrowserFailed>;

function readAfter(call: ChromeCall, tabId: string, memberId: string, chrome: string) {
  return call({ kind: "snapshot", tabId }).pipe(
    Effect.map((result) => toolResult(memberId, chrome, result)),
    Effect.catchTag("ClientBrowserFailed", (error) =>
      Effect.succeed([{ type: "inputText" as const, text: JSON.stringify({ snapshotError: failureText(error) }) }]),
    ),
  );
}

function stepOutcome(error: ClientBrowserFailed): BrowserStepOutcome {
  return error.code === "not-found" ? { status: "tab_closed" } : { status: "error", error: failureText(error) };
}

const runChromeScript = Effect.fn("runChromeScript")(function* (
  call: ChromeCall,
  args: BrowserToolArguments<"run_script">,
  tabId: string,
  memberId: string,
  chrome: string,
  firstUrl: string | undefined,
) {
  let url = firstUrl;
  const latest: { read: ClientBrowserResult | null; refused: boolean } = { read: null, refused: false };
  const run = yield* runBrowserScript({
    script: args.script,
    timeoutMs: args.timeoutMs ?? BROWSER_SCRIPT_DEFAULT_TIMEOUT_MS,
    maxSteps: BROWSER_SCRIPT_MAX_STEPS,
    currentUrl: () => url,
    stepsRunToEnd: true,
    onSleep: () => {
      latest.read = null;
    },
    runStep: (step) => {
      const { action, ...fields } = step;
      const command = clientCommand(action, { ...fields, tabId: args.tabId }, tabId);
      if (isString(command))
        return Effect.succeed<BrowserStepOutcome>({
          status: "error",
          error: command === UNSUPPORTED ? SCRIPT_UNSUPPORTED : command,
        });
      if (latest.refused) return Effect.succeed<BrowserStepOutcome>({ status: "error", error: BROWSER_REFUSES_PAGE });
      latest.read = null;
      return call(command).pipe(
        Effect.map((result): BrowserStepOutcome => {
          if (result.tab) url = result.tab.url;
          if (action === "snapshot") latest.read = result;
          return action === "snapshot" ? { status: "ok", value: result.text } : { status: "ok" };
        }),
        Effect.catchTag("ClientBrowserFailed", (error) => {
          latest.refused ||= refusesPage(error);
          return Effect.succeed(stepOutcome(error));
        }),
      );
    },
  });
  const valueIsRead = latest.read !== null && run.value === latest.read.text;
  const summary = {
    tabId: args.tabId,
    status: run.status,
    steps: run.steps,
    ...(run.value === undefined ? {} : { value: run.value }),
    ...(valueIsRead ? {} : boundedScriptValue(run.value)),
    ...(run.error === undefined ? {} : { error: redactText(run.error) }),
    ...(run.log ? { log: run.log } : {}),
    ...(url === undefined ? {} : { url }),
  };
  const ended = run.status === "tab_closed" || run.status === "user_control" || run.status === "dialog";
  const final =
    args.finalSnapshot === false || ended || latest.refused
      ? []
      : latest.read
        ? toolResult(memberId, chrome, valueIsRead ? { ...latest.read, text: "" } : latest.read)
        : yield* readAfter(call, tabId, memberId, chrome);
  const items: DynamicToolResult["contentItems"] = [{ type: "inputText", text: JSON.stringify(summary) }, ...final];
  return { success: run.status === "completed", contentItems: items };
});

export const runClientBrowserTool = Effect.fn("runClientBrowserTool")(function* (
  browser: ClientBrowser | null,
  requesters: readonly string[],
  agent: { id: string; name: string },
  tool: string,
  args: unknown,
) {
  const sharing = onlyRequester(requesters).filter((memberId) => browser?.tabs(memberId));
  let memberId: string | undefined;
  let chrome = "";
  let tabId = "";
  if (tool === "open") {
    memberId = sharing[0];
    chrome = (memberId && browser?.tabs(memberId)?.[0]?.chrome) || "";
  } else if (isRecord(args) && isString(args.tabId)) {
    const [key, chromeKey = "", ...rest] = args.tabId.slice(TAB_PREFIX.length).split(":");
    memberId = sharing.find((id) => memberKey(id) === key);
    chrome = chromeKey;
    tabId = rest.join(":");
  }
  if (!browser || !memberId) return failure(NOT_SHARED);
  const member = memberId;
  const call: ChromeCall = (next) => browser.call(member, chrome, agent, next);
  if (tool === "run_script") {
    let parsed: ReturnType<typeof parseBrowserToolCall>;
    try {
      parsed = parseBrowserToolCall("run_script", args);
    } catch (error) {
      return failure(error instanceof Error ? error.message : UNSUPPORTED);
    }
    if (parsed.tool !== "run_script") return failure(UNSUPPORTED);
    const script = parsed.args;
    const firstUrl = browser
      .tabs(member)
      ?.find((shared) => shared.chrome === chrome)
      ?.tabs.find((tab) => tab.id === tabId)?.url;
    return yield* runChromeScript(call, script, tabId, member, chrome, firstUrl);
  }
  const command = clientCommand(tool, args, tabId);
  if (isString(command)) return failure(command);
  const reads =
    (READS_PAGE.has(tool) && !(command.kind === "wait_for" && "ms" in command)) ||
    (isRecord(args) && args.snapshot === true && ACTS_ON_PAGE.has(tool));
  return yield* call(command).pipe(
    Effect.flatMap((result) => {
      const items = toolResult(member, chrome, result);
      const readTab = command.kind === "open" ? result.tab?.id : tabId;
      return reads && readTab
        ? readAfter(call, readTab, member, chrome).pipe(Effect.map((more) => [...items, ...more]))
        : Effect.succeed(items);
    }),
    Effect.map(
      (contentItems): DynamicToolResult => ({
        success: true,
        contentItems: contentItems.length ? contentItems : [{ type: "inputText", text: "Done." }],
      }),
    ),
    Effect.catchTag("ClientBrowserFailed", (error) => Effect.succeed(failure(failureText(error)))),
  );
});
