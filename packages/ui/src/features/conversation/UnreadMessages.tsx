import { Button, X } from "@openbot/ui";
import { Show, untrack } from "solid-js";
import { useText } from "../../text";
import { newMessagesLabel, preferredMessageScrollBehavior } from "./MessageNavigation";

export function UnreadMessagesBanner(props: {
  count: number;
  busy?: boolean;
  onJumpToUnread: () => void;
  onMarkRead?: (() => void) | undefined;
  onDismiss?: (() => void) | undefined;
}) {
  const { t } = useText();
  const label = () => newMessagesLabel(props.count, t);
  return (
    <div class="unread-messages-banner" role="status" aria-label={label()}>
      <Button
        variant="ghost"
        class="unread-messages-jump"
        type="button"
        aria-label={t("chat.newMessages.jump", { count: props.count })}
        data-cuelume-tap="navigate"
        onClick={props.onJumpToUnread}
      >
        {label()}
      </Button>
      <Show when={props.onMarkRead}>
        {(onMarkRead) => (
          <Button
            variant="ghost"
            class="unread-messages-mark-read"
            type="button"
            disabled={props.busy}
            onClick={() => onMarkRead()()}
          >
            <span class="unread-messages-mark-read-label">
              {props.busy ? t("chat.unread.marking") : t("chat.unread.markRead")}
            </span>
          </Button>
        )}
      </Show>
      <Show when={props.onDismiss}>
        {(onDismiss) => (
          <Button
            variant="ghost"
            class="unread-messages-mark-read"
            type="button"
            aria-label={t("chat.newMessages.dismiss")}
            data-cuelume-tap="close"
            onClick={() => onDismiss()()}
          >
            <span class="unread-messages-mark-read-label">
              <X class="unread-messages-dismiss-icon" aria-hidden="true" />
            </span>
          </Button>
        )}
      </Show>
    </div>
  );
}

export function UnreadMessagesDivider(props: {
  elementRef?: (element: HTMLDivElement) => void;
  animateIn?: (() => boolean) | undefined;
}) {
  const { t } = useText();
  const arrives = untrack(() => props.animateIn?.() === true);
  return (
    <div class="unread-messages-divider" data-arrive={arrives ? "" : undefined} ref={props.elementRef}>
      <hr aria-label={t("chat.unread.dividerLabel")} />
      <span>{t("chat.unread.dividerBadge")}</span>
      <hr />
    </div>
  );
}

export function scrollToUnreadBoundary(
  scrollElement: HTMLElement,
  boundary: HTMLElement,
  behavior: ScrollBehavior = preferredMessageScrollBehavior(),
): void {
  const top =
    boundary.getBoundingClientRect().top - scrollElement.getBoundingClientRect().top + scrollElement.scrollTop;
  scrollElement.scrollTo({ top: Math.max(0, top), behavior });
}

export function unreadMessagesDividerIsVisible(scrollElement: HTMLElement, divider: HTMLElement): boolean {
  if (!divider.isConnected) return false;
  const scrollBounds = scrollElement.getBoundingClientRect();
  const dividerBounds = divider.getBoundingClientRect();
  return dividerBounds.bottom > scrollBounds.top && dividerBounds.top < scrollBounds.bottom;
}
