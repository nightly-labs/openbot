export const EMAIL_CID_ATTRIBUTE = "data-openbot-cid";
export const EMAIL_READER_INPUTS = ["pointerdown", "wheel", "touchstart", "keydown"] as const;

export interface EmailHtmlContent {
  html: string;
  remote: boolean;
}

const DROPPED_ELEMENTS = [
  "script",
  "noscript",
  "template",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "portal",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "link",
  "meta",
  "base",
  "title",
  "svg",
  "math",
  "video",
  "audio",
  "source",
  "track",
  "dialog",
].join(",");

const DROPPED_ATTRIBUTES = new Set([
  "srcdoc",
  "srcset",
  "ping",
  "action",
  "formaction",
  "target",
  "download",
  "xmlns:xlink",
  "xlink:href",
  "http-equiv",
  "autofocus",
  "tabindex",
  "contenteditable",
  "popover",
  "popovertarget",
]);

const REMOTE_URL = /^\s*(?:https?:)?\/\//iu;
const CSS_REMOTE_URL = /(?:url\(|@import)\s*['"]?\s*(?:https?:)?\/\//iu;
const SAFE_LINK = /^\s*(?:https?|mailto):/iu;
const DATA_PICTURE = /^\s*data:image\/(?:png|jpeg|gif|webp|bmp);base64,[A-Za-z0-9+/=\s]+$/iu;
const CID_URL = /^\s*cid:/iu;

export function emailContentIdKey(value: string): string {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  return decoded.trim().replace(/^<|>$/gu, "").trim().toLowerCase();
}

function remoteSource(value: string): string {
  const trimmed = value.trim();
  return trimmed.startsWith("//") ? `https:${trimmed}` : trimmed.replace(/^http:/iu, "https:");
}

function cleanPicture(element: Element, showRemote: boolean): boolean {
  const source = element.getAttribute("src") ?? "";
  element.removeAttribute("src");
  if (CID_URL.test(source)) {
    element.setAttribute(EMAIL_CID_ATTRIBUTE, emailContentIdKey(source.replace(CID_URL, "")));
    return false;
  }
  if (DATA_PICTURE.test(source)) {
    element.setAttribute("src", source.trim());
    return false;
  }
  if (!REMOTE_URL.test(source)) return false;
  if (showRemote) element.setAttribute("src", remoteSource(source));
  return true;
}

function cleanAttributes(element: Element, tag: string): boolean {
  let remote = false;
  for (const attribute of [...element.attributes]) {
    const name = attribute.name.toLowerCase();
    if (name.startsWith("on") || DROPPED_ATTRIBUTES.has(name)) element.removeAttribute(attribute.name);
    else if (name === "style" && CSS_REMOTE_URL.test(attribute.value)) remote = true;
    else if (name === "background" && REMOTE_URL.test(attribute.value)) remote = true;
    else if ((name === "href" || (name === "src" && tag !== "img")) && !SAFE_LINK.test(attribute.value))
      element.removeAttribute(attribute.name);
  }
  return remote;
}

export function cleanEmailHtml(source: string, showRemote: boolean): EmailHtmlContent {
  const parsed = new DOMParser().parseFromString(source, "text/html");
  for (const node of parsed.querySelectorAll(DROPPED_ELEMENTS)) node.remove();
  let remote = false;
  for (const element of parsed.querySelectorAll("*")) {
    const tag = element.tagName.toLowerCase();
    if (cleanAttributes(element, tag)) remote = true;
    if (tag === "img" && cleanPicture(element, showRemote)) remote = true;
    if (tag === "style" && CSS_REMOTE_URL.test(element.textContent ?? "")) remote = true;
  }
  const styles = [...parsed.head.querySelectorAll("style")].map((style) => style.outerHTML).join("");
  return { html: styles + parsed.body.innerHTML, remote };
}

const BASE_STYLE = [
  ":root{color-scheme:light only}",
  "html{overflow:auto hidden}",
  "body{display:flow-root;margin:0;padding:12px 16px;background:#ffffff;color:#1f2328;font:14px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;overflow-wrap:break-word}",
  ":root:root,:root:root>body{height:auto!important;min-height:0!important;max-height:none!important}",
  "img{max-width:100%;height:auto}",
  "a{cursor:pointer}",
].join("");

export function emailHtmlPolicy(showRemote: boolean): string {
  return [
    "default-src 'none'",
    `img-src data:${showRemote ? " https:" : ""}`,
    "style-src 'unsafe-inline'",
    "font-src data:",
    "form-action 'none'",
    "base-uri 'none'",
    ...(showRemote ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export function emailHtmlDocument(content: EmailHtmlContent, showRemote: boolean): string {
  return [
    "<!doctype html><html><head>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${emailHtmlPolicy(showRemote)}">`,
    '<meta name="referrer" content="no-referrer">',
    `<style>${BASE_STYLE}</style>`,
    "</head><body>",
    content.html,
    "</body></html>",
  ].join("");
}

export interface EmailMailtoLink {
  to: string[];
  subject: string;
}

export function emailMailtoLink(href: string): EmailMailtoLink | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "mailto:") return null;
  const addresses = (value: string) =>
    value
      .split(",")
      .map((address) => address.trim())
      .filter(Boolean);
  let path = url.pathname;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    path = url.pathname;
  }
  const fields = mailtoFields(url.search);
  return {
    to: [...addresses(path), ...addresses(fields.get("to") ?? "")],
    subject: fields.get("subject") ?? "",
  };
}

function decodedField(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function mailtoFields(search: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const pair of search.replace(/^\?/u, "").split("&")) {
    const split = pair.indexOf("=");
    if (split <= 0) continue;
    const name = decodedField(pair.slice(0, split)).toLowerCase();
    if (!fields.has(name)) fields.set(name, decodedField(pair.slice(split + 1)));
  }
  return fields;
}

export type EmailTextSegment = { kind: "text"; text: string } | { kind: "link"; text: string; url: string };

const TEXT_LINK = /\bhttps?:\/\/[^\s<>"]+/giu;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"]$/u;

function count(text: string, character: string): number {
  return text.split(character).length - 1;
}

function trimmedLink(match: string): string {
  let url = match;
  while (TRAILING_PUNCTUATION.test(url)) {
    if (url.endsWith(")") && count(url, "(") >= count(url, ")")) break;
    url = url.slice(0, -1);
  }
  return url;
}

export function emailTextSegments(text: string): EmailTextSegment[] {
  const segments: EmailTextSegment[] = [];
  let index = 0;
  for (const match of text.matchAll(TEXT_LINK)) {
    const url = trimmedLink(match[0]);
    const start = match.index;
    if (start > index) segments.push({ kind: "text", text: text.slice(index, start) });
    segments.push({ kind: "link", text: url, url });
    index = start + url.length;
  }
  if (index < text.length) segments.push({ kind: "text", text: text.slice(index) });
  return segments;
}
