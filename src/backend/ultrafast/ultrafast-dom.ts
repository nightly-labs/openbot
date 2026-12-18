import { createHash } from "node:crypto";
import type {
  FastActExtractedItem,
  FastActExtractedLink,
  FastActExtractMode,
  FastActExtractSpec,
  FastActPageSignals,
  UltrafastCdpClient,
  UltrafastCdpParams,
  UltrafastControlOperation,
  UltrafastDomSnapshot,
  UltrafastRect,
  UltrafastScrollOperation,
  UltrafastSecurityFlags,
  UltrafastSelectOption,
  UltrafastSelectTarget,
  UltrafastTargetHeads,
  UltrafastTargetVerification,
  UltrafastVisibleControl,
} from "./ultrafast-types";

const MAX_CONTROLS = 250;
const MAX_VISIBLE_TEXT = 6000;
const SCROLL_DELTA = 560;
const SCROLL_VIEWPORT_RATIO = 0.8;
const MIN_SCROLL_DELTA = 320;
const MAX_SCROLL_DELTA = 1400;
const COMBOBOX_WAIT_CAP_MS = 200;
const DROPDOWN_CLICK_WAIT_CAP_MS = 800;
const DEFAULT_WAIT_CAP_MS = 120;
const DEFAULT_OVERLAY_SETTLE_CAP_MS = 600;
const MAX_OVERLAY_SETTLE_CAP_MS = 2_000;
const OVERLAY_ANIMATION_MIN_DURATION_MS = 100;
const OVERLAY_ANIMATION_MAX_DURATION_MS = 2_000;
const CANVAS_DOMINANCE_RATIO = 0.4;

