const CARD_CONTROLS = "input, textarea, select, button, a, label, [contenteditable]";

function focusIsFree(card: HTMLElement): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) return true;
  if (card.contains(active)) return false;
  if (active.closest("[role=dialog], [role=alertdialog]")) return false;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return false;
  if (active instanceof HTMLSelectElement) return false;
  return !active.isContentEditable || (active.textContent ?? "").trim() === "";
}

function focusField(field: HTMLInputElement | null | undefined): void {
  if (field && !field.disabled) field.focus({ preventScroll: true });
}

export function bindSecretFieldFocus(card: HTMLElement, field: () => HTMLInputElement | null | undefined): () => void {
  const frame = requestAnimationFrame(() => {
    if (focusIsFree(card)) focusField(field());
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
