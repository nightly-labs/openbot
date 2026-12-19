import type { AgentModelOption } from "@openbot/contracts/ipc";
import { defaultFollowUpSettings } from "@openbot/contracts/team-protocol/follow-ups-v1";
import { defaultAssistanceSettings } from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import { describe, expect, it } from "vitest";
import {
  decodeAgentStatusFromMain,
  decodeAssistanceFromMain,
  decodeFollowUpServerStatusFromMain,
  decodeFollowUpStatusFromMain,
  decodeFollowUpsFromMain,
  decodeHostProviderAccountsFromMain,
  decodeMeetModelSettingsFromMain,
  decodeQuitShortcutHint,
} from "./agent-decoding";

describe("Meet speech models at the desktop boundary", () => {
  const local = "whisper-turbo";
  const server = `voice-server-${"a".repeat(64)}`;
  const settings = { modelId: server, defaultModelId: local, available: [local, server], serverModelName: "Speech" };
  it("passes only model choices to the renderer", () => {
    expect(decodeMeetModelSettingsFromMain({ ...settings, extra: "private" })).toEqual(settings);
    const offline = { ...settings, available: [local], serverModelName: null };
    expect(decodeMeetModelSettingsFromMain(offline)).toEqual(offline);
  });
  it("rejects malformed, duplicate or unlabelled models", () => {
    for (const invalid of [
      { modelId: "unknown" },
      { defaultModelId: "voice-server-x" },
      { available: null },
      { available: [server, local, local] },
      { available: [local, "invalid"] },
      { available: [local] },
      { serverModelName: null },
      { serverModelName: " " },
      { serverModelName: "a\nb" },
      { serverModelName: "a".repeat(129) },
    ])
      expect(() => decodeMeetModelSettingsFromMain({ ...settings, ...invalid })).toThrow();
  });
});

describe("follow-ups at the desktop boundary", () => {
  const snapshot = {
    preferences: null,
    included: true,
    agents: [{ id: "agent", name: "Ada" }],
    settings: defaultFollowUpSettings("UTC"),
    revision: 0,
    items: [],
    today: [],
    reviewing: false,
    pending: 0,
    watches: [],
    unwatched: [],
    lastCheckedAt: null,
    nextCheckAt: null,
    reviewsToday: 0,
    issue: null,
    githubAvailable: false,
    mailboxes: [],
  };
  it("accepts the server choice without message content and rejects invalid settings", () => {
    const server = { revision: 1, included: false, preferences: null };
    expect(decodeFollowUpServerStatusFromMain(server)).toEqual(server);
    for (const invalid of [{ items: [] }, { revision: -1 }, { included: 1 }, { preferences: {} }])
      expect(() => decodeFollowUpServerStatusFromMain({ ...server, ...invalid })).toThrow();
  });
  it("accepts an empty private list", () => {
    expect(decodeFollowUpsFromMain(snapshot)).toEqual(snapshot);
    expect(decodeFollowUpStatusFromMain({ ready: false })).toEqual({ ready: false });
    expect(() => decodeFollowUpStatusFromMain({ ready: true, items: [] })).toThrow();
  });
  it("accepts a source quote but refuses private revision data on an earlier message", () => {
    const sourceAt = "2028-01-03T08:00:00.000Z";
    const previous = {
      messageId: "earlier",
      sourceAt: "2028-01-03T07:00:00.000Z",
      evidence: "I will send it on Thursday.",
    };
    const item = {
      id: "quote",
      agentId: "agent",
      topic: "commitment",
      source: "chat",
      messageId: "current",
      title: "Send quote",
      reason: "Change of date",
      evidence: "Friday instead.",
      dueAt: "2028-01-07",
      draft: null,
      snoozedUntil: null,
      state: "open",
      pinned: false,
      sourceAt,
      updatedAt: sourceAt,
      previous,
    };
    expect(decodeFollowUpsFromMain({ ...snapshot, items: [item] }).items[0]?.previous).toEqual(previous);
    for (const bad of [
      { ...previous, messageId: null },
      { ...previous, messageId: item.messageId },
      { ...previous, sourceAt },
      { ...previous, draft: "private" },
      { ...previous, sourceAt: "invalid" },
    ]) {
      expect(() => decodeFollowUpsFromMain({ ...snapshot, items: [{ ...item, previous: bad }] })).toThrow();
    }
  });
  it("refuses a malformed item, an unsafe action count and invalid alert hours", () => {
    expect(() => decodeFollowUpsFromMain({ ...snapshot, items: [{ title: "missing source" }] })).toThrow();
    expect(() => decodeFollowUpsFromMain({ ...snapshot, pending: 90 })).toThrow();
    expect(() => decodeFollowUpsFromMain({ ...snapshot, preferences: { alerts: true } })).toThrow();
    expect(() => decodeFollowUpsFromMain({ ...snapshot, agents: [{ id: "invalid" }] })).toThrow();
    expect(() => decodeFollowUpsFromMain({ ...snapshot, settings: { ...snapshot.settings, startHour: 26 } })).toThrow();
    expect(() => decodeFollowUpsFromMain({ ...snapshot, unwatched: [{ repo: "owner/name", number: 0 }] })).toThrow();
    expect(() =>
      decodeFollowUpsFromMain({ ...snapshot, settings: { ...snapshot.settings, timezone: "Invalid/Zone" } }),
    ).toThrow();
  });
});

