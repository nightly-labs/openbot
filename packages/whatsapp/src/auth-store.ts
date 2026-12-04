import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  type AuthenticationCreds,
  type AuthenticationState,
  BufferJSON,
  initAuthCreds,
  proto,
  type SignalDataSet,
  type SignalDataTypeMap,
} from "@openbot/whatsapp/baileys";
import { Schema } from "effect";

const SCHEMA_VERSION = 1;
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

const OUTBOUND_TTL_MS = 24 * 60 * 60 * 1000;
const INBOX_TTL_MS = 30 * 60 * 1000;
const POSTS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REACTION_KEY_TTL_MS = 90 * 24 * 60 * 60 * 1000;

export class WhatsAppStoreLocked extends Schema.TaggedError<WhatsAppStoreLocked>()("WhatsAppStoreLocked", {}) {}

export class WhatsAppStoreUnreadable extends Schema.TaggedError<WhatsAppStoreUnreadable>()(
  "WhatsAppStoreUnreadable",
  {},
) {}

export interface InboxEntry {
  dedupKey: string;
  payload: string;
  receivedAt: number;
}

export interface PostRecord {
  chatJid: string;
  threadKey: string;
  own?: true;
}

export interface WhatsAppAuthStoreOptions {
  path: string;
  key: Uint8Array;
  now?: () => number;
}

export function newStoreKey(): Uint8Array {
  return randomBytes(KEY_BYTES);
}

export class WhatsAppAuthStore {
  readonly #db: DatabaseSync;
  readonly #key: Uint8Array;
  readonly #now: () => number;
  #creds: AuthenticationCreds;
  #closed = false;

  private constructor(db: DatabaseSync, key: Uint8Array, now: () => number, creds: AuthenticationCreds) {
    this.#db = db;
    this.#key = key;
    this.#now = now;
    this.#creds = creds;
  }

  static open(options: WhatsAppAuthStoreOptions): WhatsAppAuthStore {
    if (options.key.byteLength !== KEY_BYTES) throw new WhatsAppStoreUnreadable();
    mkdirSync(dirname(options.path), { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(options.path);
    try {
      db.exec("PRAGMA busy_timeout = 0");
      db.exec("PRAGMA locking_mode = EXCLUSIVE");
      db.exec("PRAGMA journal_mode = WAL");
      db.exec("PRAGMA synchronous = FULL");
      db.exec("BEGIN IMMEDIATE");
      db.exec("COMMIT");
    } catch (cause) {
      db.close();
      if (isBusy(cause)) throw new WhatsAppStoreLocked();
      throw cause;
    }
    try {
      chmodSync(options.path, 0o600);
      migrate(db);
      db.exec(`CREATE TABLE IF NOT EXISTS openbot_reaction_keys (
        chat_jid TEXT NOT NULL, message_id TEXT NOT NULL, value BLOB NOT NULL,
        sent_at INTEGER NOT NULL, ambiguous INTEGER NOT NULL DEFAULT 0,
        reacted_at INTEGER, PRIMARY KEY (chat_jid, message_id));
        CREATE INDEX IF NOT EXISTS openbot_reaction_keys_sent ON openbot_reaction_keys (sent_at);`);
      const store = new WhatsAppAuthStore(db, options.key, options.now ?? Date.now, initAuthCreds());
      const saved = store.#readCreds();
      if (saved) store.#creds = saved;
      else store.saveCreds();
      return store;
    } catch (cause) {
      db.close();
      throw cause;
    }
  }

  get state(): AuthenticationState {
    return {
      creds: this.#creds,
      keys: {
        get: (type, ids) => this.#getKeys(type, ids),
        set: (data) => this.#setKeys(data),
        clear: () => {
          this.#db.exec("DELETE FROM keys");
        },
      },
    };
  }

  get linked(): boolean {
    return Boolean(this.#creds.me?.id);
  }

  get creds(): AuthenticationCreds {
    return this.#creds;
  }

  saveCreds(): void {
    this.#run("INSERT INTO creds (id, value) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value", [
      this.#seal("creds", JSON.stringify(this.#creds, BufferJSON.replacer)),
    ]);
  }

  putOutbound(messageId: string, message: proto.IMessage): void {
    this.#run(
      "INSERT INTO outbound (id, value, sent_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value",
      [messageId, this.#sealBytes(`outbound:${messageId}`, proto.Message.encode(message).finish()), this.#now()],
    );
  }

  hasOutbound(messageId: string): boolean {
    return this.#db.prepare("SELECT 1 FROM outbound WHERE id = ?").get(messageId) !== undefined;
  }

  getOutbound(messageId: string): proto.IMessage | undefined {
    const row = this.#db.prepare("SELECT value FROM outbound WHERE id = ?").get(messageId);
    if (!row) return undefined;
    return proto.Message.decode(this.#openBytes(`outbound:${messageId}`, blob(row.value)));
  }

  journal(entry: InboxEntry): boolean {
    const result = this.#db
      .prepare("INSERT OR IGNORE INTO inbox (dedup_key, value, received_at, handled) VALUES (?, ?, ?, 0)")
      .run(entry.dedupKey, this.#seal(`inbox:${entry.dedupKey}`, entry.payload), entry.receivedAt);
    return result.changes > 0;
  }

  markHandled(dedupKey: string): void {
    this.#run("UPDATE inbox SET handled = 1 WHERE dedup_key = ?", [dedupKey]);
  }

  unhandled(): InboxEntry[] {
    const since = this.#now() - INBOX_TTL_MS;
    return this.#db
      .prepare(
        "SELECT dedup_key, value, received_at FROM inbox WHERE handled = 0 AND received_at >= ? ORDER BY received_at",
      )
      .all(since)
      .map((row) => {
        const dedupKey = String(row.dedup_key);
        return {
          dedupKey,
          payload: this.#open(`inbox:${dedupKey}`, blob(row.value)),
          receivedAt: Number(row.received_at),
        };
      });
  }

  putPost(messageId: string, record: PostRecord): void {
    this.#run("INSERT INTO posts (message_id, value, created_at) VALUES (?, ?, ?) ON CONFLICT(message_id) DO NOTHING", [
      messageId,
      this.#seal(`post:${messageId}`, JSON.stringify(record)),
      this.#now(),
    ]);
  }

  getPost(messageId: string): PostRecord | undefined {
    const row = this.#db.prepare("SELECT value FROM posts WHERE message_id = ?").get(messageId);
    if (!row) return undefined;
    return parsePostRecord(this.#open(`post:${messageId}`, blob(row.value)));
  }

  putReactionKey(chatJid: string, messageId: string, participant: string, sentAt: number): void {
    const existing = this.#db
      .prepare("SELECT value, ambiguous FROM openbot_reaction_keys WHERE chat_jid = ? AND message_id = ?")
      .get(chatJid, messageId);
    if (existing) {
      if (
        Number(existing.ambiguous) === 1 ||
        this.#open(`reaction:${chatJid}:${messageId}`, blob(existing.value)) === participant
      )
        return;
      this.#run("UPDATE openbot_reaction_keys SET ambiguous = 1 WHERE chat_jid = ? AND message_id = ?", [
        chatJid,
        messageId,
      ]);
      return;
    }
    this.#run(
      "INSERT INTO openbot_reaction_keys (chat_jid, message_id, value, sent_at, ambiguous) VALUES (?, ?, ?, ?, 0)",
      [chatJid, messageId, this.#seal(`reaction:${chatJid}:${messageId}`, participant), sentAt],
    );
  }

