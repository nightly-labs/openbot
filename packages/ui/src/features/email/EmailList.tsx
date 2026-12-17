import type { EmailFolder } from "@openbot/contracts/ipc";
import {
  AppWindow,
  Archive,
  AtSign,
  Button,
  buttonVariants,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  ConfirmDialog,
  ContextMenu,
  DropdownMenu,
  Filter,
  FolderInput,
  FolderPlus,
  IconButton,
  Inbox,
  Input,
  Link,
  Mail,
  Pencil,
  Plus,
  Search,
  Spinner,
  Star,
  Tag,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { AliasDialog } from "./EmailAliases";
import { FolderMark, MenuMark, RowTags, SenderMark, TagMark, useEmailTime } from "./EmailParts";
import { RenameDialog } from "./EmailRename";
import { EMAIL_FILTER_NAMES, EMAIL_FILTERS, type EmailListItem, senderName } from "./email-model";
import type { EmailViewState } from "./email-state";

const PREFETCH_DELAY_MS = 150;

export function SearchField(props: { view: EmailViewState }) {
  const { t } = useText();
  let field: HTMLInputElement | undefined;
  onSettled(() => {
    field?.focus();
  });
  return (
    <label class="email-search">
      <Search aria-hidden="true" />
      <Input
        ref={field}
        aria-label={t("email.search.label")}
        placeholder={t("email.search.label")}
        value={props.view.data.query}
        onValueChange={(value) => props.view.model.setQuery(value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          props.view.setSearching(false);
        }}
        onBlur={() => {
          if (props.view.data.query === "") props.view.setSearching(false);
        }}
      />
      <IconButton
        label={t("email.search.close")}
        size="icon-xs"
        variant="ghost"
        onClick={() => props.view.setSearching(false)}
      >
        <X aria-hidden="true" />
      </IconButton>
    </label>
  );
}

function SenderMenu(props: { view: EmailViewState }) {
  const { t } = useText();
  const sender = () => props.view.state.sender;
  const total = () => props.view.senders().reduce((sum, entry) => sum + entry.count, 0);
  const entries = () => {
    const list = props.view.senders();
    const active = sender();
    if (active === null || list.some((entry) => entry.address === active)) return list;
    return [{ address: active, name: props.view.senderLabel(active), count: 0 }, ...list];
  };
  return (
    <DropdownMenu.Sub gutter={4}>
      <DropdownMenu.SubTrigger>
        <UsersRound class="size-4" aria-hidden="true" />
        <span>{t("email.filter.from")}</span>
        <Show when={sender()}>
          {(address) => <span class="ui-menu-trailing email-filter-from">{props.view.senderLabel(address())}</span>}
        </Show>
        <ChevronRight class="email-sub-chevron size-4" aria-hidden="true" />
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent class="ui-action-menu email-sender-menu" aria-label={t("email.filter.from")}>
          <DropdownMenu.RadioGroup
            value={sender() ?? ""}
            onChange={(value: string) => props.view.setSender(value === "" ? null : value)}
          >
            <DropdownMenu.RadioItem value="" closeOnSelect>
              <MenuMark on={sender() === null} />
              <span>{t("email.filter.anyone")}</span>
              <span class="ui-menu-trailing">{total()}</span>
            </DropdownMenu.RadioItem>
            <For each={entries()}>
              {(entry) => (
                <DropdownMenu.RadioItem value={entry.address} textValue={entry.name} closeOnSelect>
                  <MenuMark on={sender() === entry.address} />
                  <span class="email-sender-label">{entry.name}</span>
                  <span class="ui-menu-trailing">{entry.count}</span>
                </DropdownMenu.RadioItem>
              )}
            </For>
          </DropdownMenu.RadioGroup>
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}

export function ListFilterMenu(props: { view: EmailViewState }) {
  const { t } = useText();
  const active = () => props.view.state.filter !== "all" || props.view.state.sender !== null;
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4}>
      <DropdownMenu.Trigger
        class={`${buttonVariants({ variant: "ghost", size: "icon-sm" })} email-filter-button`}
        data-active={active() ? "" : undefined}
        aria-label={active() ? t("email.filter.on") : t("email.filter.label")}
      >
        <Filter aria-hidden="true" />
        <Show when={active()}>
          <span class="email-filter-dot" aria-hidden="true" />
        </Show>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="email-filter-menu">
          <DropdownMenu.RadioGroup
            value={props.view.state.filter}
            onChange={(value: string) => {
              const filter = EMAIL_FILTERS.find((candidate) => candidate === value);
              if (filter) props.view.setFilter(filter);
            }}
          >
            <For each={EMAIL_FILTERS}>
              {(filter) => (
                <DropdownMenu.RadioItem value={filter} closeOnSelect={false}>
                  <MenuMark on={props.view.state.filter === filter} />
                  <span>{t(EMAIL_FILTER_NAMES[filter])}</span>
                  <span class="ui-menu-trailing">{props.view.filterCount(filter)}</span>
                </DropdownMenu.RadioItem>
              )}
            </For>
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator />
          <SenderMenu view={props.view} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function AddSenderMenu(props: { view: EmailViewState; folder: EmailFolder; labelled: boolean }) {
  const { t } = useText();
  const ruleFolder = (address: string) => props.view.ruleOf(props.folder.accountId, address)?.folderPath;
  const inFolder = (address: string) => ruleFolder(address) === props.folder.path;
  const toggle = (address: string) =>
    props.view.model.fileSender(props.folder.accountId, address, inFolder(address) ? null : props.folder.path);
  return (
    <DropdownMenu.Root placement="bottom-start" gutter={4}>
      <DropdownMenu.Trigger
        class={buttonVariants({ variant: "ghost", size: props.labelled ? "xs" : "icon-xs" })}
        aria-label={props.labelled ? undefined : t("email.senders.addTo", { folder: props.folder.name })}
      >
        <Plus aria-hidden="true" />
        <Show when={props.labelled}>{t("email.senders.add")}</Show>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="email-sender-menu">
          <For each={props.view.senders()}>
            {(entry) => (
              <DropdownMenu.CheckboxItem
                checked={inFolder(entry.address)}
                closeOnSelect={false}
                textValue={entry.name}
                onChange={() => toggle(entry.address)}
              >
                <MenuMark on={inFolder(entry.address)} />
                <span class="email-sender-label">{entry.name}</span>
                <Show
                  when={ruleFolder(entry.address) !== undefined && !inFolder(entry.address)}
                  fallback={<span class="ui-menu-trailing">{entry.count}</span>}
                >
                  <span class="ui-menu-trailing">
                    {props.view.pathLabel(props.folder.accountId, ruleFolder(entry.address) ?? "")}
                  </span>
                </Show>
              </DropdownMenu.CheckboxItem>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function FolderSenders(props: { view: EmailViewState; folder: EmailFolder }) {
  const { t } = useText();
  const rules = () => props.view.rulesIn(props.folder.accountId, props.folder.path);
  const isActive = (address: string) => props.view.state.sender === address.toLowerCase();
  return (
    <ul class="email-sender-list" aria-label={t("email.senders.label", { folder: props.folder.name })}>
      <For each={rules()}>
        {(rule) => (
          <li class="email-sender-chip">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="email-sender-chip-name"
              aria-pressed={isActive(rule.address) ? "true" : "false"}
              onClick={() => props.view.setSender(isActive(rule.address) ? null : rule.address)}
            >
              {props.view.senderLabel(rule.address)}
            </Button>
            <IconButton
              label={t("email.senders.stop", {
                name: props.view.senderLabel(rule.address),
                folder: props.folder.name,
              })}
              size="icon-xs"
              variant="ghost"
              onClick={() => props.view.model.fileSender(rule.accountId, rule.address, null)}
            >
              <X aria-hidden="true" />
            </IconButton>
          </li>
        )}
      </For>
      <li>
        <AddSenderMenu view={props.view} folder={props.folder} labelled={rules().length === 0} />
      </li>
    </ul>
  );
}

export function SenderStrip(props: { view: EmailViewState }) {
  const { t } = useText();
  const folder = () => props.view.viewedFolder();
  const looseSender = () => {
    const address = props.view.state.sender;
    const viewed = folder();
    if (address === null) return null;
    if (
      viewed &&
      props.view.rulesIn(viewed.accountId, viewed.path).some((rule) => rule.address.toLowerCase() === address)
    )
      return null;
    return address;
  };
  const filterName = () => {
    const filter = props.view.state.filter;
    return filter === "all" ? null : t(EMAIL_FILTER_NAMES[filter]);
  };
  return (
    <Show when={folder() !== undefined || looseSender() !== null || filterName() !== null}>
      <div class="email-senders">
        <Show when={filterName()}>
          {(name) => (
            <span class="email-sender-chip" data-filter="">
              <span class="email-sender-chip-name">{name()}</span>
              <IconButton
                label={t("email.filter.remove", { name: name() })}
                size="icon-xs"
                variant="ghost"
                onClick={() => props.view.setFilter("all")}
              >
                <X aria-hidden="true" />
              </IconButton>
            </span>
          )}
        </Show>
        <Show when={looseSender()}>
          {(address) => (
            <span class="email-sender-chip" data-filter="">
              <span class="email-sender-chip-name">
                {t("email.filter.fromName", { name: props.view.senderLabel(address()) })}
              </span>
              <IconButton
                label={t("email.filter.showAnyone")}
                size="icon-xs"
                variant="ghost"
                onClick={() => props.view.setSender(null)}
              >
                <X aria-hidden="true" />
              </IconButton>
            </span>
          )}
        </Show>
        <Show when={folder()}>{(viewed) => <FolderSenders view={props.view} folder={viewed()} />}</Show>
      </div>
    </Show>
  );
}

function FolderTargets(props: {
  view: EmailViewState;
  accountId: string;
  here: (path: string | null) => boolean;
  onPick: (path: string | null) => void;
  onNewFolder: () => void;
}) {
  const { t } = useText();
  return (
    <>
      <ContextMenu.Item disabled={props.here(null)} onSelect={() => props.onPick(null)}>
        <Inbox aria-hidden="true" />
        {t("email.place.inbox")}
        <Show when={props.here(null)}>
          <Check class="ui-menu-trailing" aria-hidden="true" />
        </Show>
      </ContextMenu.Item>
      <Show when={props.view.tree(props.accountId).length > 0}>
        <ContextMenu.Separator />
      </Show>
      <For each={props.view.tree(props.accountId)}>
        {(entry) => (
          <ContextMenu.Item
            class="email-move-item"
            style={{ "--email-depth": String(entry.depth) }}
            disabled={props.here(entry.folder.path)}
            onSelect={() => props.onPick(entry.folder.path)}
          >
            <FolderMark icon={entry.folder.icon} />
            {entry.folder.name}
            <Show when={props.here(entry.folder.path)}>
              <Check class="ui-menu-trailing" aria-hidden="true" />
            </Show>
          </ContextMenu.Item>
        )}
      </For>
      <ContextMenu.Separator />
      <ContextMenu.Item onSelectAfterClose={props.onNewFolder}>
        <FolderPlus aria-hidden="true" />
        {t("email.folders.new")}
      </ContextMenu.Item>
    </>
  );
}

export function threadHere(view: EmailViewState, item: EmailListItem) {
  return (path: string | null) => (path === null ? view.isInbox(item) : item.folderPath === path);
}

export function senderHere(view: EmailViewState, item: EmailListItem) {
  return (path: string | null) => {
    const rule = view.ruleOf(item.accountId, item.from.address);
    if (path !== null) return rule?.folderPath === path;
    return rule === undefined || rule.folderPath === view.inboxOf(item.accountId)?.path;
  };
}

export function moveTo(view: EmailViewState, item: EmailListItem, path: string | null) {
  const target = path ?? view.inboxOf(item.accountId)?.path;
  if (target !== undefined) view.move(item.key, target);
}

function ThreadRowMenu(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  const name = () => senderName(props.item.from);
  const onlySender = () => props.view.state.sender === props.item.from.address.toLowerCase();
  const tagged = (tagId: string) => props.item.tagIds.includes(tagId);
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content class="email-move-menu" aria-label={t("email.row.actions", { subject: props.item.subject })}>
        <ContextMenu.Item onSelect={() => props.view.toggleUnread(props.item)}>
          <Mail aria-hidden="true" />
          {props.item.unread ? t("email.action.markRead") : t("email.action.markUnread")}
        </ContextMenu.Item>
        <ContextMenu.Item onSelect={() => props.view.toggleStar(props.item)}>
          <Star aria-hidden="true" />
          {props.item.starred ? t("email.action.unstar") : t("email.action.star")}
        </ContextMenu.Item>
        <ContextMenu.Separator />
        <ContextMenu.Sub gutter={4}>
          <ContextMenu.SubTrigger>
            <FolderInput aria-hidden="true" />
            {t("email.action.moveTo")}
            <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
          </ContextMenu.SubTrigger>
          <ContextMenu.Portal>
            <ContextMenu.SubContent class="ui-action-menu email-move-menu" aria-label={t("email.action.moveTo")}>
              <FolderTargets
                view={props.view}
                accountId={props.item.accountId}
                here={threadHere(props.view, props.item)}
                onPick={(path) => moveTo(props.view, props.item, path)}
                onNewFolder={() => props.view.startNewFolder(props.item.accountId, null, props.item.key, false)}
              />
            </ContextMenu.SubContent>
          </ContextMenu.Portal>
        </ContextMenu.Sub>
        <ContextMenu.Sub gutter={4}>
          <ContextMenu.SubTrigger>
            <Tag aria-hidden="true" />
            {t("email.tags.title")}
            <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
          </ContextMenu.SubTrigger>
          <ContextMenu.Portal>
            <ContextMenu.SubContent class="ui-action-menu email-tag-menu" aria-label={t("email.tags.title")}>
              <For each={props.view.tags()}>
                {(tag) => (
                  <ContextMenu.Item
                    role="menuitemcheckbox"
                    aria-checked={tagged(tag.id) ? "true" : "false"}
                    closeOnSelect={false}
                    textValue={tag.name}
                    onSelect={() => props.view.toggleTag(props.item, tag.id)}
                  >
                    <MenuMark on={tagged(tag.id)} />
                    <TagMark hue={tag.hue} />
                    <span class="email-sender-label">{tag.name}</span>
                  </ContextMenu.Item>
                )}
              </For>
              <Show when={props.view.tags().length > 0}>
                <ContextMenu.Separator />
              </Show>
              <ContextMenu.Item onSelectAfterClose={() => props.view.startNewTag(props.item.key)}>
                <Plus aria-hidden="true" />
                {t("email.tags.new")}
              </ContextMenu.Item>
            </ContextMenu.SubContent>
          </ContextMenu.Portal>
        </ContextMenu.Sub>
        <ContextMenu.Sub gutter={4}>
          <ContextMenu.SubTrigger>
            <UsersRound aria-hidden="true" />
            <span class="email-sender-label">{t("email.action.allFrom", { name: name() })}</span>
            <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
          </ContextMenu.SubTrigger>
          <ContextMenu.Portal>
            <ContextMenu.SubContent
              class="ui-action-menu email-move-menu"
              aria-label={t("email.action.allFrom", { name: name() })}
            >
              <FolderTargets
                view={props.view}
                accountId={props.item.accountId}
                here={senderHere(props.view, props.item)}
                onPick={(path) => props.view.model.fileSender(props.item.accountId, props.item.from.address, path)}
                onNewFolder={() => props.view.startNewFolder(props.item.accountId, null, props.item.key, true)}
              />
            </ContextMenu.SubContent>
          </ContextMenu.Portal>
        </ContextMenu.Sub>
        <ContextMenu.Item onSelect={() => props.view.setSender(onlySender() ? null : props.item.from.address)}>
          <UserRound aria-hidden="true" />
          <span class="email-sender-label">
            {onlySender() ? t("email.action.allSenders") : t("email.action.onlyFrom", { name: name() })}
          </span>
        </ContextMenu.Item>
        <ContextMenu.Separator />
        <Show when={props.view.model.canLink}>
          <ContextMenu.Item onSelect={() => props.view.model.copyLink(props.item, "web")}>
            <Link aria-hidden="true" />
            {t("email.action.copyLink")}
          </ContextMenu.Item>
          <ContextMenu.Item onSelect={() => props.view.model.copyLink(props.item, "app")}>
            <AppWindow aria-hidden="true" />
            {t("email.action.copyAppLink")}
          </ContextMenu.Item>
        </Show>
        <ContextMenu.Item onSelect={() => props.view.archive(props.item.key)}>
          <Archive aria-hidden="true" />
          {t("email.action.archive")}
        </ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  );
}

function ThreadRow(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  const time = useEmailTime();
  const [menuOpen, setMenuOpen] = createSignal(false);
  const view = props.view;
  const tagHue = () => view.tagsOf(props.item)[0]?.hue;
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  const stopHover = () => clearTimeout(hoverTimer);
  const startHover = () => {
    stopHover();
    const key = props.item.key;
    hoverTimer = setTimeout(() => view.model.prefetch(key), PREFETCH_DELAY_MS);
  };
  onCleanup(stopHover);
  return (
    <li>
      <ContextMenu.Root modal={false} onOpenChange={setMenuOpen}>
        <ContextMenu.Trigger
          as="button"
          type="button"
          class="email-row"
          draggable="true"
          data-unread={props.item.unread ? "" : undefined}
          data-tagged={tagHue() === undefined ? undefined : ""}
          style={{ "--email-row-hue": tagHue() === undefined ? undefined : String(tagHue()) }}
          data-menu-open={menuOpen() ? "" : undefined}
          data-dragging={view.state.dragKey === props.item.key ? "" : undefined}
          aria-current={!view.state.composing && view.data.selectedKey === props.item.key ? "true" : undefined}
          onClick={() => view.select(props.item.key)}
          onPointerEnter={startHover}
          onPointerLeave={stopHover}
          onDragStart={(event: DragEvent) => {
            event.dataTransfer?.setData("text/plain", props.item.subject);
            if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
            view.startDrag(props.item.key);
          }}
          onDragEnd={() => view.endDrag()}
        >
          <span class="email-row-avatar">
            <SenderMark person={props.item.from} />
            <Show when={props.item.count > 1}>
              <span class="email-row-count" aria-hidden="true">
                {props.item.count}
              </span>
            </Show>
          </span>
          <span class="email-row-main">
            <span class="email-row-top">
              <span class="email-row-from">{senderName(props.item.from)}</span>
              <Show when={props.item.count > 1}>
                <span class="sr-only">{t("email.row.count", { count: props.item.count })}</span>
              </Show>
              <span class="email-row-when">
                <Show when={props.item.starred}>
                  <Star class="email-row-star" aria-hidden="true" />
                  <span class="sr-only">{t("email.place.starred")}</span>
                </Show>
                <span class="email-row-time">{time.row(props.item.at)}</span>
              </span>
            </span>
            <span class="email-row-line">
              <span class="email-row-subject">{props.item.subject}</span>
              <RowTags tags={view.tagsOf(props.item)} />
              <Show when={view.allInboxes() ? view.account(props.item.accountId) : undefined}>
                {(account) => <span class="email-row-account">{senderName(account())}</span>}
              </Show>
            </span>
            <span class="email-row-preview">{props.item.preview}</span>
          </span>
        </ContextMenu.Trigger>
        <ThreadRowMenu view={view} item={props.item} />
      </ContextMenu.Root>
    </li>
  );
}

function unsearchableText(view: EmailViewState): string | null {
  const ids = view.data.unsearchable;
  if (ids.length === 0) return null;
  return ids.map((id) => view.account(id)?.address ?? id).join(", ");
}

function UnsearchableNotice(props: { view: EmailViewState }) {
  const { t } = useText();
  return (
    <Show when={unsearchableText(props.view)}>
      {(mailboxes) => <div class="email-list-status">{t("email.list.unsearchable", { mailboxes: mailboxes() })}</div>}
    </Show>
  );
}

function EmptyList(props: { view: EmailViewState }) {
  const { t } = useText();
  const filtered = () =>
    props.view.data.query !== "" || props.view.state.filter !== "all" || props.view.state.sender !== null;
  const unsearchable = () => unsearchableText(props.view);
  return (
    <div class="email-empty-list">
      <Inbox aria-hidden="true" />
      <p>
        <Show when={unsearchable()} fallback={filtered() ? t("email.list.noMatch") : t("email.list.empty")}>
          {(mailboxes) => t("email.list.unsearchable", { mailboxes: mailboxes() })}
        </Show>
      </p>
      <Show when={filtered()}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            props.view.setSearching(false);
            props.view.setFilter("all");
            props.view.setSender(null);
          }}
        >
          {t("email.list.clear")}
        </Button>
      </Show>
    </div>
  );
}

const LOAD_AHEAD = "0px 0px 480px 0px";

function MoreTrigger(props: { onNear: () => void }) {
  let marker: HTMLDivElement | undefined;
  onSettled(() => {
    if (!marker || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) props.onNear();
      },
      { root: marker.closest(".email-list-scroll"), rootMargin: LOAD_AHEAD },
    );
    observer.observe(marker);
    return () => observer.disconnect();
  });
  return <div ref={marker} class="email-list-more" aria-hidden="true" />;
}

export function ThreadList(props: { view: EmailViewState }) {
  const { t } = useText();
  const view = props.view;
  return (
    <div class="email-list-scroll">
      <Show
        when={view.visible().length > 0}
        fallback={
          <Show
            when={view.data.loading}
            fallback={
              <Show when={view.data.failed} fallback={<EmptyList view={view} />}>
                <div class="email-empty-list">
                  <CircleAlert aria-hidden="true" />
                  <p>{t("email.page.loadFailed")}</p>
                </div>
              </Show>
            }
          >
            <div class="email-list-status">
              <Spinner size="sm" label={t("email.list.loading")} />
            </div>
          </Show>
        }
      >
        <UnsearchableNotice view={view} />
        <ul class="email-rows" aria-label={t("email.list.label")}>
          <For each={view.visible()} keyed={(item) => item.key}>
            {(item) => <ThreadRow view={view} item={item()} />}
          </For>
        </ul>
        <Show when={view.data.more || view.data.loading}>
          <div class="email-list-status">
            <Show when={!view.data.loading} fallback={<Spinner size="sm" label={t("email.list.loading")} />}>
              <MoreTrigger onNear={() => view.model.loadMore()} />
            </Show>
          </div>
        </Show>
      </Show>
    </div>
  );
}

export function ScopeMenu(props: { view: EmailViewState }) {
  const { t } = useText();
  const view = props.view;
  const [aliasesOpen, setAliasesOpen] = createSignal(false);
  const [renameOpen, setRenameOpen] = createSignal(false);
  const [removeOpen, setRemoveOpen] = createSignal(false);
  const account = () => view.scopeAccount();
  const place = () => (view.data.query === "" ? view.placeName(view.data.place) : t("email.search.label"));
  return (
    <h2 class="email-title">
      <Show
        when={view.model.canManage ? account() : undefined}
        fallback={<span class="email-title-text">{place()}</span>}
      >
        {(mailbox) => (
          <>
            <DropdownMenu.Root placement="bottom-start" gutter={4}>
              <DropdownMenu.Trigger
                class={`${buttonVariants({ variant: "ghost", size: "sm" })} email-title-trigger`}
                aria-label={t("email.scope.label", { place: place(), scope: mailbox().address })}
              >
                <span class="email-title-text">{place()}</span>
                <ChevronDown aria-hidden="true" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content class="email-switcher-menu">
                  <DropdownMenu.Item onSelect={() => setRenameOpen(true)}>
                    <Pencil aria-hidden="true" />
                    {t("email.rename.menu")}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item onSelect={() => setAliasesOpen(true)}>
                    <AtSign aria-hidden="true" />
                    {t("email.aliases.menu")}
                  </DropdownMenu.Item>
                  <Show when={view.model.multiAccount}>
                    <DropdownMenu.Item
                      disabled={view.data.overview?.defaultAccountId === mailbox().id}
                      onSelect={() => void view.model.setDefaultAccount(mailbox().id)}
                    >
                      <Show
                        when={view.data.overview?.defaultAccountId === mailbox().id}
                        fallback={<Star aria-hidden="true" />}
                      >
                        <Check aria-hidden="true" />
                      </Show>
                      {view.data.overview?.defaultAccountId === mailbox().id
                        ? t("email.scope.isDefault")
                        : t("email.scope.useDefault", { address: mailbox().address })}
                    </DropdownMenu.Item>
                  </Show>
                  <DropdownMenu.Separator />
                  <DropdownMenu.Item class="ui-action-menu-danger" onSelect={() => setRemoveOpen(true)}>
                    <Trash2 aria-hidden="true" />
                    <span class="email-switcher-name">{t("email.scope.remove", { address: mailbox().address })}</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            <Show when={renameOpen()}>
              <RenameDialog model={view.model} account={mailbox()} onClose={() => setRenameOpen(false)} />
            </Show>
            <Show when={aliasesOpen()}>
              <AliasDialog model={view.model} account={mailbox()} onClose={() => setAliasesOpen(false)} />
            </Show>
            <ConfirmDialog
              open={removeOpen()}
              initialFocus="cancel"
              title={t("email.scope.removeTitle", { address: mailbox().address })}
              description={t("email.scope.removeBody")}
              confirmLabel={t("email.scope.removeConfirm")}
              onCancel={() => setRemoveOpen(false)}
              onConfirm={() => {
                setRemoveOpen(false);
                view.model.removeAccount(mailbox().id);
              }}
            />
          </>
        )}
      </Show>
    </h2>
  );
}