const PAGE_HELPERS = `
  const cache = window.__openbotUltrafast || (window.__openbotUltrafast = { ids: new WeakMap(), nodes: new Map(), next: 1 });
  const cleanText = (value) => String(value || "").replace(/\\s+/g, " ").trim();
  const ROLES = ["button","link","checkbox","radio","switch","tab","menuitem","menuitemradio","option","gridcell","combobox","textbox","searchbox","spinbutton"];
  const NATIVE_INTERACTIVE = "a,button,input,textarea,select,summary,[contenteditable='true']," + ROLES.map(roleName => "[role='" + roleName + "']").join(",");
  const SELECTOR = NATIVE_INTERACTIVE + ",[onclick],[aria-haspopup],[aria-expanded],[aria-controls],[data-toggle='dropdown'],[data-bs-toggle='dropdown'],[tabindex]:not([tabindex='-1'])";
  const AD_OR_EMBED_SELECTOR = "iframe,ins.adsbygoogle,[id*='google_ads'],[id*='aswift'],[data-ad],[data-google-query-id],[class*='adsbygoogle']";
  const DROPDOWN_ICON_RE = /\\b(?:expand_more|expand_less|keyboard_arrow_down|keyboard_arrow_up|arrow_drop_down|arrow_drop_up)\\b/;
  const EXPANDED_ICON_RE = /\\b(?:expand_less|keyboard_arrow_up|arrow_drop_up)\\b/;
  const COLLAPSED_ICON_RE = /\\b(?:expand_more|keyboard_arrow_down|arrow_drop_down)\\b/;
  const MATERIAL_ICON_RE = /\\b(?:expand_more|expand_less|keyboard_arrow_down|keyboard_arrow_up|arrow_drop_down|arrow_drop_up|chevron_right|chevron_left)\\b/g;
  const DROPDOWN_CONTAINER_RE = /(?:dropdown|menu|popup|popover|select|option|picker|sheet|modal|listbox|filter)/i;
  const SENSITIVE_AUTOCOMPLETE = ["current-password","new-password","one-time-code","cc-number","cc-csc","cc-exp"];
  const LOGIN_AUTOCOMPLETE = ["current-password","new-password","one-time-code"];
  const identity = (element) => {
    if (!cache.ids.has(element)) cache.ids.set(element, cache.next++);
    const id = cache.ids.get(element);
    cache.nodes.set(id, element);
    return id;
  };
  const inputType = (element) => {
    if (!element || element.tagName !== "INPUT") return "";
    return (element.getAttribute("type") || "text").toLowerCase();
  };
  const autocompleteTokens = (element) => {
    const raw = element && element.getAttribute ? element.getAttribute("autocomplete") : "";
    return (raw || "").toLowerCase().split(/\\s+/).filter(Boolean);
  };
  const isSensitive = (element) => {
    if (!element || element.nodeType !== 1) return false;
    if (inputType(element) === "password") return true;
    return autocompleteTokens(element).some(token => SENSITIVE_AUTOCOMPLETE.includes(token));
  };
  const isPasswordLike = (element) => {
    if (inputType(element) === "password") return true;
    return autocompleteTokens(element).some(token => LOGIN_AUTOCOMPLETE.includes(token));
  };
  const isSafeField = (element) => {
    if (isSensitive(element)) return false;
    const type = inputType(element);
    return type !== "password" && type !== "file" && type !== "hidden";
  };
  const inExplicitOpenMenu = (element) =>
    Boolean(element && element.closest && element.closest('.open,.show,[role="listbox"],[role="menu"]'));
  const isShown = (element) => {
    if (!element || !element.isConnected) return false;
    if (element.closest && element.closest('[aria-hidden="true"],[inert]')) return false;
    const checkOpacity = !inExplicitOpenMenu(element);
    if (typeof element.checkVisibility === "function") {
      try {
        if (!element.checkVisibility({ checkOpacity, checkVisibilityCSS: true })) return false;
      } catch (error) {
        if (!element.checkVisibility()) return false;
      }
    } else if (typeof getComputedStyle === "function") {
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || (checkOpacity && style.opacity === "0")) return false;
    }
    return true;
  };
  const isVisible = (element) => {
    if (!isShown(element)) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const accessibleName = (element, seen = new Set()) => {
    if (!element || seen.has(element)) return "";
    seen.add(element);
    const labelledBy = (element.getAttribute("aria-labelledby") || "").split(/\\s+/).map(id => accessibleName(document.getElementById(id), seen)).filter(Boolean).join(" ");
    const labels = element.labels ? [...element.labels].map(label => accessibleName(label, seen)).filter(Boolean).join(" ") : "";
    const buttonValue = ["button","submit","reset"].includes(inputType(element)) ? element.value : "";
    let ownText = "";
    if (element.tagName !== "INPUT" && element.tagName !== "SELECT" && element.childNodes) {
      ownText = [...element.childNodes].map(child => child.nodeType === 3 ? child.textContent : child.nodeType === 1 && child.getAttribute("aria-hidden") !== "true" ? accessibleName(child, seen) : "").join(" ").trim();
    }
    const selectFallback = element.tagName === "SELECT" ? (element.getAttribute("name") || (element.selectedOptions && element.selectedOptions[0] ? (element.selectedOptions[0].label || element.selectedOptions[0].textContent || "").trim() : "")) : "";
    const rawName = labelledBy || element.getAttribute("aria-label") || labels || buttonValue || element.getAttribute("alt") || ownText || element.getAttribute("title") || element.getAttribute("placeholder") || selectFallback || "";
    const normalized = rawName.replace(/\\s+/g, " ").trim();
    const withoutIcons = normalized.replace(MATERIAL_ICON_RE, "").replace(/\\s+/g, " ").trim();
    return withoutIcons || normalized;
  };
  const hasDropdownIcon = (element) => {
    if (!element) return false;
    const text = (element.textContent || "").replace(/\\s+/g, " ");
    return DROPDOWN_ICON_RE.test(text);
  };
  const dropdownOptionContext = (element) => {
    let cur = element.parentElement;
    for (let depth = 0; cur && depth < 4; depth += 1, cur = cur.parentElement) {
      const siblingTrigger = cur.previousElementSibling;
      if (siblingTrigger && hasDropdownIcon(siblingTrigger)) {
        const triggerLabel = accessibleName(siblingTrigger);
        if (triggerLabel) return triggerLabel + " option";
      }
      const prevParent = cur.parentElement;
      if (prevParent) {
        for (const child of prevParent.children) {
          if (child !== cur && hasDropdownIcon(child)) {
            const triggerLabel = accessibleName(child);
            if (triggerLabel) return triggerLabel + " option";
          }
        }
      }
    }
    return "dropdown option";
  };
  const controlContext = (element, label) => {
    if (roleOf(element) === "option" || isDropdownMenuItem(element)) {
      return dropdownOptionContext(element);
    }
    const clean = (value) => (value || "").replace(/\\s+/g, " ").trim().slice(0, 48);
    const describedBy = (element.getAttribute("aria-describedby") || "").split(/\\s+/).map(id => accessibleName(document.getElementById(id))).filter(Boolean).join(" ");
    const fromDescribed = clean(describedBy);
    if (fromDescribed && fromDescribed !== label) return fromDescribed;
    const scope = element.closest('fieldset,dialog,[role="dialog"],article,li,tr,[role="row"],section');
    if (scope && scope !== element) {
      const heading = scope.querySelector('legend,h1,h2,h3,h4,[role="heading"]');
      if (heading && !heading.contains(element) && !element.contains(heading)) {
        const text = clean(heading.textContent);
        if (text && text !== label) return text;
      }
      const ariaScope = clean(scope.getAttribute("aria-label"));
      if (ariaScope && ariaScope !== label) return ariaScope;
    }
    return "";
  };
  const styleCache = new WeakMap();
  const rectCache = new WeakMap();
  const overlayCache = new WeakMap();
  const pointerCacheInView = new WeakMap();
  const pointerCacheAny = new WeakMap();
  const getStyle = (element) => {
    if (typeof getComputedStyle !== "function") return null;
    let cached = styleCache.get(element);
    if (cached === undefined) {
      cached = getComputedStyle(element);
      styleCache.set(element, cached);
    }
    return cached;
  };
  const getRect = (element) => {
    let cached = rectCache.get(element);
    if (cached === undefined) {
      cached = element.getBoundingClientRect();
      rectCache.set(element, cached);
    }
    return cached;
  };
  const hasVisibleInteractiveChild = (element) =>
    element.childElementCount > 0 && [...element.querySelectorAll(NATIVE_INTERACTIVE)].some(child => isSafeField(child) && isVisible(child));
  const isInsideDropdownOrOverlay = (element) => {
    const cached = overlayCache.get(element);
    if (cached !== undefined) return cached;
    let cur = element.parentElement;
    let matched = false;
    for (let depth = 0; cur && depth < 5; depth += 1, cur = cur.parentElement) {
      const role = (cur.getAttribute("role") || "").toLowerCase();
      if (role === "listbox" || role === "menu" || role === "dialog") { matched = true; break; }
      const classAndId = (typeof cur.className === "string" ? cur.className : "") + " " + (cur.id || "");
      if (DROPDOWN_CONTAINER_RE.test(classAndId)) { matched = true; break; }
      const style = getStyle(cur);
      if (style && (style.position === "fixed" || style.position === "absolute") && style.zIndex !== "auto" && Number(style.zIndex) > 0) {
        matched = true;
        break;
      }
    }
    overlayCache.set(element, matched);
    return matched;
  };
  const isDropdownMenuItem = (element, requireInViewport = false) => {
    if (!element || !["LI","DIV","SPAN","P"].includes(element.tagName)) return false;
    if (element.childElementCount > 6) return false;
    const text = (element.textContent || "").trim();
    if (text.length === 0 || text.length > 40) return false;
    const rect = getRect(element);
    if (rect.width <= 0 || rect.height <= 0 || rect.width > innerWidth * 0.8 || rect.height > 80) return false;
    if (requireInViewport && (rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth)) return false;
    if (element.tagName !== "LI") {
      const hasLeafText = [...element.childNodes].some(node => node.nodeType === 3 && (node.textContent || "").trim().length > 0);
      if (!hasLeafText) return false;
    }
    if (element.parentElement && hasDropdownIcon(element.parentElement)) return false;
    if (!isInsideDropdownOrOverlay(element)) return false;
    if (element.closest(NATIVE_INTERACTIVE)) return false;
    if (hasVisibleInteractiveChild(element)) return false;
    return true;
  };
  const isPointerClickable = (element, requireInViewport = false) => {
    if (!element || !["LI","DIV","SPAN","LABEL","P","DT","DD"].includes(element.tagName)) return false;
    const cacheMap = requireInViewport ? pointerCacheInView : pointerCacheAny;
    const cached = cacheMap.get(element);
    if (cached !== undefined) return cached;
    let result = false;
    if (element.childElementCount <= 8) {
      const text = (element.textContent || "").trim();
      if (text.length > 0 && text.length <= 60) {
        const rect = getRect(element);
        const fitsBox = rect.width > 0 && rect.height > 0 && rect.width <= innerWidth * 0.8 && rect.height <= 120;
        const fitsView = !requireInViewport || (rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth);
        if (fitsBox && fitsView && !element.closest(NATIVE_INTERACTIVE)) {
          const style = getStyle(element);
          const pointer = style !== null && style.cursor === "pointer";
          const dropdownTrigger = hasDropdownIcon(element) || element.hasAttribute("aria-expanded") || element.hasAttribute("aria-controls") || element.getAttribute("data-toggle") === "dropdown" || element.getAttribute("data-bs-toggle") === "dropdown";
          const menuItem = !pointer && !dropdownTrigger ? isDropdownMenuItem(element, requireInViewport) : false;
          if ((pointer || dropdownTrigger || menuItem) && !hasVisibleInteractiveChild(element)) {
            result = !(element.parentElement && isPointerClickable(element.parentElement, requireInViewport));
          }
        }
      }
    }
    cacheMap.set(element, result);
    return result;
  };
  const roleOf = (element) => {
    const explicit = (element.getAttribute("role") || "").trim().split(/\\s+/)[0];
    if (ROLES.includes(explicit)) return explicit;
    const tag = element.tagName;
    if (tag === "BUTTON" || tag === "SUMMARY") return "button";
    if (tag === "A") return "link";
    if (tag === "SELECT") return "combobox";
    if (tag === "TEXTAREA" || element.isContentEditable) return "textbox";
    if (tag === "INPUT") {
      const type = inputType(element);
      if (type === "checkbox" || type === "radio") return type;
      if (["button","submit","reset","image"].includes(type)) return "button";
      if (type === "search") return "searchbox";
      if (type === "number") return "spinbutton";
      if (["text","email","url","tel"].includes(type)) return "textbox";
    }
    if (element.hasAttribute("aria-haspopup") || element.hasAttribute("aria-expanded") || element.hasAttribute("aria-controls") || element.hasAttribute("onclick") || element.getAttribute("data-toggle") === "dropdown" || element.getAttribute("data-bs-toggle") === "dropdown") return "button";
    if (element.hasAttribute("tabindex") && element.getAttribute("tabindex") !== "-1") {
      const text = (element.textContent || "").trim();
      if (text.length > 0 && text.length <= 80 && !element.querySelector(NATIVE_INTERACTIVE)) return "button";
    }
    if (isDropdownMenuItem(element)) return "option";
    if (isPointerClickable(element)) return "button";
    return null;
  };
  const computePageKey = () => JSON.stringify([
    performance.timeOrigin,
    location.href,
    scrollX,
    scrollY,
    innerWidth,
    innerHeight,
    [...document.querySelectorAll("input,textarea,select")].filter(isSafeField).map(element => [identity(element), element.value, element.checked, element.selectedIndex, element.disabled, element.readOnly]),
  ]);
  const computeGuard = (element) => {
    if (!element || !element.isConnected || !isVisible(element)) return null;
    const scope = element.closest('form,dialog,[role="dialog"],article,li,tr,[role="row"]') || element.parentElement;
    return JSON.stringify([
      identity(element),
      roleOf(element),
      accessibleName(element),
      element.value === undefined ? null : element.value,
      element.checked === undefined ? null : element.checked,
      element.selectedIndex === undefined ? null : element.selectedIndex,
      element.readOnly === undefined ? null : element.readOnly,
      element.matches(":disabled"),
      element.getAttribute("aria-disabled"),
      element.getAttribute("aria-expanded"),
      element.getAttribute("aria-checked"),
      element.getAttribute("aria-selected"),
      element.getAttribute("href"),
      scope && typeof scope.innerText === "string" ? scope.innerText.slice(0, 6000) : "",
    ]);
  };
  const detectSensitive = () => {
    let hasPasswordField = false;
    let hasLoginForm = false;
    const candidates = document.querySelectorAll("input,textarea,select,[autocomplete]");
    for (const element of candidates) {
      if (!isSensitive(element) || !isVisible(element)) continue;
      hasPasswordField = true;
      if (hasLoginForm || !isPasswordLike(element)) continue;
      if (element.closest('form,[role="form"]')) {
        hasLoginForm = true;
        continue;
      }
      const scope = element.closest('section,main,dialog,[role="dialog"]') || document;
      const paired = [...scope.querySelectorAll("input")].some(other => {
        if (other === element || isSensitive(other) || !isVisible(other)) return false;
        const type = inputType(other);
        const tokens = autocompleteTokens(other);
        return type === "email" || tokens.includes("username") || tokens.includes("email");
      });
      if (paired) hasLoginForm = true;
    }
    return { hasPasswordField, hasLoginForm };
  };
  const collectVisibleText = () => {
    const words = [];
    let length = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let node;
    while ((node = walker.nextNode()) && length < ${MAX_VISIBLE_TEXT}) {
      const value = (node.textContent || "").trim();
      const parent = node.parentElement;
      if (!value || !parent || parent.closest("script,style,noscript,template") || parent.closest(AD_OR_EMBED_SELECTOR) || !isShown(parent)) continue;
      const sensitiveScope = isSensitive(parent) ? parent : parent.closest ? parent.closest("textarea,[autocomplete]") : null;
      if (sensitiveScope && isSensitive(sensitiveScope)) continue;
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth) {
        words.push(value);
        length += value.length;
      }
    }
    return words.join("\\n").slice(0, ${MAX_VISIBLE_TEXT});
  };
  const detectOpaqueSurface = (controlCount) => {
    const viewportArea = innerWidth * innerHeight;
    let dominantCanvas = false;
    if (viewportArea > 0) {
      let canvasArea = 0;
      for (const canvas of document.querySelectorAll("canvas")) {
        if (!isVisible(canvas)) continue;
        const rect = canvas.getBoundingClientRect();
        const width = Math.max(0, Math.min(innerWidth, rect.right) - Math.max(0, rect.left));
        const height = Math.max(0, Math.min(innerHeight, rect.bottom) - Math.max(0, rect.top));
        if (width > 0 && height > 0) canvasArea = Math.min(viewportArea, canvasArea + width * height);
      }
      dominantCanvas = canvasArea / viewportArea > ${CANVAS_DOMINANCE_RATIO};
    }
    if (dominantCanvas) return true;
    if (controlCount > 0) return false;
    for (const element of document.querySelectorAll("*")) {
      if (element.shadowRoot) return true;
      const tag = element.tagName.toLowerCase();
      if (tag.includes("-") && element.children.length === 0 && (element.textContent || "").trim() === "" && isVisible(element)) return true;
    }
    return false;
  };
  const readPageState = () => {
    for (const [id, element] of cache.nodes) if (!element.isConnected) cache.nodes.delete(id);
    const sensitive = detectSensitive();
    const rawControls = [];
    const seenCandidates = new Set();
    const candidates = [...document.querySelectorAll(SELECTOR)];
    for (const candidate of candidates) seenCandidates.add(candidate);
    for (const element of document.querySelectorAll("li,div,span,label,p,dt,dd")) {
      if (!seenCandidates.has(element) && isPointerClickable(element, true)) {
        seenCandidates.add(element);
        candidates.push(element);
      }
    }
    for (const element of candidates) {
      if (!isSafeField(element) || !isVisible(element) || element.matches(":disabled") || element.closest('[aria-disabled="true"]') || element.closest(AD_OR_EMBED_SELECTOR)) continue;
      const rect = element.getBoundingClientRect();
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      const roleName = roleOf(element);
      if (!roleName || rect.width <= 0 || rect.height <= 0 || cx < 0 || cy < 0 || cx >= innerWidth || cy >= innerHeight) continue;
      if (roleName === "gridcell" && element.querySelector('button,[role="button"]')) continue;
      const isSelect = element.tagName === "SELECT";
      const editable = !isSelect && !element.readOnly && element.getAttribute("aria-readonly") !== "true" && (["textbox","searchbox","spinbutton"].includes(roleName) || (roleName === "combobox" && ["INPUT","TEXTAREA"].includes(element.tagName)));
      const operations = isSelect ? ["SELECT"] : editable ? ["CLICK","TYPE_TEXT"] : ["CLICK"];
      const state = {};
      for (const key of ["checked","selected","expanded"]) {
        const attr = element.getAttribute("aria-" + key);
        if (attr !== null) state[key] = attr;
      }
      if (state.expanded === undefined) {
        const iconText = (element.textContent || "").replace(/\\s+/g, " ");
        if (EXPANDED_ICON_RE.test(iconText)) state.expanded = "true";
        else if (COLLAPSED_ICON_RE.test(iconText)) state.expanded = "false";
      }
      if (state.selected === undefined && ((element.classList && (element.classList.contains("selected") || element.classList.contains("active"))) || Boolean(element.closest(".selected,.active")))) {
        state.selected = "true";
      }
      const type = inputType(element);
      if (type === "checkbox" || type === "radio") state.checked = String(element.checked);
      const value = "value" in element ? String(element.value) : (element.isContentEditable || roleName === "combobox" ? (element.innerText || "").trim() : "");
      if (isSelect) state.currentValue = [...element.selectedOptions].map(option => option.label).join(", ");
      let selectOptions = null;
      if (isSelect) {
        selectOptions = [];
        const optionList = [...element.options];
        for (let position = 0; position < optionList.length; position++) {
          const option = optionList[position];
          if (option.selected || option.disabled || option.closest('optgroup[disabled]')) continue;
          const optionLabel = (option.label || option.textContent || option.value || "").trim();
          selectOptions.push({ position, value: option.value, label: optionLabel });
        }
      }
      const label = accessibleName(element) || roleName;
      const context = controlContext(element, label);
      rawControls.push({
        element,
        nodeId: identity(element),
        role: roleName,
        label,
        context,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        state,
        value,
        operations,
        selectOptions,
      });
    }
    const isInOpenDropdown = (element) => {
      let cur = element.parentElement;
      for (let depth = 0; cur && depth < 4; depth += 1, cur = cur.parentElement) {
        const role = (cur.getAttribute("role") || "").toLowerCase();
        if (role === "listbox" || role === "menu") return true;
        if (cur.classList && (cur.classList.contains("open") || cur.classList.contains("show"))) return true;
        const style = getStyle(cur);
        if (style && (style.position === "fixed" || style.position === "absolute") && style.zIndex !== "auto" && Number(style.zIndex) > 0) {
          return true;
        }
        const prev = cur.previousElementSibling;
        if (prev && EXPANDED_ICON_RE.test((prev.textContent || "").replace(/\\s+/g, " "))) return true;
      }
      return false;
    };
    const openDropdownOptions = rawControls.filter(item => item.role === "option" && isInOpenDropdown(item.element));
    const dropdownParentCounts = new Map();
    for (const item of openDropdownOptions) {
      const parent = item.element.parentElement;
      if (parent) dropdownParentCounts.set(parent, (dropdownParentCounts.get(parent) || 0) + 1);
    }
    const groupedDropdownOptions = openDropdownOptions.filter(
      item => item.element.parentElement && (dropdownParentCounts.get(item.element.parentElement) || 0) >= 2,
    );
    const visibleRawControls = groupedDropdownOptions.length >= 2
      ? rawControls.filter(item => groupedDropdownOptions.includes(item) || item.state.expanded === "true")
      : rawControls;
    // 去重同容器/重疊/同連結的完全重複控件（避免模型對重複頁籤或重疊按鈕連點兩次）
    const dedupedRawControls = [];
    for (const item of visibleRawControls) {
      const itemHref = item.element && item.element.tagName === "A" ? (item.element.getAttribute("href") || "").trim() : "";
      const isDuplicate = dedupedRawControls.some(prev => {
        if (prev.role !== item.role || prev.label !== item.label || (prev.context || "") !== (item.context || "")) return false;
        if (prev.operations.join(",") !== item.operations.join(",")) return false;
        const overlapping = Math.abs(prev.rect.x - item.rect.x) <= 4 && Math.abs(prev.rect.y - item.rect.y) <= 4;
        if (overlapping) return true;
        const prevHref = prev.element && prev.element.tagName === "A" ? (prev.element.getAttribute("href") || "").trim() : "";
        if (itemHref && prevHref && itemHref === prevHref) return true;
        const sameParent = prev.element && item.element && prev.element.parentElement && prev.element.parentElement === item.element.parentElement;
        if (sameParent && prev.state.selected === item.state.selected && prev.state.checked === item.state.checked && prev.state.expanded === item.state.expanded) {
          return true;
        }
        return false;
      });
      if (!isDuplicate) dedupedRawControls.push(item);
    }
    const omittedControls = Math.max(0, dedupedRawControls.length - ${MAX_CONTROLS});
    const retained = dedupedRawControls.slice(0, ${MAX_CONTROLS});
    const controls = [];
    const guards = {};
    for (let i = 0; i < retained.length; i++) {
      const raw = retained[i];
      const index = String(i + 1);
      const rawHref = raw.element && raw.element.tagName === "A" ? (raw.element.getAttribute("href") || "").trim() : "";
      const safeHref = rawHref && !/^javascript:/i.test(rawHref) ? rawHref.slice(0, 300) : undefined;
      const control = {
        index,
        nodeId: raw.nodeId,
        role: raw.role,
        label: raw.label,
        ...(raw.context ? { context: raw.context } : {}),
        value: raw.value,
        ...(raw.state.checked !== undefined ? { checked: raw.state.checked } : {}),
        ...(raw.state.selected !== undefined ? { selected: raw.state.selected } : {}),
        ...(raw.state.expanded !== undefined ? { expanded: raw.state.expanded } : {}),
        ...(raw.state.currentValue !== undefined ? { currentValue: raw.state.currentValue } : {}),
        ...(safeHref !== undefined ? { href: safeHref } : {}),
        rect: raw.rect,
        operations: raw.operations,
        ...(raw.selectOptions !== null ? { options: raw.selectOptions.map(option => ({ index: index + ":" + option.position, value: option.value, label: option.label })) } : {}),
      };
      controls.push(control);
      const guard = computeGuard(raw.element);
      if (guard !== null) guards[String(raw.nodeId)] = guard;
    }
    const activeTabs = [];
    const seenTabs = new Set();
    for (const el of document.querySelectorAll('[aria-selected="true"],[aria-current="page"],[aria-current="true"],[aria-current="step"]')) {
      if (activeTabs.length >= 8) break;
      if (!isVisible(el) || isSensitive(el)) continue;
      const text = cleanText(accessibleName(el) || el.textContent || "").slice(0, 80);
      if (text && !seenTabs.has(text)) {
        seenTabs.add(text);
        activeTabs.push(text);
      }
    }
    const alerts = [];
    const seenAlerts = new Set();
    for (const el of document.querySelectorAll('[role="alert"],[role="status"],[aria-live="assertive"],[aria-live="polite"]')) {
      if (alerts.length >= 5) break;
      if (!isVisible(el) || isSensitive(el)) continue;
      const text = cleanText(el.textContent || "").slice(0, 200);
      if (text.length >= 2 && !seenAlerts.has(text)) {
        seenAlerts.add(text);
        alerts.push(text);
      }
    }
    const signals = (activeTabs.length > 0 || alerts.length > 0)
      ? { ...(activeTabs.length > 0 ? { activeTabs } : {}), ...(alerts.length > 0 ? { alerts } : {}) }
      : undefined;
    const visibleText = collectVisibleText();
    const pageKey = computePageKey();
    const marker = JSON.stringify([
      performance.timeOrigin,
      location.href,
      scrollX,
      scrollY,
      innerWidth,
      innerHeight,
      document.title,
      visibleText,
      controls.map(control => { const copy = Object.assign({}, control); delete copy.rect; return copy; }),
      pageKey,
    ]);
    return {
      url: location.href,
      title: document.title,
      viewport: { width: innerWidth, height: innerHeight },
      scroll: { y: scrollY, height: document.documentElement.scrollHeight },
      visibleText,
      controls,
      guards,
      pageKey,
      marker,
      omittedControls,
      securityFlags: {
        hasPasswordField: sensitive.hasPasswordField,
        hasLoginForm: sensitive.hasLoginForm,
        hasOpaqueSurface: detectOpaqueSurface(controls.length),
      },
      ...(signals !== undefined ? { signals } : {}),
    };
  };
`;

