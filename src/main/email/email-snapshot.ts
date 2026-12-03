import { readFile, rm } from "node:fs/promises";
import type { EmailPerson } from "@openbot/contracts/ipc";
import { isEmailFolder, isEmailListInput } from "@openbot/contracts/ipc";
import { isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { Effect, Semaphore } from "effect";
import { writeFileAtomically } from "../../backend/atomic-json-file";
import type { SecretStorageCipher } from "../secret-storage-cipher";
import type { FolderList } from "./email-folders";
import type { ListedPage } from "./email-list";
import type { EmailSyncSnapshot } from "./email-sync";
import type { ListedMessage } from "./email-threads";

const SNAPSHOT_FORMAT = 1;

type MailSnapshot = EmailSyncSnapshot<ListedPage>;

function listOf<A>(value: unknown, item: (entry: unknown) => entry is A): value is A[] {
  return Array.isArray(value) && value.every(item);
}

function isPerson(value: unknown): value is EmailPerson {
  return isDynamicRecord(value) && isString(value.name) && isString(value.address);
}

function isListedMessage(value: unknown): value is ListedMessage {
  return (
    isDynamicRecord(value) &&
    isNumber(value.uid) &&
    isString(value.folderPath) &&
    (value.messageId === null || isString(value.messageId)) &&
    listOf(value.parents, isString) &&
    isString(value.subject) &&
    isPerson(value.from) &&
    listOf(value.to, isPerson) &&
    isNumber(value.at) &&
    isBoolean(value.seen) &&
    isBoolean(value.flagged) &&
    listOf(value.keywords, isString) &&
    isBoolean(value.attachments) &&
    isString(value.preview)
  );
}

function isListedPage(value: unknown): value is ListedPage {
  return (
    isDynamicRecord(value) && listOf(value.messages, isListedMessage) && (value.next === null || isNumber(value.next))
  );
}

function isFolderList(value: unknown): value is FolderList {
  return (
    isDynamicRecord(value) &&
    listOf(value.folders, isEmailFolder) &&
    isString(value.delimiter) &&
    isDynamicRecord(value.versions) &&
    Object.values(value.versions).every(isString) &&
    isBoolean(value.modseq)
  );
}

function isSnapshotFolders(value: unknown): value is MailSnapshot["folders"][number] {
  return isDynamicRecord(value) && isString(value.accountId) && isFolderList(value.list);
}

function isSnapshotPage(value: unknown): value is MailSnapshot["pages"][number] {
  return (
    isDynamicRecord(value) &&
    isEmailListInput(value.input) &&
    isListedPage(value.page) &&
    (value.version === null || isString(value.version))
  );
}

function decodeSnapshot(value: unknown): MailSnapshot | null {
  if (!isDynamicRecord(value) || value.format !== SNAPSHOT_FORMAT) return null;
  const { folders, pages } = value;
  if (!listOf(folders, isSnapshotFolders) || !listOf(pages, isSnapshotPage)) return null;
  return { folders, pages };
}

export class EmailSnapshotFile {
  readonly #path: string;
  readonly #cipher: SecretStorageCipher;
  readonly #writes = Semaphore.makeUnsafe(1);

  constructor(options: { path: string; cipher: SecretStorageCipher }) {
    this.#path = options.path;
    this.#cipher = options.cipher;
  }

  read(): Effect.Effect<MailSnapshot | null> {
    return Effect.tryPromise(() => readFile(this.#path)).pipe(
      Effect.flatMap((sealed) =>
        Effect.try((): unknown => JSON.parse(this.#cipher.decrypt(sealed))).pipe(Effect.map(decodeSnapshot)),
      ),
      Effect.orElseSucceed(() => null),
    );
  }

  write(snapshot: MailSnapshot): Effect.Effect<void> {
    const remove = Effect.ignore(Effect.tryPromise(() => rm(this.#path, { force: true })));
    const save = Effect.suspend(() => {
      if (snapshot.folders.length === 0 || !this.#cipher.canPersist()) return remove;
      return Effect.try(() => this.#cipher.encrypt(JSON.stringify({ format: SNAPSHOT_FORMAT, ...snapshot }))).pipe(
        Effect.flatMap((sealed) => writeFileAtomically(this.#path, sealed)),
        Effect.ignore,
      );
    });
    return this.#writes.withPermit(save);
  }
}
