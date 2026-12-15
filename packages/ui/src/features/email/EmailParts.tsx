import type { EmailPerson, EmailTag } from "@openbot/contracts/ipc";
import {
  AtSign,
  buttonVariants,
  Check,
  ContextMenu,
  Copy,
  DropdownMenu,
  Ellipsis,
  Folder,
  FolderOpen,
  LabelTooltip,
  LabelTooltipTrigger,
  toast,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createContext, createSignal, For, Show, untrack, useContext } from "solid-js";
import { prefersReducedMotion } from "../../utils";
import { hueOf, initials, senderName } from "./email-model";
import { type EmailOrderItem, type EmailViewState, orderTarget } from "./email-state";

export type SenderPictures = (address: string) => readonly string[];

export interface SenderPictureSource {
  list: SenderPictures;
  fail: (url: string) => void;
}

const NO_PICTURES: SenderPictureSource = { list: () => [], fail: () => undefined };

export const SenderPicturesContext = createContext<SenderPictureSource>(NO_PICTURES);

export function SenderMark(props: { person: EmailPerson; size?: "sm" | "lg" }) {
  const pictures = useContext(SenderPicturesContext);
  const [loaded, setLoaded] = createSignal<string | null>(null);
  const picture = () => pictures.list(props.person.address)[0];
  const pictureShown = () => picture() !== undefined && picture() === loaded();
  return (
    <span
      class="email-mark"
      data-size={props.size ?? "sm"}
      data-picture={pictureShown() ? "" : undefined}
      style={{ "--email-mark-hue": String(hueOf(props.person.address.toLowerCase())) }}
      aria-hidden="true"
    >
      <Show when={!pictureShown()}>
        {initials(senderName(props.person)) || props.person.address.slice(0, 1).toUpperCase()}
      </Show>
      <Show when={picture()} keyed>
        {(url) => (
          <img
            src={url}
            alt=""
            decoding="async"
            referrerpolicy="no-referrer"
            hidden={loaded() !== url}
            onLoad={() => setLoaded(url)}
            onError={() => pictures.fail(url)}
          />
        )}
      </Show>
    </span>
  );
}

export function FolderMark(props: { icon: string | null; open?: boolean }) {
  return (
    <Show
      when={props.icon}
      fallback={
        <Show when={props.open} fallback={<Folder aria-hidden="true" />}>
          <FolderOpen aria-hidden="true" />
        </Show>
      }
    >
      {(icon) => (
        <span class="email-folder-emoji" aria-hidden="true">
          {icon()}
        </span>
      )}
    </Show>
  );
}

export function TagMark(props: { hue: number }) {
  return <span class="email-tag-mark" style={{ "--email-tag-hue": String(props.hue) }} aria-hidden="true" />;
}

const ROW_TAG_LIMIT = 2;

export function RowTags(props: { tags: EmailTag[] }) {
  const hidden = () => props.tags.length - ROW_TAG_LIMIT;
  return (
    <Show when={props.tags.length > 0}>
      <span class="email-row-tags">
        <For each={props.tags.slice(0, ROW_TAG_LIMIT)}>
          {(tag) => (
            <span class="email-tag-pill" style={{ "--email-tag-hue": String(tag.hue) }}>
              {tag.name}
            </span>
          )}
        </For>
        <Show when={hidden() > 0}>
          <span class="email-tag-more">{`+${hidden()}`}</span>
        </Show>
      </span>
    </Show>
  );
}

export function MenuMark(props: { on: boolean }) {
  return (
    <span class="ui-menu-check" data-checked={props.on ? "" : undefined} aria-hidden="true">
      <Show when={props.on}>
        <Check />
      </Show>
    </span>
  );
}

