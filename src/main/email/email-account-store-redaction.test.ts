import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SecretStorageCipher } from "../secret-storage-cipher";
import { EmailAccountStore, type StoredEmailAccount } from "./email-account-store";

const cipher: SecretStorageCipher = {
  canPersist: () => true,
  encrypt: (value) => Buffer.from(value, "utf8").reverse(),
  decrypt: (value) => Buffer.from(value).reverse().toString("utf8"),
};

const lockedCipher: SecretStorageCipher = { ...cipher, canPersist: () => false };

const password = (label: string) => `${label}${randomBytes(8).toString("hex")}`;

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "openbot-email-redaction-"));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

function filePath(): string {
  return join(directory, "email-accounts.json");
}

function store(using: SecretStorageCipher = cipher): EmailAccountStore {
  return new EmailAccountStore({ path: filePath(), cipher: using });
}

function account(id: string): StoredEmailAccount {
  return {
    id,
    address: `${id}@mail.example.test`,
    name: "Mail",
    hue: 155,
    username: `${id}@mail.example.test`,
    imap: { host: "imap.example.test", port: 993, security: "tls" },
    smtp: { host: "smtp.example.test", port: 465, security: "tls" },
    providerId: null,
    savesSent: false,
    aliases: [],
    aliasesFound: false,
    catchAll: false,
  };
}

describe("EmailAccountStore redaction", () => {
  it("masks a saved password and keeps it out of the file", async () => {
    const secret = password("mail");
    const saving = store();
    await Effect.runPromise(saving.load());
    await Effect.runPromise(saving.add(account("first"), secret));

    expect(redactText(`IMAP login failed for ${secret}`)).not.toContain(secret);
    expect(await readFile(filePath(), "utf8")).not.toContain(secret);
  });

  it("masks a short password", async () => {
    const secret = `p${randomBytes(2).toString("hex")}`;
    const saving = store();
    await Effect.runPromise(saving.load());
    await Effect.runPromise(saving.add(account("short"), secret));

    expect(redactText(`SMTP said ${secret} is wrong`)).toBe("SMTP said [redacted] is wrong");
  });

  it("masks a password that an update sets", async () => {
    const updating = store();
    await Effect.runPromise(updating.load());
    await Effect.runPromise(updating.add(account("update"), password("first")));
    const secret = password("second");
    await Effect.runPromise(updating.update("update", (entry) => ({ account: entry.account, password: secret })));

    expect(redactText(`retry with ${secret}`)).toBe("retry with [redacted]");
    expect(await readFile(filePath(), "utf8")).not.toContain(secret);
  });

  it("stops masking the password of an account that is removed", async () => {
    const secret = password("removed");
    const removing = store();
    await Effect.runPromise(removing.load());
    await Effect.runPromise(removing.add(account("removed"), secret));
    expect(redactText(secret)).toBe("[redacted]");

    await Effect.runPromise(removing.remove("removed"));

    expect(redactText(secret)).toBe(secret);
  });

  it("masks the passwords of a file that a load opens", async () => {
    const secret = password("loaded");
    await writeFile(
      filePath(),
      JSON.stringify({
        version: 1,
        accounts: [{ ...account("loaded"), secret: cipher.encrypt(secret).toString("base64") }],
      }),
    );
    expect(redactText(secret)).toBe(secret);

    await Effect.runPromise(store().load());

    expect(redactText(`login ${secret}`)).toBe("login [redacted]");
  });

  it("refuses to save a password when secret storage is not available", async () => {
    const secret = password("locked");
    const locked = store(lockedCipher);
    await Effect.runPromise(locked.load());

    const saved = await Effect.runPromise(Effect.result(locked.add(account("locked"), secret)));

    expect(saved._tag).toBe("Failure");
    expect(locked.list()).toEqual([]);
    await expect(readFile(filePath(), "utf8")).rejects.toThrow();
  });
});
