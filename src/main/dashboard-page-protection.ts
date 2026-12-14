import { createCipheriv, createHash, pbkdf2, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import type { DashboardPageProtection } from "@openbot/contracts/ipc";
import { TRANSLATED_LOCALES } from "@openbot/i18n";
import { sourceText, sourceTranslateFor } from "@openbot/i18n/source";

const derive = promisify(pbkdf2);

const KEY_ITERATIONS = 600_000;
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const IV_BYTES = 12;

const SHELL_TEXT_KEYS = {
  title: "status.site.protectedTitle",
  prompt: "status.site.passwordPrompt",
  label: "status.site.passwordLabel",
  open: "status.site.open",
  wrong: "status.site.wrongPassword",
  unsupported: "status.site.unsupported",
  show: "status.site.showPassword",
  hide: "status.site.hidePassword",
  note: "status.site.encryptedNote",
} as const;

const RIGHT_TO_LEFT = ["ar", "he"];

const ICON =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const LOCK_ICON = `<svg ${ICON}><rect x="4.5" y="11" width="15" height="10" rx="2.5"/><path class="shackle" d="M8 11V7.5a4 4 0 0 1 8 0V11"/><circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none"/></svg>`;

const EYE_ICON = `<svg class="eye" ${ICON}><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/></svg>`;

const EYE_OFF_ICON = `<svg class="eye-off" ${ICON}><path d="M10.73 5.08a10.74 10.74 0 0 1 11.2 6.57 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-1.44 2.49"/><path d="M14.08 14.16a3 3 0 0 1-4.24-4.24"/><path d="M17.48 17.5a10.75 10.75 0 0 1-15.42-5.15 1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.45-5.14"/><path d="m2 2 20 20"/></svg>`;

const ALERT_ICON = `<svg ${ICON}><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5"/><path d="M12 16.2h.01"/></svg>`;

const SHIELD_ICON = `<svg ${ICON}><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`;

const SHELL_STYLE = `
:root {
  color-scheme: light dark;
  --canvas: #f5f5f6; --surface: #ffffff; --field: #f5f5f6; --ink: #141414; --muted: #6e6e73;
  --line: rgba(20, 20, 20, 0.08); --line-strong: rgba(20, 20, 20, 0.14);
  --accent: #007cf7; --accent-hover: #006ad4; --accent-soft: rgba(0, 124, 247, 0.1); --ring: rgba(0, 124, 247, 0.24);
  --ok: #138a4c; --ok-soft: rgba(19, 138, 76, 0.12);
  --bad: #c0141d; --bad-soft: rgba(232, 34, 45, 0.08); --bad-ring: rgba(232, 34, 45, 0.2);
  --glow: rgba(0, 124, 247, 0.09);
  --shadow: 0 1px 2px rgba(20, 20, 20, 0.04), 0 10px 30px -10px rgba(20, 20, 20, 0.1), 0 30px 70px -24px rgba(20, 20, 20, 0.14);
}
@media (prefers-color-scheme: dark) {
  :root {
    --canvas: #141414; --surface: #1f1f1f; --field: #171717; --ink: #f5f5f5; --muted: #a1a1a6;
    --line: rgba(255, 255, 255, 0.07); --line-strong: rgba(255, 255, 255, 0.13);
    --accent-hover: #1f8fff; --accent-soft: rgba(0, 124, 247, 0.16); --ring: rgba(0, 124, 247, 0.38);
    --ok: #3ccf7f; --ok-soft: rgba(60, 207, 127, 0.14);
    --bad: #ff7a80; --bad-soft: rgba(232, 34, 45, 0.14); --bad-ring: rgba(232, 34, 45, 0.32);
    --glow: rgba(0, 124, 247, 0.14);
    --shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 30px 70px -24px rgba(0, 0, 0, 0.7);
  }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body {
  margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 32px 16px;
  background: radial-gradient(56rem 28rem at 50% -8rem, var(--glow), transparent 70%), var(--canvas);
  color: var(--ink); font: 15px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
  -webkit-font-smoothing: antialiased;
}
main { width: min(384px, 100%); display: grid; gap: 18px; animation: rise 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both; transition: opacity 0.2s ease, transform 0.2s ease; }
.leaving main { opacity: 0; transform: scale(0.985); }
.card { display: grid; gap: 22px; padding: 32px 28px 28px; background: var(--surface); border: 1px solid var(--line); border-radius: 22px; box-shadow: var(--shadow); }
.head { display: grid; justify-items: center; gap: 6px; text-align: center; }
.badge {
  width: 56px; height: 56px; margin-bottom: 10px; display: grid; place-items: center; border-radius: 18px;
  color: var(--accent); background: var(--accent-soft); box-shadow: 0 0 0 7px var(--glow);
  transition: color 0.3s ease, background 0.3s ease, box-shadow 0.3s ease;
}
.badge svg { width: 26px; height: 26px; }
.shackle { transform-box: view-box; transform-origin: 16px 11px; transition: transform 0.4s cubic-bezier(0.3, 1.5, 0.5, 1); }
.unlocked .badge { color: var(--ok); background: var(--ok-soft); box-shadow: 0 0 0 7px var(--ok-soft); }
.unlocked .shackle { transform: translateY(-2.5px) rotate(14deg); }
h1 { margin: 0; font-size: 21px; font-weight: 650; line-height: 1.25; letter-spacing: -0.015em; }
.prompt { margin: 0; color: var(--muted); font-size: 14.5px; }
.field { display: grid; gap: 8px; }
.field label { font-size: 13px; font-weight: 550; color: var(--muted); }
.control { position: relative; }
input {
  width: 100%; height: 46px; padding-block: 0; padding-inline: 14px 48px; font: inherit; font-size: 16px; color: inherit;
  background: var(--field); border: 1px solid var(--line-strong); border-radius: 12px; outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
}
input::-ms-reveal { display: none; }
input:hover { border-color: var(--muted); }
input:focus { border-color: var(--accent); background: var(--surface); box-shadow: 0 0 0 4px var(--ring); }
input[aria-invalid="true"] { border-color: var(--bad); box-shadow: 0 0 0 4px var(--bad-ring); }
.reveal {
  position: absolute; inset-inline-end: 6px; top: 50%; transform: translateY(-50%); width: 34px; height: 34px;
  display: grid; place-items: center; padding: 0; color: var(--muted); background: transparent; border: 0; border-radius: 9px; cursor: pointer;
  transition: color 0.15s ease, background 0.15s ease;
}
.reveal:hover { color: var(--ink); background: var(--line); }
.reveal:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); }
.reveal svg { width: 18px; height: 18px; }
.reveal .eye-off, .reveal[aria-pressed="true"] .eye { display: none; }
.reveal[aria-pressed="true"] .eye-off { display: block; }
.error {
  display: flex; align-items: center; gap: 8px; margin: -8px 0 0; padding: 9px 12px; border-radius: 10px;
  color: var(--bad); background: var(--bad-soft); font-size: 13.5px; font-weight: 500; animation: rise 0.25s ease both;
}
.error svg { width: 16px; height: 16px; flex: none; }
.submit {
  height: 46px; display: inline-flex; align-items: center; justify-content: center; gap: 10px; padding: 0 16px;
  font: inherit; font-weight: 600; color: #ffffff; background: var(--accent); border: 0; border-radius: 12px; cursor: pointer;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 1px 2px rgba(0, 40, 90, 0.2);
  transition: background 0.15s ease, transform 0.1s ease, opacity 0.15s ease;
}
.submit:hover { background: var(--accent-hover); }
.submit:active { transform: scale(0.985); }
.submit:focus-visible { outline: none; box-shadow: 0 0 0 4px var(--ring); }
.submit:disabled { cursor: progress; }
.spinner { display: none; width: 16px; height: 16px; border: 2px solid rgba(255, 255, 255, 0.35); border-top-color: #ffffff; border-radius: 50%; animation: spin 0.7s linear infinite; }
.busy .spinner { display: block; }
.unlocked .submit { background: var(--ok); }
.note { display: flex; align-items: center; justify-content: center; gap: 7px; margin: 0; padding: 0 8px; color: var(--muted); font-size: 12.5px; text-align: center; }
.note svg { width: 14px; height: 14px; flex: none; }
.shake { animation: shake 0.42s cubic-bezier(0.36, 0.07, 0.19, 0.97) both; }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes shake { 20% { transform: translateX(-7px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(2px); } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
`;

const SHELL_SCRIPT = `
(() => {
  const read = (id) => JSON.parse(document.getElementById(id).textContent);
  const byId = (id) => document.getElementById(id);
  const sealed = read("sealed");
  const texts = read("texts");
  const locale = (() => {
    for (const tag of navigator.languages || [navigator.language]) {
      const lower = String(tag).toLowerCase();
      if (/^zh-(tw|hk|mo|hant)/.test(lower)) return "zh-Hant";
      const base = lower.split("-")[0];
      if (texts[base]) return base;
    }
    return "en";
  })();
  const text = texts[locale] || texts.en;
  document.documentElement.lang = locale;
  document.documentElement.dir = ${JSON.stringify(RIGHT_TO_LEFT)}.includes(locale) ? "rtl" : "ltr";
  document.title = text.title;
  for (const [id, key] of [["title", "title"], ["prompt", "prompt"], ["label", "label"], ["open-text", "open"], ["encrypted-note", "note"]])
    byId(id).textContent = text[key];
  const form = byId("unlock");
  const input = byId("password");
  const button = byId("open");
  const reveal = byId("reveal");
  const error = byId("error");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, still ? 0 : ms));
  const bytes = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
  const showPassword = (shown) => {
    input.type = shown ? "text" : "password";
    reveal.setAttribute("aria-pressed", String(shown));
    reveal.setAttribute("aria-label", shown ? text.hide : text.show);
    reveal.title = shown ? text.hide : text.show;
  };
  showPassword(false);
  reveal.addEventListener("click", () => {
    showPassword(input.type === "password");
    input.focus();
  });
  input.addEventListener("input", () => {
    input.removeAttribute("aria-invalid");
    error.hidden = true;
  });
  form.addEventListener("animationend", (event) => {
    if (event.animationName === "shake") form.classList.remove("shake");
  });
  const working = (busy) => {
    form.classList.toggle("busy", busy);
    button.disabled = busy;
    if (busy) button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
  };
  const fail = (message) => {
    byId("error-text").textContent = message;
    error.hidden = false;
    input.setAttribute("aria-invalid", "true");
    working(false);
    form.classList.remove("shake");
    void form.offsetWidth;
    form.classList.add("shake");
    input.select();
  };
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.classList.contains("busy")) return;
    if (!window.crypto || !crypto.subtle) return fail(text.unsupported);
    working(true);
    error.hidden = true;
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    let html;
    try {
      const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(input.value.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey(
        { name: "PBKDF2", hash: "SHA-256", salt: bytes(sealed.salt), iterations: sealed.iterations },
        material,
        { name: "AES-GCM", length: 256 },
        false,
        ["decrypt"],
      );
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(sealed.iv) }, key, bytes(sealed.data));
      html = new TextDecoder().decode(plain);
    } catch {
      fail(text.wrong);
      return;
    }
    form.classList.remove("busy");
    form.classList.add("unlocked");
    await pause(450);
    document.body.classList.add("leaving");
    await pause(200);
    document.open();
    document.write(html);
    document.close();
  });
})();
`;

export const DASHBOARD_PAGE_PROTECTED_TITLE = sourceText(SHELL_TEXT_KEYS.title);

export async function createDashboardPageProtection(password: string): Promise<DashboardPageProtection> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password.normalize("NFC"), salt, KEY_ITERATIONS, KEY_BYTES, "sha256");
  return { salt: salt.toString("base64"), key: key.toString("base64") };
}

