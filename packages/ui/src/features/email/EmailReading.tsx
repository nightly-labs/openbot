import {
  canSendFromEmailAddress,
  EMAIL_LIMITS,
  type EmailAccount,
  type EmailMessage,
  type EmailMessageRef,
  type EmailPerson,
  emailReplyAllAddresses,
  emailReplyFrom,
} from "@openbot/contracts/ipc";
import {
  AppWindow,
  Archive,
  ArrowDown,
  ArrowUp,
  Button,
  buttonVariants,
  Check,
  ChevronsUpDown,
  Dialog,
  Download,
  DropdownMenu,
  Ellipsis,
  File,
  FileNameText,
  FolderInput,
  FolderPlus,
  IconButton,
  Inbox,
  Kbd,
  LabelTooltip,
  LabelTooltipTrigger,
  Link,
  Mail,
  MessageSquareReply,
  Plus,
  Spinner,
  Star,
  Tag,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, onCleanup, onSettled, Show, untrack } from "solid-js";
import { Composer, composeContent, type EmailDraft, FromMenu } from "./EmailCompose";
import { DictationGlow } from "./EmailDictation";
import { EmailHtmlBody, type EmailHtmlHost } from "./EmailHtmlBody";
import { moveTo, senderHere, threadHere } from "./EmailList";
import {
  EmailAddressMenu,
  FolderMark,
  MenuMark,
  openReply,
  revealSelectedRow,
  SenderMark,
  TagMark,
  useEmailTime,
} from "./EmailParts";
import type { EmailReplySuggester } from "./EmailSuggestions";
import { EmailTemplatePreview } from "./EmailTemplateMenu";
import { EMAIL_READER_INPUTS, emailTextSegments } from "./email-html";
import {
  EMAIL_KEYS,
  type EmailDraftContent,
  type EmailListItem,
  type EmailModel,
  type EmailPdfPreview,
  type EmailThreadFile,
  editableDraft,
  newestDraft,
  paragraphsOf,
  replyTarget,
  restoredDraftList,
  restoredDraftText,
  senderName,
  sentMessages,
  snippetOf,
  threadFiles,
  validAddresses,
} from "./email-model";
import type { EmailViewState } from "./email-state";

type PictureUrl = (id: string) => string | null;

function MessageText(props: { text: string; host: EmailHtmlHost }) {
  return (
    <For each={paragraphsOf(props.text)}>
      {(paragraph) => (
        <p>
          <For each={emailTextSegments(paragraph)}>
            {(segment) => (
              <Show when={segment.kind === "link" ? segment : null} fallback={segment.text}>
                {(link) => (
                  <a
                    href={link().url}
                    rel="noreferrer noopener"
                    onClick={(event) => {
                      event.preventDefault();
                      props.host.openUrl(link().url);
                    }}
                  >
                    {link().text}
                  </a>
                )}
              </Show>
            )}
          </For>
        </p>
      )}
    </For>
  );
}

function MessageView(props: {
  message: EmailMessage;
  collapsed: boolean;
  pictureUrl: PictureUrl | null;
  rich: EmailHtmlHost;
  onReaderInput: () => void;
}) {
  const { t } = useText();
  const time = useEmailTime();
  const [open, setOpen] = createSignal(untrack(() => !props.collapsed));
  return (
    <article class="email-message" data-open={open() ? "" : undefined}>
      <EmailAddressMenu address={props.message.from.address}>
        <Button
          type="button"
          variant="ghost"
          class="email-message-head"
          aria-expanded={open() ? "true" : "false"}
          onClick={() => setOpen(!open())}
        >
          <span class="email-message-from">{senderName(props.message.from)}</span>
          <span class="email-message-address">{props.message.from.address}</span>
          <span class="email-message-at">{time.full(props.message.at)}</span>
        </Button>
      </EmailAddressMenu>
      <Show when={open()} fallback={<p class="email-message-snippet">{snippetOf(props.message.text)}</p>}>
        <div class="email-message-body">
          <MessagePeople message={props.message} />
          <Show
            when={designOf(props.message, props.pictureUrl)}
            fallback={
              <Show when={props.message.html} fallback={<MessageText text={props.message.text} host={props.rich} />}>
                {(html) => (
                  <EmailHtmlBody
                    message={props.message}
                    html={html()}
                    host={props.rich}
                    onReaderInput={props.onReaderInput}
                  />
                )}
              </Show>
            }
          >
            {(design) => (
              <EmailTemplatePreview
                style={design().style}
                subject={props.message.subject}
                text={props.message.text}
                pictureUrl={design().pictureUrl}
                onReaderInput={props.onReaderInput}
              />
            )}
          </Show>
          <Show when={props.message.truncated}>
            <p class="email-message-note">{t("email.thread.truncated")}</p>
          </Show>
        </div>
      </Show>
    </article>
  );
}

