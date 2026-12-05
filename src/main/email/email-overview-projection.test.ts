import type { EmailAccount, EmailFolder, EmailOverview, EmailSyncStatus } from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";
import { emailOverviewForClient, emailSyncStatusesForClient } from "./email-overview-projection";

function account(id: string): EmailAccount {
  return {
    id,
    address: `${id}@example.com`,
    name: id,
    hue: 200,
    username: `${id}@example.com`,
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

function folder(accountId: string, path: string): EmailFolder {
  return {
    accountId,
    path,
    name: path,
    parentPath: null,
    role: "inbox",
    unread: 0,
    total: 0,
    selectable: true,
    icon: null,
  };
}

function sync(accountId: string): EmailSyncStatus {
  return { accountId, loaded: 1, total: 2, retryAt: null };
}

function overview(): EmailOverview {
  return {
    accounts: [account("one"), account("two")],
    folders: [folder("one", "INBOX"), folder("two", "INBOX"), folder("two", "Sent")],
    tags: [{ id: "tag-1", name: "Work", hue: 10 }],
    rules: [
      { accountId: "one", address: "a@example.com", folderPath: "INBOX" },
      { accountId: "two", address: "b@example.com", folderPath: "Sent" },
    ],
    domainRules: [
      { accountId: "one", domain: "example.com", folderPath: "INBOX" },
      { accountId: "two", domain: "example.org", folderPath: "Sent" },
    ],
    order: {
      tags: ["tag-1"],
      folders: [
        { accountId: "one", path: "INBOX" },
        { accountId: "two", path: "INBOX" },
      ],
    },
    sync: [sync("one"), sync("two")],
  };
}

function accountIds(entries: readonly { accountId: string }[]): string[] {
  return entries.map((entry) => entry.accountId);
}

describe("emailOverviewForClient", () => {
  it("keeps every mailbox when the client reads multi-mailbox", () => {
    const source = overview();
    expect(emailOverviewForClient(source, true)).toBe(source);
  });

  it("keeps only the first mailbox for a client without the capability", () => {
    const projected = emailOverviewForClient(overview(), false);
    expect(projected.accounts.map((entry) => entry.id)).toEqual(["one"]);
    expect(accountIds(projected.folders)).toEqual(["one"]);
    expect(accountIds(projected.rules)).toEqual(["one"]);
    expect(accountIds(projected.domainRules ?? [])).toEqual(["one"]);
    expect(accountIds(projected.order?.folders ?? [])).toEqual(["one"]);
    expect(accountIds(projected.sync ?? [])).toEqual(["one"]);
  });

  it("keeps the shared tags", () => {
    expect(emailOverviewForClient(overview(), false).tags).toEqual(overview().tags);
  });

  it("keeps an overview without mailboxes unchanged", () => {
    const empty: EmailOverview = { accounts: [], folders: [], tags: [], rules: [] };
    expect(emailOverviewForClient(empty, false)).toBe(empty);
  });
});

describe("emailSyncStatusesForClient", () => {
  it("keeps every status when the client reads multi-mailbox", () => {
    expect(emailSyncStatusesForClient([sync("one"), sync("two")], true, "one")).toHaveLength(2);
  });

  it("keeps the status of the first mailbox", () => {
    expect(accountIds(emailSyncStatusesForClient([sync("one"), sync("two")], false, "one"))).toEqual(["one"]);
  });

  it("finds the first mailbox when the statuses are in another order", () => {
    expect(accountIds(emailSyncStatusesForClient([sync("two"), sync("one")], false, "one"))).toEqual(["one"]);
  });

  it("keeps the first status before the host reads its accounts", () => {
    expect(accountIds(emailSyncStatusesForClient([sync("two"), sync("one")], false, null))).toEqual(["two"]);
  });

  it("keeps no status for a mailbox that the host does not have", () => {
    expect(emailSyncStatusesForClient([sync("two")], false, "one")).toEqual([]);
  });
});