export function SideMenu(props: { label: string; menu: JSX.Element; children: JSX.Element; menuClass?: string }) {
  return (
    <ContextMenu.Root modal={false}>
      <ContextMenu.Trigger as="div" class="email-side-menu">
        {props.children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content class={props.menuClass} aria-label={props.label}>
          {props.menu}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

function selectionIn(element: Element): string {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.containsNode(element, true)) return "";
  return selection.toString().trim();
}

export function EmailAddressMenu(props: { address: string; children: JSX.Element }) {
  const { t } = useText();
  const [selected, setSelected] = createSignal("");

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("common.copied"), { id: "email-copy", duration: 1_500 });
    } catch {
      toast.error(t("app.clipboard.copyFailed"), { id: "email-copy" });
    }
  }

  return (
    <ContextMenu.Root modal={false}>
      <ContextMenu.Trigger
        as="span"
        class="email-address-menu"
        onContextMenu={(event: MouseEvent & { currentTarget: HTMLElement }) =>
          setSelected(selectionIn(event.currentTarget))
        }
      >
        {props.children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content aria-label={props.address}>
          <Show when={selected()}>
            {(text) => (
              <ContextMenu.Item onSelect={() => void copy(text())}>
                <Copy aria-hidden="true" />
                {t("common.copy")}
              </ContextMenu.Item>
            )}
          </Show>
          <ContextMenu.Item onSelect={() => void copy(props.address)}>
            <AtSign aria-hidden="true" />
            {t("email.action.copyAddress")}
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

export function MoreMenu(props: { label: string; menu: JSX.Element; menuClass?: string }) {
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4}>
      <DropdownMenu.Trigger
        class={`${buttonVariants({ variant: "ghost", size: "icon-xs" })} email-folder-action`}
        aria-label={props.label}
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class={props.menuClass}>{props.menu}</DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function rowHandlers(view: EmailViewState, target: string | undefined, order: () => EmailOrderItem | undefined) {
  return {
    onDragOver(event: DragEvent) {
      const item = order();
      if (item && view.state.ordering) {
        if (!view.canOrderDrop(item)) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        view.setOrderTarget(orderTarget(item));
        return;
      }
      if (target === undefined || !view.canDrop(target)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      view.setDropTarget(target);
    },
    onDragLeave(event: DragEvent) {
      const area = event.currentTarget;
      if (area instanceof Node && event.relatedTarget instanceof Node && area.contains(event.relatedTarget)) return;
      if (target !== undefined && view.state.dropTarget === target) view.setDropTarget(null);
      const item = order();
      if (item && view.state.orderTarget === orderTarget(item)) view.setOrderTarget(null);
    },
    onDrop(event: DragEvent) {
      const item = order();
      if (item && view.state.ordering) {
        if (view.canOrderDrop(item)) event.preventDefault();
        view.dropOrder(item);
        return;
      }
      if (target === undefined) return;
      if (view.canDrop(target)) event.preventDefault();
      view.drop(target);
    },
    onDragStart(event: DragEvent) {
      const item = order();
      if (!item || !view.canReorder()) return;
      if (event.dataTransfer) {
        event.dataTransfer.setData("application/x-openbot-email-order", orderTarget(item));
        event.dataTransfer.effectAllowed = "move";
      }
      view.startOrder(item);
    },
    onDragEnd() {
      if (view.state.ordering) view.endOrder();
    },
  };
}

function isOrdering(view: EmailViewState, item: EmailOrderItem | undefined) {
  const source = view.state.ordering;
  return item !== undefined && source !== null && orderTarget(source) === orderTarget(item);
}

function dropMark(view: EmailViewState, target: string | undefined) {
  return target !== undefined && view.state.dropTarget === target ? "" : undefined;
}

export function SideRow(props: {
  view: EmailViewState;
  icon: JSX.Element;
  name: string;
  count?: number | undefined;
  current: boolean;
  dropTarget?: string | undefined;
  order?: EmailOrderItem | undefined;
  tooltip?: string | undefined;
  onClick: () => void;
}) {
  const dropTarget = untrack(() => props.dropTarget);
  const handlers = rowHandlers(props.view, dropTarget, () => props.order);
  const currentPage = () => (props.current ? "page" : undefined);
  const draggable = () => (props.order !== undefined && props.view.canReorder() ? "true" : undefined);
  const orderMark = () => (props.order === undefined ? undefined : props.view.orderMark(props.order));
  return (
    <LabelTooltip content={props.tooltip ?? props.name} placement="right" disabled={props.tooltip === undefined}>
      <LabelTooltipTrigger
        as="button"
        type="button"
        class="email-side-row"
        aria-current={currentPage()}
        data-drop={dropMark(props.view, dropTarget)}
        data-order-drop={orderMark()}
        data-ordering={isOrdering(props.view, props.order) ? "" : undefined}
        draggable={draggable()}
        onClick={() => props.onClick()}
        {...handlers}
      >
        <span class="email-side-icon">{props.icon}</span>
        <span class="email-side-name">{props.name}</span>
        <Show when={props.count}>
          <span class="email-side-count">{props.count}</span>
        </Show>
      </LabelTooltipTrigger>
    </LabelTooltip>
  );
}

export function useEmailTime() {
  const { format } = useText();
  return {
    row(at: string) {
      const date = new Date(at);
      const now = new Date();
      if (date.toDateString() === now.toDateString()) return format.date(date, { hour: "numeric", minute: "2-digit" });
      if (date.getFullYear() === now.getFullYear()) return format.date(date, { month: "short", day: "numeric" });
      return format.date(date, { year: "numeric", month: "short", day: "numeric" });
    },
    full(at: string) {
      return format.date(new Date(at), { dateStyle: "medium", timeStyle: "short" });
    },
  };
}

export function revealSelectedRow() {
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(".email-row[aria-current]")?.scrollIntoView({ block: "nearest" }),
  );
}

export function focusIn(selector: string) {
  requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());
}

export function openReply() {
  const reply = document.querySelector<HTMLElement>(".email-reading .email-composer");
  reply?.scrollIntoView({ block: "end", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  reply?.querySelector("textarea")?.focus({ preventScroll: true });
}