export function protectedContentHash(contentHash: string, access: DashboardPageProtection | undefined): string {
  if (access === undefined) return contentHash;
  return createHash("sha256").update(contentHash).update("\n").update(access.salt).digest("hex");
}

type ShellText = Record<keyof typeof SHELL_TEXT_KEYS, string>;

function shellText(locale: (typeof TRANSLATED_LOCALES)[number]): ShellText {
  const translate = sourceTranslateFor(locale);
  return {
    title: translate(SHELL_TEXT_KEYS.title),
    prompt: translate(SHELL_TEXT_KEYS.prompt),
    label: translate(SHELL_TEXT_KEYS.label),
    open: translate(SHELL_TEXT_KEYS.open),
    wrong: translate(SHELL_TEXT_KEYS.wrong),
    unsupported: translate(SHELL_TEXT_KEYS.unsupported),
    show: translate(SHELL_TEXT_KEYS.show),
    hide: translate(SHELL_TEXT_KEYS.hide),
    note: translate(SHELL_TEXT_KEYS.note),
  };
}

function shellTexts(): Record<string, ShellText> {
  return Object.fromEntries(TRANSLATED_LOCALES.map((locale) => [locale, shellText(locale)]));
}

function scriptJson(value: unknown): string {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

function sealed(html: string, access: DashboardPageProtection): { salt: string; iv: string; data: string } {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(access.key, "base64"), iv);
  const data = Buffer.concat([cipher.update(html, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { salt: access.salt, iv: iv.toString("base64"), data: data.toString("base64") };
}

export function protectedDashboardPageHtml(html: string, access: DashboardPageProtection): string {
  const payload = { iterations: KEY_ITERATIONS, ...sealed(html, access) };
  return [
    "<!doctype html>",
    '<html><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="referrer" content="no-referrer">',
    '<meta name="robots" content="noindex, nofollow">',
    `<title>${DASHBOARD_PAGE_PROTECTED_TITLE}</title>`,
    `<style>${SHELL_STYLE}</style>`,
    "</head><body><main>",
    '<form id="unlock" class="card">',
    `<div class="head"><div class="badge">${LOCK_ICON}</div><h1 id="title"></h1><p id="prompt" class="prompt"></p></div>`,
    '<div class="field"><label id="label" for="password"></label><div class="control">',
    '<input id="password" type="password" autocomplete="current-password" spellcheck="false" required autofocus>',
    `<button id="reveal" class="reveal" type="button">${EYE_ICON}${EYE_OFF_ICON}</button></div></div>`,
    `<p id="error" class="error" role="alert" hidden>${ALERT_ICON}<span id="error-text"></span></p>`,
    '<button id="open" class="submit" type="submit"><span class="spinner" aria-hidden="true"></span><span id="open-text"></span></button>',
    "</form>",
    `<p class="note">${SHIELD_ICON}<span id="encrypted-note"></span></p>`,
    "</main>",
    `<script id="sealed" type="application/json">${scriptJson(payload)}</script>`,
    `<script id="texts" type="application/json">${scriptJson(shellTexts())}</script>`,
    `<script>${SHELL_SCRIPT}</script>`,
    "</body></html>",
  ].join("\n");
}
