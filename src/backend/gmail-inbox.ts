import { createHash } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { Effect } from "effect";
import { z } from "zod";
import { writeJsonFileAtomically } from "./atomic-json-file";
import { isMissingFileError } from "./file-errors";
import { type GmailAccountToken, type GmailApi, gmailRequest } from "./gmail-drafts";

export const GMAIL_INBOX_CHECK = "openbot.gmail-inbox";

const historyId = z.string().regex(/^\d+$/u);
const cursor = z.object({ version: z.literal(1), account: z.string(), historyId });
const profile = z.object({ emailAddress: z.string().min(1), historyId });
const message = z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/u), labelIds: z.array(z.string()).optional() });
const history = z.object({
  historyId,
  nextPageToken: z.string().optional(),
  history: z
    .array(
      z.object({
        id: historyId,
        messagesAdded: z.array(z.object({ message })).optional(),
      }),
    )
    .optional(),
});

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function cursorPath(root: string, routineId: string) {
  return join(root, "gmail-checks", `${digest(routineId)}.json`);
}

export function forgetGmailCursor(root: string, routineId: string) {
  return Effect.tryPromise(() => rm(cursorPath(root, routineId), { force: true }));
}

export interface GmailBatch {
  ids: string[];
  acknowledge: Effect.Effect<void, Error>;
}

export const checkGmailInbox = Effect.fn("Gmail.checkInbox")(function* (
  root: string,
  routineId: string,
  accounts: readonly GmailAccountToken[],
  api: GmailApi = {},
) {
  const account = accounts[0];
  if (!account || accounts.length !== 1)
    return yield* Effect.fail(new Error("Give this agent access to one signed-in Gmail account."));
  const request = (path: string) =>
    gmailRequest(api, account.token, path).pipe(Effect.mapError(() => new Error("Cannot reach Gmail.")));
  const path = cursorPath(root, routineId);
  const previous = yield* Effect.tryPromise({
    try: async () => cursor.parse(JSON.parse(await readFile(path, "utf8"))),
    catch: (error) => error,
  }).pipe(
    Effect.catch((error) =>
      isMissingFileError(error) ? Effect.succeed(null) : Effect.fail(new Error("Cannot read the Gmail checkpoint.")),
    ),
  );
  const response = yield* request("/profile?fields=emailAddress,historyId");
  const parsed = profile.safeParse(response.body);
  if (response.status !== 200 || !parsed.success) return yield* Effect.fail(new Error("Check the Gmail connection."));
  const key = digest(parsed.data.emailAddress);
  const save = (id: string) =>
    writeJsonFileAtomically(path, { version: 1, account: key, historyId: id }, { createDirectory: true }).pipe(
      Effect.mapError(() => new Error("Cannot save the Gmail checkpoint.")),
    );
  if (!previous || previous.account !== key) {
    yield* save(parsed.data.historyId);
    return null;
  }
  if (previous.historyId === parsed.data.historyId) return null;
  const query = new URLSearchParams({
    historyTypes: "messageAdded",
    maxResults: "50",
    startHistoryId: previous.historyId,
  });
  // Filtered history pages can be empty even when later pages contain new mail.
  let page: z.infer<typeof history>;
  for (let attempt = 0; ; attempt++) {
    // Fall back to unfiltered history to advance past long runs of label-only changes.
    if (attempt === 5) {
      query.delete("historyTypes");
      query.delete("pageToken");
    }
    const result = yield* request(`/history?${query}`);
    if (result.status === 404) {
      yield* save(parsed.data.historyId);
      return yield* Effect.fail(
        new Error("Gmail history expired. Check missed mail manually. Tracking resumed from now."),
      );
    }
    const parsedPage = history.safeParse(result.body);
    if (result.status !== 200 || !parsedPage.success)
      return yield* Effect.fail(new Error("Cannot read Gmail history."));
    page = parsedPage.data;
    if (!page.nextPageToken || page.history?.length || attempt === 5) break;
    query.set("pageToken", page.nextPageToken);
  }
  const records = page.history ?? [];
  // A page can end before the mailbox high-water mark. Resume after its last complete record.
  const next = page.nextPageToken ? records.at(-1)?.id : page.historyId;
  if (!next) return yield* Effect.fail(new Error("Incomplete Gmail history page."));
  const ids = new Set<string>();
  for (const record of records) {
    for (const added of record.messagesAdded ?? []) {
      let labels = added.message.labelIds;
      if (!labels) {
        const detail = yield* request(`/messages/${added.message.id}?format=minimal&fields=id,labelIds`);
        if (detail.status === 404) continue;
        const item = message.safeParse(detail.body);
        if (detail.status !== 200 || !item.success) return yield* Effect.fail(new Error("Cannot read Gmail labels."));
        labels = item.data.labelIds ?? [];
      }
      if (labels.includes("INBOX") && !labels.some((label) => ["DRAFT", "SENT", "SPAM", "TRASH"].includes(label)))
        ids.add(added.message.id);
    }
  }
  if (!ids.size) {
    yield* save(next);
    return null;
  }
  return { ids: [...ids], acknowledge: save(next) };
});
