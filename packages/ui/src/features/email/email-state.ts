import {
  type DraftAttachment,
  EMAIL_FOLDER_NAME_WILDCARDS,
  type EmailAccount,
  type EmailFolder,
  type EmailTag,
  emailDraftsFolder,
  emailFolderNameAllowed,
} from "@openbot/contracts/ipc";
import { createEffect, createMemo, createStore, onCleanup, untrack } from "solid-js";
import { useText } from "../../text";
import { toast } from "../../toast";
import type { SendShortcut } from "../conversation/send-shortcut";
import type { EmailVoice } from "./EmailDictation";
import {
  accountById,
  EMAIL_PLACE_NAMES,
  type EmailChosenTemplate,
  type EmailFilter,
  type EmailFolderEntry,
  type EmailFolderIndex,
  type EmailListItem,
  type EmailModel,
  type EmailPlace,
  filterMatches,
  folderDelimiter,
  folderIndex,
  folderLabel,
  folderTree,
  freeTagHue,
  isDraftsFolder,
  listedMailboxId,
  movedTo,
  placeSources,
  roleFolder,
  ruleOf,
  sameName,
  samePlace,
  senderName,
  sortedTags,
} from "./email-model";

const NO_FOLDERS: readonly EmailFolderEntry[] = [];

export type EmailFolderNaming =
  | { kind: "new"; accountId: string; parentPath: string | null; key?: string | undefined; sender?: boolean }
  | { kind: "rename"; accountId: string; path: string };

export type EmailTagNaming = { kind: "new"; key?: string | undefined } | { kind: "rename"; tagId: string };

export type EmailOrderItem =
  | { kind: "tag"; tagId: string }
  | { kind: "folder"; accountId: string; parent: string | null; path: string };

export interface EmailComposeDraft {
  draft?: string;
  accountId: string;
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  text: string;
  template: EmailChosenTemplate | null;
  attachments: DraftAttachment[];
}

export interface EmailSender {
  address: string;
  name: string;
  count: number;
}

interface EmailViewStore {
  filter: EmailFilter;
  sender: string | null;
  composing: boolean;
  draft: EmailComposeDraft | null;
  searching: boolean;
  collapsed: string[];
  naming: EmailFolderNaming | null;
  tagNaming: EmailTagNaming | null;
  dragKey: string | null;
  dropTarget: string | null;
  ordering: EmailOrderItem | null;
  orderTarget: string | null;
  orderNote: { text: string } | null;
  replies: Record<string, string>;
  replyFiles: Record<string, DraftAttachment[]>;
  replyCc: Record<string, string[]>;
  replyBcc: Record<string, string[]>;
}

export const INBOX_TARGET = "inbox";

export function folderTarget(accountId: string, path: string): string {
  return `folder:${accountId}\u001f${path}`;
}

export function tagTarget(tagId: string): string {
  return `tag:${tagId}`;
}

export function sectionTarget(section: "tags" | { accountId: string }): string {
  return section === "tags" ? "section:tags" : `section:folders:${section.accountId}`;
}

export function orderTarget(item: EmailOrderItem): string {
  return item.kind === "tag" ? tagTarget(item.tagId) : folderTarget(item.accountId, item.path);
}

function sendersOf(threads: readonly EmailListItem[]): EmailSender[] {
  const entries = new Map<string, EmailSender>();
  for (const thread of threads) {
    const address = thread.from.address.toLowerCase();
    const entry = entries.get(address);
    if (entry) entry.count += 1;
    else entries.set(address, { address, name: senderName(thread.from), count: 1 });
  }
  return [...entries.values()].sort((left, right) => right.count - left.count || left.name.localeCompare(right.name));
}

