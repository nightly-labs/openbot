import {
  BROWSER_ELEMENT_NOTE_LIMITS,
  type BrowserElementNote,
  type BrowserElementPickerLabels,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";

export const PICKER_WORLD = 1_020;
export const PICKER_POLL_TIMEOUT_MS = 25_000;
const PICKER_WAIT_MS = 20_000;
const PICKER_GLOBAL = "__openbotPicker";

export type BrowserElementPin = { id: string; number: number; text: string; selector: string };

type PageElementNote = Omit<BrowserElementNote, "url">;

export type PickerEvent = { kind: "save"; note: PageElementNote } | { kind: "remove"; id: string } | { kind: "stop" };

export const PICKER_NEXT_SCRIPT = `globalThis.${PICKER_GLOBAL}?.next()`;
export const PICKER_STOP_SCRIPT = `globalThis.${PICKER_GLOBAL}?.stop()`;
export const PICKER_CONCEAL_SCRIPT = `globalThis.${PICKER_GLOBAL}?.conceal(true)`;
export const PICKER_REVEAL_SCRIPT = `globalThis.${PICKER_GLOBAL}?.conceal(false)`;

export function pickerPinsScript(pins: readonly BrowserElementPin[]): string {
  return `globalThis.${PICKER_GLOBAL}?.setPins(${JSON.stringify(pins)})`;
}

export function pickerOpenScript(id: string): string {
  return `globalThis.${PICKER_GLOBAL}?.open(${JSON.stringify(id)})`;
}

export function decodePickerEvents(value: unknown): PickerEvent[] | null {
  if (!Array.isArray(value)) return null;
  return value.slice(0, 100).flatMap((entry): PickerEvent[] => {
    if (!isDynamicRecord(entry)) return [];
    if (entry.kind === "stop") return [{ kind: "stop" }];
    if (entry.kind === "remove") return validId(entry.id) ? [{ kind: "remove", id: entry.id }] : [];
    if (entry.kind !== "save" || !isDynamicRecord(entry.note)) return [];
    const note = entry.note;
    if (!validId(note.id) || !isString(note.text) || !note.text.trim() || !isString(note.selector)) return [];
    return [
      {
        kind: "save",
        note: {
          id: note.id,
          text: note.text.trim().slice(0, BROWSER_ELEMENT_NOTE_LIMITS.text),
          label: bounded(note.label, BROWSER_ELEMENT_NOTE_LIMITS.label),
          selector: note.selector.slice(0, BROWSER_ELEMENT_NOTE_LIMITS.selector),
          html: bounded(note.html, BROWSER_ELEMENT_NOTE_LIMITS.html),
          elementText: bounded(note.elementText, BROWSER_ELEMENT_NOTE_LIMITS.elementText),
          source: bounded(note.source, BROWSER_ELEMENT_NOTE_LIMITS.source),
        },
      },
    ];
  });
}

function validId(value: unknown): value is string {
  return isString(value) && /^[a-z0-9-]{1,64}$/u.test(value);
}

function bounded(value: unknown, limit: number): string {
  return isString(value) ? value.slice(0, limit) : "";
}

export function pickerScript(
  labels: BrowserElementPickerLabels,
  pins: readonly BrowserElementPin[],
  startPicking: boolean,
): string {
  return `(() => {
  const labels = ${JSON.stringify(labels)};
  const initialPins = ${JSON.stringify(pins)};
  const limits = ${JSON.stringify({
    text: BROWSER_ELEMENT_NOTE_LIMITS.text,
    label: BROWSER_ELEMENT_NOTE_LIMITS.label,
    html: BROWSER_ELEMENT_NOTE_LIMITS.html,
    elementText: BROWSER_ELEMENT_NOTE_LIMITS.elementText,
    source: BROWSER_ELEMENT_NOTE_LIMITS.source,
    selector: BROWSER_ELEMENT_NOTE_LIMITS.selector,
  })};
  const existing = globalThis.${PICKER_GLOBAL};
  if (existing) {
    existing.setPins(initialPins);
    ${startPicking ? "existing.resume();" : "existing.pause();"}
    return true;
  }
  const CARD_WIDTH = 360;
  const CARD_HEIGHT = 96;
  const CARD_GAP = 10;
  const CARD_INSET = 8;
  const LABEL_SPACE = 26;
  const DOCK_SPACE = 132;
  const STYLE = ${JSON.stringify(PICKER_STYLE)};
  const ICONS = ${JSON.stringify(PICKER_ICONS)};

  const host = document.createElement("openbot-element-picker");
  const root = host.attachShadow({ mode: "closed" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  root.adoptedStyleSheets = [sheet];
  const layer = document.createElement("div");
  layer.className = "layer";
  root.append(layer);
  const mount = () => {
    if (!host.isConnected) document.documentElement.append(host);
  };
  mount();

  const queue = [];
  let waiter = null;
  const release = (events) => {
    if (!waiter) return;
    const { resolve, timer } = waiter;
    waiter = null;
    clearTimeout(timer);
    resolve(events);
  };
  const push = (event) => {
    queue.push(event);
    if (waiter) release(queue.splice(0));
  };

  let picking = ${startPicking};
  let concealed = false;
  let hovered = null;
  let previewParent = null;
  let selected = null;
  let editingId = null;
  let pins = initialPins;
  const pinned = new Map();
  const controls = new WeakMap();
  let pressedControl = null;
  let pagePress = null;
  const control = (element, key, run) => {
    controls.set(element, { key, run });
    element.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      run();
    });
  };
  let frame = 0;
  const PRESS_EVENT_TYPES = new Set(["pointerdown", "pointerup", "mousedown", "mouseup"]);
  const TEXT_EVENT_TYPES = [
    "keydown",
    "keyup",
    "keypress",
    "beforeinput",
    "input",
    "textInput",
    "compositionstart",
    "compositionupdate",
    "compositionend",
    "paste",
    "copy",
    "cut",
  ];

  const text =(value) => (value || "").replace(/\\s+/g, " ").trim();
  const clip = (value, limit) => (value.length > limit ? value.slice(0, limit - 1) + "…" : value);
  const isOurs = (event) => event.composedPath().includes(host);
  const targetOf = (event) => {
    const first = event.composedPath()[0];
    return first instanceof Element ? first : null;
  };
  const icon = (name) => {
    const span = document.createElement("span");
    span.className = "icon";
    span.innerHTML = ICONS[name];
    return span;
  };

  const elementName = (element) => {
    const tag = element.tagName.toLowerCase();
    const className = [...element.classList].find((entry) => /^[A-Za-z_-][\\w-]*$/.test(entry));
    return className ? tag + "." + className : tag;
  };
  const owner = (element, attribute) => {
    for (let node = element; node; node = node.parentElement || node.getRootNode().host || null) {
      const value = node.getAttribute && node.getAttribute(attribute);
      if (value) return value;
    }
    return "";
  };
  const elementLabel = (element) => {
    const component = owner(element, "data-component");
    const name = elementName(element);
    return clip(component ? component + " › " + name : name, limits.label);
  };
  const isField = (element) => /^(input|textarea|select)$/i.test(element.tagName) || element.isContentEditable;
  const openingTag = (element) => {
    const copy = element.cloneNode(false);
    copy.removeAttribute("value");
    if (copy.tagName === "INPUT" && (copy.getAttribute("type") || "").toLowerCase() === "password") {
      for (const name of copy.getAttributeNames()) if (!/^(type|name|id|class)$/.test(name)) copy.removeAttribute(name);
    }
    const html = copy.outerHTML;
    const end = html.indexOf(">");
    return clip(end === -1 ? html : html.slice(0, end + 1), limits.html);
  };
  const selectorOf = (element) => {
    const escape = (value) => CSS.escape(value);
    const unique = (selector) => {
      try {
        return document.querySelectorAll(selector).length === 1;
      } catch {
        return false;
      }
    };
    if (element.id && unique("#" + escape(element.id))) return "#" + escape(element.id);
    const parts = [];
    for (let node = element; node && node.nodeType === 1 && parts.length < 10; node = node.parentElement) {
      if (node.id && node !== element && unique("#" + escape(node.id))) {
        parts.unshift("#" + escape(node.id));
        break;
      }
      let part = node.tagName.toLowerCase();
      const className = [...node.classList].find((entry) => /^[A-Za-z_-][\\w-]*$/.test(entry));
      if (className) part += "." + escape(className);
      const parent = node.parentElement;
      if (parent) {
        const same = [...parent.children].filter((child) => child.tagName === node.tagName);
        if (same.length > 1) part += ":nth-of-type(" + (same.indexOf(node) + 1) + ")";
      }
      parts.unshift(part);
      const selector = parts.join(" > ");
      if (unique(selector)) return clip(selector, limits.selector);
    }
    return clip(parts.join(" > "), limits.selector);
  };
  const describe = (element) => ({
    label: elementLabel(element),
    selector: selectorOf(element),
    html: openingTag(element),
    elementText: isField(element) ? "" : clip(text(element.innerText || element.textContent), limits.elementText),
    source: clip(owner(element, "data-source"), limits.source),
  });
  const shortSubject = (element) => {
    const value = isField(element) ? "" : text(element.innerText || element.textContent);
    return value && value.length <= 32 ? "“" + value + "”" : elementLabel(element);
  };

  const view = () => ({ width: innerWidth, height: innerHeight });
  const box = (element) => {
    if (!element || !element.isConnected) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    return rect;
  };
  const place = (element, rect) => {
    element.style.setProperty("left", rect.left + "px");
    element.style.setProperty("top", rect.top + "px");
    element.style.setProperty("width", rect.width + "px");
    element.style.setProperty("height", rect.height + "px");
  };

  const hoverBox = document.createElement("div");
  hoverBox.className = "highlight";
  const hoverLabel = document.createElement("div");
  hoverLabel.className = "highlight-label";
  hoverBox.append(hoverLabel);
  const selectedBox = document.createElement("div");
  selectedBox.className = "highlight";
  selectedBox.dataset.tone = "selected";
  const parentBox = document.createElement("div");
  parentBox.className = "highlight";
  parentBox.dataset.tone = "parent";
  const pinLayer = document.createElement("div");
  layer.append(pinLayer, hoverBox, selectedBox, parentBox);

  const card = document.createElement("form");
  card.className = "card";
  card.hidden = true;
  const head = document.createElement("div");
  head.className = "head";
  const target = document.createElement("span");
  target.className = "target";
  const targetName = document.createElement("code");
  target.append(targetName);
  const iconButton = (name, label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-button";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.append(icon(name));
    return button;
  };
  const parentButton = iconButton("up", labels.parent);
  const spacer = document.createElement("span");
  spacer.className = "spacer";
  const removeButton = iconButton("trash", labels.remove);
  const closeButton = iconButton("close", labels.close);
  head.append(target, parentButton, spacer, removeButton, closeButton);
  const composer = document.createElement("div");
  composer.className = "composer";
  const field = document.createElement("textarea");
  field.rows = 1;
  field.maxLength = limits.text;
  field.placeholder = labels.placeholder;
  field.setAttribute("aria-label", labels.placeholder);
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "submit";
  submit.append(icon("plus"));
  composer.append(field, submit);
  card.append(head, composer);
  layer.append(card);

  const fit = () => {
    field.style.setProperty("height", "auto");
    field.style.setProperty("height", Math.min(field.scrollHeight, 160) + "px");
    const empty = !field.value.trim();
    submit.disabled = empty;
  };
  const setSubmitLabel = () => {
    const label = editingId ? labels.save : labels.add;
    submit.replaceChildren(icon(editingId ? "check" : "plus"));
    submit.title = label;
    submit.setAttribute("aria-label", label);
    removeButton.hidden = !editingId;
  };

  const placeCard = (rect) => {
    const area = view();
    const dockSpace = DOCK_SPACE;
    const left = Math.max(CARD_INSET, Math.min(rect.left, area.width - CARD_WIDTH - CARD_INSET));
    const below = rect.bottom + CARD_GAP;
    const above = rect.top - CARD_GAP;
    let top;
    let side = "below";
    if (below + CARD_HEIGHT <= area.height - dockSpace) top = below;
    else if (above - CARD_HEIGHT >= CARD_INSET) {
      top = above;
      side = "above";
    } else top = Math.max(CARD_INSET, Math.min(below, area.height - dockSpace - CARD_HEIGHT));
    card.dataset.side = side;
    card.style.setProperty("left", left + "px");
    card.style.setProperty("top", top + "px");
  };

  const render = () => {
    frame = 0;
    layer.hidden = concealed;
    pinLayer.classList.toggle("passive", !picking);
    pinLayer.toggleAttribute("inert", !picking);
    const hover = picking && hovered && hovered !== selected ? box(hovered) : null;
    hoverBox.hidden = !hover;
    if (hover) {
      place(hoverBox, hover);
      hoverLabel.textContent = elementLabel(hovered);
      hoverBox.dataset.labelSide = hover.top - LABEL_SPACE < 0 ? "below" : "above";
    }
    const chosen = picking && selected ? box(selected) : null;
    selectedBox.hidden = !chosen;
    card.hidden = !picking || !selected;
    if (chosen) {
      place(selectedBox, chosen);
      placeCard(chosen);
    }
    const parentRect = picking && previewParent ? box(previewParent) : null;
    parentBox.hidden = !parentRect;
    if (parentRect) place(parentBox, parentRect);
    const shown = [];
    for (const pin of pins) {
      const element = resolvePin(pin);
      const rect = element ? box(element) : null;
      if (!rect || pin.id === editingId) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pin";
      button.textContent = String(pin.number);
      button.title = pin.text;
      button.setAttribute("aria-label", labels.openNote + " " + pin.number);
      button.style.setProperty("left", rect.left + "px");
      button.style.setProperty("top", rect.top + "px");
      if (picking) control(button, "pin:" + pin.id, () => open(pin.id));
      shown.push(button);
    }
    pinLayer.replaceChildren(...shown);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  const resolvePin = (pin) => {
    const known = pinned.get(pin.id);
    if (known && known.isConnected) return known;
    try {
      const found = document.querySelector(pin.selector);
      if (found) pinned.set(pin.id, found);
      return found;
    } catch {
      return null;
    }
  };

  const closeCard = () => {
    selected = null;
    editingId = null;
    previewParent = null;
    field.value = "";
    field.blur();
    render();
  };
  const select = (element, note) => {
    selected = element;
    editingId = note ? note.id : null;
    hovered = null;
    previewParent = null;
    targetName.textContent = elementLabel(element);
    target.title = shortSubject(element);
    parentButton.hidden = !element.parentElement || element.parentElement === document.documentElement;
    field.value = note ? note.text : "";
    setSubmitLabel();
    render();
    fit();
    field.focus({ preventScroll: true });
  };
  const open = (id) => {
    const pin = pins.find((entry) => entry.id === id);
    const element = pin ? resolvePin(pin) : null;
    if (!pin || !element) return false;
    element.scrollIntoView({ block: "center", inline: "nearest" });
    select(element, pin);
    return true;
  };
  const newId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  const save = () => {
    const value = field.value.trim().slice(0, limits.text);
    if (!selected) return;
    if (!value) {
      if (editingId) remove();
      return;
    }
    const id = editingId || newId();
    pinned.set(id, selected);
    const note = { id, text: value, ...describe(selected) };
    const index = pins.findIndex((pin) => pin.id === id);
    const pin = { id, number: index === -1 ? pins.length + 1 : pins[index].number, text: value, selector: note.selector };
    pins = index === -1 ? [...pins, pin] : pins.map((entry) => (entry.id === id ? pin : entry));
    push({ kind: "save", note });
    closeCard();
  };
  const remove = () => {
    if (!editingId) return;
    const id = editingId;
    pins = pins.filter((pin) => pin.id !== id);
    pinned.delete(id);
    push({ kind: "remove", id });
    closeCard();
  };

  card.addEventListener("submit", (event) => {
    event.preventDefault();
    save();
  });
  const onFieldKey = (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      save();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeCard();
    }
  };
  const hideTextEvent = (event) => {
    if (!isOurs(event)) return;
    event.stopImmediatePropagation();
    if (root.activeElement !== field) return;
    if (event.type === "keydown") onFieldKey(event);
    else if (event.type === "input") fit();
  };
  control(parentButton, "parent", () => {
    const parent = selected && selected.parentElement;
    if (!parent || parent === document.documentElement) return;
    const draft = field.value;
    select(parent, null);
    field.value = draft;
    fit();
  });
  parentButton.addEventListener("pointerenter", () => {
    previewParent = selected && selected.parentElement;
    schedule();
  });
  parentButton.addEventListener("pointerleave", () => {
    previewParent = null;
    schedule();
  });
  control(removeButton, "remove", remove);
  control(closeButton, "close", closeCard);

  const controlAt = (event) => {
    for (let node = root.elementFromPoint(event.clientX, event.clientY); node && node !== root; node = node.parentNode) {
      const found = controls.get(node);
      if (found) return found;
    }
    return null;
  };
  const runPressedControl = (event) => {
    const pressed = pressedControl;
    pressedControl = null;
    if (event.detail === 0 || !pressed) return;
    const released = controlAt(event);
    if (!released || released.key !== pressed.key) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    released.run();
  };

  const swallow = (event) => {
    if (!picking) return;
    const down = event.type === "pointerdown" || event.type === "mousedown";
    if (down) pagePress = null;
    if (isOurs(event)) {
      if (event.type === "pointerdown") pressedControl = controlAt(event);
      if (PRESS_EVENT_TYPES.has(event.type)) event.stopImmediatePropagation();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (down && event.button === 0 && event.isPrimary !== false) {
      const element = targetOf(event);
      if (!element) return;
      pagePress = { element, path: event.composedPath() };
      hovered = element;
      schedule();
    }
  };
  const onMove = (event) => {
    if (!picking || isOurs(event)) return;
    if (pagePress && (event.buttons & 1)) return;
    pagePress = null;
    const element = targetOf(event);
    if (element === hovered) return;
    hovered = element;
    schedule();
  };
  const onClick = (event) => {
    if (!picking) return;
    const press = pagePress;
    pagePress = null;
    if (isOurs(event)) {
      runPressedControl(event);
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const clicked = targetOf(event);
    const matchesPress = event.detail > 0 && press?.element.isConnected &&
      (press.path.includes(clicked) || event.composedPath().includes(press.element));
    const element = matchesPress ? press.element : clicked;
    if (!element || element === document.documentElement || element === document.body) return;
    const pin = pins.find((entry) => pinned.get(entry.id) === element);
    if (pin) select(element, pin);
    else select(element, null);
  };
  const onKey = (event) => {
    if (!picking || event.key !== "Escape" || isOurs(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    pagePress = null;
    if (selected) closeCard();
    else {
      picking = false;
      render();
      push({ kind: "stop" });
    }
  };
  const cancelPress = () => {
    pagePress = null;
    hovered = null;
    schedule();
  };
  const onLeave = (event) => {
    if (!event.relatedTarget) cancelPress();
  };
  const listeners = [
    ["pointermove", onMove],
    ["pointercancel", cancelPress],
    ["click", onClick],
    ["pointerdown", swallow],
    ["pointerup", swallow],
    ["mousedown", swallow],
    ["mouseup", swallow],
    ["dblclick", swallow],
    ["auxclick", swallow],
    ["contextmenu", swallow],
    ["submit", swallow],
    ["keydown", onKey],
    ...TEXT_EVENT_TYPES.map((type) => [type, hideTextEvent]),
    ["scroll", schedule],
    ["resize", schedule],
  ];
  for (const [type, listener] of listeners) addEventListener(type, listener, true);
  document.addEventListener("pointerleave", onLeave, true);
  if (picking) document.documentElement.classList.add("openbot-picking");

  globalThis.${PICKER_GLOBAL} = {
    next: () => {
      release([]);
      if (queue.length) return Promise.resolve(queue.splice(0));
      return new Promise((resolve) => {
        waiter = { resolve, timer: setTimeout(() => release([]), ${PICKER_WAIT_MS}) };
      });
    },
    setPins: (next) => {
      pins = Array.isArray(next) ? next : [];
      if (editingId && !pins.some((pin) => pin.id === editingId)) closeCard();
      for (const id of [...pinned.keys()]) if (!pins.some((pin) => pin.id === id)) pinned.delete(id);
      schedule();
    },
    open: (id) => open(id),
    resume: () => {
      picking = true;
      document.documentElement.classList.add("openbot-picking");
      mount();
      schedule();
    },
    pause: () => {
      picking = false;
      pagePress = null;
      hovered = null;
      pressedControl = null;
      document.documentElement.classList.remove("openbot-picking");
      release([]);
      mount();
      closeCard();
    },
    conceal: (on) => {
      concealed = on === true;
      layer.hidden = concealed;
      if (!concealed) return true;
      return new Promise((resolve) => {
        const done = () => resolve(true);
        setTimeout(done, 100);
        requestAnimationFrame(() => requestAnimationFrame(done));
      });
    },
    stop: () => {
      picking = false;
      pagePress = null;
      for (const [type, listener] of listeners) removeEventListener(type, listener, true);
      document.removeEventListener("pointerleave", onLeave, true);
      document.documentElement.classList.remove("openbot-picking");
      if (frame) cancelAnimationFrame(frame);
      host.remove();
      release([]);
      delete globalThis.${PICKER_GLOBAL};
    },
  };
  schedule();
  return true;
})()`;
}

const PICKER_ICONS = {
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>',
  trash:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
};

const PICKER_STYLE = `
:host { all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
  --accent: #007cf7; --accent-text: #0064c8; --accent-soft: rgba(0, 124, 247, 0.12);
  --on-accent: #ffffff; --surface: rgba(255, 255, 255, 0.92); --border: rgba(20, 20, 20, 0.12);
  --text: #141414; --muted: #3a3a3c; --hover: rgba(20, 20, 20, 0.06);
  font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--text);
  -webkit-font-smoothing: antialiased; }
@media (prefers-color-scheme: dark) {
  :host { --accent-text: #42a0ff; --accent-soft: rgba(0, 124, 247, 0.16); --surface: rgba(33, 33, 33, 0.92);
    --border: rgba(255, 255, 255, 0.18); --text: #ffffff; --muted: #dcdcdc; --hover: rgba(255, 255, 255, 0.08); }
}
.layer { position: fixed; inset: 0; }
[hidden] { display: none !important; }
.highlight { position: fixed; box-sizing: border-box; border-radius: 4px; outline: 1.5px solid var(--accent);
  outline-offset: 2px; background: color-mix(in srgb, var(--accent) 8%, transparent);
  transition: left 90ms ease-out, top 90ms ease-out, width 90ms ease-out, height 90ms ease-out; }
.highlight[data-tone="selected"] { outline-width: 2px; background: transparent; }
.highlight[data-tone="parent"] { outline-style: dashed; outline-color: var(--accent-text); background: transparent; transition: none; }
.highlight-label { position: absolute; bottom: calc(100% + 6px); left: -3.5px; max-width: 320px; overflow: hidden;
  padding: 2px 6px; border-radius: 4px; background: var(--accent); color: var(--on-accent); font-size: 12px;
  font-weight: 500; line-height: 16px; text-overflow: ellipsis; white-space: nowrap; }
.highlight[data-label-side="below"] .highlight-label { top: calc(100% + 6px); bottom: auto; }
.pin { position: fixed; display: grid; min-width: 20px; height: 20px; box-sizing: border-box; margin: -10px 0 0 -10px;
  padding: 0 5px; place-items: center; border: 0; border-radius: 999px; background: var(--accent);
  color: var(--on-accent); font: 600 12px/1 system-ui, -apple-system, sans-serif; font-variant-numeric: tabular-nums;
  cursor: pointer; pointer-events: auto; transition: scale 120ms ease-out; }
.pin::before { position: absolute; content: ""; inset: -10px; }
.passive .pin { pointer-events: none; cursor: default; }
.pin:active { scale: 0.96; }
.card { position: fixed; display: flex; width: 360px; box-sizing: border-box; flex-direction: column; gap: 6px;
  margin: 0; padding: 8px; border: 1px solid var(--border); border-radius: 16px; background: var(--surface);
  backdrop-filter: blur(32px) saturate(1.4); pointer-events: auto; transform-origin: top left;
  transition: opacity 180ms ease-out, scale 180ms ease-out, left 180ms ease-out, top 180ms ease-out; }
.card[data-side="above"] { transform-origin: bottom left; translate: 0 -100%; }
@starting-style { .card { opacity: 0; scale: 0.97; } }
.head { display: flex; min-width: 0; align-items: center; gap: 2px; }
.target { display: inline-flex; min-width: 0; align-items: center; padding: 3px 8px; border-radius: 999px;
  background: var(--accent-soft); color: var(--accent-text); font-size: 12px; line-height: 16px; }
.target code { min-width: 0; overflow: hidden; font: 12px/16px ui-monospace, SFMono-Regular, Menlo, monospace;
  text-overflow: ellipsis; white-space: nowrap; }
.spacer { flex: 1; }
button { cursor: pointer; }
.icon-button { display: grid; width: 28px; height: 28px; flex: none; padding: 0; place-items: center; border: 0;
  border-radius: 999px; background: transparent; color: var(--muted); }
.icon-button:hover { background: var(--hover); color: var(--text); }
.icon { display: grid; place-items: center; }
.icon svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.composer { display: flex; align-items: flex-end; gap: 8px; padding-inline-start: 8px; }
textarea { min-width: 0; flex: 1; box-sizing: border-box; max-height: 160px; margin: 0; padding: 6px 0; border: 0;
  outline: none; background: transparent; color: var(--text); font: 14px/20px system-ui, -apple-system, "Segoe UI", sans-serif;
  resize: none; }
textarea::placeholder { color: var(--muted); opacity: 0.7; }
.submit { display: grid; width: 32px; height: 32px; flex: none; padding: 0; place-items: center; border: 0;
  border-radius: 999px; background: var(--accent); color: var(--on-accent); transition: scale 120ms ease-out, opacity 120ms ease-out; }
.submit:active { scale: 0.96; }
.submit:disabled { cursor: default; opacity: 0.4; }
button:focus-visible { outline: 1px solid var(--muted); outline-offset: 1px; }
@media (prefers-reduced-motion: reduce) { .highlight, .card, .pin, .submit { transition: none; } }
`;
