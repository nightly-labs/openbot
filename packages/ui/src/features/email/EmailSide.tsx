import { EMAIL_LIMITS, type EmailAccount, type EmailFolder, type EmailTag } from "@openbot/contracts/ipc";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  AtSign,
  Button,
  CheckCheck,
  ChevronRight,
  ConfirmDialog,
  Dialog,
  DropdownMenu,
  FilePen,
  Folder,
  FolderInput,
  FolderPlus,
  IconButton,
  Inbox,
  Input,
  Mail,
  Pencil,
  PencilLine,
  Plus,
  Send,
  Smile,
  Star,
  Trash2,
} from "@openbot/ui";
import { PanelResizer } from "@openbot/ui/components/PanelResizer";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show, untrack } from "solid-js";
import { AliasDialog } from "./EmailAliases";
import { ConnectAccount } from "./EmailConnect";
import { FolderMark, MenuMark, MoreMenu, SideMenu, SideRow, TagMark } from "./EmailParts";
import { RenameDialog } from "./EmailRename";
import { EmailRulesDialog, emailRuleCount } from "./EmailRules";
import {
  EMAIL_KEYS,
  EMAIL_PLACE_NAMES,
  type EmailModel,
  type EmailPlace,
  type EmailSystemPlace,
  FOLDER_ICONS,
  TAG_COLORS,
} from "./email-model";
import {
  type EmailOrderItem,
  type EmailViewState,
  folderTarget,
  INBOX_TARGET,
  sectionTarget,
  tagTarget,
} from "./email-state";

function NameField(props: {
  name: string;
  label: string;
  maxLength: number;
  onCommit: (name: string) => boolean;
  onCancel: () => void;
}) {
  const [name, setName] = createSignal(untrack(() => props.name));
  let done = false;
  const finish = (save: boolean, leaving: boolean) => {
    if (done) return;
    done = true;
    if (!save) props.onCancel();
    else if (!props.onCommit(name())) {
      done = false;
      if (leaving) props.onCancel();
    }
  };
  return (
    <Input
      size="sm"
      class="email-folder-input"
      aria-label={props.label}
      maxlength={props.maxLength}
      value={name()}
      onValueChange={setName}
      ref={(element) =>
        requestAnimationFrame(() => {
          element.focus();
          element.select();
        })
      }
      onBlur={() => finish(true, true)}
      onKeyDown={(event) => {
        if (event.key === "Enter") finish(true, false);
        else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          finish(false, true);
        }
      }}
    />
  );
}

function FolderNameRow(props: { view: EmailViewState; name: string; depth: number; icon?: string | null }) {
  const { t } = useText();
  return (
    <div class="email-folder-edit" style={{ "--email-depth": String(props.depth) }}>
      <span class="email-side-icon">
        <FolderMark icon={props.icon ?? null} />
      </span>
      <NameField
        name={props.name}
        label={t("email.folders.name")}
        maxLength={EMAIL_LIMITS.folderName}
        onCommit={(name) => props.view.commitNaming(name)}
        onCancel={() => props.view.cancelNaming()}
      />
    </div>
  );
}

function MarkReadItem(props: { view: EmailViewState; place: EmailPlace }) {
  const { t } = useText();
  return (
    <DropdownMenu.Item
      disabled={!props.view.canMarkRead(props.place)}
      onSelect={() => props.view.markRead(props.place)}
    >
      <CheckCheck aria-hidden="true" />
      {t("email.action.markAllRead")}
    </DropdownMenu.Item>
  );
}

function MoveItems(props: { view: EmailViewState; item: EmailOrderItem }) {
  const { t } = useText();
  return (
    <Show when={props.view.canReorder()}>
      <DropdownMenu.Separator />
      <DropdownMenu.Item
        disabled={!props.view.canMoveBy(props.item, -1)}
        onSelect={() => props.view.moveBy(props.item, -1)}
      >
        <ArrowUp aria-hidden="true" />
        {t("email.side.moveUp")}
      </DropdownMenu.Item>
      <DropdownMenu.Item
        disabled={!props.view.canMoveBy(props.item, 1)}
        onSelect={() => props.view.moveBy(props.item, 1)}
      >
        <ArrowDown aria-hidden="true" />
        {t("email.side.moveDown")}
      </DropdownMenu.Item>
    </Show>
  );
}

