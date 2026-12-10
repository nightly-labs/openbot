import {
  X_PAGE_RULES_DEFAULT,
  X_PAYLOAD_LIMITS,
  type XPagePart,
  type XPageRules,
  type XPost,
  type XReplyPayload,
} from "@openbot/contracts/browser-extension-x";
import { decodeXRules, decodeXStatus, X_MESSAGE, type XRequest, type XStatus } from "./x-messages";

const STATE = "data-openbot-x-reply";
const OWNER = "data-openbot-x-reply-owner";
const PRESENCE_EVENT = "openbot-x-reply-copy";
const READY_MS = 30_000;
const NOT_READY_MS = 5_000;
const BUTTON_DEPTH = 40;

let remote: XPageRules | null = null;
let status: XStatus = { ready: false, labels: null, reason: "not-asked", hint: "" };
let retry: number | undefined;
let logged = "";
let statusAt = 0;
let asking = false;
let scheduled = false;
const composers = new WeakMap<HTMLElement, Element>();
const owned = new Set<HTMLElement>();
const listening = new AbortController();
const observer = new MutationObserver(schedule);
const copyId = Math.random().toString(36).slice(2);
const mine = (button: HTMLElement) => owned.has(button) && button.getAttribute(OWNER) === copyId;

function selectors(part: XPagePart): string[] {
  return [...new Set([...(remote?.selectors[part] ?? []), ...X_PAGE_RULES_DEFAULT.selectors[part]])];
}

function queryAll(scope: ParentNode, part: XPagePart): Element[] {
  for (const selector of selectors(part)) {
    try {
      const found = [...scope.querySelectorAll(selector)];
      if (found.length) return found;
    } catch {}
  }
  return [];
}

const query = (scope: ParentNode, part: XPagePart): Element | null => queryAll(scope, part)[0] ?? null;

function closest(element: Element, part: XPagePart): Element | null {
  for (const selector of selectors(part)) {
    try {
      const found = element.closest(selector);
      if (found) return found;
    } catch {}
  }
  return null;
}

function mentions(text: string): boolean {
  const handle = remote?.mention ?? X_PAGE_RULES_DEFAULT.mention;
  return new RegExp(`(^|[^\\w@])@${handle}(?!\\w)`, "iu").test(text);
}

function withoutMention(text: string): string {
  const handle = remote?.mention ?? X_PAGE_RULES_DEFAULT.mention;
  return text
    .replace(new RegExp(`(^|[^\\w@])@${handle}(?!\\w)`, "giu"), "$1")
    .replace(/[ \t]{2,}/gu, " ")
    .trim();
}

function composerText(composer: Element): string {
  if (composer instanceof HTMLTextAreaElement) return composer.value;
  return composer instanceof HTMLElement ? composer.innerText : (composer.textContent ?? "");
}

const X_EPOCH_MS = 1_288_834_974_657;
const statusId = (href: string) => href.match(/\/status\/(\d{15,20})/u)?.[1] ?? "";
const permalink = (href: string) => href.match(/^.*?\/status\/\d+/u)?.[0] ?? href;
const timeOfStatus = (id: string) => (id ? new Date(Number(BigInt(id) >> 22n) + X_EPOCH_MS).toISOString() : "");

function replyButtonFor(composer: Element): HTMLElement | null {
  let node = composer.parentElement;
  for (let depth = 0; node && depth < BUTTON_DEPTH; depth += 1, node = node.parentElement) {
    const button = query(node, "replyButton");
    if (button instanceof HTMLElement) return button;
  }
  return null;
}

async function ask<T>(message: XRequest, decode: (value: unknown) => T): Promise<T | null> {
  try {
    return decode(await chrome.runtime.sendMessage(message));
  } catch {
    return null;
  }
}

function note(text: string) {
  if (__OPENBOT_X_NOTES__) console.info(`[OpenBot] ${text}`);
}

function explain(reason: string) {
  if (reason === logged) return;
  logged = reason;
  note(reason ? `The reply button stays as X made it: ${reason}` : "The reply button has the OpenBot look.");
}

