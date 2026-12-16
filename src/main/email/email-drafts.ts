import type { EmailDraftInput, EmailMessageRef } from "@openbot/contracts/ipc";
import { emailDraftsFolder } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { StoredEmailAccount } from "./email-account-store";
import { emailError } from "./email-errors";
import type { FolderList } from "./email-folders";
import type { ImapSession } from "./email-imap";
import { composeMessage, noTemplatePictures, type ReplyHeaders, replyHeaders } from "./email-send";
import { messageIds, parseHeaderBlock } from "./email-text";

const DRAFTS_FALLBACK = "Drafts";
const DRAFT_FLAGS = ["\\Draft", "\\Seen"];
export function knownDraftsFolder(list: FolderList, accountId: string): string | null {
  return emailDraftsFolder(list.folders, accountId)?.path ?? null;
}

export const draftsFolder = Effect.fn("EmailDrafts.folder")(function* (
  session: ImapSession,
  list: FolderList,
  accountId: string,
) {
  const known = knownDraftsFolder(list, accountId);
  if (known) return { path: known, created: false };
  const created = yield* session.call((client) => client.mailboxCreate(DRAFTS_FALLBACK));
  yield* session.call((client) => client.mailboxSubscribe(created.path)).pipe(Effect.ignore);
  return { path: created.path, created: true };
});

export const draftReplyHeaders = Effect.fn("EmailDrafts.replyHeaders")(function* (
  session: ImapSession,
  ref: EmailMessageRef,
) {
  const fetched = yield* session.withMailbox(ref.folderPath, () =>
    session.call((client) =>
      client.fetchOne(String(ref.uid), { uid: true, envelope: true, headers: ["references"] }, { uid: true }),
    ),
  );
  const inReplyTo = fetched ? messageIds(fetched.envelope?.inReplyTo)[0] : undefined;
  if (!fetched || !inReplyTo) return null;
  const references = messageIds(parseHeaderBlock(fetched.headers).get("references"));
  return { inReplyTo, references: references.length > 0 ? references : [inReplyTo] } satisfies ReplyHeaders;
});

const savedUid = Effect.fn("EmailDrafts.savedUid")(function* (session: ImapSession, messageId: string) {
  const found = yield* session.call((client) => client.search({ header: { "message-id": messageId } }, { uid: true }));
  return found && found.length > 0 ? Math.max(...found) : null;
});

export const removeDraft = Effect.fn("EmailDrafts.remove")(function* (session: ImapSession, ref: EmailMessageRef) {
  yield* session.withMailbox(ref.folderPath, () =>
    session.call((client) => client.messageDelete([ref.uid], { uid: true })),
  );
});

const headersFor = Effect.fn("EmailDrafts.headersFor")(function* (session: ImapSession, input: EmailDraftInput) {
  const fromDraft = input.replaces ? draftReplyHeaders(session, input.replaces) : Effect.succeed(null);
  if (!input.replyTo) return yield* fromDraft;
  return yield* replyHeaders(session, input.replyTo).pipe(
    Effect.catch((error) => (error.code === "missing" ? fromDraft : Effect.fail(error))),
  );
});

export const writeDraft = Effect.fn("EmailDrafts.write")(function* (
  session: ImapSession,
  account: StoredEmailAccount,
  path: string,
  input: EmailDraftInput,
) {
  const replaced = input.replaces;
  if (replaced && replaced.folderPath !== path) return yield* emailError("missing");
  const reply = yield* headersFor(session, input);
  const message = yield* composeMessage(account, input, reply, [], noTemplatePictures);
  const uid = yield* session.withMailbox(path, () =>
    Effect.gen(function* () {
      const appended = yield* session.call((client) => client.append(path, message.ownCopy, DRAFT_FLAGS, new Date()));
      const known = appended ? appended.uid : undefined;
      return known ?? (yield* savedUid(session, message.messageId));
    }),
  );
  if (uid === null) return yield* emailError("server");
  if (replaced && replaced.uid !== uid) yield* removeDraft(session, replaced).pipe(Effect.ignore);
  return { folderPath: path, uid } satisfies EmailMessageRef;
});
