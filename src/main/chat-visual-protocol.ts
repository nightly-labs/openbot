import {
  CHAT_VISUAL_FRAME_SANDBOX,
  CHAT_VISUAL_NO_DNS_PREFETCH,
  CHAT_VISUAL_PAGE_LIMIT,
  CHAT_VISUAL_STATIC_APPEARANCE_PARAMETER,
  CHAT_VISUAL_STATIC_PARAMETER,
  type ChatVisualDocumentOptions,
  chatVisualAppTheme,
  chatVisualDocument,
  withoutResourceHints,
} from "@openbot/contracts/chat-visual";
import { isTrustedRendererUrl } from "./trusted-renderer";

const DOCUMENT_MIME_TYPES = new Set(["text/html", "application/xhtml+xml", "image/svg+xml"]);

function baseMimeType(mimeType: string): string {
  return (mimeType.split(";", 1)[0] ?? "").trim().toLowerCase();
}

export const STATIC_PREVIEW_POLICY = [
  "default-src 'none'",
  "style-src 'unsafe-inline' openbot-visual:",
  "img-src data: blob: openbot-visual:",
  "font-src data: openbot-visual:",
  "media-src data: blob: openbot-visual:",
  "form-action 'none'",
].join("; ");

const STATIC_PAGE_POLICY = `sandbox; ${STATIC_PREVIEW_POLICY}`;

export function staticChatVisualOptions(url: URL): ChatVisualDocumentOptions | null {
  if (url.searchParams.get(CHAT_VISUAL_STATIC_PARAMETER) !== "1") return null;
  const appearance = url.searchParams.get(CHAT_VISUAL_STATIC_APPEARANCE_PARAMETER);
  return appearance === "light" || appearance === "dark" ? { theme: chatVisualAppTheme(appearance), appearance } : {};
}

export function chatVisualResponse(
  bytes: Uint8Array,
  options: ChatVisualDocumentOptions = {},
  staticOptions: ChatVisualDocumentOptions | null = null,
  staticPolicy = STATIC_PAGE_POLICY,
): Response {
  if (bytes.byteLength > CHAT_VISUAL_PAGE_LIMIT) return new Response("Not found", { status: 404 });
  const staticPage = staticOptions !== null;
  const html = new TextDecoder().decode(bytes);
  const document = staticPage
    ? chatVisualDocument(withoutResourceHints(html), {
        ...options,
        ...staticOptions,
        head: `${CHAT_VISUAL_NO_DNS_PREFETCH}${options.head ?? ""}`,
        bootstrap: false,
      })
    : chatVisualDocument(html, options);
  return new Response(document, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": staticPage ? staticPolicy : `sandbox ${CHAT_VISUAL_FRAME_SANDBOX}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const UNAVAILABLE_PAGE_STYLE = [
  "<style>",
  "body{display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:100vh;padding:24px;text-align:center}",
  "main{display:grid;justify-items:center;gap:6px;max-width:400px}",
  ".badge{display:grid;place-items:center;width:32px;height:32px;margin-bottom:4px;border-radius:999px;background:var(--card);color:var(--muted-foreground)}",
  "h1{margin:0;font-size:14px;font-weight:600}",
  "p{margin:0;color:var(--muted-foreground);font-size:13px}",
  "</style>",
].join("");

const UNAVAILABLE_PAGE_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';

const UNTHEMED_UNAVAILABLE_PAGE: ChatVisualDocumentOptions = { theme: { "--foreground": "GrayText" } };

export interface ChatVisualUnavailableText {
  title: string;
  reason: string;
  step: string;
}

function htmlText(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function chatVisualUnavailableResponse(url: URL, text: ChatVisualUnavailableText): Response {
  const body = [
    `<main><span class="badge">${UNAVAILABLE_PAGE_ICON}</span>`,
    `<h1>${htmlText(text.title)}</h1>`,
    `<p>${htmlText(text.reason)}</p>`,
    `<p>${htmlText(text.step)}</p></main>`,
  ].join("");
  const document = chatVisualDocument(body, {
    ...(staticChatVisualOptions(url) ?? UNTHEMED_UNAVAILABLE_PAGE),
    head: `${CHAT_VISUAL_NO_DNS_PREFETCH}${UNAVAILABLE_PAGE_STYLE}`,
    bootstrap: false,
  });
  return new Response(document, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": STATIC_PAGE_POLICY,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function attachmentCorsHeaders(
  origin: string | null,
  developmentUrl = process.env.ELECTRON_RENDERER_URL,
): Record<string, string> {
  if (origin && isTrustedRendererUrl(origin, developmentUrl)) {
    return { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
  }
  return { Vary: "Origin" };
}

export function attachmentDocumentHeaders(mimeType: string): Record<string, string> {
  return DOCUMENT_MIME_TYPES.has(baseMimeType(mimeType)) ? { "Content-Security-Policy": "sandbox" } : {};
}