function refreshStatus() {
  if (asking || Date.now() - statusAt < (status.ready ? READY_MS : NOT_READY_MS)) return;
  asking = true;
  void ask({ kind: X_MESSAGE, action: "status" }, decodeXStatus).then((value) => {
    status = value ?? { ready: false, labels: null, reason: "extension-unavailable", hint: "" };
    note(`The server check answered: ${status.ready ? "ready" : status.reason}`);
    statusAt = Date.now();
    asking = false;
    window.clearTimeout(retry);
    retry = window.setTimeout(schedule, (status.ready ? READY_MS : NOT_READY_MS) + 50);
    schedule();
  });
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    scan();
  });
}

const extensionGone = () => !chrome.runtime?.id;

function stop() {
  if (listening.signal.aborted) return;
  listening.abort();
  observer.disconnect();
  window.clearTimeout(retry);
  for (const button of owned) if (mine(button)) reset(button);
  owned.clear();
  note("The extension was updated or turned off; this copy of the script stops.");
}

function show(button: HTMLElement, state: "armed" | "blocked", title: string) {
  owned.add(button);
  if (button.getAttribute(OWNER) !== copyId) button.setAttribute(OWNER, copyId);
  if (button.getAttribute(STATE) !== state) button.setAttribute(STATE, state);
  if (button.title !== title) button.title = title;
}

function scan() {
  if (extensionGone()) return stop();
  const shown = new Set<HTMLElement>();
  for (const composer of queryAll(document, "composer")) {
    if (!mentions(composerText(composer))) continue;
    refreshStatus();
    const button = replyButtonFor(composer);
    if (!button) {
      explain("the reply button selectors found nothing near the text box");
      continue;
    }
    if (!status.ready || !status.labels) {
      explain(status.reason);
      if (!status.hint) {
        if (mine(button) && button.getAttribute(STATE) === "blocked") shown.add(button);
        continue;
      }
      shown.add(button);
      show(button, "blocked", status.hint);
      continue;
    }
    explain("");
    shown.add(button);
    composers.set(button, composer);
    show(button, "armed", status.labels.armed);
  }
  for (const button of owned) {
    if (shown.has(button)) continue;
    if (button.getAttribute(STATE) === "armed") leave(button);
    else if (button.getAttribute(STATE) === "blocked") reset(button);
  }
}

const LEAVE_MS = 220;

function leave(button: HTMLElement) {
  button.setAttribute(STATE, "leaving");
  button.removeAttribute("title");
  const done = () => {
    if (button.getAttribute(STATE) === "leaving") reset(button);
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) done();
  else window.setTimeout(done, LEAVE_MS);
}

function reset(button: HTMLElement) {
  owned.delete(button);
  button.removeAttribute(STATE);
  button.removeAttribute(OWNER);
  button.removeAttribute("title");
}

const clip = (text: string, limit: number) => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text);
const webAddress = (value: string) => /^https?:\/\//u.test(value);

function readPost(element: Element): XPost {
  const author = query(element, "postAuthor");
  const authorText = author instanceof HTMLElement ? author.innerText : (author?.textContent ?? "");
  const handle = authorText.match(/@[A-Za-z0-9_]{1,15}/u)?.[0] ?? "";
  const firstLine = (authorText.split("\n")[0] ?? "").replace(handle, "").trim();
  const link = query(element, "postLink");
  const href = link instanceof HTMLAnchorElement ? permalink(link.href) : "";
  const text = query(element, "postText");
  const article = query(element, "article");
  const time = query(element, "postTime")?.getAttribute("datetime") || timeOfStatus(statusId(href));
  return {
    authorName: clip(firstLine, X_PAYLOAD_LIMITS.name),
    handle: clip(handle, X_PAYLOAD_LIMITS.name),
    time: clip(time, X_PAYLOAD_LIMITS.name),
    url: href.length <= X_PAYLOAD_LIMITS.url && webAddress(href) ? href : "",
    text: clip(text instanceof HTMLElement ? text.innerText : "", X_PAYLOAD_LIMITS.text),
    article: clip(article instanceof HTMLElement ? article.innerText : "", X_PAYLOAD_LIMITS.text),
    media: queryAll(element, "media")
      .map((image) => (image instanceof HTMLImageElement ? image.src : ""))
      .filter((source) => source.length <= X_PAYLOAD_LIMITS.url && webAddress(source))
      .slice(0, X_PAYLOAD_LIMITS.media),
  };
}

