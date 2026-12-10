import { describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  appendSecretaryArchive,
  businessSearch,
  isSecretarySummon,
  loadSecretaryConfig,
  parseBusinessUpdate,
  textHasSummon,
} from "./secretary";

describe("secretary", () => {
  it("matches whole-token summon words", () => {
    expect(textHasSummon("secretary ping", ["secretary"])).toBe(true);
    expect(textHasSummon("mysecretary", ["secretary"])).toBe(false);
    expect(textHasSummon("hey shiba now", ["shiba"])).toBe(true);
  });

  it("parses business_message updates", () => {
    const inbound = parseBusinessUpdate(
      {
        business_message: {
          business_connection_id: "conn-1",
          message_id: 9,
          text: "шиба ping",
          chat: { id: 111, type: "private", first_name: "Peer" },
          from: { id: 222, first_name: "Peer" },
        },
      },
      "8580016070",
    );
    expect(inbound?.chatId).toBe("111");
    expect(inbound?.businessConnectionId).toBe("conn-1");
    expect(inbound?.authorId).toBe("222");
  });

  it("archives and searches", () => {
    const directory = mkdtempSync(join(tmpdir(), "openbot-secretary-"));
    const config = {
      ...loadSecretaryConfig({
        OPENBOT_SECRETARY_ENABLED: "true",
        OPENBOT_SECRETARY_DIR: directory,
        OPENBOT_SECRETARY_ALLOW_FROM: "1",
        OPENBOT_SECRETARY_TRIGGER_WORDS: "шиба",
      }),
      directory,
    };
    const inbound = {
      businessConnectionId: "c1",
      chatId: "42",
      authorId: "7",
      authorName: "Ada",
      text: "шиба hello vault",
      messageId: 1,
      replyToBot: false,
      replyToMessageId: null,
      forwardFrom: null,
      botUserId: "1",
      isEchoToBot: false,
    };
    appendSecretaryArchive(config, inbound, "peer");
    expect(isSecretarySummon(inbound, config, new Set())).toBe(true);
    const found = businessSearch(config, { mode: "search", q: "vault" });
    expect(found.includes("vault")).toBe(true);
    expect(readFileSync(join(directory, "connections.json"), "utf8")).toContain("c1");
  });
});
