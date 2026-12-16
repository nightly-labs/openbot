import type { EmailFolder, EmailFolderRole } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { ListResponse } from "imapflow";
import type { ImapSession } from "./email-imap";

export interface FolderList {
  folders: EmailFolder[];
  delimiter: string;
  versions: Readonly<Record<string, string>>;
  modseq: boolean;
}

const ROLE_BY_SPECIAL_USE: Readonly<Record<string, EmailFolderRole>> = {
  "\\inbox": "inbox",
  "\\sent": "sent",
  "\\drafts": "drafts",
  "\\archive": "archive",
  "\\trash": "trash",
  "\\junk": "junk",
  "\\all": "all",
  "\\flagged": "flagged",
};

function folderRole(entry: ListResponse): EmailFolderRole | null {
  if (entry.path.toUpperCase() === "INBOX") return "inbox";
  return entry.specialUse ? (ROLE_BY_SPECIAL_USE[entry.specialUse.toLowerCase()] ?? null) : null;
}

export function parentOf(path: string, delimiter: string): string | null {
  if (!delimiter) return null;
  const index = path.lastIndexOf(delimiter);
  return index > 0 ? path.slice(0, index) : null;
}

function toFolder(accountId: string, entry: ListResponse): EmailFolder | null {
  const delimiter = entry.delimiter ?? "";
  const name = entry.name || (delimiter ? (entry.path.split(delimiter).at(-1) ?? entry.path) : entry.path);
  if (!entry.path.trim() || entry.path.length > EMAIL_LIMITS.folderPath) return null;
  const parentPath = parentOf(entry.path, delimiter);
  return {
    accountId,
    path: entry.path,
    name: name.slice(0, EMAIL_LIMITS.folderName),
    parentPath: parentPath?.trim() ? parentPath : null,
    role: folderRole(entry),
    unread: entry.status?.unseen ?? 0,
    total: entry.status?.messages ?? 0,
    selectable: !entry.flags.has("\\Noselect") && !entry.flags.has("\\NonExistent"),
    icon: null,
  };
}

const VERSION_PARTS = 5;

export function versionTracksChanges(version: string | null | undefined): boolean {
  const parts = version?.split(":");
  return parts?.length === VERSION_PARTS && parts[VERSION_PARTS - 1] !== "";
}

export function versionValidity(version: string | null | undefined): string | null {
  const validity = version?.split(":")[0];
  return validity ? validity : null;
}

function folderVersion(entry: ListResponse): string {
  const status = entry.status;
  if (!status) return "";
  return [status.uidValidity, status.messages, status.unseen, status.uidNext, status.highestModseq]
    .map((part) => (part === undefined ? "" : String(part)))
    .join(":");
}

export const listFolders = Effect.fn("EmailFolders.list")(function* (session: ImapSession, accountId: string) {
  const entries = yield* session.call((client) =>
    client.list({
      statusQuery: { messages: true, unseen: true, uidNext: true, uidValidity: true, highestModseq: true },
    }),
  );
  const folders = entries
    .map((entry) => toFolder(accountId, entry))
    .filter((folder): folder is EmailFolder => folder !== null)
    .slice(0, EMAIL_LIMITS.folders);
  const delimiter = entries.find((entry) => entry.delimiter)?.delimiter ?? "/";
  const versions = Object.fromEntries(entries.map((entry) => [entry.path, folderVersion(entry)]));
  const modseq = entries.some((entry) => entry.status?.highestModseq !== undefined);
  return { folders, delimiter, versions, modseq } satisfies FolderList;
});

export function folderWithRole(list: FolderList, role: EmailFolderRole): EmailFolder | undefined {
  return list.folders.find((folder) => folder.role === role && folder.selectable);
}
