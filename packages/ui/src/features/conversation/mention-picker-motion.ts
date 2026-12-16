export function trackEnteringPickerRows(list: HTMLElement): () => void {
  const rows = () => list.querySelectorAll<HTMLElement>("[data-option-key]");
  const keys = () => new Set(Array.from(rows(), (row) => row.dataset.optionKey ?? ""));
  let previous = keys();
  const observer = new MutationObserver(() => {
    const current = keys();
    for (const row of rows()) {
      if (previous.has(row.dataset.optionKey ?? "")) continue;
      row.setAttribute("data-entering", "");
      row.addEventListener("animationend", () => row.removeAttribute("data-entering"), { once: true });
    }
    previous = current;
  });
  observer.observe(list, { childList: true });
  return () => observer.disconnect();
}

const EDGE = 2;

export function trackPickerScrollFades(list: HTMLElement): () => void {
  const measure = () => {
    const remaining = list.scrollHeight - list.scrollTop - list.clientHeight;
    list.classList.toggle("scroll-fade-top", list.scrollTop > EDGE);
    list.classList.toggle("scroll-fade-bottom", remaining > EDGE);
  };
  measure();
  const observer = new MutationObserver(measure);
  observer.observe(list, { childList: true });
  list.addEventListener("scroll", measure, { passive: true });
  return () => {
    observer.disconnect();
    list.removeEventListener("scroll", measure);
  };
}

export interface MatchPart {
  text: string;
  match: boolean;
}

export function matchParts(text: string, query: string): MatchPart[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [{ text, match: false }];
  const lowered = text.toLocaleLowerCase();
  if (lowered.length !== text.length) return [{ text, match: false }];
  const parts: MatchPart[] = [];
  let cursor = 0;
  let index = lowered.indexOf(needle);
  while (index >= 0) {
    if (index > cursor) parts.push({ text: text.slice(cursor, index), match: false });
    parts.push({ text: text.slice(index, index + needle.length), match: true });
    cursor = index + needle.length;
    index = lowered.indexOf(needle, cursor);
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}
