import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import type { WebContents } from "electron";

export const CONSENT_WORLD = 1_019;

const WATCH_MS = 15_000;

const logger = createOpenBotLogger("browser-consent");

const REJECT_SELECTORS = [
  "#onetrust-reject-all-handler",
  "#CybotCookiebotDialogBodyButtonDecline",
  "#didomi-notice-disagree-button",
  ".cky-btn-reject",
  ".cmplz-btn.cmplz-deny",
  ".osano-cm-denyAll",
  ".iubenda-cs-reject-btn",
  "[data-testid='uc-deny-all-button']",
];

const REJECT_LABEL = new RegExp(
  `^(?:${[
    "(?:reject|decline|deny|refuse|disagree)(?: all)?(?: (?:optional |non essential |additional )?cookies)?",
    "(?:i )?do not (?:accept|agree)",
    "(?:use |allow |accept )?(?:strictly )?(?:necessary|essential|required) (?:cookies )?only",
    "(?:use |allow |accept )?only (?:strictly )?(?:necessary|essential|required)(?: cookies)?",
    "continue without (?:accepting|agreeing|consent)",
    "(?:alle )?(?:cookies )?ablehnen",
    "nur (?:notwendige|essenzielle|erforderliche)(?: cookies)?(?: (?:akzeptieren|zulassen|erlauben|verwenden))?",
    "(?:tout )?refuser(?: tout)?",
    "continuer sans accepter",
    "rechazar(?: todo| todas)?(?: las cookies)?",
    "rifiuta(?: tutto| tutti)?",
    "odrzuć(?: wszystkie)?",
    "(?:alles )?weigeren",
    "rejeitar(?: tudo| todos)?",
  ].join("|")})$`,
  "u",
);

const COOKIE_WORD = String.raw`(?:cookie|ciastecz)\S*`;

const NOTICE_WORD = String.raw`(?:us(?:e|es|ed|ing|a|o|amos)|utili[sz]\S*|stor\S*|accept\S*|consent\S*|allow\S*|preferen\S*|setting\S*|choice\S*|necessary|essential|optional|analytic\S*|marketing|advertis\S*|partner\S*|device\S*|rel(?:y|ies|ying)|setze\S*|emplea\S*|verwende\S*|nutze\S*|einstellung\S*|akzeptier\S*|zustimm\S*|notwendig\S*|param\S*|n[ée]cessaire\S*|configura\S*|necesari\S*|necessari\S*|necessári\S*|impostazion\S*|accett\S*|używ\S*|akceptuj\S*|ustawie\S*|niezbędn\S*|gebruik\S*|instelling\S*|noodzakelijk\S*|aceit\S*)`;

const COOKIE_TEXT = new RegExp(COOKIE_WORD, "u");

const COOKIE_NOTICE = new RegExp(
  String.raw`(?:^| )(?:${NOTICE_WORD}(?: \S+){0,6} ${COOKIE_WORD}|${COOKIE_WORD}(?: \S+){0,6} ${NOTICE_WORD})(?= |$)`,
  "u",
);

const CONSENT_NAME = /cookie|consent|gdpr|cmp/iu;

const NOTICE_NAME = /cookie|consent|gdpr/iu;

