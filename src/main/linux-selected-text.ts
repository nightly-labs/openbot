import { createRequire } from "node:module";
import type * as Koffi from "koffi";
import type { SelectionAnchor } from "./selected-text";

const requireModule = createRequire(import.meta.url);
const PRIMARY = 1;
const SELECTION_EVENTS = 1 | 2 | 4;
const BUTTON_ONE = 1 << 8;

export function watchLinuxSelection(
  hasText: () => Promise<boolean>,
  changed: (anchor: SelectionAnchor | null) => void,
): () => void {
  const koffi: typeof Koffi = requireModule("koffi");
  const x = koffi.load("libX11.so.6");
  const fixes = koffi.load("libXfixes.so.3");
  const open = x.func("void *XOpenDisplay(const char *)");
  const close = x.func("int XCloseDisplay(void *)");
  const rootOf = x.func("unsigned long XDefaultRootWindow(void *)");
  const owner = x.func("unsigned long XGetSelectionOwner(void *, unsigned long)");
  const focus = x.func("int XGetInputFocus(void *, _Out_ unsigned long *, _Out_ int *)");
  const pointer = x.func(
    "int XQueryPointer(void *, unsigned long, _Out_ unsigned long *, _Out_ unsigned long *, _Out_ int *, _Out_ int *, _Out_ int *, _Out_ int *, _Out_ unsigned int *)",
  );
  const pending = x.func("int XPending(void *)");
  const next = x.func("int XNextEvent(void *, void *)");
  const query = fixes.func("int XFixesQueryExtension(void *, _Out_ int *, _Out_ int *)");
  const select = fixes.func("void XFixesSelectSelectionInput(void *, unsigned long, unsigned long, unsigned long)");
  const display = open(null);
  if (!display) throw new Error("Cannot open the X11 display.");
  const eventBase = [0];
  if (!query(display, eventBase, [0])) {
    close(display);
    throw new Error("X11 selection events are unavailable.");
  }
  const root = rootOf(display);
  select(display, root, PRIMARY, SELECTION_EVENTS);
  const event = Buffer.alloc(24 * koffi.sizeof("long"));
  const focusedWindow = () => {
    const active = [0];
    focus(display, active, [0]);
    return active[0];
  };
  let closed = false;
  let revision = 0;
  let waiting = false;
  let visible: SelectionAnchor | null = null;
  const timer = setInterval(() => {
    while (pending(display)) {
      next(display, event);
      if (event.readInt32LE() !== eventBase[0]) continue;
      revision++;
      waiting = true;
    }
    if (visible && !visible.current?.()) {
      visible = null;
      changed(null);
    }
    if (!waiting) return;
    const mask = [0];
    pointer(display, root, [0], [0], [0], [0], [0], [0], mask);
    if ((mask[0] ?? 0) & BUTTON_ONE) return;
    waiting = false;
    const window = owner(display, PRIMARY);
    if (!window) return;
    const generation = revision;
    const active = focusedWindow();
    const current = () =>
      !closed &&
      generation === revision &&
      !pending(display) &&
      active === focusedWindow() &&
      owner(display, PRIMARY) === window;
    void hasText().then(
      (text) => {
        if (!text || !current()) return;
        visible = { key: String(generation), bounds: null, current };
        changed(visible);
      },
      () => undefined,
    );
  }, 150);
  return () => {
    closed = true;
    clearInterval(timer);
    close(display);
  };
}
