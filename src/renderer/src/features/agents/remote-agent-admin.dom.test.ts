import type { ServerSummary } from "@openbot/contracts/ipc";
import { AGENT_ADMIN_CAPABILITY } from "@openbot/contracts/team-protocol/agent-admin-v1";
import { AGENT_BACKUP_MODELS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-backup-models-v1";
import { AGENT_BUILTIN_MEMORY_CAPABILITY } from "@openbot/contracts/team-protocol/agent-builtin-memory-v1";
import { AGENT_HOST_SETTINGS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-host-settings-v1";
import { AGENT_NEW_CHAT_CAPABILITY } from "@openbot/contracts/team-protocol/agent-new-chat-v1";
import { AGENT_PLAN_CARD_CAPABILITY } from "@openbot/contracts/team-protocol/agent-plan-card-v1";
import { AGENT_SPEED_CAPABILITY } from "@openbot/contracts/team-protocol/agent-speed-v1";
import { createEffect, createRoot, createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { createRemoteAgentAdmin, type RemoteAgentAdminCalls } from "./remote-agent-admin";

function remoteServer(state: ServerSummary["state"] = "online", connectionSequence = 1): ServerSummary {
  return {
    id: "server-1",
    name: "Server",
    kind: "remote",
    role: "owner",
    apiUrl: null,
    logoUrl: null,
    active: true,
    state,
    connectionSequence,
    notificationsMuted: false,
    notificationsMutedUntil: null,
    notificationLevel: "all",
    remoteDesktopAvailable: false,
    hidden: false,
    compatibility: {
      localAppVersion: "web",
      hostAppVersion: "1.0.0",
      localProtocol: { minimum: 3, maximum: 3 },
      hostProtocol: { minimum: 3, maximum: 3 },
      negotiatedProtocol: 3,
      capabilities: [
        AGENT_ADMIN_CAPABILITY,
        AGENT_HOST_SETTINGS_CAPABILITY,
        AGENT_BACKUP_MODELS_CAPABILITY,
        AGENT_NEW_CHAT_CAPABILITY,
        AGENT_PLAN_CARD_CAPABILITY,
        AGENT_BUILTIN_MEMORY_CAPABILITY,
        AGENT_SPEED_CAPABILITY,
      ],
    },
    issue: null,
  };
}

function mockCalls(): RemoteAgentAdminCalls {
  return {
    getAgentAdminSettings: vi.fn(async () => ({
      access: "full" as const,
      autoApprove: true,
      autoApproveLocked: false,
    })),
    updateAgentAdminSettings: vi.fn(async () => ({
      access: "workspace" as const,
      autoApprove: false,
      autoApproveLocked: false,
    })),
    getAgentHostSettings: vi.fn(async (agentId) => ({
      computerUse: agentId === "a1",
      allowAutomation: true,
      busyMessageMode: "queue" as const,
      defaultBusyMessageMode: "queue" as const,
    })),
    updateAgentHostSettings: vi.fn(async () => ({
      computerUse: false,
      allowAutomation: false,
      busyMessageMode: "steer" as const,
      defaultBusyMessageMode: "queue" as const,
    })),
    getAgentBackupModels: vi.fn(async () => ({ backupModels: null, usageLimitReturn: null })),
    updateAgentBackupModels: vi.fn(async () => ({ backupModels: null, usageLimitReturn: null })),
    getAgentNewChat: vi.fn(async () => ({ allowNewChat: true })),
    updateAgentNewChat: vi.fn(async () => ({ allowNewChat: false })),
    getAgentPlanCard: vi.fn(async () => ({ quickAcknowledgement: true })),
    updateAgentPlanCard: vi.fn(async () => ({ quickAcknowledgement: false })),
    getAgentBuiltinMemory: vi.fn(async () => ({ memory: true })),
    updateAgentBuiltinMemory: vi.fn(async () => ({ memory: false })),
    getAgentFastMode: vi.fn(async (agentId) => ({ fastMode: agentId === "a1", ultrafast: false })),
    updateAgentFastMode: vi.fn(async () => ({ fastMode: true, ultrafast: true })),
  };
}

describe("createRemoteAgentAdmin", () => {
  it("caches settings across agent switches and commits initial reads in one batch", async () => {
    const calls = mockCalls();
    let dispose = () => {};
    let admin!: ReturnType<typeof createRemoteAgentAdmin>;
    let setTarget!: (value: { server: ServerSummary; agentId: string; updatedAt: string | null } | null) => void;
    let observedReads = 0;

    createRoot((cleanup) => {
      dispose = cleanup;
      const [target, updateTarget] = createSignal<{
        server: ServerSummary;
        agentId: string;
        updatedAt: string | null;
      } | null>({ server: remoteServer(), agentId: "a1", updatedAt: "2026-12-01T00:00:00.000Z" });
      setTarget = updateTarget;
      admin = createRemoteAgentAdmin(target, () => calls);
      createEffect(
        () => ({
          settings: admin.settings(),
          computerUse: admin.computerUse(),
          allowNewChat: admin.allowNewChat(),
          quickAcknowledgement: admin.quickAcknowledgement(),
          memory: admin.memory(),
          fastMode: admin.fastMode(),
          backup: admin.backupModels(),
        }),
        () => {
          observedReads += 1;
        },
      );
    });

    await vi.waitFor(() => {
      expect(admin.computerUse()).toBe(true);
      expect(admin.fastMode()).toBe(true);
    });
    expect(observedReads).toBe(2);
    expect(calls.getAgentHostSettings).toHaveBeenCalledTimes(1);

    setTarget({ server: remoteServer(), agentId: "a2", updatedAt: "2026-12-01T00:00:00.000Z" });
    await vi.waitFor(() => expect(admin.computerUse()).toBe(false));
    expect(calls.getAgentHostSettings).toHaveBeenCalledTimes(2);

    const beforeRevisit = observedReads;
    setTarget({ server: remoteServer(), agentId: "a1", updatedAt: "2026-12-01T00:00:00.000Z" });
    flush();
    expect(admin.computerUse()).toBe(true);
    expect(admin.fastMode()).toBe(true);
    expect(admin.settings()?.access).toBe("full");
    await vi.waitFor(() => {
      expect(calls.getAgentAdminSettings).toHaveBeenCalledTimes(3);
      expect(calls.getAgentHostSettings).toHaveBeenCalledTimes(3);
      expect(calls.getAgentNewChat).toHaveBeenCalledTimes(3);
      expect(calls.getAgentPlanCard).toHaveBeenCalledTimes(3);
    });

    expect(calls.getAgentBackupModels).toHaveBeenCalledTimes(2);
    expect(calls.getAgentBuiltinMemory).toHaveBeenCalledTimes(2);
    expect(calls.getAgentFastMode).toHaveBeenCalledTimes(2);
    expect(observedReads).toBe(beforeRevisit + 1);

    setTarget({ server: remoteServer(), agentId: "a1", updatedAt: "2026-12-01T01:00:00.000Z" });
    await vi.waitFor(() => {
      expect(calls.getAgentBackupModels).toHaveBeenCalledTimes(3);
      expect(calls.getAgentBuiltinMemory).toHaveBeenCalledTimes(3);
      expect(calls.getAgentFastMode).toHaveBeenCalledTimes(3);
    });

    dispose();
  });

  it("invalidates cached settings when the remote server goes offline", async () => {
    const calls = mockCalls();
    let dispose = () => {};
    let setTarget!: (value: { server: ServerSummary; agentId: string; updatedAt: string | null } | null) => void;

    createRoot((cleanup) => {
      dispose = cleanup;
      const [target, updateTarget] = createSignal<{
        server: ServerSummary;
        agentId: string;
        updatedAt: string | null;
      } | null>({ server: remoteServer("online"), agentId: "a1", updatedAt: "t1" });
      setTarget = updateTarget;
      createRemoteAgentAdmin(target, () => calls);
    });

    await vi.waitFor(() => expect(calls.getAgentBackupModels).toHaveBeenCalledTimes(1));

    setTarget({ server: remoteServer("offline"), agentId: "a1", updatedAt: "t1" });
    flush();
    setTarget({ server: remoteServer("online"), agentId: "a1", updatedAt: "t1" });
    await vi.waitFor(() => expect(calls.getAgentBackupModels).toHaveBeenCalledTimes(2));

    dispose();
  });

  it("keeps updated fields when updatedAt arrives before an update resolves", async () => {
    let resolveUpdate!: (value: { allowNewChat: boolean }) => void;
    let resolveRefetch!: (value: { allowNewChat: boolean }) => void;
    const calls = mockCalls();
    let newChatGets = 0;
    calls.getAgentNewChat = vi.fn(() => {
      newChatGets += 1;
      if (newChatGets === 1) return Promise.resolve({ allowNewChat: true });
      return new Promise<{ allowNewChat: boolean }>((resolve) => {
        resolveRefetch = resolve;
      });
    });
    calls.updateAgentNewChat = vi.fn(
      () =>
        new Promise<{ allowNewChat: boolean }>((resolve) => {
          resolveUpdate = resolve;
        }),
    );

    let dispose = () => {};
    let admin!: ReturnType<typeof createRemoteAgentAdmin>;
    let setTarget!: (value: { server: ServerSummary; agentId: string; updatedAt: string | null } | null) => void;

    createRoot((cleanup) => {
      dispose = cleanup;
      const [target, updateTarget] = createSignal<{
        server: ServerSummary;
        agentId: string;
        updatedAt: string | null;
      } | null>({ server: remoteServer("online"), agentId: "a1", updatedAt: "t1" });
      setTarget = updateTarget;
      admin = createRemoteAgentAdmin(target, () => calls);
    });

    await vi.waitFor(() => expect(admin.allowNewChat()).toBe(true));

    const updating = admin.updateNewChat("a1", false);
    setTarget({ server: remoteServer("online"), agentId: "a1", updatedAt: "t2" });
    flush();
    expect(admin.allowNewChat()).toBe(true);

    resolveUpdate({ allowNewChat: false });
    await updating;
    expect(admin.allowNewChat()).toBe(false);

    resolveRefetch({ allowNewChat: true });
    await vi.waitFor(() => expect(calls.getAgentHostSettings).toHaveBeenCalledTimes(2));
    expect(admin.allowNewChat()).toBe(false);

    dispose();
  });

  it("discards stale in-flight fetches on switch or disconnect and retries failed versioned reads", async () => {
    let resolveStaleBackup!: (value: { backupModels: null; usageLimitReturn: null }) => void;
    const calls = mockCalls();
    let a1BackupReads = 0;
    calls.getAgentBackupModels = vi.fn((agentId) => {
      if (agentId !== "a1") return Promise.resolve({ backupModels: null, usageLimitReturn: null });
      a1BackupReads += 1;
      if (a1BackupReads === 1) return Promise.resolve({ backupModels: null, usageLimitReturn: null });
      if (a1BackupReads === 2)
        return new Promise<{ backupModels: null; usageLimitReturn: null }>((resolve) => {
          resolveStaleBackup = resolve;
        });
      if (a1BackupReads === 3) return Promise.reject(new Error("transient"));
      return Promise.resolve({ backupModels: null, usageLimitReturn: null });
    });

    let dispose = () => {};
    let setTarget!: (value: { server: ServerSummary; agentId: string; updatedAt: string | null } | null) => void;

    createRoot((cleanup) => {
      dispose = cleanup;
      const [target, updateTarget] = createSignal<{
        server: ServerSummary;
        agentId: string;
        updatedAt: string | null;
      } | null>({ server: remoteServer("online", 0), agentId: "a1", updatedAt: "t1" });
      setTarget = updateTarget;
      createRemoteAgentAdmin(target, () => calls);
    });

    await vi.waitFor(() => expect(a1BackupReads).toBe(1));

    setTarget({ server: remoteServer("online", 0), agentId: "a1", updatedAt: "t2" });
    flush();
    expect(a1BackupReads).toBe(2);

    setTarget({ server: remoteServer("online", 0), agentId: "a2", updatedAt: "t1" });
    flush();
    resolveStaleBackup({ backupModels: null, usageLimitReturn: null });
    await Promise.resolve();

    setTarget({ server: remoteServer("online", 0), agentId: "a1", updatedAt: "t2" });
    await vi.waitFor(() => expect(a1BackupReads).toBe(3));
    await Promise.resolve();

    setTarget({ server: remoteServer("online", 0), agentId: "a2", updatedAt: "t1" });
    flush();
    setTarget({ server: remoteServer("online", 0), agentId: "a1", updatedAt: "t2" });
    await vi.waitFor(() => expect(a1BackupReads).toBe(4));

    dispose();
  });
});
