import { describe, expect, it } from "vitest";
import { CLOSE_ACCOUNT_USER_SQL, deletedAccountEmail } from "../src/server/d1-auth-repository";
import { migratedDatabase, migration } from "./sqlite-d1";

const reminder = migration("0113_license_reminder.sql");
const insert = "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 2)";

describe("license reminder migration", () => {
  it("keeps accounts, accepts old writes, and clears only the closed account's flag", () => {
    const database = migratedDatabase("0112~");
    try {
      database.prepare(insert).run("owner", "email:owner", "owner@example.com", "Owner");
      const before = database.prepare("SELECT * FROM users").get();
      database.exec(reminder);
      expect(database.prepare("SELECT * FROM users").get()).toEqual({ ...before, license_reminder_claimed: 0 });
      database.prepare(insert).run("member", "email:member", "member@example.com", "Member");
      const flags = () => database.prepare("SELECT id, license_reminder_claimed FROM users ORDER BY id").all();
      expect(flags()).toEqual([
        { id: "member", license_reminder_claimed: 0 },
        { id: "owner", license_reminder_claimed: 0 },
      ]);
      database.exec("UPDATE users SET license_reminder_claimed = 1");
      database.exec("UPDATE users SET name = 'New name', updated_at = 3 WHERE id = 'owner'");
      database.exec("UPDATE users SET deletion_scheduled_at = 4 WHERE id = 'member'");
      database.prepare(CLOSE_ACCOUNT_USER_SQL).run("member", 5, deletedAccountEmail("member"), "deleted:member");
      expect(flags()).toEqual([
        { id: "member", license_reminder_claimed: 0 },
        { id: "owner", license_reminder_claimed: 1 },
      ]);
      expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    } finally {
      database.close();
    }
  });

  it("rolls back a failed migration without changing an existing account", () => {
    const database = migratedDatabase("0112~");
    try {
      database.prepare(insert).run("owner", "email:owner", "owner@example.com", "Owner");
      const before = database.prepare("SELECT * FROM users").get();
      database.exec("BEGIN");
      database.exec(reminder);
      expect(() => database.exec("UPDATE users SET license_reminder_claimed = 2")).toThrow();
      database.exec("ROLLBACK");
      expect(database.prepare("SELECT * FROM users").get()).toEqual(before);
      expect(() => database.exec(reminder)).not.toThrow();
    } finally {
      database.close();
    }
  });
});
