import { createHash } from "node:crypto";
import type { EmailOwner, EmailPerson, EmailTag, EmailThreadSummary } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS, isEmailNoReplyAddress, ownsEmailAddress } from "@openbot/contracts/ipc";
import { hasReplyPrefix, normalizeSubject } from "./email-text";

export interface ListedMessage {
  uid: number;
  folderPath: string;
  messageId: string | null;
  parents: string[];
  subject: string;
  from: EmailPerson;
  to: EmailPerson[];
  at: number;
  seen: boolean;
  flagged: boolean;
  keywords: string[];
  attachments: boolean;
  preview: string;
}

class UnionFind {
  readonly #parent: number[];

  constructor(size: number) {
    this.#parent = Array.from({ length: size }, (_, index) => index);
  }

  find(index: number): number {
    let root = index;
    while (this.#parent[root] !== root) root = this.#parent[root] ?? root;
    let current = index;
    while (this.#parent[current] !== root) {
      const next = this.#parent[current] ?? root;
      this.#parent[current] = root;
      current = next;
    }
    return root;
  }

  union(left: number, right: number): void {
    const leftRoot = this.find(left);
    const rightRoot = this.find(right);
    if (leftRoot !== rightRoot) this.#parent[rightRoot] = leftRoot;
  }
}

function counterpart(message: ListedMessage, own: EmailOwner): string {
  const from = message.from.address.toLowerCase();
  if (from && !ownsEmailAddress(own, from)) return from;
  return message.to[0]?.address.toLowerCase() ?? from;
}

export function threadId(accountId: string, rootKey: string): string {
  return createHash("sha256").update(`${accountId}\n${rootKey}`).digest("base64url").slice(0, 43);
}

export function groupMessages(messages: readonly ListedMessage[], own: EmailOwner): ListedMessage[][] {
  const groups = new UnionFind(messages.length);
  const byMessageId = new Map<string, number>();
  messages.forEach((message, index) => {
    if (message.messageId && !byMessageId.has(message.messageId)) byMessageId.set(message.messageId, index);
  });
  messages.forEach((message, index) => {
    for (const parent of message.parents) {
      const match = byMessageId.get(parent);
      if (match !== undefined) groups.union(match, index);
    }
  });
  const bySubject = new Map<string, number>();
  messages.forEach((message, index) => {
    const subject = normalizeSubject(message.subject).toLowerCase();
    if (!subject) return;
    const key = `${subject}\n${counterpart(message, own)}`;
    const known = bySubject.get(key);
    if (known === undefined) bySubject.set(key, index);
    else if (hasReplyPrefix(message.subject) || hasReplyPrefix(messages[known]?.subject ?? ""))
      groups.union(known, index);
  });
  const grouped = new Map<number, ListedMessage[]>();
  messages.forEach((message, index) => {
    const root = groups.find(index);
    const group = grouped.get(root) ?? [];
    group.push(message);
    grouped.set(root, group);
  });
  return [...grouped.values()];
}

export function summarizeThread(
  accountId: string,
  folderPath: string,
  group: readonly ListedMessage[],
  tags: readonly EmailTag[],
): EmailThreadSummary | null {
  const ordered = [...group].sort((left, right) => left.at - right.at || left.uid - right.uid);
  const root = ordered[0];
  const newest = ordered.at(-1);
  if (!root || !newest) return null;
  const knownTags = new Set(tags.map((tag) => tag.id));
  const tagIds = [...new Set(group.flatMap((message) => message.keywords))].filter((keyword) => knownTags.has(keyword));
  return {
    id: threadId(accountId, root.messageId ?? `${root.folderPath}\n${root.uid}`),
    accountId,
    folderPath,
    subject: root.subject.slice(0, EMAIL_LIMITS.subject),
    from: newest.from,
    preview: newest.preview.slice(0, EMAIL_LIMITS.preview),
    at: new Date(newest.at).toISOString(),
    unread: group.some((message) => !message.seen),
    starred: group.some((message) => message.flagged),
    attachments: group.some((message) => message.attachments),
    noReply: isEmailNoReplyAddress(newest.from.address),
    tagIds: tagIds.slice(0, EMAIL_LIMITS.tags),
    count: group.length,
    refs: ordered.slice(-EMAIL_LIMITS.refs).map((message) => ({ folderPath: message.folderPath, uid: message.uid })),
  };
}

export function summarizeThreads(
  accountId: string,
  folderPath: string,
  own: EmailOwner,
  messages: readonly ListedMessage[],
  tags: readonly EmailTag[],
): EmailThreadSummary[] {
  return groupMessages(messages, own)
    .map((group) => summarizeThread(accountId, folderPath, group, tags))
    .filter((summary): summary is EmailThreadSummary => summary !== null)
    .sort((left, right) => Date.parse(right.at) - Date.parse(left.at));
}