const proModel = {
  provider: "antigravity",
  id: "gemini-4-argon",
  name: "Gemini 4 Argon",
  description: "Gemini model discovered from the local CLI.",
  defaultReasoningEffort: "medium",
  supportedReasoningEfforts: ["medium"],
} satisfies AgentModelOption;

function statusWithAccountModels(models: unknown) {
  return {
    phase: "ready",
    cliVersion: null,
    auth: { kind: "unknown" },
    capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
    message: null,
    fullAccess: true,
    providers: [
      {
        id: "antigravity",
        state: "available",
        version: "1.4.5",
        message: null,
        accounts: [
          { id: "default", label: null, email: null, state: "connected", message: null },
          { id: "a0123456789abcdef", label: null, email: null, state: "connected", message: null, models },
        ],
      },
    ],
  };
}

describe("decodeAgentStatusFromMain", () => {
  it("keeps the models of an account after the first", () => {
    const status = statusWithAccountModels([proModel]);

    expect(decodeAgentStatusFromMain(status).providers?.[0]?.accounts?.[1]?.models).toEqual([proModel]);
  });

  it("refuses an account whose model list is not valid", () => {
    for (const models of [proModel, [{ ...proModel, id: "gemini 4" }], [{ ...proModel, provider: "unknown" }]]) {
      expect(() => decodeAgentStatusFromMain(statusWithAccountModels(models))).toThrow(
        "Invalid agent status response.",
      );
    }
  });
});

describe("decodeQuitShortcutHint", () => {
  it("keeps the hidden hint and the hint with no agents apart", () => {
    expect(decodeQuitShortcutHint(null)).toBeNull();
    expect(decodeQuitShortcutHint([])).toEqual([]);
  });

  it("refuses a value that is not an agent list", () => {
    for (const value of [undefined, {}, [{ id: 1 }]]) {
      expect(() => decodeQuitShortcutHint(value)).toThrow("Invalid agent list response.");
    }
  });
});

describe("decodeHostProviderAccountsFromMain", () => {
  const accounts = (pools?: unknown) => ({
    providers: [],
    agents: [],
    ...(pools === undefined ? {} : { pools }),
  });

  it("keeps the pools of the host", () => {
    const pools = [
      { provider: "codex", pool: { leftOut: ["a0123456789abcdef"], inUse: "default" } },
      { provider: "claude", pool: { leftOut: [], inUse: null, strategy: "spread" } },
    ];

    expect(decodeHostProviderAccountsFromMain(accounts(pools)).pools).toEqual(pools);
    expect(decodeHostProviderAccountsFromMain(accounts([])).pools).toEqual([]);
  });

  it("gives no pools for a host that does not have them", () => {
    expect(decodeHostProviderAccountsFromMain(accounts())).not.toHaveProperty("pools");
  });

  it("refuses pools that are not valid", () => {
    for (const pools of [
      null,
      { provider: "codex" },
      [{ provider: "unknown", pool: { leftOut: [], inUse: null } }],
      [{ provider: "codex", pool: { leftOut: "second", inUse: null } }],
      [{ provider: "codex", pool: { leftOut: [], inUse: 1 } }],
      [{ provider: "codex", pool: { leftOut: [], inUse: null, strategy: "random" } }],
      [{ provider: "codex" }],
    ]) {
      expect(() => decodeHostProviderAccountsFromMain(accounts(pools))).toThrow("Invalid provider accounts response.");
    }
  });
});

describe("proactive assistance at the desktop boundary", () => {
  it("rejects private state, excessive usage fields and malformed drafts", () => {
    const snapshot = {
      settings: defaultAssistanceSettings(),
      choices: [],
      routines: [],
      offers: [],
      revision: 0,
      account: null,
      issue: null,
      stopped: [],
      ratings: [],
      quiet: [],
      lastCheckedAt: null,
      nextCheckAt: null,
      pending: 0,
      usage: {
        reviews: 13,
        investigations: 0,
        costMicros: 0,
        reservedMicros: 0,
        unknown: 0,
        tokens: 9000,
        resetAt: "2027-01-05T00:00:00.000Z",
      },
    };
    expect(decodeAssistanceFromMain(snapshot)).toEqual(snapshot);
    for (const bad of [
      { memberId: "private" },
      { pending: 61 },
      { settings: { ...snapshot.settings, dailyLimitCents: -2 } },
      { usage: { ...snapshot.usage, reservations: ["private"] } },
      { offers: [{ draft: "unverified" }] },
    ])
      expect(() => decodeAssistanceFromMain({ ...snapshot, ...bad })).toThrow();
  });
});