export function createEmailView(
  model: EmailModel,
  voice?: EmailVoice,
  sendShortcut: () => SendShortcut = () => "enter",
) {
  const { t } = useText();
  const [state, setState] = createStore<EmailViewStore>({
    filter: "all",
    sender: null,
    composing: false,
    draft: null,
    searching: false,
    collapsed: [],
    naming: null,
    tagNaming: null,
    dragKey: null,
    dropTarget: null,
    ordering: null,
    orderTarget: null,
    orderNote: null,
    replies: {},
    replyFiles: {},
    replyCc: {},
    replyBcc: {},
  });

  const data = model.data;
  const overview = () => data.overview;
  const accounts = (): EmailAccount[] => overview()?.accounts ?? [];
  const tags = createMemo(() => sortedTags(overview()));
  const tagById = (tagId: string): EmailTag | undefined => overview()?.tags.find((tag) => tag.id === tagId);
  const tagsOf = (item: { tagIds: readonly string[] }) => tags().filter((tag) => item.tagIds.includes(tag.id));
  const account = (accountId: string) => accountById(overview(), accountId);
  const scope = () => listedMailboxId(overview(), data);
  const allInboxes = () => scope() === null && accounts().length > 1;
  const scopeAccount = () => {
    const accountId = scope();
    return accountId === null ? undefined : accountById(overview(), accountId);
  };
  const scopeAccounts = (): EmailAccount[] => {
    if (allInboxes()) return accounts();
    const shown = scopeAccount();
    return shown ? [shown] : [];
  };
  const inScope = (accountId: string) => {
    const current = scope();
    return current === null || current === accountId;
  };
  const folder = (accountId: string, path: string): EmailFolder | undefined =>
    overview()?.folders.find((entry) => entry.accountId === accountId && entry.path === path);
  const folderIndexes = createMemo(() => {
    const found = overview();
    const withDrafts = model.drafts;
    const indexes = new Map<string, EmailFolderIndex>();
    for (const entry of found?.accounts ?? []) {
      indexes.set(entry.id, folderIndex(folderTree(found, entry.id, withDrafts)));
    }
    return indexes;
  });
  const tree = (accountId: string): readonly EmailFolderEntry[] => folderIndexes().get(accountId)?.list ?? NO_FOLDERS;
  const childrenOf = (accountId: string, parent: string | null): readonly EmailFolderEntry[] =>
    folderIndexes().get(accountId)?.children.get(parent) ?? NO_FOLDERS;
  const pathLabel = (accountId: string, path: string) => folderLabel(overview(), accountId, path);
  const inboxOf = (accountId: string) => {
    const found = overview();
    return found ? roleFolder(found, accountId, "inbox") : undefined;
  };
  const isInbox = (item: { accountId: string; folderPath: string }) =>
    inboxOf(item.accountId)?.path === item.folderPath;

  const fromAnyone = createMemo(() =>
    data.threads.filter((item) => inScope(item.accountId) && filterMatches(state.filter, item, data.keptUnread)),
  );
  const bySender = (item: EmailListItem) => state.sender === null || item.from.address.toLowerCase() === state.sender;
  const visible = createMemo(() => fromAnyone().filter(bySender));
  const senders = createMemo(() => sendersOf(fromAnyone()));
  const filterCount = (filter: EmailFilter) =>
    data.threads.filter(
      (item) =>
        inScope(item.accountId) &&
        bySender(item) &&
        filterMatches(filter, item, filter === state.filter ? data.keptUnread : null),
    ).length;
  const selected = createMemo(() =>
    state.composing ? null : (data.threads.find((item) => item.key === data.selectedKey) ?? null),
  );
  const senderLabel = (address: string) => {
    const lower = address.toLowerCase();
    const found = data.threads.find((item) => item.from.address.toLowerCase() === lower);
    return found ? senderName(found.from) : address;
  };
  const inboxUnread = () =>
    (overview()?.folders ?? [])
      .filter((entry) => entry.role === "inbox" && inScope(entry.accountId))
      .reduce((sum, entry) => sum + entry.unread, 0);
  const starredCount = () =>
    (overview()?.folders ?? [])
      .filter((entry) => entry.role === "flagged" && inScope(entry.accountId))
      .reduce((sum, entry) => sum + entry.total, 0);
  const viewedFolder = () => {
    const place = data.place;
    if (place.kind !== "folder" || data.query !== "") return undefined;
    return folder(place.accountId, place.path);
  };
  const rulesIn = (accountId: string, path: string) =>
    (overview()?.rules ?? []).filter((rule) => rule.accountId === accountId && rule.folderPath === path);
  const placeName = (place: EmailPlace) => {
    if (place.kind === "folder") return folder(place.accountId, place.path)?.name ?? t("email.place.folder");
    if (place.kind === "tag") return tagById(place.tagId)?.name ?? t("email.place.tag");
    return t(EMAIL_PLACE_NAMES[place.kind]);
  };
  const draftCount = () =>
    accounts().reduce(
      (sum, entry) =>
        sum + (inScope(entry.id) ? (emailDraftsFolder(overview()?.folders ?? [], entry.id)?.total ?? 0) : 0),
      0,
    );
  const isDraft = (item: { accountId: string; folderPath: string }) =>
    model.drafts && isDraftsFolder(overview(), item.accountId, item.folderPath);
  const isPlace = (place: EmailPlace) => data.query === "" && samePlace(data.place, place);

  createEffect(
    () => ({
      keys: visible().map((item) => item.key),
      selectedKey: data.selectedKey,
      loading: data.loading,
      composing: state.composing,
    }),
    (current) => {
      if (current.loading || current.composing) return;
      if (current.selectedKey === null || current.keys.includes(current.selectedKey)) return;
      model.preview(null);
    },
  );

  const select = (key: string | null) => {
    setState((draft) => {
      draft.composing = false;
    });
    model.select(key);
  };
  const step = (offset: number) => {
    const list = visible();
    const index = list.findIndex((item) => item.key === data.selectedKey);
    const next = list[index < 0 ? 0 : Math.max(0, Math.min(list.length - 1, index + offset))];
    if (!next) return null;
    select(next.key);
    return next.key;
  };
  const neighborOf = (key: string) => {
    const list = visible();
    const index = list.findIndex((item) => item.key === key);
    if (index < 0) return data.selectedKey;
    return list[index + 1]?.key ?? list[index - 1]?.key ?? null;
  };
  const leaving = (key: string) => {
    if (data.selectedKey === key) model.preview(neighborOf(key));
  };
  const move = (key: string, folderPath: string) => {
    leaving(key);
    model.move(key, folderPath);
  };
  const archive = (key: string) => {
    leaving(key);
    model.archive(key);
  };
  const toggleUnread = (item: EmailListItem) => model.setFlags(item.key, { seen: item.unread });
  const toggleStar = (item: EmailListItem) => model.setFlags(item.key, { flagged: !item.starred });
  const toggleTag = (item: EmailListItem, tagId: string) => model.setTag(item.key, tagId, !item.tagIds.includes(tagId));

  const openItem = () => data.threads.find((item) => item.key === data.selectedKey);
  const placeHolds = (place: EmailPlace, item: EmailListItem) => {
    if (place.kind === "folder") return item.accountId === place.accountId && item.folderPath === place.path;
    if (place.kind === "tag") return item.tagIds.includes(place.tagId);
    return false;
  };
  const setPlace = (place: EmailPlace) => {
    const open = openItem();
    setState((draft) => {
      draft.searching = false;
      draft.composing = false;
      draft.sender = null;
    });
    if (!isPlace(place) && !(open && placeHolds(place, open))) model.preview(null);
    model.setPlace(place);
  };
  const setScope = (accountId: string) => {
    const open = openItem();
    setState((draft) => {
      draft.sender = null;
    });
    if (open && open.accountId !== accountId) model.preview(null);
    model.setAccountScope(accountId);
  };
  const showAllInboxes = () => {
    setState((draft) => {
      draft.sender = null;
    });
    model.showAllInboxes();
  };
  const setFilter = (filter: EmailFilter) =>
    setState((draft) => {
      draft.filter = filter;
    });
  const setSender = (address: string | null) =>
    setState((draft) => {
      draft.sender = address === null ? null : address.toLowerCase();
    });
  const setSearching = (searching: boolean) => {
    setState((draft) => {
      draft.searching = searching;
      if (searching) draft.composing = false;
    });
    if (!searching) model.setQuery("");
  };
  const setComposing = (composing: boolean) =>
    setState((draft) => {
      draft.composing = composing;
      draft.draft = null;
    });
  const openDraft = (saved: EmailComposeDraft) =>
    setState((draft) => {
      draft.searching = false;
      draft.composing = true;
      draft.draft = saved;
    });
  const setReply = (key: string, text: string) =>
    setState((draft) => {
      draft.replies[key] = text;
    });
  const setReplyFiles = (key: string, files: readonly DraftAttachment[]) =>
    setState((draft) => {
      if (files.length === 0) delete draft.replyFiles[key];
      else draft.replyFiles[key] = [...files];
    });
  const setReplyCc = (key: string, cc: readonly string[]) =>
    setState((draft) => {
      if (cc.length === 0) delete draft.replyCc[key];
      else draft.replyCc[key] = [...cc];
    });
  const setReplyBcc = (key: string, bcc: readonly string[]) =>
    setState((draft) => {
      if (bcc.length === 0) delete draft.replyBcc[key];
      else draft.replyBcc[key] = [...bcc];
    });
  onCleanup(() => {
    const ids = Object.values(untrack(() => state.replyFiles)).flatMap((files) => files.map((file) => file.id));
    if (ids.length > 0) model.discardFiles(ids);
  });
  const clearReply = (key: string) =>
    setState((draft) => {
      delete draft.replies[key];
      delete draft.replyFiles[key];
      delete draft.replyCc[key];
      delete draft.replyBcc[key];
    });
  const toggleCollapsedId = (id: string) =>
    setState((draft) => {
      draft.collapsed = draft.collapsed.includes(id)
        ? draft.collapsed.filter((item) => item !== id)
        : [...draft.collapsed, id];
    });
  const toggleCollapsed = (accountId: string, path: string) => toggleCollapsedId(folderTarget(accountId, path));
  const isCollapsed = (accountId: string, path: string) => state.collapsed.includes(folderTarget(accountId, path));
  const toggleSection = (id: string) => toggleCollapsedId(id);
  const isSectionCollapsed = (id: string) => state.collapsed.includes(id);

  const startNewFolder = (accountId: string, parentPath: string | null, key?: string, sender?: boolean) =>
    setState((draft) => {
      draft.tagNaming = null;
      draft.naming = { kind: "new", accountId, parentPath, key, sender: sender === true };
      const opened = new Set([sectionTarget({ accountId })]);
      if (parentPath !== null) opened.add(folderTarget(accountId, parentPath));
      draft.collapsed = draft.collapsed.filter((id) => !opened.has(id));
    });
  const startRename = (accountId: string, path: string) =>
    setState((draft) => {
      draft.tagNaming = null;
      draft.naming = { kind: "rename", accountId, path };
    });
  const cancelNaming = () =>
    setState((draft) => {
      draft.naming = null;
    });
  const warnTaken = (message: string) => toast.warning(message, { description: t("email.naming.useOther") });
  const siblingTaken = (accountId: string, parentPath: string | null, name: string, except?: string) =>
    (overview()?.folders ?? []).some(
      (entry) =>
        entry.accountId === accountId &&
        entry.parentPath === parentPath &&
        entry.path !== except &&
        sameName(entry.name, name),
    );
  const nameRefused = (accountId: string, name: string) => {
    const delimiter = folderDelimiter(overview(), accountId);
    if (emailFolderNameAllowed(name, delimiter)) return false;
    warnTaken(
      t("email.folders.badName", { characters: [...EMAIL_FOLDER_NAME_WILDCARDS, delimiter].filter(Boolean).join(" ") }),
    );
    return true;
  };
  const commitNaming = (raw: string) => {
    const naming = state.naming;
    const name = raw.trim();
    if (naming === null) return true;
    if (name === "") {
      cancelNaming();
      return true;
    }
    if (naming.kind === "rename") {
      const current = folder(naming.accountId, naming.path);
      if (current && current.name === name) {
        cancelNaming();
        return true;
      }
      if (nameRefused(naming.accountId, name)) return false;
      if (siblingTaken(naming.accountId, current?.parentPath ?? null, name, naming.path)) {
        warnTaken(t("email.folders.taken", { name }));
        return false;
      }
      cancelNaming();
      model.renameFolder(naming.accountId, naming.path, name);
      return true;
    }
    if (nameRefused(naming.accountId, name)) return false;
    if (siblingTaken(naming.accountId, naming.parentPath, name)) {
      warnTaken(t("email.folders.taken", { name }));
      return false;
    }
    cancelNaming();
    void model.createFolder(naming.accountId, naming.parentPath, name).then((path) => {
      const key = naming.key;
      if (path === null || key === undefined) return;
      const item = data.threads.find((entry) => entry.key === key);
      if (!item) return;
      if (naming.sender) model.fileSender(item.accountId, item.from.address, path);
      else move(key, path);
    });
    return true;
  };
  const unreadSources = (place: EmailPlace) => {
    const current = overview();
    return current ? placeSources(current, place).filter((entry) => inScope(entry.accountId) && entry.unread > 0) : [];
  };
  const canMarkRead = (place: EmailPlace) => unreadSources(place).length > 0;
  const markRead = (place: EmailPlace) => {
    for (const entry of unreadSources(place)) model.markRead(entry.accountId, entry.path);
  };

  const folderDeletable = (entry: EmailFolder) =>
    entry.total === 0 && childrenOf(entry.accountId, entry.path).length === 0;

  const startNewTag = (key?: string) =>
    setState((draft) => {
      draft.naming = null;
      draft.tagNaming = { kind: "new", key };
      draft.collapsed = draft.collapsed.filter((id) => id !== sectionTarget("tags"));
    });
  const startRenameTag = (tagId: string) =>
    setState((draft) => {
      draft.naming = null;
      draft.tagNaming = { kind: "rename", tagId };
    });
  const cancelTagNaming = () =>
    setState((draft) => {
      draft.tagNaming = null;
    });
  const nextHue = () => freeTagHue((overview()?.tags ?? []).map((tag) => tag.hue));
  const tagTaken = (name: string, except?: string) =>
    (overview()?.tags ?? []).some((tag) => tag.id !== except && sameName(tag.name, name));
  const commitTagName = (raw: string) => {
    const naming = state.tagNaming;
    const name = raw.trim();
    if (naming === null) return true;
    if (name === "") {
      cancelTagNaming();
      return true;
    }
    if (tagTaken(name, naming.kind === "rename" ? naming.tagId : undefined)) {
      warnTaken(t("email.tags.taken", { name }));
      return false;
    }
    cancelTagNaming();
    if (naming.kind === "rename") {
      if (tagById(naming.tagId)?.name !== name) model.updateTag(naming.tagId, { name });
      return true;
    }
    void model.createTag(name, nextHue()).then((tagId) => {
      if (tagId === null || naming.key === undefined) return;
      model.setTag(naming.key, tagId, true);
    });
    return true;
  };

  const dragged = () => data.threads.find((item) => item.key === state.dragKey);
  const canDrop = (target: string) => {
    const item = dragged();
    if (!item) return false;
    if (target === INBOX_TARGET) return !isInbox(item);
    if (target.startsWith("tag:")) return !item.tagIds.includes(target.slice(4));
    return (
      target !== folderTarget(item.accountId, item.folderPath) && target.startsWith(`folder:${item.accountId}\u001f`)
    );
  };
  const startDrag = (key: string) =>
    setState((draft) => {
      draft.dragKey = key;
    });
  const endDrag = () =>
    setState((draft) => {
      draft.dragKey = null;
      draft.dropTarget = null;
    });
  const setDropTarget = (target: string | null) =>
    setState((draft) => {
      draft.dropTarget = target;
    });
  const drop = (target: string) => {
    const item = dragged();
    const allowed = canDrop(target);
    endDrag();
    if (!item || !allowed) return false;
    if (target.startsWith("tag:")) model.setTag(item.key, target.slice(4), true);
    else if (target === INBOX_TARGET) {
      const inbox = inboxOf(item.accountId);
      if (inbox) move(item.key, inbox.path);
    } else move(item.key, target.slice(`folder:${item.accountId}\u001f`.length));
    return true;
  };

  const canReorder = () => model.canManage && model.canReorder;
  const siblingsOf = (item: EmailOrderItem): string[] =>
    item.kind === "tag"
      ? tags().map((tag) => tag.id)
      : childrenOf(item.accountId, item.parent).map((entry) => entry.folder.path);
  const orderId = (item: EmailOrderItem) => (item.kind === "tag" ? item.tagId : item.path);
  const indexOf = (item: EmailOrderItem) => siblingsOf(item).indexOf(orderId(item));
  const reorder = (item: EmailOrderItem, index: number) => {
    const siblings = siblingsOf(item);
    const next = movedTo(siblings, orderId(item), index);
    if (next.every((id, position) => id === siblings[position])) return;
    if (item.kind === "tag") model.reorderTags(next);
    else {
      const group = new Set(siblings);
      let position = 0;
      const paths = tree(item.accountId).map((entry) =>
        group.has(entry.folder.path) ? (next[position++] ?? entry.folder.path) : entry.folder.path,
      );
      model.reorderFolders(item.accountId, paths);
    }
    setState((draft) => {
      draft.orderNote = {
        text: t("email.side.moved", { position: next.indexOf(orderId(item)) + 1, total: next.length }),
      };
    });
  };
  const canMoveBy = (item: EmailOrderItem, offset: -1 | 1) => {
    const index = indexOf(item) + offset;
    return canReorder() && index >= 0 && index < siblingsOf(item).length;
  };
  const moveBy = (item: EmailOrderItem, offset: -1 | 1) => {
    if (canMoveBy(item, offset)) reorder(item, indexOf(item) + offset);
  };
  const sameGroup = (left: EmailOrderItem, right: EmailOrderItem) =>
    left.kind === "tag"
      ? right.kind === "tag"
      : right.kind === "folder" && left.accountId === right.accountId && left.parent === right.parent;
  const canOrderDrop = (target: EmailOrderItem) => {
    const source = state.ordering;
    return source !== null && sameGroup(source, target) && orderId(source) !== orderId(target);
  };
  const orderMark = (item: EmailOrderItem): "before" | "after" | undefined => {
    const source = state.ordering;
    if (!source || state.orderTarget !== orderTarget(item) || !canOrderDrop(item)) return undefined;
    return indexOf(item) < indexOf(source) ? "before" : "after";
  };
  const startOrder = (item: EmailOrderItem) =>
    setState((draft) => {
      draft.ordering = item;
      draft.orderTarget = null;
    });
  const endOrder = () =>
    setState((draft) => {
      draft.ordering = null;
      draft.orderTarget = null;
    });
  const setOrderTarget = (target: string | null) =>
    setState((draft) => {
      draft.orderTarget = target;
    });
  const dropOrder = (target: EmailOrderItem) => {
    const source = state.ordering;
    const allowed = canOrderDrop(target);
    endOrder();
    if (source && allowed) reorder(source, indexOf(target));
  };

  return {
    model,
    data,
    state,
    accounts,
    tags,
    tagById,
    tagsOf,
    account,
    scope,
    scopeAccount,
    scopeAccounts,
    allInboxes,
    folder,
    tree,
    childrenOf,
    pathLabel,
    inboxOf,
    isInbox,
    visible,
    senders,
    filterCount,
    selected,
    senderLabel,
    ruleOf: (accountId: string, address: string) => ruleOf(overview(), accountId, address),
    rulesIn,
    inboxUnread,
    starredCount,
    draftCount,
    isDraft,
    viewedFolder,
    placeName,
    isPlace,
    select,
    step,
    move,
    archive,
    toggleUnread,
    toggleStar,
    toggleTag,
    setPlace,
    setScope,
    showAllInboxes,
    setFilter,
    setSender,
    setSearching,
    setComposing,
    openDraft,
    setReply,
    setReplyFiles,
    setReplyCc,
    setReplyBcc,
    clearReply,
    toggleCollapsed,
    isCollapsed,
    toggleSection,
    isSectionCollapsed,
    canReorder,
    canMoveBy,
    moveBy,
    canOrderDrop,
    orderMark,
    startOrder,
    endOrder,
    setOrderTarget,
    dropOrder,
    startNewFolder,
    startRename,
    cancelNaming,
    commitNaming,
    folderDeletable,
    canMarkRead,
    markRead,
    startNewTag,
    startRenameTag,
    cancelTagNaming,
    commitTagName,
    nextHue,
    canDrop,
    startDrag,
    endDrag,
    setDropTarget,
    drop,
    voice,
    sendShortcut,
  };
}

export type EmailViewState = ReturnType<typeof createEmailView>;
