export function bindParagraphSelection(
  root: HTMLElement,
  rangeAt: (target: Element, caret: CaretPosition) => Range | null,
) {
  root.addEventListener("mousedown", (event) => {
    if (event.detail !== 3 || event.button !== 0 || event.defaultPrevented) return;
    if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (
      !(target instanceof Element) ||
      target.closest('a, button, input, textarea, select, [role="button"], [contenteditable="false"]')
    )
      return;
    const { clientX: x, clientY: y } = event;
    const caret = root.ownerDocument.caretPositionFromPoint?.(x, y);
    if (!caret) return;
    const range = rangeAt(target, caret);
    if (!range || range.collapsed) return;
    const gesture = new AbortController();
    const { signal } = gesture;
    const cancel = () => gesture.abort();
    root.addEventListener("pointerleave", cancel, { signal });
    root.addEventListener("pointercancel", cancel, { signal });
    root.addEventListener(
      "pointerup",
      (up) => {
        cancel();
        if (up.button !== 0 || Math.hypot(up.clientX - x, up.clientY - y) > 3) return;
        const selection = root.ownerDocument.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      },
      { signal },
    );
  });
}

export function messageParagraphRange(target: Element, caret: CaretPosition): Range | null {
  const message = target.closest("[data-selection-message-id]");
  if (!message || target.closest("pre, table, .message-code-block, .message-citation, [data-selection-file-quote]"))
    return null;
  const block = target.closest("p, li, .message-markdown-task-body, .message-markdown-heading");
  if (!block || !message.contains(block) || !block.contains(caret.offsetNode)) return null;
  const range = block.ownerDocument.createRange();
  range.selectNodeContents(block);
  for (const boundary of block.querySelectorAll("br, :scope > :is(ul, ol, p, pre, blockquote, div, section, table)")) {
    if (!range.intersectsNode(boundary)) continue;
    if (boundary.compareDocumentPosition(caret.offsetNode) & Node.DOCUMENT_POSITION_FOLLOWING) {
      range.setStartAfter(boundary);
    } else {
      range.setEndBefore(boundary);
      break;
    }
  }
  const inline = block.querySelectorAll(
    ".message-link, .message-reference-chip, .message-file-reference, .message-citation",
  );
  return Array.from(inline).some((item) => range.intersectsNode(item)) ? range : null;
}