function designOf(message: EmailMessage, pictureUrl: PictureUrl | null) {
  const style = message.template;
  return style && pictureUrl ? { style, pictureUrl } : null;
}

function threadPictures(view: EmailViewState): PictureUrl | null {
  const model = view.model;
  return model.templates ? (id) => model.pictureUrl(id) : null;
}

function PeopleLine(props: { label: string; people: readonly EmailPerson[] }) {
  return (
    <Show when={props.people.length > 0}>
      <div class="email-message-people-line">
        <dt>{props.label}</dt>
        <dd>
          <For each={props.people}>
            {(person, index) => (
              <>
                <EmailAddressMenu address={person.address}>
                  <span title={person.address}>{senderName(person)}</span>
                </EmailAddressMenu>
                <Show when={index() < props.people.length - 1}>{", "}</Show>
              </>
            )}
          </For>
        </dd>
      </div>
    </Show>
  );
}

function MessagePeople(props: { message: EmailMessage }) {
  const { t } = useText();
  return (
    <dl class="email-message-people">
      <PeopleLine label={t("email.compose.to")} people={props.message.to} />
      <PeopleLine label={t("email.compose.cc")} people={props.message.cc} />
      <PeopleLine label={t("email.compose.bcc")} people={props.message.bcc ?? []} />
    </dl>
  );
}

const FOLD_KEEPS_LAST = 2;

function messageKey(message: EmailMessage): string {
  return `${message.ref.folderPath}\u001f${message.ref.uid}`;
}

function newestMessageTop(scroller: HTMLElement, list: HTMLElement): number | null {
  const articles = list.querySelectorAll<HTMLElement>(":scope > article");
  const newest = articles[articles.length - 1];
  if (!newest) return null;
  const inset = Number.parseFloat(getComputedStyle(scroller).paddingTop) || 0;
  return newest.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - inset;
}

function ThreadMessages(props: { messages: EmailMessage[]; pictureUrl: PictureUrl | null; rich: EmailHtmlHost }) {
  const { t } = useText();
  const [unfolded, setUnfolded] = createSignal(false);
  const [firstShown, setFirstShown] = createSignal(true);
  const keptFirst = () => (firstShown() ? 1 : 0);
  const hidden = () => props.messages.length - keptFirst() - FOLD_KEEPS_LAST;
  const folded = () => !unfolded() && hidden() > 1;
  const shown = (index: number) => !folded() || index < keptFirst() || index >= props.messages.length - FOLD_KEEPS_LAST;
  let list: HTMLDivElement | undefined;
  let following = true;
  const stopFollowing = () => {
    following = false;
  };
  onSettled(() => {
    const messages = list;
    const scroller = messages?.closest<HTMLElement>(".email-reading-scroll");
    if (!messages || !scroller) return;
    let frame = 0;
    const showNewest = () => {
      if (!following) return;
      if (scroller.scrollHeight > scroller.clientHeight) setFirstShown(false);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = following ? newestMessageTop(scroller, messages) : null;
        if (top !== null) scroller.scrollTop = top;
      });
    };
    const observer = new ResizeObserver(showNewest);
    observer.observe(messages);
    observer.observe(scroller);
    for (const type of EMAIL_READER_INPUTS) scroller.addEventListener(type, stopFollowing, { passive: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      for (const type of EMAIL_READER_INPUTS) scroller.removeEventListener(type, stopFollowing);
    };
  });
  const unfold = () => {
    stopFollowing();
    setUnfolded(true);
  };
  return (
    <div
      class="email-messages"
      ref={(element) => {
        list = element;
      }}
    >
      <For each={props.messages} keyed={messageKey}>
        {(message, index) => (
          <>
            <Show when={folded() && index() === keptFirst()}>
              <Button type="button" variant="ghost" class="email-message-fold" onClick={unfold}>
                <ChevronsUpDown class="email-message-fold-icon" aria-hidden="true" />
                {t("email.thread.earlier", { count: hidden() })}
              </Button>
            </Show>
            <Show when={shown(index())}>
              <MessageView
                message={message()}
                collapsed={index() < props.messages.length - 1}
                pictureUrl={props.pictureUrl}
                rich={props.rich}
                onReaderInput={stopFollowing}
              />
            </Show>
          </>
        )}
      </For>
    </div>
  );
}

