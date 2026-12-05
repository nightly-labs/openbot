// biome-ignore-all lint/nursery/noUnsafeTypeAssertion: the test mock only needs the model members the view state reads.
import type { EmailAccount, EmailFolder, EmailOverview, EmailThreadSummary } from "@openbot/contracts/ipc";
import { createRoot, createStore } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import type { EmailData, EmailModel } from "./email-model";
import { createEmailView, type EmailViewState } from "./email-state";

function account(id: string, address: string): EmailAccount {
  return {
    id,
    address,
    name: address,
    hue: 0,
    username: address,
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

function inbox(folderAccount: string, unread: number): EmailFolder {
  return {
    accountId: folderAccount,
    path: "INBOX",
    name: "Inbox",
    parentPath: null,
    role: "inbox",
    unread,
    total: unread,
    selectable: true,
    icon: null,
  };
}

function thread(id: string, folderAccount: string): EmailThreadSummary {
  return {
    id,
    accountId: folderAccount,
    folderPath: "INBOX",
    subject: id,
    from: { name: id, address: `${id}@example.com` },
    preview: "",
    at: "2026-01-01T00:00:00.000Z",
    unread: true,
    starred: false,
    attachments: false,
    noReply: false,
    tagIds: [],
    count: 1,
    refs: [],
  };
}

const ANNA = account("a", "anna@example.com");
const BRUNO = account("b", "bruno@example.com");

function overview(accounts: EmailAccount[]): EmailOverview {
  return {
    accounts,
    folders: accounts.map((entry) => inbox(entry.id, entry.id === "a" ? 3 : 2)),
    tags: [],
    rules: [],
  };
}

function emailData(accounts: EmailAccount[]): EmailData {
  return {
    overview: overview(accounts),
    failed: false,
    place: { kind: "inbox" },
    query: "",
    threads: [
      { ...thread("one", "a"), key: "a\u001f1" },
      { ...thread("two", "b"), key: "b\u001f2" },
    ],
    loading: false,
    more: false,
    selectedKey: null,
    keptUnread: null,
    thread: null,
    threadLoading: false,
  };
}

function model(data: EmailData, setData: (recipe: (draft: EmailData) => void) => void): EmailModel {
  return {
    data,
    drafts: true,
    canManage: true,
    canReorder: true,
    setPlace: vi.fn((place) => {
      setData((draft) => {
        draft.place = place;
      });
    }),
    preview: vi.fn(),
    select: vi.fn(),
  } as unknown as EmailModel;
}

// Reactive writes must happen outside the owner that created the view, and the store engine commits on the next microtask.
async function withView(host: EmailModel, run: (view: EmailViewState) => void | Promise<void>) {
  let view!: EmailViewState;
  const dispose = createRoot((stop) => {
    view = createEmailView(host);
    return stop;
  });
  try {
    await run(view);
  } finally {
    dispose();
  }
}

const settle = () => Promise.resolve();

function fixture() {
  const [data, setData] = createStore(emailData([ANNA, BRUNO]));
  return { data, setData, host: model(data, setData) };
}

describe("email account scope", () => {
  it("keeps all accounts as the default scope", async () => {
    const { host } = fixture();
    await withView(host, (view) => {
      expect(view.scope()).toBeNull();
      expect(view.scopeAccount()).toBeUndefined();
      expect(view.visible().map((item) => item.accountId)).toEqual(["a", "b"]);
      expect(view.inboxUnread()).toBe(5);
    });
  });

  it("shows only the selected account without touching sync", async () => {
    const { host } = fixture();
    await withView(host, async (view) => {
      view.setScope("a");
      await settle();
      expect(view.scope()).toBe("a");
      expect(view.scopeAccount()?.address).toBe("anna@example.com");
      expect(view.visible().map((item) => item.accountId)).toEqual(["a"]);
      expect(view.inboxUnread()).toBe(3);
    });
    expect(host.setPlace).not.toHaveBeenCalled();
  });

  it("adopts the account of a folder place and leaves it when scoping back to all", async () => {
    const { host } = fixture();
    await withView(host, async (view) => {
      view.setPlace({ kind: "folder", accountId: "b", path: "INBOX" });
      await settle();
      expect(view.scope()).toBe("b");
      view.setScope(null);
      await settle();
      expect(view.scope()).toBeNull();
      expect(host.setPlace).toHaveBeenLastCalledWith({ kind: "inbox" });
    });
  });

  it("ignores a scope whose account disappeared", async () => {
    const { setData, host } = fixture();
    await withView(host, async (view) => {
      view.setScope("a");
      await settle();
      setData((draft) => {
        draft.overview = overview([BRUNO]);
      });
      await settle();
      expect(view.scope()).toBeNull();
      expect(view.scopeAccount()).toBeUndefined();
      expect(view.inboxUnread()).toBe(2);
    });
  });
});
