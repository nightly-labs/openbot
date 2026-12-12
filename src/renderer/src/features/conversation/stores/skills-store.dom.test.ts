import type { InstalledSkill, ServerSummary } from "@openbot/contracts/ipc";
import { SKILLS_EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/skills-events-v1";
import { createRoot, createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { createSkillsStore, type SkillsStoreProps } from "./skills-store";

function skill(skillId: string, name: string): InstalledSkill {
  return {
    skillId,
    slug: skillId,
    name,
    description: `${name} description`,
    state: "installed",
    enabled: true,
    origin: "managed",
    installedVersion: 1,
    availableVersion: 1,
  };
}

function remoteServer(state: ServerSummary["state"] = "online", events = true): ServerSummary {
  return {
    id: "server-1",
    name: "Server",
    kind: "remote",
    role: "owner",
    apiUrl: null,
    logoUrl: null,
    active: true,
    state,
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
      capabilities: events ? ["installed-skills", SKILLS_EVENTS_CAPABILITY] : ["installed-skills"],
    },
    issue: null,
  };
}

function makeProps(
  getAgentId: () => string,
  getServer: () => ServerSummary,
  listInstalledSkills: (agentId: string) => Promise<InstalledSkill[]>,
  onChanged: (listener: (agentId: string) => void) => () => void,
): SkillsStoreProps {
  return {
    get agent() {
      return { id: getAgentId() };
    },
    get server() {
      return getServer();
    },
    runtime: {
      agent: { listInstalledSkills },
      admin: { skills: { onChanged } },
    },
  };
}

describe("createSkillsStore", () => {
  it("reuses cached skills across agent switches and ignores unchanged server object recreations", async () => {
    const listeners = new Set<(agentId: string) => void>();
    const listInstalledSkills = vi.fn(async (agentId: string) => [skill(`s-${agentId}`, `Skill ${agentId}`)]);

    let dispose = () => {};
    let store!: ReturnType<typeof createSkillsStore>;
    let setAgentId!: (id: string) => void;
    let setServer!: (server: ServerSummary) => void;

    createRoot((cleanup) => {
      dispose = cleanup;
      const [agentId, updateAgentId] = createSignal("a1");
      const [server, updateServer] = createSignal(remoteServer("online", true));
      setAgentId = updateAgentId;
      setServer = updateServer;
      const props = makeProps(agentId, server, listInstalledSkills, (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      });
      store = createSkillsStore({ props, settingsOpen: () => false });
    });

    await vi.waitFor(() => expect(store.installedSkills().map((item) => item.skillId)).toEqual(["s-a1"]));
    expect(listInstalledSkills).toHaveBeenCalledTimes(1);

    setServer(remoteServer("online", true));
    flush();
    await Promise.resolve();
    expect(listInstalledSkills).toHaveBeenCalledTimes(1);

    setAgentId("a2");
    await vi.waitFor(() => expect(store.installedSkills().map((item) => item.skillId)).toEqual(["s-a2"]));
    expect(listInstalledSkills).toHaveBeenCalledTimes(2);

    setAgentId("a1");
    flush();
    expect(store.installedSkills().map((item) => item.skillId)).toEqual(["s-a1"]);
    await Promise.resolve();
    expect(listInstalledSkills).toHaveBeenCalledTimes(2);

    for (const listener of listeners) listener("a1");
    await vi.waitFor(() => expect(listInstalledSkills).toHaveBeenCalledTimes(3));

    dispose();
  });

  it("cancels in-flight reads on offline transition and reloads on reconnect without connectionSequence", async () => {
    let resolveInFlight!: (value: InstalledSkill[]) => void;
    let calls = 0;
    const listInstalledSkills = vi.fn(() => {
      calls += 1;
      if (calls === 1)
        return new Promise<InstalledSkill[]>((resolve) => {
          resolveInFlight = resolve;
        });
      return Promise.resolve([skill("fresh", "Fresh Skill")]);
    });

    let dispose = () => {};
    let store!: ReturnType<typeof createSkillsStore>;
    let setServer!: (server: ServerSummary) => void;

    createRoot((cleanup) => {
      dispose = cleanup;
      const [agentId] = createSignal("a1");
      const [server, updateServer] = createSignal(remoteServer("online", true));
      setServer = updateServer;
      const props = makeProps(agentId, server, listInstalledSkills, () => () => {});
      store = createSkillsStore({ props, settingsOpen: () => false });
    });

    await vi.waitFor(() => expect(calls).toBe(1));

    setServer(remoteServer("offline", true));
    flush();
    resolveInFlight([skill("stale", "Stale Skill")]);
    await Promise.resolve();
    expect(store.installedSkills()).toEqual([]);

    setServer(remoteServer("online", true));
    await vi.waitFor(() => expect(store.installedSkills().map((item) => item.skillId)).toEqual(["fresh"]));
    expect(calls).toBe(2);

    dispose();
  });
});