const before = (element: Element, other: Element) =>
  Boolean(element.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);

function readPayload(composer: Element): XReplyPayload | null {
  const dialog = closest(composer, "dialog");
  const found = queryAll(dialog ?? document, "post");
  const posts = found.filter((post) => !found.some((other) => other !== post && other.contains(post)));
  const focal = dialog ? null : query(document, "focalPost");
  let replyTo = focal ? posts.indexOf(focal) : -1;
  if (replyTo < 0) replyTo = posts.findLastIndex((post) => before(post, composer));
  const target = posts[replyTo];
  if (!target) return null;
  const read = posts.map(readPost);
  const answered = read[replyTo];
  const replyToId = new URLSearchParams(location.search).get("in_reply_to") ?? "";
  if (answered && !answered.url && /^\d{15,20}$/u.test(replyToId)) {
    answered.url = `${location.origin}/i/web/status/${replyToId}`;
    answered.time ||= timeOfStatus(replyToId);
  }
  const author = read[replyTo]?.handle;
  let end = replyTo + 1;
  if (!dialog && author) while (end < read.length && read[end]?.handle === author) end += 1;
  const half = Math.floor(X_PAYLOAD_LIMITS.posts / 2);
  const start = Math.max(0, replyTo - half);
  const kept = read.slice(start, Math.min(end, replyTo + half + 1));
  const message = composerText(composer);
  return {
    message: clip(withoutMention(message), X_PAYLOAD_LIMITS.message),
    pageUrl: location.href.length <= X_PAYLOAD_LIMITS.url ? location.href : location.origin,
    posts: kept,
    replyTo: replyTo - start,
  };
}

const REPEAT_MS = 5 * 60 * 1_000;
let lastSend = { key: "", at: 0 };

function repeated(payload: XReplyPayload): boolean {
  const key = JSON.stringify([payload.message, payload.pageUrl, payload.posts[payload.replyTo] ?? null]);
  const now = Date.now();
  const same = key === lastSend.key && now - lastSend.at < REPEAT_MS;
  lastSend = { key, at: now };
  return same;
}

function sendFrom(button: HTMLElement) {
  const composer = composers.get(button);
  const payload = composer ? readPayload(composer) : null;
  reset(button);
  if (!payload) note("The post that the reply answers was not found; X posts the reply alone.");
  else if (repeated(payload)) note("The X agent already has this request for this post.");
  else void ask({ kind: X_MESSAGE, action: "send", payload }, () => null);
}

function armedButtonFrom(target: EventTarget | null): HTMLElement | null {
  const button = target instanceof Element ? target.closest(`[${STATE}="armed"]`) : null;
  return button instanceof HTMLElement && mine(button) ? button : null;
}

function onClick(event: MouseEvent) {
  if (extensionGone()) return stop();
  const button = armedButtonFrom(event.target);
  if (button) sendFrom(button);
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || !(event.target instanceof Element)) return;
  if (extensionGone()) return stop();
  for (const button of owned) {
    if (button.getAttribute(STATE) !== "armed" || !composers.get(button)?.contains(event.target)) continue;
    sendFrom(button);
    return;
  }
}

function answerPresence(event: Event) {
  if (!extensionGone()) event.preventDefault();
}

const anotherCopyRuns = () => !document.dispatchEvent(new Event(PRESENCE_EVENT, { cancelable: true }));

function start() {
  note("The script runs on this page.");
  const options = { capture: true, signal: listening.signal };
  document.addEventListener(PRESENCE_EVENT, answerPresence, options);
  document.addEventListener("click", onClick, options);
  document.addEventListener("keydown", onKeyDown, options);
  document.addEventListener("input", schedule, options);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  schedule();
  void ask({ kind: X_MESSAGE, action: "rules" }, decodeXRules).then((value) => {
    remote = value;
    note(value ? "It uses the served selectors." : "It uses the built-in selectors.");
    schedule();
  });
}

if (anotherCopyRuns()) note("Another copy of the script runs on this page, so this copy does not start.");
else start();