function folderOrder(folder: EmailFolder, parent: string | null): EmailOrderItem {
  return { kind: "folder", accountId: folder.accountId, parent, path: folder.path };
}

function FolderItems(props: { view: EmailViewState; folder: EmailFolder; parent: string | null }) {
  const { t } = useText();
  return (
    <>
      <MarkReadItem
        view={props.view}
        place={{ kind: "folder", accountId: props.folder.accountId, path: props.folder.path }}
      />
      <DropdownMenu.Separator />
      <DropdownMenu.Item
        onSelectAfterClose={() => props.view.startNewFolder(props.folder.accountId, props.folder.path)}
      >
        <FolderPlus aria-hidden="true" />
        {t("email.folders.newInside")}
      </DropdownMenu.Item>
      <DropdownMenu.Item onSelectAfterClose={() => props.view.startRename(props.folder.accountId, props.folder.path)}>
        <Pencil aria-hidden="true" />
        {t("email.action.rename")}
      </DropdownMenu.Item>
      <FolderIconMenu view={props.view} folder={props.folder} />
      <MoveItems view={props.view} item={folderOrder(props.folder, props.parent)} />
      <Show when={props.view.folderDeletable(props.folder)}>
        <DropdownMenu.Separator />
        <DropdownMenu.Item
          class="ui-action-menu-danger"
          onSelect={() => props.view.model.deleteFolder(props.folder.accountId, props.folder.path)}
        >
          <Trash2 aria-hidden="true" />
          {t("email.folders.delete")}
        </DropdownMenu.Item>
      </Show>
    </>
  );
}

