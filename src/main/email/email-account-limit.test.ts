import {
  EMAIL_LIMITS,
  type EmailAccount,
  type EmailFolder,
  type EmailOverview,
  isEmailOverview,
} from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";

function account(index: number): EmailAccount {
  return {
    id: `account-${index}`,
    address: `person-${index}@example.com`,
    name: `Mailbox ${index}`,
    hue: index * 30,
    username: `person-${index}@example.com`,
    imap: { host: "imap.example.com", port: 993, security: "tls" },
    smtp: { host: "smtp.example.com", port: 465, security: "tls" },
    providerId: null,
    savesSent: true,
    aliases: [],
    catchAll: false,
    state: "ok",
    errorCode: null,
  };
}

function folder(accountId: string): EmailFolder {
  return {
    accountId,
    path: "INBOX",
    name: "INBOX",
    parentPath: null,
    role: "inbox",
    unread: 0,
    total: 0,
    selectable: true,
    icon: null,
  };
}

function overview(count: number): EmailOverview {
  const accounts = Array.from({ length: count }, (_, index) => account(index));
  return { accounts, folders: accounts.map((entry) => folder(entry.id)), tags: [], rules: [] };
}

describe("the mailbox limit of a server", () => {
  it("is ten", () => {
    expect(EMAIL_LIMITS.accounts).toBe(10);
  });

  it("accepts ten mailboxes in an overview", () => {
    expect(isEmailOverview(overview(10))).toBe(true);
  });

  it("refuses eleven mailboxes in an overview", () => {
    expect(isEmailOverview(overview(11))).toBe(false);
  });
});