const SNAPSHOT_EXPRESSION = `(() => {
  if (!document.body) return null;
  ${PAGE_HELPERS}
  return readPageState();
})()`;

const MARKER_EXPRESSION = `(() => {
  if (!document.body) return null;
  ${PAGE_HELPERS}
  const state = readPageState();
  return { marker: state.marker, pageKey: state.pageKey };
})()`;

const PAGE_KEY_EXPRESSION = `(() => {
  if (!document.body) return null;
  ${PAGE_HELPERS}
  return { pageKey: computePageKey() };
})()`;

interface RuntimeEvaluateResponse {
  readonly result?: { readonly value?: unknown };
  readonly exceptionDetails?: UltrafastCdpParams | null;
}

interface RawPageState {
  readonly url: string;
  readonly title: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly scroll: { readonly y: number; readonly height: number };
  readonly visibleText: string;
  readonly controls: readonly UltrafastVisibleControl[];
  readonly guards: Readonly<Record<string, string>>;
  readonly pageKey: string;
  readonly marker: string;
  readonly omittedControls: number;
  readonly securityFlags: UltrafastSecurityFlags;
  readonly signals?: FastActPageSignals;
}

interface VerifyArgs {
  readonly nodeId: number;
  readonly pageKey: string;
  readonly guard: string;
  readonly operation: "CLICK" | "TYPE_TEXT" | "SELECT";
  readonly optionValue: string | null;
}