interface ThreadFileProps {
  model: EmailModel;
  accountId: string;
  file: EmailThreadFile;
}

function PdfDialog(props: ThreadFileProps & { name: string; onClose: () => void }) {
  const { t } = useText();
  const [url, setUrl] = createSignal<string | null>();
  onSettled(() => {
    let closed = false;
    let preview: EmailPdfPreview | null = null;
    const { ref, part } = props.file;
    void props.model.previewPdf(props.accountId, ref, part).then(
      (result) => {
        if (closed) return result?.release();
        preview = result;
        setUrl(result?.url ?? null);
      },
      () => {
        if (!closed) setUrl(null);
      },
    );
    return () => {
      closed = true;
      preview?.release();
    };
  });
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="ui-confirm-dialog-overlay">
          <Dialog.Content as="section" class="ui-dialog-content ui-confirm-dialog email-pdf-dialog">
            <header class="email-template-dialog-header">
              <Dialog.Title as="h2" class="ui-confirm-dialog-title email-file-name">
                <FileNameText name={props.name} />
              </Dialog.Title>
              <IconButton label={t("preview.panel.close")} variant="ghost" onClick={() => props.onClose()}>
                <X aria-hidden="true" />
              </IconButton>
            </header>
            <Show
              when={url()}
              fallback={
                <div class="email-list-status email-grow" role="status">
                  <Show when={url() === null} fallback={<Spinner label={t("common.loading")} />}>
                    {t("attachment.error.preview", { name: props.name })}
                  </Show>
                </div>
              }
            >
              {(src) => (
                <div class="email-pdf-viewer">
                  <iframe class="file-preview-pdf" title={props.name} src={`${src()}#navpanes=0`} />
                  <svg width="0" height="0" aria-hidden="true">
                    <filter id="email-pdf-scrollbar" color-interpolation-filters="sRGB">
                      <feComponentTransfer>
                        <feFuncR type="table" tableValues="0 .25 .5 .58 .14" />
                        <feFuncG type="table" tableValues="0 .25 .5 .58 .14" />
                        <feFuncB type="table" tableValues="0 .25 .5 .58 .14" />
                      </feComponentTransfer>
                    </filter>
                  </svg>
                </div>
              )}
            </Show>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ThreadFile(props: ThreadFileProps) {
  const { t, format } = useText();
  const [saving, setSaving] = createSignal(false);
  const [open, setOpen] = createSignal(false);
  const name = () => props.file.name || t("attachment.error.fileFallback");
  const available = () => props.model.canUseFiles && props.file.part !== "";
  const canPreview = () => available() && props.model.canPreviewPdf && props.file.pdf;
  const saveLabel = () => t("email.attachment.save", { name: name() });
  const label = () => (canPreview() ? t("attachment.preview", { name: name() }) : saveLabel());
  const save = async () => {
    if (untrack(saving)) return;
    setSaving(true);
    try {
      await props.model.saveAttachment(props.accountId, props.file.ref, props.file.part);
    } finally {
      setSaving(false);
    }
  };
  return (
    <li class="email-thread-file">
      <Button
        type="button"
        variant="ghost"
        class="email-file"
        aria-label={label()}
        aria-haspopup={canPreview() ? "dialog" : undefined}
        aria-busy={saving() && !canPreview() ? "true" : undefined}
        disabled={!available()}
        onClick={() => (canPreview() ? setOpen(true) : void save())}
      >
        <Show when={saving() && !canPreview()} fallback={<File aria-hidden="true" />}>
          <Spinner size="sm" />
        </Show>
        <span class="email-file-name">
          <FileNameText name={name()} />
        </span>
        <span class="email-file-size">{format.fileSize(props.file.size)}</span>
      </Button>
      <Show when={canPreview()}>
        <IconButton
          class="email-file-save"
          label={saveLabel()}
          variant="ghost"
          aria-busy={saving() ? "true" : undefined}
          onClick={() => void save()}
        >
          <Show when={saving()} fallback={<Download aria-hidden="true" />}>
            <Spinner size="sm" />
          </Show>
        </IconButton>
        <Show when={open()}>
          <PdfDialog
            name={name()}
            model={props.model}
            accountId={props.accountId}
            file={props.file}
            onClose={() => setOpen(false)}
          />
        </Show>
      </Show>
    </li>
  );
}

function Attachments(props: { files: EmailThreadFile[]; model: EmailModel; accountId: string }) {
  const { t } = useText();
  return (
    <Show when={props.files.length > 0}>
      <ul class="email-files" aria-label={t("email.thread.attachments")}>
        <For each={props.files} keyed={(file) => `${props.accountId}\u001f${file.key}`}>
          {(file) => <ThreadFile file={file()} model={props.model} accountId={props.accountId} />}
        </For>
      </ul>
    </Show>
  );
}

function ThreadHeading(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  const view = props.view;
  const name = () => senderName(props.item.from);
  const onlySender = () => view.state.sender === props.item.from.address.toLowerCase();
  const folderName = () =>
    view.isInbox(props.item) ? "" : view.pathLabel(props.item.accountId, props.item.folderPath);
  return (
    <header class="email-heading">
      <SenderMark person={props.item.from} size="lg" />
      <div class="email-heading-text">
        <h3>{props.item.subject}</h3>
        <p>
          <EmailAddressMenu address={props.item.from.address}>
            <LabelTooltip
              content={onlySender() ? t("email.action.allSenders") : t("email.action.onlyFrom", { name: name() })}
            >
              <LabelTooltipTrigger
                as="button"
                type="button"
                class="email-heading-sender"
                aria-pressed={onlySender() ? "true" : "false"}
                onClick={() => view.setSender(onlySender() ? null : props.item.from.address)}
              >
                {name()} <span class="email-heading-address">{props.item.from.address}</span>
              </LabelTooltipTrigger>
            </LabelTooltip>
          </EmailAddressMenu>
          <Show when={folderName()}>
            {(label) => (
              <LabelTooltip content={label()}>
                <LabelTooltipTrigger
                  as="button"
                  type="button"
                  class="email-heading-folder"
                  onClick={() =>
                    view.setPlace({ kind: "folder", accountId: props.item.accountId, path: props.item.folderPath })
                  }
                >
                  <FolderMark icon={view.folder(props.item.accountId, props.item.folderPath)?.icon ?? null} />
                  <span class="email-heading-label">{label()}</span>
                </LabelTooltipTrigger>
              </LabelTooltip>
            )}
          </Show>
          <For each={view.tagsOf(props.item)}>
            {(tag) => (
              <LabelTooltip content={t("email.tags.show", { name: tag.name })}>
                <LabelTooltipTrigger
                  as="button"
                  type="button"
                  class="email-heading-folder"
                  onClick={() => view.setPlace({ kind: "tag", tagId: tag.id })}
                >
                  <TagMark hue={tag.hue} />
                  <span class="email-heading-label">{tag.name}</span>
                </LabelTooltipTrigger>
              </LabelTooltip>
            )}
          </For>
        </p>
      </div>
    </header>
  );
}

function MoveMenu(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  const view = props.view;
  const [everyThread, setEveryThread] = createSignal(false);
  const name = () => senderName(props.item.from);
  const fromCount = () => {
    const address = props.item.from.address.toLowerCase();
    return view.data.threads.filter(
      (entry) => entry.accountId === props.item.accountId && entry.from.address.toLowerCase() === address,
    ).length;
  };
  const here = (path: string | null) =>
    everyThread() ? senderHere(view, props.item)(path) : threadHere(view, props.item)(path);
  const pick = (path: string | null) => {
    if (everyThread()) view.model.fileSender(props.item.accountId, props.item.from.address, path);
    else moveTo(view, props.item, path);
  };
  return (
    <DropdownMenu.Root
      placement="bottom-end"
      gutter={4}
      onOpenChange={(open: boolean) => {
        if (open) setEveryThread(view.ruleOf(props.item.accountId, props.item.from.address) !== undefined);
      }}
    >
      <LabelTooltip content={t("email.action.move")}>
        <DropdownMenu.Trigger
          as={LabelTooltipTrigger}
          class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          aria-label={t("email.action.move")}
        >
          <FolderInput aria-hidden="true" />
        </DropdownMenu.Trigger>
      </LabelTooltip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="email-move-menu">
          <DropdownMenu.CheckboxItem checked={everyThread()} closeOnSelect={false} onChange={setEveryThread}>
            <MenuMark on={everyThread()} />
            <span class="email-sender-label">{t("email.action.allFrom", { name: name() })}</span>
            <span class="ui-menu-trailing">{fromCount()}</span>
          </DropdownMenu.CheckboxItem>
          <DropdownMenu.Separator />
          <DropdownMenu.Item disabled={here(null)} onSelect={() => pick(null)}>
            <Inbox aria-hidden="true" />
            {t("email.place.inbox")}
            <Show when={here(null)}>
              <Check class="ui-menu-trailing" aria-hidden="true" />
            </Show>
          </DropdownMenu.Item>
          <Show when={view.tree(props.item.accountId).length > 0}>
            <DropdownMenu.Separator />
          </Show>
          <For each={view.tree(props.item.accountId)}>
            {(entry) => (
              <DropdownMenu.Item
                class="email-move-item"
                style={{ "--email-depth": String(entry.depth) }}
                disabled={here(entry.folder.path)}
                onSelect={() => pick(entry.folder.path)}
              >
                <FolderMark icon={entry.folder.icon} />
                {entry.folder.name}
                <Show when={here(entry.folder.path)}>
                  <Check class="ui-menu-trailing" aria-hidden="true" />
                </Show>
              </DropdownMenu.Item>
            )}
          </For>
          <DropdownMenu.Separator />
          <DropdownMenu.Item
            onSelectAfterClose={() =>
              view.startNewFolder(props.item.accountId, null, props.item.key, untrack(everyThread))
            }
          >
            <FolderPlus aria-hidden="true" />
            {t("email.folders.new")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function TagMenu(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  const view = props.view;
  const tagged = (tagId: string) => props.item.tagIds.includes(tagId);
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4}>
      <LabelTooltip content={t("email.tags.title")}>
        <DropdownMenu.Trigger
          as={LabelTooltipTrigger}
          class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          aria-label={t("email.tags.title")}
        >
          <Tag aria-hidden="true" />
        </DropdownMenu.Trigger>
      </LabelTooltip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="email-tag-menu">
          <For each={view.tags()}>
            {(tag) => (
              <DropdownMenu.CheckboxItem
                checked={tagged(tag.id)}
                closeOnSelect={false}
                textValue={tag.name}
                onChange={() => view.toggleTag(props.item, tag.id)}
              >
                <MenuMark on={tagged(tag.id)} />
                <TagMark hue={tag.hue} />
                <span class="email-sender-label">{tag.name}</span>
              </DropdownMenu.CheckboxItem>
            )}
          </For>
          <Show when={view.tags().length > 0}>
            <DropdownMenu.Separator />
          </Show>
          <DropdownMenu.Item onSelectAfterClose={() => view.startNewTag(props.item.key)}>
            <Plus aria-hidden="true" />
            {t("email.tags.new")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function MoreMenu(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4}>
      <LabelTooltip content={t("email.action.more")}>
        <DropdownMenu.Trigger
          as={LabelTooltipTrigger}
          class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          aria-label={t("email.action.more")}
        >
          <Ellipsis aria-hidden="true" />
        </DropdownMenu.Trigger>
      </LabelTooltip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="email-more-menu">
          <DropdownMenu.Item onSelectAfterClose={openReply}>
            <MessageSquareReply aria-hidden="true" />
            {t("email.action.reply")}
            <Kbd class="ui-menu-trailing">{EMAIL_KEYS.reply}</Kbd>
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => props.view.toggleStar(props.item)}>
            <Star aria-hidden="true" />
            {props.item.starred ? t("email.action.unstar") : t("email.action.star")}
            <Kbd class="ui-menu-trailing">{EMAIL_KEYS.star}</Kbd>
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => props.view.toggleUnread(props.item)}>
            <Mail aria-hidden="true" />
            {props.item.unread ? t("email.action.markRead") : t("email.action.markUnread")}
            <Kbd class="ui-menu-trailing">{EMAIL_KEYS.unread}</Kbd>
          </DropdownMenu.Item>
          <Show when={props.view.model.canLink}>
            <DropdownMenu.Separator />
            <DropdownMenu.Item onSelect={() => props.view.model.copyLink(props.item, "web")}>
              <Link aria-hidden="true" />
              {t("email.action.copyLink")}
            </DropdownMenu.Item>
            <DropdownMenu.Item onSelect={() => props.view.model.copyLink(props.item, "app")}>
              <AppWindow aria-hidden="true" />
              {t("email.action.copyAppLink")}
            </DropdownMenu.Item>
          </Show>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function ThreadTools(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  const view = props.view;
  const list = () => view.visible();
  const index = () => list().findIndex((entry) => entry.key === props.item.key);
  const step = (offset: number) => {
    if (view.step(offset) !== null) revealSelectedRow();
  };
  return (
    <div class="email-tools">
      <IconButton
        label={t("email.action.previous")}
        tooltip={`${t("email.action.previous")}  ${EMAIL_KEYS.previous}`}
        variant="ghost"
        disabled={index() <= 0}
        onClick={() => step(-1)}
      >
        <ArrowUp aria-hidden="true" />
      </IconButton>
      <IconButton
        label={t("email.action.next")}
        tooltip={`${t("email.action.next")}  ${EMAIL_KEYS.next}`}
        variant="ghost"
        disabled={list().length === 0 || index() >= list().length - 1}
        onClick={() => step(1)}
      >
        <ArrowDown aria-hidden="true" />
      </IconButton>
      <span class="email-grow" />
      <TagMenu view={view} item={props.item} />
      <MoveMenu view={view} item={props.item} />
      <IconButton
        label={t("email.action.archive")}
        tooltip={`${t("email.action.archive")}  ${EMAIL_KEYS.archive}`}
        variant="ghost"
        onClick={() => view.archive(props.item.key)}
      >
        <Archive aria-hidden="true" />
      </IconButton>
      <MoreMenu view={view} item={props.item} />
    </div>
  );
}

function ReplyFrom(props: { account: EmailAccount | undefined; value: string; onChange: (address: string) => void }) {
  return (
    <Show when={props.account?.aliases.length || props.account?.catchAll ? props.account : undefined}>
      {(account) => <FromMenu account={account()} value={props.value} onChange={props.onChange} />}
    </Show>
  );
}

function ReplyBox(props: { view: EmailViewState; item: EmailListItem; messages: EmailMessage[] }) {
  const { t } = useText();
  const view = props.view;
  const sent = () => sentMessages(props.messages);
  const target = () => replyTarget(props.item, sent());
  const account = () => view.account(props.item.accountId);
  const key = untrack(() => props.item.key);
  const accountId = untrack(() => props.item.accountId);
  const existing = untrack(() => plainDraft(editableDraft(newestDraft(props.messages))));
  const [chosen, setChosen] = createSignal<string | null>(existing?.from ?? null);
  const from = () => {
    const current = account();
    if (!current) return "";
    const picked = chosen();
    if (picked && canSendFromEmailAddress(current, picked)) return picked;
    return emailReplyFrom(current, sent());
  };
  const initial = untrack(() => view.state.replies[key] ?? existing?.text ?? "");
  const initialCc = untrack(() => view.state.replyCc[key] ?? validAddresses(existing?.cc ?? []));
  const initialBcc = untrack(() => view.state.replyBcc[key] ?? validAddresses(existing?.bcc ?? []));
  if (existing) view.model.adoptDraft(key, accountId, existing.ref);
  let lastText = initial;
  let lastCc = initialCc;
  let lastBcc = initialBcc;
  const content = (text: string, cc: string[], bcc: string[], sender: string): EmailDraftContent | null => {
    if (text.trim() === "") return null;
    const reply = target();
    return {
      accountId,
      from: sender,
      to: [reply.to.address],
      cc: validAddresses(cc),
      ...(bcc.length > 0 ? { bcc: validAddresses(bcc) } : {}),
      subject: reply.subject,
      text,
      replyTo: reply.replyTo,
    };
  };
  const save = (text: string, cc: string[], bcc: string[], sender = untrack(from)) => {
    lastText = text;
    lastCc = cc;
    lastBcc = bcc;
    view.model.saveDraft(
      key,
      untrack(() => content(text, cc, bcc, sender)),
    );
  };
  const changeFrom = (address: string) => {
    setChosen(address);
    if (lastText.trim() !== "") save(lastText, lastCc, lastBcc, address);
  };
  onCleanup(() => view.model.closeDraft(key));
  const suggest: EmailReplySuggester = (request, fresh) => {
    const model = view.voice?.cleanup?.model ?? null;
    return view.model.suggestReplies(
      {
        accountId,
        refs: props.messages.slice(-EMAIL_LIMITS.suggestThread).map((message) => message.ref),
        from: from(),
        instruction: request.instruction,
        draft: request.draft,
        rewrite: request.rewrite,
        provider: model?.provider ?? null,
        model: model?.id ?? null,
      },
      fresh,
    );
  };
  const suggester = () => (props.messages.length > 0 && view.model.canSuggest ? suggest : undefined);
  const fileHost = () => (view.model.canUseFiles ? view.model : undefined);
  const replyAll = () => {
    const current = account();
    return current ? emailReplyAllAddresses(current, props.messages, [target().to.address, from()]) : [];
  };
  return (
    <Composer
      label={t("email.compose.replyTo", { name: senderName(target().to) })}
      initial={initial}
      initialFiles={untrack(() => view.state.replyFiles[key] ?? [])}
      initialCc={initialCc}
      initialBcc={initialBcc}
      canBcc={view.model.canUseBcc}
      replyAll={replyAll()}
      files={fileHost()}
      onFilesChange={(files) => view.setReplyFiles(key, files)}
      onTextChange={(text) => view.setReply(key, text)}
      onCcChange={(cc) => view.setReplyCc(key, cc)}
      onBccChange={(bcc) => view.setReplyBcc(key, bcc)}
      onDraftChange={(draft) => save(draft.text, draft.cc, draft.bcc)}
      draftStatus={view.model.draftStatus(key)}
      voice={view.voice}
      suggest={suggester()}
      sendShortcut={view.sendShortcut()}
      templateModel={view.model}
      accountId={props.item.accountId}
      fromField={<ReplyFrom account={account()} value={from()} onChange={changeFrom} />}
      onDiscard={() => {
        lastText = "";
        lastCc = [];
        lastBcc = [];
        view.model.discardDraft(key);
      }}
      onSend={(draft, restore) => {
        lastText = "";
        const reply = untrack(target);
        view.model.send(
          {
            accountId,
            from: untrack(from),
            to: [reply.to.address],
            cc: draft.cc,
            ...(draft.bcc.length > 0 ? { bcc: draft.bcc } : {}),
            subject: reply.subject,
            text: draft.text,
            replyTo: reply.replyTo,
            attachments: draft.attachments.map((file) => file.id),
            ...(draft.template ? { template: draft.template.style } : {}),
            ...(draft.signature ? { signature: draft.signature } : {}),
          },
          () => {
            const newerText = untrack(() => view.state.replies[key] ?? "");
            const newerFiles = untrack(() => view.state.replyFiles[key] ?? []);
            const newerCc = untrack(() => view.state.replyCc[key] ?? []);
            const newerBcc = untrack(() => view.state.replyBcc[key] ?? []);
            restore();
            const text = restoredDraftText(draft.text, newerText);
            const cc = restoredDraftList(draft.cc, newerCc, (address) => address.toLowerCase());
            const bcc = restoredDraftList(draft.bcc, newerBcc, (address) => address.toLowerCase());
            lastText = text;
            lastCc = cc;
            lastBcc = bcc;
            view.setReply(key, text);
            view.setReplyFiles(
              key,
              restoredDraftList(draft.attachments, newerFiles, (file) => file.id),
            );
            view.setReplyCc(key, cc);
            view.setReplyBcc(key, bcc);
            if (view.data.selectedKey !== key) view.select(key);
          },
          key,
        );
        view.clearReply(key);
      }}
    />
  );
}

interface PlainDraft {
  ref: EmailMessageRef;
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  text: string;
}

function plainDraft(message: EmailMessage | undefined): PlainDraft | undefined {
  if (!message) return undefined;
  return {
    ref: { folderPath: message.ref.folderPath, uid: message.ref.uid },
    from: message.from.address,
    to: message.to.map((person) => person.address),
    cc: message.cc.map((person) => person.address),
    bcc: (message.bcc ?? []).map((person) => person.address),
    subject: message.subject,
    text: message.text,
  };
}

function sendableFrom(account: EmailAccount | undefined, address: string): string {
  if (!account) return address;
  return canSendFromEmailAddress(account, address) ? address : account.address;
}

function DraftEditor(props: { view: EmailViewState; item: EmailListItem; messages: EmailMessage[] }) {
  const { t } = useText();
  const view = props.view;
  const key = untrack(() => props.item.key);
  const accountId = untrack(() => props.item.accountId);
  const account = () => view.account(accountId);
  const saved = untrack(() => plainDraft(newestDraft(props.messages) ?? props.messages.at(-1)));
  const [from, setFrom] = createSignal(untrack(() => sendableFrom(account(), saved?.from ?? "")));
  if (saved) view.model.adoptDraft(key, accountId, saved.ref);
  let last: EmailDraft = {
    to: saved?.to ?? [],
    cc: validAddresses(saved?.cc ?? []),
    bcc: validAddresses(saved?.bcc ?? []),
    subject: saved?.subject ?? "",
    text: saved?.text ?? "",
    attachments: [],
    template: null,
  };
  const fileHost = () => (view.model.canUseFiles ? view.model : undefined);
  const save = (draft: EmailDraft, sender = untrack(from)) => {
    last = draft;
    view.model.saveDraft(key, composeContent({ accountId, from: sender }, draft));
  };
  const changeFrom = (address: string) => {
    setFrom(address);
    save(last, address);
  };
  onCleanup(() => view.model.closeDraft(key));
  return (
    <Composer
      compose
      autofocus={false}
      voice={view.voice}
      sendShortcut={view.sendShortcut()}
      class="email-composer-page"
      label={t("email.place.drafts")}
      initial={last.text}
      initialTo={last.to}
      initialCc={last.cc}
      initialBcc={last.bcc}
      canBcc={view.model.canUseBcc}
      initialSubject={last.subject}
      files={fileHost()}
      templateModel={view.model}
      accountId={accountId}
      fromField={
        <Show when={account()}>
          {(mailbox) => <FromMenu account={mailbox()} value={from()} onChange={changeFrom} />}
        </Show>
      }
      draftStatus={view.model.draftStatus(key)}
      onDraftChange={(draft) => save(draft)}
      onSend={(draft) => {
        const sender = untrack(from);
        view.model.send(
          {
            accountId,
            from: sender,
            to: draft.to,
            cc: draft.cc,
            ...(draft.bcc.length > 0 ? { bcc: draft.bcc } : {}),
            subject: draft.subject,
            text: draft.text,
            replyTo: null,
            attachments: draft.attachments.map((file) => file.id),
            ...(draft.template ? { template: draft.template.style } : {}),
            ...(draft.signature ? { signature: draft.signature } : {}),
          },
          () => view.openDraft({ accountId, from: sender, ...draft, draft: key }),
          key,
        );
        view.select(null);
      }}
      onDiscard={() => {
        view.model.discardDraft(key);
        view.select(null);
      }}
    />
  );
}

function richHost(view: EmailViewState, item: () => EmailListItem): EmailHtmlHost {
  return {
    pictureUrl: (ref, part) => view.model.inlinePictureUrl(item().accountId, ref, part),
    openUrl: (url) => view.model.openUrl(url),
    writeTo(link) {
      const accountId = item().accountId;
      view.openDraft({
        accountId,
        from: view.account(accountId)?.address ?? "",
        to: validAddresses(link.to),
        cc: [],
        bcc: [],
        subject: link.subject.slice(0, EMAIL_LIMITS.subject),
        text: "",
        template: null,
        attachments: [],
      });
    },
  };
}

export function ReadingPane(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  const view = props.view;
  const rich = richHost(view, () => props.item);
  const messages = () => {
    const open = view.data.thread;
    return open !== null && open.key === props.item.key ? open.messages : null;
  };
  return (
    <div class="email-reading">
      <DictationGlow voice={view.voice} hue={view.account(props.item.accountId)?.hue ?? 0} />
      <div class="email-reading-scroll">
        <ThreadHeading view={view} item={props.item} />
        <Show
          when={messages()}
          fallback={
            <div class="email-list-status">
              <Spinner size="sm" label={t("email.thread.loading")} />
            </div>
          }
        >
          {(list) => (
            <>
              <Attachments files={threadFiles(list())} model={view.model} accountId={props.item.accountId} />
              <Show
                when={view.isDraft(props.item)}
                fallback={
                  <>
                    <For each={[props.item.key]} keyed>
                      {() => (
                        <ThreadMessages messages={sentMessages(list())} pictureUrl={threadPictures(view)} rich={rich} />
                      )}
                    </For>
                    <For each={[props.item.key]} keyed>
                      {() => <ReplyBox view={view} item={props.item} messages={list()} />}
                    </For>
                  </>
                }
              >
                <Show
                  when={editableDraft(newestDraft(list()) ?? list().at(-1))}
                  fallback={<ThreadMessages messages={list()} pictureUrl={threadPictures(view)} rich={rich} />}
                >
                  <For each={[props.item.key]} keyed>
                    {() => <DraftEditor view={view} item={props.item} messages={list()} />}
                  </For>
                </Show>
              </Show>
            </>
          )}
        </Show>
      </div>
    </div>
  );
}
