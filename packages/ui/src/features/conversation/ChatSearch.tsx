import { Button, ChevronDown, ChevronUp, Input, Search, Spinner, X } from "@openbot/ui";
import { matchesKeyboardEvent } from "@tanstack/hotkeys";
import { Show } from "solid-js";
import { useText } from "../../text";

interface ChatSearchProps {
  query: string;
  current: number;
  total: number;
  status?: "searching" | "failed" | "more" | "complete";
  onRetry?: () => void;
  inputRef: (element: HTMLInputElement) => void;
  onQueryChange: (query: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function ChatSearch(props: ChatSearchProps) {
  const { t } = useText();
  const position = () => {
    if (!props.total) return props.status === "failed" ? "" : "0/0";
    const total =
      props.status && props.status !== "complete"
        ? t("conversation.globalSearch.countMore", { shown: props.total })
        : props.total;
    return `${props.current + 1}/${total}`;
  };

  return (
    // biome-ignore lint/a11y/noRedundantRoles: Testing Library and older accessibility layers need the explicit landmark role.
    <search class="chat-search" role="search" aria-label={t("chat.search.label")}>
      <Search class="chat-search-icon" aria-hidden="true" />
      <Input
        ref={props.inputRef}
        class="chat-search-input"
        type="search"
        value={props.query}
        aria-label={t("chat.search.input")}
        autocomplete="off"
        autocapitalize="none"
        spellcheck={false}
        onValueChange={props.onQueryChange}
        onKeyDown={(event) => {
          if (event.defaultPrevented || (event.key !== "Escape" && event.key !== "Enter")) return;
          if (matchesKeyboardEvent(event, "Escape")) {
            event.preventDefault();
            event.stopPropagation();
            props.onClose();
            return;
          }
          if (!matchesKeyboardEvent(event, event.shiftKey ? "Shift+Enter" : "Enter")) return;
          event.preventDefault();
          event.shiftKey ? props.onPrevious() : props.onNext();
        }}
      />
      <span class="chat-search-position" aria-live="polite" aria-atomic="true">
        <Show when={props.status === "searching" && !props.total} fallback={position()}>
          <Spinner size="sm" />
          <span class="sr-only">{t("conversation.globalSearch.searching")}</span>
        </Show>
      </span>
      <span class="chat-search-separator" aria-hidden="true" />
      <Button
        type="button"
        variant="ghost"
        size="xs"
        class="chat-search-button"
        aria-label={t("chat.search.previous")}
        disabled={props.total === 0}
        data-cuelume-tap="navigate"
        onClick={props.onPrevious}
      >
        <ChevronUp aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        class="chat-search-button"
        aria-label={t("chat.search.next")}
        disabled={props.total === 0}
        data-cuelume-tap="navigate"
        onClick={props.onNext}
      >
        <ChevronDown aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        class="chat-search-button chat-search-close"
        aria-label={t("chat.search.close")}
        data-cuelume-tap="close"
        onClick={props.onClose}
      >
        <X aria-hidden="true" />
      </Button>
      <Show when={props.status === "failed"}>
        <div class="chat-search-failed" role="alert">
          <span>{t("conversation.globalSearch.failed")}</span>
          <Button type="button" size="xs" variant="ghost" onClick={() => props.onRetry?.()}>
            {t("common.retry")}
          </Button>
        </div>
      </Show>
    </search>
  );
}
