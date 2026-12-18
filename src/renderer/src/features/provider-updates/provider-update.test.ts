import {
  type ProviderUpdate,
  providerAnnouncesUpdate,
  providerUpdateAvailable,
  providerUpdatesToAnnounce,
} from "@openbot/ui/features/provider-updates/provider-update";
import { describe, expect, it } from "vitest";

const READY_ANTIGRAVITY: ProviderUpdate = {
  provider: "antigravity",
  name: "Gemini",
  runtime: { phase: "ready", progress: 100, message: null, version: "1.5.4" },
  availableVersion: "1.5.6",
};

const READY_CLAUDE: ProviderUpdate = {
  provider: "claude",
  name: "Claude",
  runtime: { phase: "ready", progress: 100, message: null, version: "2.1.337" },
  availableVersion: "2.1.340",
};

describe("provider update announcements", () => {
  it("keeps manual updates available for antigravity while suppressing update toasts", () => {
    expect(providerUpdateAvailable(READY_ANTIGRAVITY.runtime, READY_ANTIGRAVITY.availableVersion)).toBe(true);
    expect(providerAnnouncesUpdate("antigravity")).toBe(false);
    expect(providerAnnouncesUpdate("claude")).toBe(true);
    expect(providerAnnouncesUpdate("codex")).toBe(true);
    expect(providerUpdatesToAnnounce([], [READY_ANTIGRAVITY, READY_CLAUDE])).toEqual([READY_CLAUDE]);
  });
});