function FolderIconMenu(props: { view: EmailViewState; folder: EmailFolder }) {
  const { t } = useText();
  const pick = (icon: string | null) => props.view.model.setFolderIcon(props.folder.accountId, props.folder.path, icon);
  return (
    <DropdownMenu.Sub overlap gutter={4}>
      <DropdownMenu.SubTrigger>
        <Smile aria-hidden="true" />
        <span>{t("email.folders.icon")}</span>
        <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent class="ui-action-menu email-icon-menu" aria-label={t("email.folders.icon")}>
          <DropdownMenu.RadioGroup class="email-icon-grid" value={props.folder.icon ?? ""}>
            <For each={FOLDER_ICONS}>
              {(icon) => (
                <DropdownMenu.RadioItem
                  value={icon}
                  aria-label={t("email.folders.useIcon", { emoji: icon })}
                  onSelect={() => pick(icon)}
                >
                  {icon}
                </DropdownMenu.RadioItem>
              )}
            </For>
          </DropdownMenu.RadioGroup>
          <Show when={props.folder.icon !== null}>
            <DropdownMenu.Separator />
            <DropdownMenu.Item onSelect={() => pick(null)}>
              <Folder aria-hidden="true" />
              {t("email.folders.removeIcon")}
            </DropdownMenu.Item>
          </Show>
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}

function namingNewIn(view: EmailViewState, accountId: string, parentPath: string | null) {
  const naming = view.state.naming;
  return naming?.kind === "new" && naming.accountId === accountId && naming.parentPath === parentPath;
}

function folderBranchId(folder: EmailFolder) {
  return `email-folder-${folder.accountId}-${encodeURIComponent(folder.path)}`;
}

function FolderBranch(props: { view: EmailViewState; folder: EmailFolder; parent: string | null; depth: number }) {
  const { t } = useText();
  const place = () => ({ kind: "folder" as const, accountId: props.folder.accountId, path: props.folder.path });
  const children = () => props.view.childrenOf(props.folder.accountId, props.folder.path);
  const adding = () => namingNewIn(props.view, props.folder.accountId, props.folder.path);
  const branched = () => children().length > 0 || adding();
  const collapsed = () => props.view.isCollapsed(props.folder.accountId, props.folder.path);
  const current = () => props.view.isPlace(place());
  const target = () => folderTarget(props.folder.accountId, props.folder.path);
  const renaming = () => {
    const naming = props.view.state.naming;
    return (
      naming?.kind === "rename" && naming.accountId === props.folder.accountId && naming.path === props.folder.path
    );
  };

  return (
    <li>
      <Show
        when={!renaming()}
        fallback={
          <FolderNameRow view={props.view} name={props.folder.name} depth={props.depth} icon={props.folder.icon} />
        }
      >
        <SideMenu
          label={t("email.side.more", { name: props.folder.name })}
          menu={<FolderItems view={props.view} folder={props.folder} parent={props.parent} />}
        >
          <div
            class="email-folder-row"
            style={{ "--email-depth": String(props.depth) }}
            data-branch={branched() ? "" : undefined}
            data-collapsed={collapsed() ? "" : undefined}
          >
            <SideRow
              view={props.view}
              icon={<FolderMark icon={props.folder.icon} open={current()} />}
              name={props.folder.name}
              count={props.folder.unread}
              current={current()}
              dropTarget={target()}
              order={folderOrder(props.folder, props.parent)}
              onClick={() => props.view.setPlace(place())}
            />
            <Show when={branched()}>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                class="email-folder-toggle"
                aria-label={t("email.folders.children", { name: props.folder.name })}
                aria-expanded={collapsed() ? "false" : "true"}
                aria-controls={folderBranchId(props.folder)}
                onClick={() => props.view.toggleCollapsed(props.folder.accountId, props.folder.path)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </Show>
            <span class="email-folder-actions">
              <MoreMenu
                label={t("email.side.more", { name: props.folder.name })}
                menu={<FolderItems view={props.view} folder={props.folder} parent={props.parent} />}
              />
            </span>
          </div>
        </SideMenu>
      </Show>
      <Show when={branched()}>
        <div
          class="email-collapse"
          id={folderBranchId(props.folder)}
          data-open={collapsed() ? undefined : ""}
          inert={collapsed()}
        >
          <div>
            <ul class="email-side-list">
              <For each={children()} keyed={(entry) => entry.folder.path}>
                {(entry) => (
                  <FolderBranch
                    view={props.view}
                    folder={entry().folder}
                    parent={entry().parent}
                    depth={props.depth + 1}
                  />
                )}
              </For>
              <Show when={adding()}>
                <li>
                  <FolderNameRow view={props.view} name={t("email.folders.new")} depth={props.depth + 1} />
                </li>
              </Show>
            </ul>
          </div>
        </div>
      </Show>
    </li>
  );
}

function SideSection(props: {
  view: EmailViewState;
  section: string;
  titleId: string;
  title: string;
  menu: JSX.Element;
  action: JSX.Element;
  children: JSX.Element;
}) {
  const { t } = useText();
  const collapsed = () => props.view.isSectionCollapsed(props.section);
  const bodyId = () => `${props.titleId}-items`;
  return (
    <section class="email-side-section" aria-labelledby={props.titleId}>
      <SideMenu label={t("email.side.more", { name: props.title })} menu={props.menu}>
        <header class="email-side-head" data-collapsed={collapsed() ? "" : undefined}>
          <h3 class="email-side-title" id={props.titleId}>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="email-side-toggle"
              aria-expanded={collapsed() ? "false" : "true"}
              aria-controls={bodyId()}
              onClick={() => props.view.toggleSection(props.section)}
            >
              {props.title}
              <ChevronRight aria-hidden="true" />
            </Button>
          </h3>
          {props.action}
        </header>
      </SideMenu>
      <div class="email-collapse" id={bodyId()} data-open={collapsed() ? undefined : ""} inert={collapsed()}>
        <div>{props.children}</div>
      </div>
    </section>
  );
}

function FolderSection(props: { view: EmailViewState; account: EmailAccount; title: string; several: boolean }) {
  const { t } = useText();
  const [renameOpen, setRenameOpen] = createSignal(false);
  const [aliasesOpen, setAliasesOpen] = createSignal(false);
  const [removeOpen, setRemoveOpen] = createSignal(false);
  const [addOpen, setAddOpen] = createSignal(false);
  const mailbox = () => (props.account.name.trim() === "" ? props.account.address : props.account.name.trim());
  const canAdd = () =>
    props.view.model.canManage &&
    props.view.model.canAddMailbox &&
    props.view.accounts().length < EMAIL_LIMITS.accounts;
  const items = () => (
    <>
      <DropdownMenu.Item onSelectAfterClose={() => props.view.startNewFolder(props.account.id, null)}>
        <FolderPlus aria-hidden="true" />
        {t("email.folders.new")}
      </DropdownMenu.Item>
      <Show when={props.view.model.canManage}>
        <DropdownMenu.Separator />
        <DropdownMenu.Item onSelectAfterClose={() => setRenameOpen(true)}>
          <Pencil aria-hidden="true" />
          {t("email.rename.menu")}
        </DropdownMenu.Item>
        <DropdownMenu.Item onSelectAfterClose={() => setAliasesOpen(true)}>
          <AtSign aria-hidden="true" />
          {t("email.aliases.menu")}
        </DropdownMenu.Item>
      </Show>
      <Show when={canAdd()}>
        <DropdownMenu.Separator />
        <DropdownMenu.Item onSelectAfterClose={() => setAddOpen(true)}>
          <Plus aria-hidden="true" />
          {t("email.connect.title")}
        </DropdownMenu.Item>
      </Show>
      <Show when={props.view.model.canManage}>
        <DropdownMenu.Separator />
        <DropdownMenu.Item class="ui-action-menu-danger" onSelectAfterClose={() => setRemoveOpen(true)}>
          <Trash2 aria-hidden="true" />
          <span class="email-switcher-name">{t("email.scope.remove", { address: props.account.address })}</span>
        </DropdownMenu.Item>
      </Show>
    </>
  );
  return (
    <>
      <SideSection
        view={props.view}
        section={sectionTarget({ accountId: props.account.id })}
        titleId={`email-folders-${props.account.id}`}
        title={props.several ? mailbox() : props.title}
        menu={items()}
        action={
          <>
            <IconButton
              label={t("email.folders.newIn", { address: props.account.address })}
              size="icon-xs"
              variant="ghost"
              class="email-side-action"
              onClick={() => props.view.startNewFolder(props.account.id, null)}
            >
              <FolderPlus aria-hidden="true" />
            </IconButton>
            <MoreMenu label={t("email.side.more", { name: props.several ? mailbox() : props.title })} menu={items()} />
          </>
        }
      >
        <ul class="email-side-list">
          <For each={props.view.childrenOf(props.account.id, null)} keyed={(entry) => entry.folder.path}>
            {(entry) => <FolderBranch view={props.view} folder={entry().folder} parent={null} depth={0} />}
          </For>
          <Show when={namingNewIn(props.view, props.account.id, null)}>
            <li>
              <FolderNameRow view={props.view} name={t("email.folders.new")} depth={0} />
            </li>
          </Show>
        </ul>
      </SideSection>
      <Show when={renameOpen()}>
        <RenameDialog model={props.view.model} account={props.account} onClose={() => setRenameOpen(false)} />
      </Show>
      <Show when={aliasesOpen()}>
        <AliasDialog model={props.view.model} account={props.account} onClose={() => setAliasesOpen(false)} />
      </Show>
      <Show when={addOpen()}>
        <AddMailboxDialog model={props.view.model} onClose={() => setAddOpen(false)} />
      </Show>
      <ConfirmDialog
        open={removeOpen()}
        initialFocus="cancel"
        title={t("email.scope.removeTitle", { address: props.account.address })}
        description={t("email.scope.removeBody")}
        confirmLabel={t("email.scope.removeConfirm")}
        onCancel={() => setRemoveOpen(false)}
        onConfirm={() => {
          setRemoveOpen(false);
          props.view.model.removeAccount(props.account.id);
        }}
      />
    </>
  );
}

function AddMailboxDialog(props: { model: EmailModel; onClose: () => void }) {
  const { t } = useText();
  const close = () => props.onClose();
  return (
    <Dialog.Root
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="ui-confirm-dialog-overlay">
          <Dialog.Content as="section" class="ui-dialog-content ui-confirm-dialog">
            <Dialog.Title as="h2" class="sr-only">
              {t("email.connect.title")}
            </Dialog.Title>
            <ConnectAccount model={props.model} title={t("email.connect.title")} onDone={close} onCancel={close} />
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TagNameRow(props: { view: EmailViewState; name: string; hue: number }) {
  const { t } = useText();
  return (
    <div class="email-folder-edit">
      <span class="email-side-icon">
        <TagMark hue={props.hue} />
      </span>
      <NameField
        name={props.name}
        label={t("email.tags.name")}
        maxLength={EMAIL_LIMITS.tagName}
        onCommit={(name) => props.view.commitTagName(name)}
        onCancel={() => props.view.cancelTagNaming()}
      />
    </div>
  );
}

function TagItems(props: { view: EmailViewState; tag: EmailTag; onDelete: () => void }) {
  const { t } = useText();
  return (
    <>
      <DropdownMenu.Item onSelectAfterClose={() => props.view.startRenameTag(props.tag.id)}>
        <Pencil aria-hidden="true" />
        {t("email.action.rename")}
      </DropdownMenu.Item>
      <DropdownMenu.Sub overlap gutter={4}>
        <DropdownMenu.SubTrigger>
          <TagMark hue={props.tag.hue} />
          {t("email.tags.color")}
          <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
        </DropdownMenu.SubTrigger>
        <DropdownMenu.Portal>
          <DropdownMenu.SubContent class="ui-action-menu email-tag-menu" aria-label={t("email.tags.color")}>
            <DropdownMenu.RadioGroup
              value={String(props.tag.hue)}
              onChange={(value: string) => props.view.model.updateTag(props.tag.id, { hue: Number(value) })}
            >
              <For each={TAG_COLORS}>
                {(color) => (
                  <DropdownMenu.RadioItem value={String(color.hue)} closeOnSelect={false}>
                    <MenuMark on={props.tag.hue === color.hue} />
                    <TagMark hue={color.hue} />
                    {t(color.name)}
                  </DropdownMenu.RadioItem>
                )}
              </For>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.SubContent>
        </DropdownMenu.Portal>
      </DropdownMenu.Sub>
      <MoveItems view={props.view} item={{ kind: "tag", tagId: props.tag.id }} />
      <DropdownMenu.Separator />
      <DropdownMenu.Item class="ui-action-menu-danger" onSelect={() => props.onDelete()}>
        <Trash2 aria-hidden="true" />
        {t("email.tags.delete")}
      </DropdownMenu.Item>
    </>
  );
}

function TagRow(props: { view: EmailViewState; tag: EmailTag }) {
  const { t } = useText();
  const place = () => ({ kind: "tag" as const, tagId: props.tag.id });
  const renaming = () => {
    const naming = props.view.state.tagNaming;
    return naming?.kind === "rename" && naming.tagId === props.tag.id;
  };
  const [deleteOpen, setDeleteOpen] = createSignal(false);
  const items = () => <TagItems view={props.view} tag={props.tag} onDelete={() => setDeleteOpen(true)} />;
  return (
    <li>
      <Show when={!renaming()} fallback={<TagNameRow view={props.view} name={props.tag.name} hue={props.tag.hue} />}>
        <SideMenu label={t("email.side.more", { name: props.tag.name })} menu={items()}>
          <div class="email-folder-row">
            <SideRow
              view={props.view}
              icon={<TagMark hue={props.tag.hue} />}
              name={props.tag.name}
              current={props.view.isPlace(place())}
              dropTarget={tagTarget(props.tag.id)}
              order={{ kind: "tag", tagId: props.tag.id }}
              onClick={() => props.view.setPlace(place())}
            />
            <span class="email-folder-actions">
              <MoreMenu label={t("email.side.more", { name: props.tag.name })} menu={items()} />
            </span>
          </div>
        </SideMenu>
      </Show>
      <ConfirmDialog
        open={deleteOpen()}
        initialFocus="cancel"
        title={t("email.tags.deleteTitle", { name: props.tag.name })}
        description={t("email.tags.deleteBody")}
        confirmLabel={t("email.tags.delete")}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false);
          props.view.model.deleteTag(props.tag.id);
        }}
      />
    </li>
  );
}

function TagSection(props: { view: EmailViewState }) {
  const { t } = useText();
  const adding = () => props.view.state.tagNaming?.kind === "new";
  return (
    <SideSection
      view={props.view}
      section={sectionTarget("tags")}
      titleId="email-tags"
      title={t("email.tags.title")}
      menu={
        <DropdownMenu.Item onSelectAfterClose={() => props.view.startNewTag()}>
          <Plus aria-hidden="true" />
          {t("email.tags.new")}
        </DropdownMenu.Item>
      }
      action={
        <IconButton
          label={t("email.tags.new")}
          size="icon-xs"
          variant="ghost"
          class="email-side-action"
          onClick={() => props.view.startNewTag()}
        >
          <Plus aria-hidden="true" />
        </IconButton>
      }
    >
      <ul class="email-side-list">
        <For each={props.view.tags()} keyed={(tag) => tag.id}>
          {(tag) => <TagRow view={props.view} tag={tag()} />}
        </For>
        <Show when={adding()}>
          <li>
            <TagNameRow view={props.view} name={t("email.tags.new")} hue={props.view.nextHue()} />
          </li>
        </Show>
      </ul>
    </SideSection>
  );
}

const PLACE_ICONS: Record<EmailSystemPlace, () => JSX.Element> = {
  inbox: () => <Inbox aria-hidden="true" />,
  unread: () => <Mail aria-hidden="true" />,
  starred: () => <Star aria-hidden="true" />,
  drafts: () => <FilePen aria-hidden="true" />,
  sent: () => <Send aria-hidden="true" />,
  archive: () => <Archive aria-hidden="true" />,
};

const SIDE_PLACES: EmailSystemPlace[] = ["inbox", "unread", "starred", "drafts", "sent", "archive"];

const READABLE_PLACES: ReadonlySet<EmailSystemPlace> = new Set(["inbox", "unread"]);

function PlaceRow(props: { view: EmailViewState; place: EmailSystemPlace; count: number | undefined }) {
  const { t } = useText();
  const name = () => t(EMAIL_PLACE_NAMES[props.place]);
  const row = () => (
    <SideRow
      view={props.view}
      icon={PLACE_ICONS[props.place]()}
      name={name()}
      count={props.count}
      current={!props.view.state.composing && props.view.isPlace({ kind: props.place })}
      dropTarget={props.place === "inbox" ? INBOX_TARGET : undefined}
      onClick={() => props.view.setPlace({ kind: props.place })}
    />
  );
  return (
    <Show when={READABLE_PLACES.has(props.place)} fallback={row()}>
      <SideMenu
        label={t("email.side.more", { name: name() })}
        menu={<MarkReadItem view={props.view} place={{ kind: props.place }} />}
      >
        {row()}
      </SideMenu>
    </Show>
  );
}

export function EmailSide(props: {
  view: EmailViewState;
  width: number;
  defaultWidth: number;
  min: number;
  max: number;
  onResize: (width: number) => void;
}) {
  const { t } = useText();
  const view = props.view;
  const countOf = (place: EmailSystemPlace) => {
    if (place === "drafts") return view.draftCount();
    return place === "inbox" || place === "unread" ? view.inboxUnread() : undefined;
  };
  const sidePlaces = () => SIDE_PLACES.filter((place) => place !== "drafts" || view.model.drafts);
  const [rulesOpen, setRulesOpen] = createSignal(false);
  return (
    <nav id="email-side" class="email-side" aria-label={t("email.side.label")}>
      <PanelResizer
        class="email-resizer"
        label={t("email.side.resize")}
        controls="email-side"
        direction="left"
        value={props.width}
        defaultValue={props.defaultWidth}
        min={props.min}
        max={props.max}
        onResize={props.onResize}
        onResizeEnd={props.onResize}
      />
      <div class="email-side-scroll">
        <ul class="email-side-list">
          <li>
            <SideRow
              view={view}
              icon={<PencilLine aria-hidden="true" />}
              name={t("email.compose.new")}
              tooltip={`${t("email.compose.new")}  ${EMAIL_KEYS.compose}`}
              current={view.state.composing}
              onClick={() => view.setComposing(true)}
            />
          </li>
          <li>
            <SideRow
              view={view}
              icon={<FolderInput aria-hidden="true" />}
              name={t("email.rules.title")}
              count={emailRuleCount(view.data.overview)}
              current={rulesOpen()}
              onClick={() => setRulesOpen(true)}
            />
          </li>
        </ul>
        <ul class="email-side-list">
          <For each={sidePlaces()}>
            {(place) => (
              <li>
                <PlaceRow view={view} place={place} count={countOf(place)} />
              </li>
            )}
          </For>
        </ul>
        <For each={view.accounts()} keyed={(account) => account.id}>
          {(account) => (
            <FolderSection
              view={view}
              account={account()}
              title={t("email.folders.title")}
              several={view.accounts().length > 1}
            />
          )}
        </For>
        <TagSection view={view} />
        <span class="sr-only" aria-live="polite">
          <Show when={view.state.orderNote} keyed>
            {(note) => <span>{note.text}</span>}
          </Show>
        </span>
      </div>
      <Show when={rulesOpen()}>
        <EmailRulesDialog view={view} onClose={() => setRulesOpen(false)} />
      </Show>
    </nav>
  );
}
