import {
  canSendFromEmailAddress,
  type EmailAccount,
  type EmailMessage,
  type EmailMessageRef,
} from "@openbot/contracts/ipc";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Button,
  buttonVariants,
  Check,
  ChevronsUpDown,
  DropdownMenu,
  Ellipsis,
  File,
  FolderInput,
  FolderPlus,
  IconButton,
  Inbox,
  Kbd,
  LabelTooltip,
  LabelTooltipTrigger,
  Mail,
  MessageSquareReply,
  Plus,
  Spinner,
  Star,
  Tag,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, onCleanup, Show, untrack } from "solid-js";
import { Composer, composeContent, type EmailDraft, FromMenu } from "./EmailCompose";
import { DictationGlow } from "./EmailDictation";
import { moveTo, senderHere, threadHere } from "./EmailList";
import { FolderMark, MenuMark, openReply, revealSelectedRow, SenderMark, TagMark, useEmailTime } from "./EmailParts";
import {
  attachmentNames,
  EMAIL_KEYS,
  type EmailDraftContent,
  type EmailListItem,
  editableDraft,
  newestDraft,
  paragraphsOf,
  replyFrom,
  replyTarget,
  senderName,
  sentMessages,
  snippetOf,
  validAddresses,
} from "./email-model";
import type { EmailViewState } from "./email-state";

function MessageView(props: { message: EmailMessage; collapsed: boolean }) {
  const { t } = useText();
  const time = useEmailTime();
  const [open, setOpen] = createSignal(untrack(() => !props.collapsed));
  return (
    <article class="email-message" data-open={open() ? "" : undefined}>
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
      <Show when={open()} fallback={<p class="email-message-snippet">{snippetOf(props.message.text)}</p>}>
        <div class="email-message-body">
          <For each={paragraphsOf(props.message.text)}>{(paragraph) => <p>{paragraph}</p>}</For>
          <Show when={props.message.truncated}>
            <p class="email-message-note">{t("email.thread.truncated")}</p>
          </Show>
        </div>
      </Show>
    </article>
  );
}

const FOLD_KEEPS_FIRST = 1;
const FOLD_KEEPS_LAST = 2;

function ThreadMessages(props: { messages: EmailMessage[] }) {
  const { t } = useText();
  const [unfolded, setUnfolded] = createSignal(false);
  const hidden = () => props.messages.length - FOLD_KEEPS_FIRST - FOLD_KEEPS_LAST;
  const folded = () => !unfolded() && hidden() > 1;
  const shown = (index: number) =>
    !folded() || index < FOLD_KEEPS_FIRST || index >= props.messages.length - FOLD_KEEPS_LAST;
  return (
    <div class="email-messages">
      <For each={props.messages}>
        {(message, index) => (
          <>
            <Show when={folded() && index() === FOLD_KEEPS_FIRST}>
              <Button type="button" variant="ghost" class="email-message-fold" onClick={() => setUnfolded(true)}>
                <ChevronsUpDown class="email-message-fold-icon" aria-hidden="true" />
                {t("email.thread.earlier", { count: hidden() })}
              </Button>
            </Show>
            <Show when={shown(index())}>
              <MessageView message={message} collapsed={index() < props.messages.length - 1} />
            </Show>
          </>
        )}
      </For>
    </div>
  );
}

function Attachments(props: { names: string[] }) {
  const { t } = useText();
  return (
    <Show when={props.names.length > 0}>
      <ul class="email-files" aria-label={t("email.thread.attachments")}>
        <For each={props.names}>
          {(name) => (
            <li class="email-file">
              <File aria-hidden="true" />
              {name}
            </li>
          )}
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
              {name()} <span>{props.item.from.address}</span>
            </LabelTooltipTrigger>
          </LabelTooltip>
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
                  {label()}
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
                  {tag.name}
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
    return replyFrom(current, sent());
  };
  const initial = untrack(() => view.state.replies[key] ?? existing?.text ?? "");
  if (existing) view.model.adoptDraft(key, accountId, existing.ref);
  let lastText = initial;
  const content = (text: string, sender: string): EmailDraftContent | null => {
    if (text.trim() === "") return null;
    const reply = target();
    return {
      accountId,
      from: sender,
      to: [reply.to.address],
      cc: [],
      subject: reply.subject,
      text,
      replyTo: reply.replyTo,
    };
  };
  const save = (text: string, sender = untrack(from)) => {
    lastText = text;
    view.model.saveDraft(
      key,
      untrack(() => content(text, sender)),
    );
  };
  const changeFrom = (address: string) => {
    setChosen(address);
    if (lastText.trim() !== "") save(lastText, address);
  };
  onCleanup(() => view.model.closeDraft(key));
  return (
    <Composer
      label={t("email.compose.replyTo", { name: senderName(target().to) })}
      initial={initial}
      onTextChange={(text) => view.setReply(key, text)}
      onDraftChange={(draft) => save(draft.text)}
      draftStatus={view.model.draftStatus(key)}
      voice={view.voice}
      sendShortcut={view.sendShortcut()}
      fromField={<ReplyFrom account={account()} value={from()} onChange={changeFrom} />}
      onDiscard={() => {
        lastText = "";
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
            cc: [],
            subject: reply.subject,
            text: draft.text,
            replyTo: reply.replyTo,
          },
          () => {
            restore();
            lastText = draft.text;
            view.setReply(key, draft.text);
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
  const cc = validAddresses(saved?.cc ?? []);
  const [from, setFrom] = createSignal(untrack(() => sendableFrom(account(), saved?.from ?? "")));
  if (saved) view.model.adoptDraft(key, accountId, saved.ref);
  let last: EmailDraft = { to: saved?.to ?? [], subject: saved?.subject ?? "", text: saved?.text ?? "" };
  const save = (draft: EmailDraft, sender = untrack(from)) => {
    last = draft;
    view.model.saveDraft(key, composeContent({ accountId, from: sender, cc }, draft));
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
      initialSubject={last.subject}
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
          { accountId, from: sender, to: draft.to, cc, subject: draft.subject, text: draft.text, replyTo: null },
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

export function ReadingPane(props: { view: EmailViewState; item: EmailListItem }) {
  const { t } = useText();
  const view = props.view;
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
              <Attachments names={attachmentNames(list())} />
              <Show
                when={view.isDraft(props.item)}
                fallback={
                  <>
                    <For each={[props.item.key]} keyed>
                      {() => <ThreadMessages messages={sentMessages(list())} />}
                    </For>
                    <For each={[props.item.key]} keyed>
                      {() => <ReplyBox view={view} item={props.item} messages={list()} />}
                    </For>
                  </>
                }
              >
                <Show
                  when={editableDraft(newestDraft(list()) ?? list().at(-1))}
                  fallback={<ThreadMessages messages={list()} />}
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
