import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { newStoreKey, WhatsAppAuthStore } from "@openbot/whatsapp/auth-store";
import { afterEach, describe, expect, it } from "vitest";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("WhatsApp native reaction keys", () => {
  it("keeps the version 1 auth schema readable after storing a reaction key", async () => {
    const root = await mkdtemp(join(tmpdir(), "openbot-reaction-key-upgrade-"));
    roots.push(root);
    const path = join(root, "whatsapp.db");
    const key = newStoreKey();
    const initial = WhatsAppAuthStore.open({ path, key });
    initial.setMeta("existing", "preserved");
    initial.putReactionKey("120000000000000000@g.us", "message", "111222333444@lid", Date.now());
    initial.markReaction("120000000000000000@g.us", "message");
    initial.close();
    const legacy = new DatabaseSync(path);
    expect(legacy.prepare("PRAGMA user_version").get()?.user_version).toBe(1);
    expect(legacy.prepare("SELECT COUNT(*) AS count FROM meta").get()?.count).toBe(1);
    legacy.close();
    const upgraded = WhatsAppAuthStore.open({ path, key });
    expect(upgraded.getMeta("existing")).toBe("preserved");
    expect(upgraded.getReactionKey("120000000000000000@g.us", "message")).toBe("111222333444@lid");
    expect(upgraded.hasReaction("120000000000000000@g.us", "message")).toBe(true);
    upgraded.close();
  });

  it("adds the private key table to an existing version 1 store", async () => {
    const root = await mkdtemp(join(tmpdir(), "openbot-reaction-key-legacy-"));
    roots.push(root);
    const path = join(root, "whatsapp.db");
    const key = newStoreKey();
    const initial = WhatsAppAuthStore.open({ path, key });
    initial.setMeta("existing", "preserved");
    initial.close();
    const legacy = new DatabaseSync(path);
    legacy.exec("DROP TABLE openbot_reaction_keys");
    legacy.close();
    const reopened = WhatsAppAuthStore.open({ path, key });
    expect(reopened.getMeta("existing")).toBe("preserved");
    reopened.putReactionKey("120000000000000000@g.us", "message", "111222333444@lid", Date.now());
    expect(reopened.getReactionKey("120000000000000000@g.us", "message")).toBe("111222333444@lid");
    reopened.close();
  });

  it("keeps an exact LID or PN after restart, isolates groups and rejects conflicting identities", async () => {
    const root = await mkdtemp(join(tmpdir(), "openbot-reaction-key-"));
    roots.push(root);
    const path = join(root, "whatsapp.db");
    const key = newStoreKey();
    const group = "120000000000000000@g.us";
    const other = "120000000000000001@g.us";
    const first = WhatsAppAuthStore.open({ path, key });
    first.putReactionKey(group, "lid-message", "111222333444@lid", Date.now());
    first.putReactionKey(group, "pn-message", "5511999999999@s.whatsapp.net", Date.now());
    first.close();
    const reopened = WhatsAppAuthStore.open({ path, key });
    expect(reopened.getReactionKey(group, "lid-message")).toBe("111222333444@lid");
    expect(reopened.getReactionKey(group, "pn-message")).toBe("5511999999999@s.whatsapp.net");
    expect(reopened.getReactionKey(other, "lid-message")).toBeNull();
    expect(reopened.getReactionKey(group, "missing")).toBeNull();
    reopened.putReactionKey(group, "lid-message", "other@lid", Date.now());
    expect(reopened.getReactionKey(group, "lid-message")).toBeNull();
    reopened.close();
  });

  it("prunes keys after the history retention period", async () => {
    const root = await mkdtemp(join(tmpdir(), "openbot-reaction-key-prune-"));
    roots.push(root);
    const path = join(root, "whatsapp.db");
    const key = newStoreKey();
    let now = Date.now();
    const store = WhatsAppAuthStore.open({ path, key, now: () => now });
    store.putReactionKey("120000000000000000@g.us", "message", "111222333444@lid", now);
    now += 91 * 24 * 60 * 60_000;
    store.prune();
    expect(store.getReactionKey("120000000000000000@g.us", "message")).toBeNull();
    store.close();
  });
});
