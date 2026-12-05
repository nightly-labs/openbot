const CARD_CONTROLS = "input, textarea, select, button, a, label, [contenteditable]";

function focusIsFree(): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) return true;
  if (!active.isContentEditable || active.closest("[role=dialog], [role=alertdialog]")) return false;
  return (active.textContent ?? "").trim() === "";
}

function inView(field: HTMLElement): boolean {
  const rect = field.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  return hit !== null && (hit === field || field.contains(hit));
}

function focusField(field: HTMLInputElement | null | undefined): void {
  if (field && !field.disabled) field.focus({ preventScroll: true });
}

export function bindSecretFieldFocus(card: HTMLElement, field: () => HTMLInputElement | null | undefined): () => void {
  const frame = requestAnimationFrame(() => {
    const target = field();
    if (target && focusIsFree() && inView(target)) focusField(target);
  });
  const click = (event: MouseEvent) => {
    if (!(event.target instanceof Element) || event.target.closest(CARD_CONTROLS)) return;
    if (window.getSelection()?.isCollapsed === false) return;
    focusField(field());
  };
  card.addEventListener("click", click);
  return () => {
    cancelAnimationFrame(frame);
    card.removeEventListener("click", click);
  };
}