  getReactionKey(chatJid: string, messageId: string): string | null {
    const row = this.#db
      .prepare("SELECT value, ambiguous FROM openbot_reaction_keys WHERE chat_jid = ? AND message_id = ?")
      .get(chatJid, messageId);
    return row && Number(row.ambiguous) === 0 ? this.#open(`reaction:${chatJid}:${messageId}`, blob(row.value)) : null;
  }

  hasReaction(chatJid: string, messageId: string): boolean {
    return (
      this.#db
        .prepare("SELECT 1 FROM openbot_reaction_keys WHERE chat_jid = ? AND message_id = ? AND reacted_at IS NOT NULL")
        .get(chatJid, messageId) !== undefined
    );
  }

  markReaction(chatJid: string, messageId: string): void {
    this.#run(
      "UPDATE openbot_reaction_keys SET reacted_at = ? WHERE chat_jid = ? AND message_id = ? AND ambiguous = 0",
      [this.#now(), chatJid, messageId],
    );
  }

  getMeta(name: string): string | undefined {
    const row = this.#db.prepare("SELECT value FROM meta WHERE name = ?").get(name);
    return row ? this.#open(`meta:${name}`, blob(row.value)) : undefined;
  }

  setMeta(name: string, value: string): void {
    this.#run("INSERT INTO meta (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value", [
      name,
      this.#seal(`meta:${name}`, value),
    ]);
  }

  prune(): void {
    const now = this.#now();
    this.#transaction(() => {
      this.#db.prepare("DELETE FROM outbound WHERE sent_at < ?").run(now - OUTBOUND_TTL_MS);
      this.#db.prepare("DELETE FROM inbox WHERE received_at < ?").run(now - INBOX_TTL_MS);
      this.#db.prepare("DELETE FROM posts WHERE created_at < ?").run(now - POSTS_TTL_MS);
      this.#db.prepare("DELETE FROM openbot_reaction_keys WHERE sent_at < ?").run(now - REACTION_KEY_TTL_MS);
    });
  }

  close(): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#db.close();
  }

  #readCreds(): AuthenticationCreds | null {
    const row = this.#db.prepare("SELECT value FROM creds WHERE id = 1").get();
    if (!row) return null;
    const creds: AuthenticationCreds = JSON.parse(this.#open("creds", blob(row.value)), BufferJSON.reviver);
    return creds;
  }

  #getKeys<T extends keyof SignalDataTypeMap>(type: T, ids: string[]): { [id: string]: SignalDataTypeMap[T] } {
    const result: { [id: string]: SignalDataTypeMap[T] } = {};
    const select = this.#db.prepare("SELECT value FROM keys WHERE type = ? AND id = ?");
    for (const id of ids) {
      const row = select.get(type, id);
      if (!row) continue;
      const value: SignalDataTypeMap[T] = JSON.parse(
        this.#open(`keys:${type}:${id}`, blob(row.value)),
        BufferJSON.reviver,
      );
      result[id] = value;
    }
    return result;
  }

  #setKeys(data: SignalDataSet): void {
    const upsert = this.#db.prepare(
      "INSERT INTO keys (type, id, value) VALUES (?, ?, ?) ON CONFLICT(type, id) DO UPDATE SET value = excluded.value",
    );
    const remove = this.#db.prepare("DELETE FROM keys WHERE type = ? AND id = ?");
    this.#transaction(() => {
      for (const [type, values] of Object.entries(data)) {
        for (const [id, value] of Object.entries(values ?? {})) {
          if (value === null || value === undefined) remove.run(type, id);
          else upsert.run(type, id, this.#seal(`keys:${type}:${id}`, JSON.stringify(value, BufferJSON.replacer)));
        }
      }
    });
  }

  #transaction(work: () => void): void {
    this.#db.exec("BEGIN");
    try {
      work();
      this.#db.exec("COMMIT");
    } catch (cause) {
      this.#db.exec("ROLLBACK");
      throw cause;
    }
  }

  #run(sql: string, params: Array<string | number | Uint8Array>): void {
    this.#db.prepare(sql).run(...params);
  }

  #seal(aad: string, text: string): Uint8Array {
    return this.#sealBytes(aad, Buffer.from(text, "utf8"));
  }

  #open(aad: string, sealed: Uint8Array): string {
    return Buffer.from(this.#openBytes(aad, sealed)).toString("utf8");
  }

  #sealBytes(aad: string, plain: Uint8Array): Uint8Array {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.#key, iv);
    cipher.setAAD(Buffer.from(aad, "utf8"));
    return Buffer.concat([iv, cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  }

  #openBytes(aad: string, sealed: Uint8Array): Uint8Array {
    if (sealed.byteLength < IV_BYTES + TAG_BYTES) throw new WhatsAppStoreUnreadable();
    try {
      const decipher = createDecipheriv("aes-256-gcm", this.#key, sealed.subarray(0, IV_BYTES));
      decipher.setAAD(Buffer.from(aad, "utf8"));
      decipher.setAuthTag(sealed.subarray(sealed.byteLength - TAG_BYTES));
      return Buffer.concat([
        decipher.update(sealed.subarray(IV_BYTES, sealed.byteLength - TAG_BYTES)),
        decipher.final(),
      ]);
    } catch {
      throw new WhatsAppStoreUnreadable();
    }
  }
}