const CONSENT_SCRIPT = String.raw`(() => {
  if (globalThis.__openbotConsent) return;
  globalThis.__openbotConsent = true;
  const selectors = ${JSON.stringify(REJECT_SELECTORS)};
  const rejectLabel = new RegExp(${JSON.stringify(REJECT_LABEL.source)}, "u");
  const cookieText = new RegExp(${JSON.stringify(COOKIE_TEXT.source)}, "u");
  const cookieNotice = new RegExp(${JSON.stringify(COOKIE_NOTICE.source)}, "u");
  const consentName = new RegExp(${JSON.stringify(CONSENT_NAME.source)}, "iu");
  const noticeName = new RegExp(${JSON.stringify(NOTICE_NAME.source)}, "iu");
  const candidates = "button, [role=button], input[type=button], input[type=submit], a";
  let done = false;
  let timer = 0;
  const watched = new WeakSet();

  const roots = () => {
    const found = [document];
    for (let index = 0; index < found.length && index < 50; index++) {
      for (const element of found[index].querySelectorAll("*")) if (element.shadowRoot) found.push(element.shadowRoot);
    }
    return found;
  };
  const visible = (element) => {
    if (element.getClientRects().length === 0 || element.disabled) return false;
    const style = getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none";
  };
  const words = (text) =>
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const label = (element) => words(element.getAttribute("aria-label") || element.innerText || element.value || "");
  const safeLink = (element) => {
    if (element.tagName !== "A") return true;
    const href = element.getAttribute("href");
    return !href || href.startsWith("#") || href.startsWith("javascript:");
  };
  const deepText = (node, depth) => {
    let content = node.nodeType === Node.ELEMENT_NODE ? node.innerText || "" : "";
    if (node.nodeType !== Node.ELEMENT_NODE)
      for (const child of node.children) if (child.tagName !== "STYLE" && child.tagName !== "SCRIPT") content += " " + (child.innerText || "");
    if (depth >= 5) return content;
    if (node.shadowRoot) content += " " + deepText(node.shadowRoot, depth + 1);
    for (const element of node.querySelectorAll("*")) {
      if (content.length >= 5000) break;
      if (element.shadowRoot) content += " " + deepText(element.shadowRoot, depth + 1);
    }
    return content;
  };
  const isBox = (node) => {
    const role = node.getAttribute("role");
    const position = getComputedStyle(node).position;
    return (
      node.tagName === "DIALOG" ||
      role === "dialog" ||
      role === "alertdialog" ||
      node.getAttribute("aria-modal") === "true" ||
      position === "fixed" ||
      position === "sticky" ||
      consentName.test(node.id) ||
      consentName.test(node.getAttribute("class") || "")
    );
  };
  const showsNotice = (node) => {
    const content = words(deepText(node, 0));
    if (content.length >= 5000) return false;
    if (noticeName.test(node.id) || noticeName.test(node.getAttribute("class") || "")) return cookieText.test(content);
    return cookieNotice.test(content);
  };
  const inBanner = (element) => {
    let node = element;
    for (let depth = 0; node && node !== document.body && node !== document.documentElement && depth < 15; depth++) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.getBoundingClientRect().height <= innerHeight + 1 && isBox(node) && showsNotice(node)) return true;
      }
      node = node.parentElement || node.getRootNode().host;
    }
    return false;
  };
  const find = (all) => {
    for (const root of all) {
      for (const selector of selectors) {
        const element = root.querySelector(selector);
        if (element && visible(element)) return element;
      }
    }
    for (const root of all) {
      for (const element of root.querySelectorAll(candidates)) {
        const text = label(element);
        if (text.length > 0 && text.length <= 60 && rejectLabel.test(text) && safeLink(element) && visible(element) && inBanner(element))
          return element;
      }
    }
    return null;
  };
  const observer = new MutationObserver(() => {
    if (!done && !timer) timer = setTimeout(scan, 250);
  });
  const options = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style", "hidden", "aria-hidden", "open"],
  };
  const watch = (all) => {
    for (const root of all) {
      if (watched.has(root)) continue;
      watched.add(root);
      observer.observe(root === document ? document.documentElement : root, options);
    }
  };
  const stop = () => {
    done = true;
    globalThis.__openbotConsent = "stopped";
    clearTimeout(timer);
    observer.disconnect();
  };
  globalThis.__openbotConsentStop = stop;
  function scan() {
    timer = 0;
    if (done) return;
    const all = roots();
    watch(all);
    const target = find(all);
    if (!target) return;
    stop();
    target.click();
  }
  setTimeout(stop, ${WATCH_MS});
  scan();
})();`;

export function refuseCookieBanners(contents: WebContents): void {
  const url = contents.getURL();
  if (!url.startsWith("https://") && !url.startsWith("http://")) return;
  void contents
    .executeJavaScriptInIsolatedWorld(CONSENT_WORLD, [{ code: CONSENT_SCRIPT }])
    .catch((error: unknown) => logger.debug("Cookie banner script stopped", { error: toLogValue(error) }));
}

export function stopCookieBanners(contents: WebContents): void {
  if (contents.isDestroyed()) return;
  void contents
    .executeJavaScriptInIsolatedWorld(CONSENT_WORLD, [{ code: "globalThis.__openbotConsentStop?.()" }])
    .catch(() => undefined);
}
