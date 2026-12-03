import { onCleanup } from "solid-js";

const TYPE_AHEAD_RESET_MS = 500;

function isTextEntry(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)
  );
}

export function useTypeAheadSpaceGuard(): (element: HTMLElement) => void {
  let search = "";
  let resetTimer: ReturnType<typeof setTimeout> | undefined;
  let detach: (() => void) | undefined;
  onCleanup(() => {
    clearTimeout(resetTimer);
    detach?.();
  });
  const record = (key: string) => {
    search += key;
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      search = "";
    }, TYPE_AHEAD_RESET_MS);
  };
  return (menu) => {
    detach?.();
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.isTrusted || event.key.length !== 1 || event.ctrlKey || event.metaKey) return;
      if (isTextEntry(event.target)) return;
      const continuesSearch = event.key === " " && search.trim().length > 0;
      record(event.key);
      if (!continuesSearch || event.target === menu) return;
      event.preventDefault();
      event.stopPropagation();
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: event.code, bubbles: true, cancelable: true }));
    };
    menu.addEventListener("keydown", onKeyDown, true);
    detach = () => menu.removeEventListener("keydown", onKeyDown, true);
  };
}
