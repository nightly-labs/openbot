import { Popover } from "@openbot/ui";
import { type MotionPlace, panelShownInGroup, useMenuMotion } from "@openbot/ui/menu-motion";
import type { JSX } from "@solidjs/web";
import { createSignal, createUniqueId, onCleanup } from "solid-js";
import "./rail-hover-card.css";

const OPEN_DELAY = 120;
const CLOSE_DELAY = 180;
const RAIL_GROUP = ".window-rail-group";

function typingIn(content: HTMLElement | undefined): boolean {
  const active = document.activeElement;
  return active instanceof HTMLInputElement && active.type === "text" && content?.contains(active) === true;
}

function movesToRail(event: PointerEvent): boolean {
  return event.relatedTarget instanceof Element && event.relatedTarget.closest(RAIL_GROUP) !== null;
}

let activeCardClose: (() => void) | undefined;

export function createRailHoverCard() {
  const [open, setOpen] = createSignal(false);
  const [pressed, setPressed] = createSignal(false);
  let anchor: HTMLElement | undefined;
  let content: HTMLElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pointerInside = false;
  const show = () => {
    if (activeCardClose !== close) activeCardClose?.();
    activeCardClose = close;
    setOpen(true);
  };
  const hide = () => {
    if (activeCardClose === close) activeCardClose = undefined;
    if (content?.contains(document.activeElement)) anchor?.focus();
    setPressed(false);
    setOpen(false);
  };
  const close = () => {
    clearTimeout(timer);
    hide();
  };
  const settle = (value: boolean, delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(value ? show : hide, delay);
  };
  onCleanup(() => {
    clearTimeout(timer);
    if (activeCardClose === close) activeCardClose = undefined;
  });
  const place = (): MotionPlace | undefined => {
    const group = anchor?.closest(RAIL_GROUP);
    return anchor && group ? { trigger: anchor, group } : undefined;
  };
  const inAnchor = (target: EventTarget | null) => target instanceof Node && anchor?.contains(target) === true;
  return {
    open,
    place,
    close,
    inAnchor,
    anchor: () => anchor,
    setAnchor: (element: HTMLElement) => {
      anchor = element;
    },
    setContent: (element: HTMLElement) => {
      content = element;
    },
    enter: () => {
      pointerInside = true;
      const group = place()?.group;
      settle(true, group && panelShownInGroup(group) ? 0 : OPEN_DELAY);
    },
    keep: () => {
      pointerInside = true;
      clearTimeout(timer);
    },
    leave: (event: PointerEvent) => {
      pointerInside = false;
      if (!pressed() && !typingIn(content)) settle(false, movesToRail(event) ? 0 : CLOSE_DELAY);
    },
    focusLeave: (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && content?.contains(next)) return;
      if (open() && !pressed() && !pointerInside) settle(false, CLOSE_DELAY);
    },
    press: () => {
      if (open() && pressed()) {
        close();
        return;
      }
      clearTimeout(timer);
      setPressed(true);
      show();
      queueMicrotask(() => content?.querySelector<HTMLElement>("button, input")?.focus());
    },
  };
}

export type RailHoverCard = ReturnType<typeof createRailHoverCard>;

function RailHoverCardContent(props: { card: RailHoverCard; class: string; title: string; children: JSX.Element }) {
  const titleId = `window-rail-card-title-${createUniqueId()}`;
  const motion = useMenuMotion(props.card.place);
  return (
    <Popover.Content
      ref={(element: HTMLElement) => {
        props.card.setContent(element);
        motion(element);
      }}
      class={`ui-popover-menu-surface window-rail-card ${props.class}`}
      aria-labelledby={titleId}
      onOpenAutoFocus={(event: Event) => event.preventDefault()}
      onCloseAutoFocus={(event: Event) => event.preventDefault()}
      onFocusOutside={(event: CustomEvent<{ originalEvent: FocusEvent }>) => {
        if (props.card.inAnchor(event.detail.originalEvent.target)) event.preventDefault();
      }}
      onPointerDownOutside={(event: CustomEvent<{ originalEvent: PointerEvent }>) => {
        if (props.card.inAnchor(event.detail.originalEvent.target)) event.preventDefault();
      }}
      onPointerEnter={props.card.keep}
      onFocusOut={props.card.focusLeave}
      onPointerLeave={props.card.leave}
    >
      <Popover.Title id={titleId} class="sr-only">
        {props.title}
      </Popover.Title>
      {props.children}
    </Popover.Content>
  );
}

export function RailHoverCardPopover(props: {
  card: RailHoverCard;
  class: string;
  title: string;
  children: JSX.Element;
}) {
  return (
    <Popover.Root
      open={props.card.open()}
      onOpenChange={(open) => {
        if (!open) props.card.close();
      }}
      anchorRef={props.card.anchor}
      placement="right-end"
      gutter={10}
      modal={false}
    >
      <Popover.Portal>
        <RailHoverCardContent card={props.card} class={props.class} title={props.title}>
          {props.children}
        </RailHoverCardContent>
      </Popover.Portal>
    </Popover.Root>
  );
}
