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
import { type BrowserToolArguments, parseBrowserToolCall } from "../browser-tools";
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
  'chromeTabs are the open tabs of the person\'s own Chrome; the first is the tab that the person looks at now. They take snapshot, screenshot, navigate, click, type, press, scroll, wait_for and close_tab; open with browser: "chrome" opens one there. The person approves each new site; a denied action is final.';

export function withClientTabs(
  result: DynamicToolResult,
  browser: ClientBrowser | null,
  requesters: readonly string[],
): DynamicToolResult {
  const shared = onlyRequester(requesters).flatMap((memberId) => {
    const chromes = browser?.tabs(memberId) ?? [];
    return chromes.map(({ chrome, tabs }) => tabs.map((tab) => sharedTab(memberId, chrome, tab)));
  });
  const note = shared.length ? NOTE : requesters.length ? notSharedText(browser, requesters) : null;
  if (!note) return result;
  const text = JSON.stringify({ chromeTabs: shared.flat(), note });
  return { ...result, contentItems: [...result.contentItems, { type: "inputText", text }] };
}

const TOOLS = "snapshot, screenshot, navigate, click, type, press, scroll, wait_for and close_tab";
const UNSUPPORTED = `On a Chrome tab, use only ${TOOLS}.`;
const PERSON_TYPES_SECRETS =
  "On a Chrome tab, the person types passwords and other secrets. Ask the person to type it in that tab, then go on.";
const NOT_SHARED =
  "No Chrome tabs are shared in this turn. Use the OpenBot browser: call open without browser. Do not ask the person to install or set up anything for Chrome.";
const SHARING_STOPPED =
  'The person sent this message from their own Chrome, but its tabs are not shared now: "Share browser tabs" is off in the OpenBot extension, or the extension lost its connection to OpenBot. Do not try Chrome again in this turn, and do not move the work to the OpenBot browser without asking. Tell the person to open the OpenBot side panel in Chrome, check that "Share browser tabs" is on in its settings, and send the message again.';
const MANY_REQUESTERS =
  "Chrome tabs are not available in this turn, because it answers messages from more than one person. Use the OpenBot browser: call open without browser. To use their own Chrome, a person sends the request alone from the OpenBot side panel in Chrome.";

function onlyRequester(requesters: readonly string[]): readonly string[] {
  return requesters.length === 1 ? requesters : [];
}

function notSharedText(browser: ClientBrowser | null, requesters: readonly string[]): string {
  const [requester] = onlyRequester(requesters);
  if (requester === undefined) return requesters.length ? MANY_REQUESTERS : NOT_SHARED;
  return browser?.tabs(requester) ? FAILURES["not-found"] : SHARING_STOPPED;
}

function stoppedText(browser: ClientBrowser, memberId: string, chrome: string): string {
  const otherChrome = browser.tabs(memberId)?.some((shared) => shared.chrome !== chrome);
  return otherChrome ? FAILURES["not-found"] : SHARING_STOPPED;
}

const FAILURES: Record<ClientBrowserFailureCode, string> = {
  denied: "The person denied this action in Chrome. Do not try it again in another way; tell the person.",
  "not-shared": SHARING_STOPPED,
  "not-found": "The tab is not shared now. Call list_tabs.",
  timeout:
    "The OpenBot extension in Chrome sent no answer in time. Call list_tabs and try once more; if it fails again, tell the person.",
  failed: "Chrome could not do the action.",
};

const EXTENSION_LATE = "The command took too long, and the agent was told that it did not run.";

function failureText(error: ClientBrowserFailed): string {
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
  if (!browser || !memberId) return failure(notSharedText(browser, requesters));
  const command = clientCommand(tool, args, tabId);
  if (isString(command)) return failure(command);
  const member = memberId;
  const run = (next: ClientBrowserCommand) =>
    browser.call(member, chrome, agent, next).pipe(
      Effect.map((result) => toolResult(member, chrome, result)),
      Effect.catchTag("ClientBrowserFailed", (error) =>
        Effect.fail(error.code === "not-shared" ? stoppedText(browser, member, chrome) : failureText(error)),
      ),
    );
  const followed =
    isRecord(args) && args.snapshot === true && ["click", "type", "press", "scroll"].includes(tool)
      ? run(command).pipe(
          Effect.flatMap((items) => run({ kind: "snapshot", tabId }).pipe(Effect.map((more) => [...items, ...more]))),
        )
      : run(command);
  return yield* followed.pipe(
    Effect.map(
      (contentItems): DynamicToolResult => ({
        success: true,
        contentItems: contentItems.length ? contentItems : [{ type: "inputText", text: "Done." }],
      }),
    ),
    Effect.catch((text) => Effect.succeed(failure(text))),
  );
});