interface ResolvedTarget {
  readonly nodeId: number;
  readonly optionValue?: string;
}

function isRecord(value: unknown): value is UltrafastCdpParams {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(record: UltrafastCdpParams, key: string): string | null {
  const value = record[key];
  return typeof value === "string" ? value : null;
}

function readNumber(record: UltrafastCdpParams, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readBoolean(record: UltrafastCdpParams, key: string): boolean | null {
  const value = record[key];
  return typeof value === "boolean" ? value : null;
}

function readRecord(record: UltrafastCdpParams, key: string): UltrafastCdpParams | null {
  const value = record[key];
  return isRecord(value) ? value : null;
}

function readArray(record: UltrafastCdpParams, key: string): readonly unknown[] | null {
  const value = record[key];
  return Array.isArray(value) ? value : null;
}

function evaluateParams(expression: string, awaitPromise: boolean): UltrafastCdpParams {
  return awaitPromise ? { expression, returnByValue: true, awaitPromise: true } : { expression, returnByValue: true };
}

async function evaluatePageRecord(cdp: UltrafastCdpClient, expression: string): Promise<UltrafastCdpParams | null> {
  const response = await cdp.sendCommand<RuntimeEvaluateResponse>(
    "Runtime.evaluate",
    evaluateParams(expression, false),
  );
  if (response.exceptionDetails !== undefined && response.exceptionDetails !== null) return null;
  const value = response.result?.value;
  return isRecord(value) ? value : null;
}

async function evaluatePageNumber(
  cdp: UltrafastCdpClient,
  expression: string,
  awaitPromise: boolean,
): Promise<number | null> {
  const response = await cdp.sendCommand<RuntimeEvaluateResponse>(
    "Runtime.evaluate",
    evaluateParams(expression, awaitPromise),
  );
  if (response.exceptionDetails !== undefined && response.exceptionDetails !== null) return null;
  const value = response.result?.value;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseRect(record: UltrafastCdpParams): UltrafastRect | null {
  const x = readNumber(record, "x");
  const y = readNumber(record, "y");
  const width = readNumber(record, "width");
  const height = readNumber(record, "height");
  if (x === null || y === null || width === null || height === null) return null;
  return { x, y, width, height };
}

function parseSelectOption(value: unknown): UltrafastSelectOption | null {
  if (!isRecord(value)) return null;
  const index = readString(value, "index");
  const optionValue = readString(value, "value");
  const label = readString(value, "label");
  if (index === null || optionValue === null || label === null) return null;
  return { index, value: optionValue, label };
}

function parseOperations(record: UltrafastCdpParams): UltrafastControlOperation[] | null {
  const raw = readArray(record, "operations");
  if (raw === null) return null;
  const operations: UltrafastControlOperation[] = [];
  for (const item of raw) {
    if (item === "CLICK" || item === "TYPE_TEXT" || item === "SELECT") operations.push(item);
  }
  return operations;
}

function parseControl(value: unknown): UltrafastVisibleControl | null {
  if (!isRecord(value)) return null;
  const index = readString(value, "index");
  const nodeId = readNumber(value, "nodeId");
  const role = readString(value, "role");
  const label = readString(value, "label");
  const rectRecord = readRecord(value, "rect");
  const operations = parseOperations(value);
  if (
    index === null ||
    nodeId === null ||
    role === null ||
    label === null ||
    rectRecord === null ||
    operations === null
  ) {
    return null;
  }
  const rect = parseRect(rectRecord);
  if (rect === null) return null;
  const controlValue = readString(value, "value");
  const context = readString(value, "context");
  const currentValue = readString(value, "currentValue");
  const checked = readString(value, "checked");
  const selected = readString(value, "selected");
  const expanded = readString(value, "expanded");
  const href = readString(value, "href");
  const optionsRaw = readArray(value, "options");
  let options: UltrafastSelectOption[] | undefined;
  if (optionsRaw !== null) {
    options = [];
    for (const item of optionsRaw) {
      const option = parseSelectOption(item);
      if (option !== null) options.push(option);
    }
  }
  return {
    index,
    nodeId,
    role,
    label,
    ...(context !== null && context !== "" ? { context } : {}),
    ...(controlValue !== null ? { value: controlValue } : {}),
    ...(currentValue !== null ? { currentValue } : {}),
    ...(checked !== null ? { checked } : {}),
    ...(selected !== null ? { selected } : {}),
    ...(expanded !== null ? { expanded } : {}),
    ...(href !== null && href !== "" ? { href } : {}),
    rect,
    operations,
    ...(options !== undefined ? { options } : {}),
  };
}

function parseStringMap(record: UltrafastCdpParams): Record<string, string> | null {
  const result: Record<string, string> = {};
  for (const key of Object.keys(record)) {
    const value = record[key];
    if (typeof value !== "string") return null;
    result[key] = value;
  }
  return result;
}

function parseSecurityFlags(record: UltrafastCdpParams): UltrafastSecurityFlags | null {
  const hasPasswordField = readBoolean(record, "hasPasswordField");
  const hasLoginForm = readBoolean(record, "hasLoginForm");
  const hasOpaqueSurface = readBoolean(record, "hasOpaqueSurface");
  if (hasPasswordField === null || hasLoginForm === null || hasOpaqueSurface === null) return null;
  return { hasPasswordField, hasLoginForm, hasOpaqueSurface };
}

function parsePageSignals(record: UltrafastCdpParams | null): FastActPageSignals | undefined {
  if (record === null) return undefined;
  const parseStrings = (key: string): string[] | undefined => {
    const raw = readArray(record, key);
    if (raw === null) return undefined;
    const values = raw.filter((item): item is string => typeof item === "string" && item.length > 0);
    return values.length > 0 ? values : undefined;
  };
  const activeTabs = parseStrings("activeTabs");
  const alerts = parseStrings("alerts");
  if (activeTabs === undefined && alerts === undefined) return undefined;
  return {
    ...(activeTabs !== undefined ? { activeTabs } : {}),
    ...(alerts !== undefined ? { alerts } : {}),
  };
}

function parsePageState(record: UltrafastCdpParams): RawPageState | null {
  const url = readString(record, "url");
  const title = readString(record, "title");
  const viewportRecord = readRecord(record, "viewport");
  const scrollRecord = readRecord(record, "scroll");
  const visibleText = readString(record, "visibleText");
  const controlsRaw = readArray(record, "controls");
  const guardsRecord = readRecord(record, "guards");
  const pageKey = readString(record, "pageKey");
  const marker = readString(record, "marker");
  const omittedControls = readNumber(record, "omittedControls");
  const securityRecord = readRecord(record, "securityFlags");
  if (
    url === null ||
    title === null ||
    viewportRecord === null ||
    scrollRecord === null ||
    visibleText === null ||
    controlsRaw === null ||
    guardsRecord === null ||
    pageKey === null ||
    marker === null ||
    omittedControls === null ||
    securityRecord === null
  ) {
    return null;
  }
  const width = readNumber(viewportRecord, "width");
  const height = readNumber(viewportRecord, "height");
  const scrollY = readNumber(scrollRecord, "y");
  const scrollHeight = readNumber(scrollRecord, "height");
  const guards = parseStringMap(guardsRecord);
  const securityFlags = parseSecurityFlags(securityRecord);
  if (
    width === null ||
    height === null ||
    scrollY === null ||
    scrollHeight === null ||
    guards === null ||
    securityFlags === null
  ) {
    return null;
  }
  const controls: UltrafastVisibleControl[] = [];
  for (const item of controlsRaw) {
    const control = parseControl(item);
    if (control === null) return null;
    controls.push(control);
  }
  const signals = parsePageSignals(readRecord(record, "signals"));
  return {
    url,
    title,
    viewport: { width, height },
    scroll: { y: scrollY, height: scrollHeight },
    visibleText,
    controls,
    guards,
    pageKey,
    marker,
    omittedControls,
    securityFlags,
    ...(signals !== undefined ? { signals } : {}),
  };
}

function parseVerification(record: UltrafastCdpParams): UltrafastTargetVerification {
  if (readBoolean(record, "ok") === true) {
    const nodeId = readNumber(record, "nodeId");
    const x = readNumber(record, "x");
    const y = readNumber(record, "y");
    const isCombobox = readBoolean(record, "isCombobox");
    if (nodeId !== null && x !== null && y !== null && isCombobox !== null) {
      const optionValue = readString(record, "optionValue");
      return optionValue !== null
        ? { ok: true, nodeId, x, y, isCombobox, optionValue }
        : { ok: true, nodeId, x, y, isCombobox };
    }
  }
  const stale = readBoolean(record, "stale");
  const reason = readString(record, "reason");
  const occluder = readString(record, "occluder");
  const occluderText = readString(record, "occluderText");
  const sameContainerSibling = readBoolean(record, "sameContainerSibling");
  return {
    ok: false,
    stale: stale ?? true,
    reason: reason ?? "Target verification failed",
    ...(occluder !== null ? { occluder } : {}),
    ...(occluderText !== null && occluderText !== "" ? { occluderText } : {}),
    ...(sameContainerSibling !== null ? { sameContainerSibling } : {}),
  };
}

function resolveTarget(
  heads: UltrafastTargetHeads,
  operation: VerifyArgs["operation"],
  targetIndex: string,
): ResolvedTarget | null {
  if (operation === "CLICK") {
    const control = heads.click_target[targetIndex];
    return control ? { nodeId: control.nodeId } : null;
  }
  if (operation === "TYPE_TEXT") {
    const control = heads.type_text_target[targetIndex];
    return control ? { nodeId: control.nodeId } : null;
  }
  const target = heads.select_target[targetIndex];
  return target ? { nodeId: target.control.nodeId, optionValue: target.option.value } : null;
}

function computeAvailableControls(
  viewport: { readonly width: number; readonly height: number },
  scroll: { readonly y: number; readonly height: number },
): UltrafastScrollOperation[] {
  const available: UltrafastScrollOperation[] = [];
  if (scroll.y + viewport.height < scroll.height - 2) available.push("SCROLL_DOWN");
  if (scroll.y > 0) available.push("SCROLL_UP");
  available.push("WAIT");
  return available;
}

function stripRect(control: UltrafastVisibleControl): Omit<UltrafastVisibleControl, "rect"> {
  const stripped = {
    index: control.index,
    nodeId: control.nodeId,
    role: control.role,
    label: control.label,
    ...(control.value !== undefined ? { value: control.value } : {}),
    ...(control.currentValue !== undefined ? { currentValue: control.currentValue } : {}),
    ...(control.checked !== undefined ? { checked: control.checked } : {}),
    ...(control.selected !== undefined ? { selected: control.selected } : {}),
    ...(control.expanded !== undefined ? { expanded: control.expanded } : {}),
    operations: control.operations,
    ...(control.options !== undefined ? { options: control.options } : {}),
  };
  return stripped;
}

function computeFingerprint(input: {
  readonly url: string;
  readonly visibleText: string;
  readonly controls: readonly UltrafastVisibleControl[];
  readonly scroll: { readonly y: number; readonly height: number };
}): string {
  const payload = {
    url: input.url,
    visibleText: input.visibleText,
    controls: input.controls.map(stripRect),
    scroll: { y: input.scroll.y, height: input.scroll.height },
  };
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function createEmptySnapshot(): UltrafastDomSnapshot {
  const controls: readonly UltrafastVisibleControl[] = [];
  const viewport = { width: 0, height: 0 };
  const scroll = { y: 0, height: 0 };
  const url = "";
  const visibleText = "";
  return {
    url,
    title: "",
    viewport,
    scroll,
    visibleText,
    controls,
    heads: buildTargetHeads(controls),
    availableControls: computeAvailableControls(viewport, scroll),
    pageKey: "",
    marker: "",
    guards: {},
    fingerprint: computeFingerprint({ url, visibleText, controls, scroll }),
    omittedControls: 0,
    securityFlags: { hasPasswordField: false, hasLoginForm: false, hasOpaqueSurface: false },
  };
}

function buildVerifyExpression(args: VerifyArgs): string {
  return `(args => {
    ${PAGE_HELPERS}
    const element = cache.nodes.get(args.nodeId);
    if (!element || !element.isConnected) return { ok: false, stale: true, reason: "Target is no longer connected" };
    if (!isVisible(element)) return { ok: false, stale: true, reason: "Target is not visible" };
    if (element.matches(":disabled") || element.closest('[aria-disabled="true"],[inert]')) return { ok: false, stale: true, reason: "Target is disabled" };
    if (args.operation === "TYPE_TEXT" && (element.readOnly || element.getAttribute("aria-readonly") === "true")) return { ok: false, stale: true, reason: "Target is not editable" };
    if (computePageKey() !== args.pageKey) return { ok: false, stale: true, reason: "Page changed since snapshot" };
    if (computeGuard(element) !== args.guard) return { ok: false, stale: true, reason: "Target changed since snapshot" };
    let rect = element.getBoundingClientRect();
    let x = rect.x + rect.width / 2;
    let y = rect.y + rect.height / 2;
    const inViewport = (r, px, py) => r.width > 0 && r.height > 0 && px >= 0 && py >= 0 && px < innerWidth && py < innerHeight;
    let lastHit = null;
    const isHitAccepted = (px, py) => {
      const hit = document.elementFromPoint(px, py);
      lastHit = hit;
      const hitLabel = hit && hit.closest ? hit.closest("label") : null;
      const ownLabel = element.tagName === "LABEL" ? element : null;
      return hit !== null && hit !== undefined && (hit === element || element.contains(hit) ||
        (ownLabel !== null && ownLabel.control && (ownLabel.control === hit || ownLabel.control.contains(hit))) ||
        (hitLabel !== null && hitLabel.control === element));
    };
    let hitOk = inViewport(rect, x, y) ? isHitAccepted(x, y) : false;
    if (!hitOk && typeof element.scrollIntoView === "function") {
      const prevX = x;
      const prevY = y;
      element.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      rect = element.getBoundingClientRect();
      x = rect.x + rect.width / 2;
      y = rect.y + rect.height / 2;
      if (inViewport(rect, x, y) && (Math.abs(x - prevX) > 1 || Math.abs(y - prevY) > 1)) {
        hitOk = isHitAccepted(x, y);
      }
    }
    if (!inViewport(rect, x, y)) return { ok: false, stale: true, reason: "Target is outside the viewport" };
    if (!hitOk) {
      let occluder = "another element";
      let occluderText = "";
      let sameContainerSibling = false;
      if (lastHit && lastHit.tagName) {
        const tag = lastHit.tagName.toLowerCase();
        const idPart = lastHit.id ? "#" + lastHit.id : "";
        const cls = typeof lastHit.className === "string"
          ? lastHit.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join(".")
          : "";
        occluder = tag + idPart + (cls ? "." + cls : "");
        occluderText = cleanText(accessibleName(lastHit) || lastHit.textContent || "").slice(0, 80);
        const containerSel = 'li,nav,header,[role="menuitem"],[role="tab"]';
        const elemContainer = element.closest ? element.closest(containerSel) : null;
        const hitContainer = lastHit.closest ? lastHit.closest(containerSel) : null;
        sameContainerSibling = Boolean(
          (element.parentElement && element.parentElement === lastHit.parentElement) ||
          (elemContainer && elemContainer === hitContainer)
        );
      }
      return {
        ok: false,
        stale: true,
        reason: "Target is occluded by " + occluder,
        occluder,
        ...(occluderText ? { occluderText } : {}),
        ...(sameContainerSibling ? { sameContainerSibling: true } : {}),
      };
    }
    const isCombobox = (args.operation === "TYPE_TEXT" && roleOf(element) === "combobox") ||
      (args.operation === "CLICK" && (element.hasAttribute("aria-haspopup") || element.hasAttribute("aria-expanded") || element.hasAttribute("aria-controls") || roleOf(element) === "combobox" || hasDropdownIcon(element)));
    if (args.operation === "SELECT") {
      if (element.tagName !== "SELECT") return { ok: false, stale: true, reason: "Target is not a select element" };
      const option = [...element.options].find(candidate => candidate.value === args.optionValue && !candidate.disabled && !candidate.closest('optgroup[disabled]'));
      if (!option) return { ok: false, stale: true, reason: "Option is not available" };
      return { ok: true, nodeId: args.nodeId, x, y, isCombobox, optionValue: args.optionValue };
    }
    return { ok: true, nodeId: args.nodeId, x, y, isCombobox };
  })(${JSON.stringify(args)})`;
}

function buildSelectExpression(nodeId: number, optionValue: string): string {
  return `(args => {
    ${PAGE_HELPERS}
    const element = cache.nodes.get(args.nodeId);
    if (!element || !element.isConnected) return { ok: false, reason: "Select target is no longer connected" };
    if (element.tagName !== "SELECT") return { ok: false, reason: "Select target is not a select element" };
    if (!isVisible(element)) return { ok: false, reason: "Select target is not visible" };
    if (element.matches(":disabled") || element.closest('[aria-disabled="true"],[inert]')) return { ok: false, reason: "Select target is disabled" };
    const option = [...element.options].find(candidate => candidate.value === args.optionValue && !candidate.disabled && !candidate.closest('optgroup[disabled]'));
    if (!option) return { ok: false, reason: "Option is not available" };
    element.value = args.optionValue;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    const confirmed = [...element.options].some(candidate => candidate.selected && candidate.value === args.optionValue);
    if (!confirmed) return { ok: false, reason: "Select value was not confirmed" };
    return { ok: true };
  })(${JSON.stringify({ nodeId, optionValue })})`;
}

function buildWaitExpression(
  isComboboxType: boolean,
  isDropdownClick: boolean,
  nodeId: number | null,
  waitCapMs: number,
): string {
  return `(args => new Promise(resolve => {
    const started = performance.now();
    let finished = false;
    let frames = 0;
    let timer = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (timer !== null) clearTimeout(timer);
      resolve(Math.round(performance.now() - started));
    };
    const isVisibleOption = (option) => {
      if (!option || !option.isConnected) return false;
      const inOpen = Boolean(option.closest && option.closest('.open,.show,[role="listbox"],[role="menu"]'));
      if (typeof option.checkVisibility === "function") {
        try {
          if (!option.checkVisibility({ checkOpacity: !inOpen, checkVisibilityCSS: true })) return false;
        } catch (error) {
          if (!option.checkVisibility()) return false;
        }
      }
      const rect = option.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
    };
    const countCustomDropdownItems = () => {
      const containerRe = /(?:dropdown|menu|popup|popover|select|option|picker|sheet|modal|listbox|filter)/i;
      let count = 0;
      for (const el of document.querySelectorAll("li,div,span,p")) {
        const text = (el.textContent || "").trim();
        if (text.length === 0 || text.length > 40) continue;
        if (!isVisibleOption(el)) continue;
        let cur = el.parentElement;
        let inMenu = false;
        for (let depth = 0; cur && depth < 4; depth += 1, cur = cur.parentElement) {
          const classAndId = (typeof cur.className === "string" ? cur.className : "") + " " + (cur.id || "");
          if (containerRe.test(classAndId)) { inMenu = true; break; }
          if (typeof getComputedStyle === "function") {
            const st = getComputedStyle(cur);
            if ((st.position === "fixed" || st.position === "absolute") && st.zIndex !== "auto" && Number(st.zIndex) > 0) {
              inMenu = true;
              break;
            }
          }
        }
        if (inMenu) {
          count += 1;
          if (count >= 2) return count;
        }
      }
      return count;
    };
    const initialCustomCount = args.isDropdownClick ? countCustomDropdownItems() : 0;
    const hasVisibleOption = () => {
      const field = args.nodeId !== null && window.__openbotUltrafast && window.__openbotUltrafast.nodes ? window.__openbotUltrafast.nodes.get(args.nodeId) : null;
      const ids = field ? (field.getAttribute("aria-controls") || field.getAttribute("aria-owns") || "").split(/\\s+/).filter(Boolean) : [];
      let roots = ids.map(id => document.getElementById(id)).filter(Boolean);
      if (roots.length === 0) roots = [document];
      if (roots.some(root => [...root.querySelectorAll('[role="option"],[role="menuitem"]')].some(isVisibleOption))) return true;
      if (args.isDropdownClick) {
        const nowCount = countCustomDropdownItems();
        if (nowCount >= 2 && (initialCustomCount < 2 || frames >= 4)) return true;
      }
      return false;
    };
    const clickedField = args.nodeId !== null && window.__openbotUltrafast && window.__openbotUltrafast.nodes ? window.__openbotUltrafast.nodes.get(args.nodeId) : null;
    const closingDialog = !args.isComboboxType && !args.isDropdownClick && clickedField && clickedField.closest
      ? clickedField.closest('[role="dialog"],[aria-modal="true"],dialog[open]')
      : null;
    const isDialogAnimating = (dialog) => {
      if (!dialog || !dialog.isConnected) return false;
      if (typeof dialog.checkVisibility === "function") {
        try {
          if (!dialog.checkVisibility()) return false;
        } catch (error) {
          return false;
        }
      }
      if (typeof dialog.getAnimations !== "function") return false;
      try {
        return dialog.getAnimations({ subtree: true }).some((anim) => {
          if (anim.playState !== "running") return false;
          const dur = anim.effect && typeof anim.effect.getTiming === "function" ? anim.effect.getTiming().duration : 0;
          return typeof dur === "number" && dur >= 120 && dur <= 1500;
        });
      } catch (error) {
        return false;
      }
    };
    let dialogAnimating = false;
    let dialogSettledFrames = 0;
    const dialogCapMs = Math.max(args.waitCapMs, 600);
    let lastScrollY = typeof scrollY === "number" ? scrollY : 0;
    let scrollMoved = false;
    let scrollEnded = false;
    let lastScrollChangedAt = started;
    const isSmoothScroll = (() => {
      try {
        const rootStyle = document.documentElement ? getComputedStyle(document.documentElement).scrollBehavior : "";
        const bodyStyle = document.body ? getComputedStyle(document.body).scrollBehavior : "";
        return rootStyle === "smooth" || bodyStyle === "smooth";
      } catch (error) {
        return false;
      }
    })();
    // 僅在頁面明確啟用 smooth scrolling 時使用較長等待上限，一般滾動大幅縮短等待時間
    const scrollCapMs = Math.max(args.waitCapMs, isSmoothScroll ? 900 : 350);
    const scrollQuietMs = isSmoothScroll ? 180 : 80;
    const onScroll = () => {
      if (finished) return;
      scrollEnded = false;
      lastScrollChangedAt = performance.now();
      if (!scrollMoved) {
        scrollMoved = true;
        if (timer !== null) clearTimeout(timer);
        timer = setTimeout(cleanupAndFinish, Math.max(0, scrollCapMs - (performance.now() - started)));
      }
    };
    const onScrollEnd = () => {
      if (finished) return;
      scrollEnded = true;
      if (!args.isComboboxType && closingDialog === null) {
        cleanupAndFinish();
      }
    };
    const cleanupAndFinish = () => {
      if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("scrollend", onScrollEnd, true);
      }
      finish();
    };
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("scroll", onScroll, { passive: true, capture: true });
      window.addEventListener("scrollend", onScrollEnd, { passive: true, capture: true });
    }
    timer = setTimeout(cleanupAndFinish, args.waitCapMs);
    const step = () => {
      if (finished) return;
      frames += 1;
      const now = performance.now();
      const currentScrollY = typeof scrollY === "number" ? scrollY : 0;
      if (Math.abs(currentScrollY - lastScrollY) > 1) {
        lastScrollY = currentScrollY;
        lastScrollChangedAt = now;
        scrollEnded = false;
        if (!scrollMoved) {
          scrollMoved = true;
          if (timer !== null) clearTimeout(timer);
          timer = setTimeout(cleanupAndFinish, Math.max(0, scrollCapMs - (now - started)));
        }
        requestAnimationFrame(step);
        return;
      }
      if (scrollMoved && !scrollEnded) {
        if (now - lastScrollChangedAt < scrollQuietMs) {
          requestAnimationFrame(step);
          return;
        }
      }
      if (closingDialog !== null) {
        if (isDialogAnimating(closingDialog)) {
          dialogSettledFrames = 0;
          if (!dialogAnimating) {
            dialogAnimating = true;
            if (!scrollMoved && timer !== null) {
              clearTimeout(timer);
              timer = setTimeout(cleanupAndFinish, Math.max(0, dialogCapMs - (now - started)));
            }
          }
          requestAnimationFrame(step);
          return;
        }
        if (dialogAnimating && dialogSettledFrames < 2) {
          dialogSettledFrames += 1;
          requestAnimationFrame(step);
          return;
        }
      }
      const minFrames = args.isComboboxType ? 2 : 3;
      if (frames >= minFrames && (!args.isComboboxType || hasVisibleOption())) {
        cleanupAndFinish();
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }))(${JSON.stringify({ isComboboxType, isDropdownClick, nodeId, waitCapMs })})`;
}

export function buildTargetHeads(controls: readonly UltrafastVisibleControl[]): UltrafastTargetHeads {
  const click_target: Record<string, UltrafastVisibleControl> = {};
  const type_text_target: Record<string, UltrafastVisibleControl> = {};
  const select_target: Record<string, UltrafastSelectTarget> = {};
  for (const control of controls) {
    for (const operation of control.operations) {
      if (operation === "CLICK") {
        click_target[control.index] = control;
      } else if (operation === "TYPE_TEXT") {
        type_text_target[control.index] = control;
      } else if (operation === "SELECT") {
        for (const option of control.options ?? []) {
          select_target[option.index] = { control, option };
        }
      }
    }
  }
  return { click_target, type_text_target, select_target };
}

export async function readUltrafastSnapshot(cdp: UltrafastCdpClient): Promise<UltrafastDomSnapshot> {
  const record = await evaluatePageRecord(cdp, SNAPSHOT_EXPRESSION);
  const state = record === null ? null : parsePageState(record);
  if (state === null) return createEmptySnapshot();
  return {
    url: state.url,
    title: state.title,
    viewport: state.viewport,
    scroll: state.scroll,
    visibleText: state.visibleText,
    controls: state.controls,
    heads: buildTargetHeads(state.controls),
    availableControls: computeAvailableControls(state.viewport, state.scroll),
    pageKey: state.pageKey,
    marker: state.marker,
    guards: state.guards,
    fingerprint: computeFingerprint({
      url: state.url,
      visibleText: state.visibleText,
      controls: state.controls,
      scroll: state.scroll,
    }),
    omittedControls: state.omittedControls,
    securityFlags: state.securityFlags,
    ...(state.signals !== undefined ? { signals: state.signals } : {}),
  };
}

export async function checkSnapshotFreshness(
  cdp: UltrafastCdpClient,
  snapshot: UltrafastDomSnapshot,
): Promise<boolean> {
  let record: UltrafastCdpParams | null;
  try {
    record = await evaluatePageRecord(cdp, MARKER_EXPRESSION);
  } catch {
    return false;
  }
  if (record === null) return false;
  const marker = readString(record, "marker");
  return marker !== null && marker === snapshot.marker;
}

export async function checkPageNavigationFreshness(
  cdp: UltrafastCdpClient,
  snapshot: UltrafastDomSnapshot,
): Promise<boolean> {
  let record: UltrafastCdpParams | null;
  try {
    record = await evaluatePageRecord(cdp, PAGE_KEY_EXPRESSION);
  } catch {
    return false;
  }
  if (record === null) return false;
  const pageKey = readString(record, "pageKey");
  return pageKey !== null && pageKey === snapshot.pageKey;
}

export async function verifyTargetBeforeExecute(
  cdp: UltrafastCdpClient,
  snapshot: UltrafastDomSnapshot,
  operation: "CLICK" | "TYPE_TEXT" | "SELECT",
  targetIndex: string,
): Promise<UltrafastTargetVerification> {
  const resolved = resolveTarget(snapshot.heads, operation, targetIndex);
  if (resolved === null) return { ok: false, stale: false, reason: "Target index not found in head" };
  const guard = snapshot.guards[String(resolved.nodeId)];
  if (guard === undefined) return { ok: false, stale: true, reason: "Target guard is missing from snapshot" };
  const args: VerifyArgs = {
    nodeId: resolved.nodeId,
    pageKey: snapshot.pageKey,
    guard,
    operation,
    optionValue: resolved.optionValue ?? null,
  };
  let record: UltrafastCdpParams | null;
  try {
    record = await evaluatePageRecord(cdp, buildVerifyExpression(args));
  } catch {
    return { ok: false, stale: true, reason: "Target verification was interrupted" };
  }
  if (record === null) return { ok: false, stale: true, reason: "Page is not available for target verification" };
  return parseVerification(record);
}

async function dispatchMouseClick(cdp: UltrafastCdpClient, x: number, y: number): Promise<void> {
  await cdp.sendCommand("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await cdp.sendCommand("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}

export async function executeUltrafastClick(cdp: UltrafastCdpClient, x: number, y: number): Promise<void> {
  await dispatchMouseClick(cdp, x, y);
}

export async function dismissOverlayWithEscape(cdp: UltrafastCdpClient): Promise<void> {
  await cdp.sendCommand("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await cdp.sendCommand("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
}

export async function executeUltrafastTypeText(
  cdp: UltrafastCdpClient,
  x: number,
  y: number,
  text: string,
): Promise<void> {
  await dispatchMouseClick(cdp, x, y);
  const modifiers = process.platform === "darwin" ? 4 : 2;
  await cdp.sendCommand("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "a",
    code: "KeyA",
    modifiers,
    commands: ["selectAll"],
  });
  await cdp.sendCommand("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers });
  await cdp.sendCommand("Input.insertText", { text });
}

export async function executeUltrafastSelect(
  cdp: UltrafastCdpClient,
  nodeId: number,
  optionValue: string,
): Promise<void> {
  const record = await evaluatePageRecord(cdp, buildSelectExpression(nodeId, optionValue));
  if (record === null || readBoolean(record, "ok") !== true) {
    const reason = record === null ? null : readString(record, "reason");
    throw new Error(reason ?? "Select action was not confirmed");
  }
}

export async function executeUltrafastScroll(
  cdp: UltrafastCdpClient,
  direction: "UP" | "DOWN",
  viewport: { readonly width: number; readonly height: number },
): Promise<void> {
  const x = Math.max(0, Math.round(viewport.width / 2));
  const y = Math.max(0, Math.round(viewport.height / 2));
  // 依 viewport 高度的 80% 計算滾動距離，並限制在合理區間內
  const delta =
    Number.isFinite(viewport.height) && viewport.height > 0
      ? Math.min(MAX_SCROLL_DELTA, Math.max(MIN_SCROLL_DELTA, Math.round(viewport.height * SCROLL_VIEWPORT_RATIO)))
      : SCROLL_DELTA;
  await cdp.sendCommand("Input.dispatchMouseEvent", {
    type: "mouseWheel",
    x,
    y,
    deltaX: 0,
    deltaY: direction === "DOWN" ? delta : -delta,
  });
}

function buildScrollToGoalExpression(goal: string): string {
  return `(goal => {
    if (!document.body) return { scrolled: false };
    ${PAGE_HELPERS}
    const quoted = [...goal.matchAll(/["'「」『』“”]([^"'「」『』“”]{2,32})["'「」『』“”]/g)].map(m => m[1].trim());
    const cjk = [...goal.matchAll(/[\\u4e00-\\u9fff]{2,12}/g)].map(m => m[0]);
    const latin = [...goal.matchAll(/[A-Za-z0-9]{3,24}/g)].map(m => m[0].toLowerCase());
    const stopWords = new Set(["the","and","for","with","from","into","that","this","click","open","select","scroll","page","button","filter","dropdown","menu","tab","find"]);
    const tokens = [...new Set([...quoted, ...cjk, ...latin.filter(word => !stopWords.has(word))])];
    if (tokens.length === 0) return { scrolled: false };
    const candidates = [...document.querySelectorAll(SELECTOR)];
    for (const element of document.querySelectorAll("li,div,span,label,p,dt,dd")) {
      if (isPointerClickable(element)) candidates.push(element);
    }
    let best = null;
    let bestScore = 0;
    for (const element of candidates) {
      if (!isSafeField(element) || !isVisible(element) || element.matches(":disabled") || element.closest('[aria-disabled="true"]') || element.closest(AD_OR_EMBED_SELECTOR)) continue;
      const rect = element.getBoundingClientRect();
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      if (cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight) continue;
      const label = (accessibleName(element) || "").trim();
      if (!label) continue;
      const lower = label.toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (lower.includes(token.toLowerCase())) score += token.length >= 4 ? 3 : 2;
      }
      if (score > 0 && (roleOf(element) === "option" || isDropdownMenuItem(element))) score += 2;
      if (score > bestScore) {
        bestScore = score;
        best = element;
      }
    }
    if (!best) {
      const textSel = "h1,h2,h3,h4,h5,a,button,li,th,td,dt,label,section,article,div";
      let bestTextLen = Infinity;
      for (const element of document.querySelectorAll(textSel)) {
        if (isSensitive(element) || element.closest(AD_OR_EMBED_SELECTOR)) continue;
        const style = getStyle(element);
        if (!style || style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        const cy = rect.y + rect.height / 2;
        if (cy >= 0 && cy < innerHeight) continue;
        const txt = cleanText(element.textContent || "");
        if (!txt || txt.length > 600) continue;
        const lower = txt.toLowerCase();
        let score = 0;
        for (const token of tokens) {
          if (lower.includes(token.toLowerCase())) score += token.length >= 4 ? 3 : 2;
        }
        if (score > bestScore || (score > 0 && score === bestScore && txt.length < bestTextLen)) {
          bestScore = score;
          bestTextLen = txt.length;
          best = element;
        }
      }
    }
    if (!best || typeof best.scrollIntoView !== "function") return { scrolled: false };
    best.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    return { scrolled: true };
  })(${JSON.stringify(goal)})`;
}

export async function scrollOffscreenGoalControlIntoView(cdp: UltrafastCdpClient, goal: string): Promise<boolean> {
  let record: UltrafastCdpParams | null;
  try {
    record = await evaluatePageRecord(cdp, buildScrollToGoalExpression(goal));
  } catch {
    return false;
  }
  return record !== null && readBoolean(record, "scrolled") === true;
}

export async function scrollTextIntoView(cdp: UltrafastCdpClient, text: string): Promise<boolean> {
  const needle = text.trim();
  if (needle.length === 0) return false;
  const expression = `(needle => {
    if (!document.body) return { scrolled: false };
    ${PAGE_HELPERS}
    const lowerNeedle = needle.toLowerCase();
    const sel = "h1,h2,h3,h4,h5,h6,a,button,li,th,td,dt,dd,label,p,span,section,article,div";
    let best = null;
    let bestLen = Infinity;
    for (const element of document.querySelectorAll(sel)) {
      if (isSensitive(element) || element.closest(AD_OR_EMBED_SELECTOR)) continue;
      const style = getStyle(element);
      if (!style || style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const txt = cleanText(element.textContent || "");
      if (!txt || txt.length > 4000 || !txt.toLowerCase().includes(lowerNeedle)) continue;
      if (txt.length < bestLen) {
        best = element;
        bestLen = txt.length;
      }
    }
    if (!best || typeof best.scrollIntoView !== "function") return { scrolled: false };
    best.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    return { scrolled: true };
  })(${JSON.stringify(needle)})`;
  try {
    const record = await evaluatePageRecord(cdp, expression);
    return record !== null && readBoolean(record, "scrolled") === true;
  } catch {
    return false;
  }
}

export async function waitAfterUltrafastAction(
  cdp: UltrafastCdpClient,
  options: { readonly isComboboxType: boolean; readonly isDropdownClick?: boolean; readonly nodeId?: number },
): Promise<number> {
  const startedAt = Date.now();
  const waitCapMs = options.isDropdownClick
    ? DROPDOWN_CLICK_WAIT_CAP_MS
    : options.isComboboxType
      ? COMBOBOX_WAIT_CAP_MS
      : DEFAULT_WAIT_CAP_MS;
  const expression = buildWaitExpression(
    options.isComboboxType || Boolean(options.isDropdownClick),
    Boolean(options.isDropdownClick),
    options.nodeId ?? null,
    waitCapMs,
  );
  try {
    const elapsed = await evaluatePageNumber(cdp, expression, true);
    return elapsed ?? Math.max(0, Date.now() - startedAt);
  } catch {
    return Math.max(0, Date.now() - startedAt);
  }
}

function buildOverlaySettleExpression(capMs: number): string {
  return `(capMs => new Promise(resolve => {
    const started = performance.now();
    let finished = false;
    let timer = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (timer !== null) clearTimeout(timer);
      resolve(Math.round(performance.now() - started));
    };
    const hasRunningAnimation = () => {
      if (typeof document.getAnimations !== "function") return false;
      try {
        return document.getAnimations({ subtree: true }).some(anim => {
          if (!anim || anim.playState !== "running") return false;
          const timing = anim.effect && typeof anim.effect.getTiming === "function" ? anim.effect.getTiming() : null;
          const duration = timing && typeof timing.duration === "number" ? timing.duration : 0;
          return duration >= ${OVERLAY_ANIMATION_MIN_DURATION_MS} && duration <= ${OVERLAY_ANIMATION_MAX_DURATION_MS};
        });
      } catch (error) {
        return false;
      }
    };
    timer = setTimeout(finish, capMs);
    const step = () => {
      if (finished) return;
      if (performance.now() - started >= capMs || !hasRunningAnimation()) {
        finish();
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }))(${Math.floor(capMs)})`;
}

export async function waitForOverlayAnimationsToSettle(
  cdp: UltrafastCdpClient,
  capMs: number = DEFAULT_OVERLAY_SETTLE_CAP_MS,
): Promise<number> {
  const startedAt = Date.now();
  const clampedCap = Number.isFinite(capMs)
    ? Math.min(MAX_OVERLAY_SETTLE_CAP_MS, Math.max(0, Math.floor(capMs)))
    : DEFAULT_OVERLAY_SETTLE_CAP_MS;
  try {
    const elapsed = await evaluatePageNumber(cdp, buildOverlaySettleExpression(clampedCap), true);
    return elapsed ?? Math.max(0, Date.now() - startedAt);
  } catch {
    return Math.max(0, Date.now() - startedAt);
  }
}

const DEFAULT_EXTRACT_MAX_CHARS = 4_000;
const MAX_EXTRACT_MAX_CHARS = 12_000;
const MAX_EXTRACT_QUERIES = 5;
const MAX_EXTRACT_ELEMENTS_PER_SELECTOR = 5;

function buildExtractDomExpression(args: {
  readonly selectors: readonly string[];
  readonly containsText: readonly string[];
  readonly mode: FastActExtractMode;
  readonly maxChars: number;
}): string {
  return `(args => {
    if (!document.body) return { items: [] };
    ${PAGE_HELPERS}
    const KEEP_ATTRS = new Set(["id","class","href","role","type","name","aria-label","aria-selected","aria-current","aria-expanded","aria-checked","title","placeholder"]);
    const STRIP_TAGS = new Set(["SCRIPT","STYLE","NOSCRIPT","TEMPLATE","SVG","IFRAME"]);
    const sanitizeClone = (source) => {
      const clone = source.cloneNode(true);
      const walk = (node) => {
        if (!node || node.nodeType !== 1) return;
        if (STRIP_TAGS.has((node.tagName || "").toUpperCase()) || isSensitive(node)) {
          node.remove();
          return;
        }
        for (const attr of [...node.attributes]) {
          const name = attr.name.toLowerCase();
          if (KEEP_ATTRS.has(name) || (name.startsWith("data-") && attr.value.length <= 80)) {
            if (name === "href" && /^javascript:/i.test(attr.value.trim())) node.removeAttribute(attr.name);
          } else {
            node.removeAttribute(attr.name);
          }
        }
        for (const child of [...node.children]) walk(child);
      };
      walk(clone);
      return clone;
    };
    const extractLinks = (el) => {
      const out = [];
      const seen = new Set();
      for (const a of el.querySelectorAll("a[href]")) {
        if (out.length >= 50) break;
        if (!isVisible(a) || isSensitive(a)) continue;
        const href = (a.getAttribute("href") || "").trim();
        if (!href || /^javascript:/i.test(href)) continue;
        const text = cleanText(accessibleName(a) || a.textContent || "").slice(0, 120);
        const key = text + "|" + href;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ text, href: href.slice(0, 300) });
        }
      }
      return out;
    };
    const extractRows = (el) => {
      const rows = [];
      const rowEls = el.querySelectorAll('tr,[role="row"]');
      for (const row of rowEls) {
        if (rows.length >= 60) break;
        if (!isVisible(row)) continue;
        const cells = [...row.querySelectorAll('th,td,[role="cell"],[role="columnheader"]')]
          .map(cell => cleanText(sanitizeClone(cell).textContent || "").slice(0, 200))
          .filter(Boolean);
        if (cells.length > 0) rows.push(cells);
      }
      return rows;
    };
    const candidates = [];
    const seenNodes = new Set();
    for (const sel of args.selectors) {
      let matched = [];
      try {
        matched = [...document.querySelectorAll(sel)];
      } catch {
        continue;
      }
      let count = 0;
      for (const el of matched) {
        if (count >= ${MAX_EXTRACT_ELEMENTS_PER_SELECTOR}) break;
        if (!el || el.nodeType !== 1 || !isVisible(el) || isSensitive(el) || seenNodes.has(el)) continue;
        seenNodes.add(el);
        candidates.push({ source: "selector:" + sel, el });
        count += 1;
      }
    }
    const containerSel = 'section,article,table,ul,ol,dl,main,form,[role="tabpanel"],[role="dialog"],[role="list"],[role="table"],div,h1,h2,h3,h4,p';
    for (const kw of args.containsText) {
      const lowerKw = kw.toLowerCase();
      let best = null;
      let bestLen = Infinity;
      for (const el of document.querySelectorAll(containerSel)) {
        if (!isVisible(el) || isSensitive(el)) continue;
        const txt = cleanText(el.textContent || "");
        if (!txt || txt.length > 8000 || !txt.toLowerCase().includes(lowerKw)) continue;
        if (txt.length < bestLen) {
          best = el;
          bestLen = txt.length;
        }
      }
      if (best && !seenNodes.has(best)) {
        seenNodes.add(best);
        candidates.push({ source: "containsText:" + kw, el: best });
      }
    }
    let remaining = args.maxChars;
    const items = [];
    for (const { source, el } of candidates) {
      if (remaining <= 0) break;
      const tag = (el.tagName || "div").toLowerCase();
      if (args.mode === "links") {
        const allLinks = extractLinks(el);
        const links = [];
        let used = 2;
        let truncated = false;
        for (const entry of allLinks) {
          const entryCost = JSON.stringify(entry).length + (links.length > 0 ? 1 : 0);
          if (used + entryCost > remaining) {
            truncated = true;
            break;
          }
          links.push(entry);
          used += entryCost;
        }
        remaining = Math.max(0, remaining - used);
        items.push({ source, tag, links, ...(truncated ? { truncated: true } : {}) });
      } else if (args.mode === "tables") {
        const allRows = extractRows(el);
        const rows = [];
        let used = 2;
        let truncated = false;
        for (const row of allRows) {
          const rowCost = JSON.stringify(row).length + (rows.length > 0 ? 1 : 0);
          if (used + rowCost > remaining) {
            truncated = true;
            break;
          }
          rows.push(row);
          used += rowCost;
        }
        remaining = Math.max(0, remaining - used);
        items.push({ source, tag, rows, ...(truncated ? { truncated: true } : {}) });
      } else if (args.mode === "text") {
        const cleaned = sanitizeClone(el);
        const rawText = cleanText(cleaned.textContent || "");
        const truncated = rawText.length > remaining;
        const text = truncated ? rawText.slice(0, remaining) + "…" : rawText;
        remaining -= text.length;
        items.push({ source, tag, text, ...(truncated ? { truncated: true } : {}) });
      } else {
        const cleaned = sanitizeClone(el);
        const rawHtml = (cleaned.outerHTML || "").replace(/\\s+/g, " ").trim();
        const truncated = rawHtml.length > remaining;
        const html = truncated ? rawHtml.slice(0, remaining) + "…" : rawHtml;
        remaining -= html.length;
        items.push({ source, tag, html, ...(truncated ? { truncated: true } : {}) });
      }
    }
    return { items };
  })(${JSON.stringify(args)})`;
}

export async function extractUltrafastDom(
  cdp: UltrafastCdpClient,
  spec: FastActExtractSpec,
): Promise<readonly FastActExtractedItem[]> {
  const selectors = (spec.selectors ?? [])
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, MAX_EXTRACT_QUERIES);
  const containsText = (spec.containsText ?? [])
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, MAX_EXTRACT_QUERIES);
  if (selectors.length === 0 && containsText.length === 0) return [];
  const mode: FastActExtractMode = spec.mode ?? "clean_html";
  const maxChars =
    spec.maxChars !== undefined && Number.isFinite(spec.maxChars)
      ? Math.min(MAX_EXTRACT_MAX_CHARS, Math.max(200, Math.floor(spec.maxChars)))
      : DEFAULT_EXTRACT_MAX_CHARS;
  let record: UltrafastCdpParams | null;
  try {
    record = await evaluatePageRecord(cdp, buildExtractDomExpression({ selectors, containsText, mode, maxChars }));
  } catch {
    return [];
  }
  if (record === null) return [];
  const rawItems = readArray(record, "items");
  if (rawItems === null) return [];
  const parsed: FastActExtractedItem[] = [];
  for (const raw of rawItems) {
    if (!isRecord(raw)) continue;
    const source = readString(raw, "source");
    const tag = readString(raw, "tag");
    if (source === null || tag === null) continue;
    const text = readString(raw, "text");
    const html = readString(raw, "html");
    const truncated = readBoolean(raw, "truncated");
    const rawLinks = readArray(raw, "links");
    let links: FastActExtractedLink[] | undefined;
    if (rawLinks !== null) {
      links = [];
      for (const link of rawLinks) {
        if (!isRecord(link)) continue;
        const lt = readString(link, "text");
        const lh = readString(link, "href");
        if (lt !== null && lh !== null) links.push({ text: lt, href: lh });
      }
    }
    const rawRows = readArray(raw, "rows");
    let rows: string[][] | undefined;
    if (rawRows !== null) {
      rows = [];
      for (const row of rawRows) {
        if (!Array.isArray(row)) continue;
        rows.push(row.filter((cell): cell is string => typeof cell === "string"));
      }
    }
    parsed.push({
      source,
      tag,
      ...(text !== null ? { text } : {}),
      ...(html !== null ? { html } : {}),
      ...(links !== undefined ? { links } : {}),
      ...(rows !== undefined ? { rows } : {}),
      ...(truncated === true ? { truncated: true } : {}),
    });
  }
  return parsed;
}

export async function checkExpectedSelectorsVisible(
  cdp: UltrafastCdpClient,
  selectors: readonly string[],
): Promise<boolean> {
  const cleaned = selectors
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, MAX_EXTRACT_QUERIES);
  if (cleaned.length === 0) return true;
  const expression = `(selectors => {
    if (!document.body) return { ok: false };
    ${PAGE_HELPERS}
    for (const sel of selectors) {
      let matched = [];
      try {
        matched = [...document.querySelectorAll(sel)];
      } catch {
        return { ok: false };
      }
      if (!matched.some(el => isVisible(el))) return { ok: false };
    }
    return { ok: true };
  })(${JSON.stringify(cleaned)})`;
  try {
    const record = await evaluatePageRecord(cdp, expression);
    return record !== null && readBoolean(record, "ok") === true;
  } catch {
    return false;
  }
}

export async function checkExpectedSelectorsHidden(
  cdp: UltrafastCdpClient,
  selectors: readonly string[],
): Promise<boolean> {
  const cleaned = selectors
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, MAX_EXTRACT_QUERIES);
  if (cleaned.length === 0) return true;
  const expression = `(selectors => {
    if (!document.body) return { ok: true };
    ${PAGE_HELPERS}
    for (const sel of selectors) {
      let matched = [];
      try {
        matched = [...document.querySelectorAll(sel)];
      } catch {
        continue;
      }
      if (matched.some(el => isVisible(el))) return { ok: false };
    }
    return { ok: true };
  })(${JSON.stringify(cleaned)})`;
  try {
    const record = await evaluatePageRecord(cdp, expression);
    return record !== null && readBoolean(record, "ok") === true;
  } catch {
    return false;
  }
}
