import { DurableObject } from "cloudflare:workers";
import { importPKCS8, SignJWT } from "jose";
import { APNS_PROVIDER_TOKEN_RENEW_SECONDS } from "./apns-provider-token";
import type { WorkerBindings } from "./types";

export interface ApnsProviderTokenValue {
  readonly value: string;
  readonly issuedAt: number;
}

interface StoredApnsProviderToken extends ApnsProviderTokenValue {
  readonly keyId: string;
  readonly teamId: string;
}

interface ApnsSigningKey {
  readonly privateKey: string;
  readonly keyId: string;
  readonly teamId: string;
}

const FORCED_RENEW_AFTER_SECONDS = 20 * 60;

const HAS_TABLE = "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'apns_provider_token'";
const SCHEMA = `CREATE TABLE IF NOT EXISTS apns_provider_token (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  value TEXT NOT NULL,
  issued_at INTEGER NOT NULL,
  key_id TEXT NOT NULL,
  team_id TEXT NOT NULL
)`;
const READ_TOKEN = "SELECT value, issued_at, key_id, team_id FROM apns_provider_token WHERE slot = 1";
const STORE_TOKEN = `INSERT INTO apns_provider_token(slot, value, issued_at, key_id, team_id) VALUES (1, ?, ?, ?, ?)
ON CONFLICT(slot) DO UPDATE SET value = excluded.value, issued_at = excluded.issued_at,
key_id = excluded.key_id, team_id = excluded.team_id`;

type StoredRow = { value: string; issued_at: number; key_id: string; team_id: string };

function signingKey(bindings: WorkerBindings): ApnsSigningKey | null {
  const { APNS_PRIVATE_KEY, APNS_KEY_ID, APNS_TEAM_ID } = bindings;
  if (!APNS_PRIVATE_KEY || !APNS_KEY_ID || !APNS_TEAM_ID) return null;
  return { privateKey: APNS_PRIVATE_KEY.replaceAll("\\n", "\n"), keyId: APNS_KEY_ID, teamId: APNS_TEAM_ID };
}

function sameKey(token: StoredApnsProviderToken, key: ApnsSigningKey): boolean {
  return token.keyId === key.keyId && token.teamId === key.teamId;
}

function publicToken(token: StoredApnsProviderToken): ApnsProviderTokenValue {
  return { value: token.value, issuedAt: token.issuedAt };
}

export class ApnsProviderToken extends DurableObject<WorkerBindings> {
  #schema: boolean;
  #token: StoredApnsProviderToken | null;
  #signing: Promise<StoredApnsProviderToken | null> | null = null;

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, env);
    this.#schema = ctx.storage.sql.exec(HAS_TABLE).toArray().length > 0;
    const [row] = this.#schema ? ctx.storage.sql.exec<StoredRow>(READ_TOKEN).toArray() : [];
    this.#token = row ? { value: row.value, issuedAt: row.issued_at, keyId: row.key_id, teamId: row.team_id } : null;
  }

  protected now(): number {
    return Math.floor(Date.now() / 1000);
  }

  async token(rejectedIssuedAt: number | null): Promise<ApnsProviderTokenValue | null> {
    const key = signingKey(this.env);
    if (!key) return null;
    const current = this.#token;
    if (current && sameKey(current, key) && !this.#mustRenew(current, rejectedIssuedAt)) return publicToken(current);
    this.#signing ??= this.#sign(key).finally(() => {
      this.#signing = null;
    });
    const signed = await this.#signing;
    return signed ? publicToken(signed) : null;
  }

  #mustRenew(token: StoredApnsProviderToken, rejectedIssuedAt: number | null): boolean {
    const age = this.now() - token.issuedAt;
    if (age >= APNS_PROVIDER_TOKEN_RENEW_SECONDS || age < 0) return true;
    return rejectedIssuedAt === token.issuedAt && age >= FORCED_RENEW_AFTER_SECONDS;
  }

  async #sign(key: ApnsSigningKey): Promise<StoredApnsProviderToken | null> {
    const issuedAt = this.now();
    const value = await importPKCS8(key.privateKey, "ES256")
      .then((privateKey) =>
        new SignJWT({})
          .setProtectedHeader({ alg: "ES256", kid: key.keyId })
          .setIssuer(key.teamId)
          .setIssuedAt(issuedAt)
          .sign(privateKey),
      )
      .catch(() => null);
    if (value === null) {
      console.error("APNs provider token signing failed.");
      return null;
    }
    const token = { value, issuedAt, keyId: key.keyId, teamId: key.teamId };
    if (!this.#schema) {
      this.ctx.storage.sql.exec(SCHEMA);
      this.#schema = true;
    }
    this.ctx.storage.sql.exec(STORE_TOKEN, value, issuedAt, key.keyId, key.teamId);
    this.#token = token;
    return token;
  }
}