function migrate(db: DatabaseSync): void {
  const version = Number(db.prepare("PRAGMA user_version").get()?.user_version ?? 0);
  if (version === SCHEMA_VERSION) return;
  if (version > SCHEMA_VERSION) throw new WhatsAppStoreUnreadable();
  db.exec("BEGIN");
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS creds (id INTEGER PRIMARY KEY CHECK (id = 1), value BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS keys (type TEXT NOT NULL, id TEXT NOT NULL, value BLOB NOT NULL,
        PRIMARY KEY (type, id)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS outbound (id TEXT PRIMARY KEY, value BLOB NOT NULL, sent_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS outbound_sent ON outbound (sent_at);
      CREATE TABLE IF NOT EXISTS inbox (dedup_key TEXT PRIMARY KEY, value BLOB NOT NULL,
        received_at INTEGER NOT NULL, handled INTEGER NOT NULL CHECK (handled IN (0, 1)));
      CREATE INDEX IF NOT EXISTS inbox_received ON inbox (received_at);
      CREATE TABLE IF NOT EXISTS posts (message_id TEXT PRIMARY KEY, value BLOB NOT NULL, created_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS posts_created ON posts (created_at);
      CREATE TABLE IF NOT EXISTS meta (name TEXT PRIMARY KEY, value BLOB NOT NULL);
    `);
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    db.exec("COMMIT");
  } catch (cause) {
    db.exec("ROLLBACK");
    throw cause;
  }
}

function blob(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value;
  throw new WhatsAppStoreUnreadable();
}

function isBusy(cause: unknown): boolean {
  if (!(cause instanceof Error)) return false;
  const code = "code" in cause ? String(cause.code) : "";
  return /SQLITE_BUSY|database is locked/i.test(`${cause.message} ${code}`);
}

function parsePostRecord(text: string): PostRecord | undefined {
  const value = JSON.parse(text);
  return typeof value?.chatJid === "string" && typeof value.threadKey === "string"
    ? { chatJid: value.chatJid, threadKey: value.threadKey, ...(value.own === true ? { own: true } : {}) }
    : undefined;
}
