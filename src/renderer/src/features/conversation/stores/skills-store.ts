import type { InstalledSkill, ServerSummary } from "@openbot/contracts/ipc";
import { SKILLS_EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/skills-events-v1";
import { createEffect, createMemo, createSignal, untrack } from "solid-js";
import { agentSkillCalls } from "../../../skills-port";
import type { ConversationRuntime } from "../conversation-runtime";
import { installedSkillsRequestKey } from "../installed-skills-source";

const SKILL_AGENT_ID_SEPARATOR = "\u0001";

export interface SkillsStoreProps {
  channel?: unknown;
  mentionAgents?: readonly { id: string }[] | undefined;
  agent?: { id: string } | null | undefined;
  server?: ServerSummary | undefined;
  skillsMarketplaceOpen?: boolean | undefined;
  activeTurnId?: string | null | undefined;
  runtime?:
    | {
        agent: Pick<ConversationRuntime["agent"], "listInstalledSkills">;
        admin?:
          | {
              skills: Pick<NonNullable<ConversationRuntime["admin"]>["skills"], "onChanged">;
            }
          | undefined;
      }
    | undefined;
}

export interface SkillsStoreDeps {
  props: SkillsStoreProps;
  settingsOpen: () => boolean;
}

function skillAgentIds(props: SkillsStoreProps): string[] {
  if (props.channel) return [...new Set((props.mentionAgents ?? []).map((agent) => agent.id))].sort();
  return props.agent?.id ? [props.agent.id] : [];
}

function skillChanges(props: SkillsStoreProps) {
  return props.runtime ? props.runtime.admin?.skills.onChanged : agentSkillCalls().onChanged;
}

const usable = (skill: InstalledSkill) =>
  skill.state !== "needs-repair" && skill.enabled !== false && skill.problem === undefined;

function mergedSkills(lists: readonly InstalledSkill[][]): InstalledSkill[] {
  const skills = new Map<string, InstalledSkill>();
  for (const skill of lists.flat()) {
    const kept = skills.get(skill.skillId);
    if (!kept || (!usable(kept) && usable(skill))) skills.set(skill.skillId, skill);
  }
  return [...skills.values()].sort((left, right) => left.name.localeCompare(right.name));
}

export function createSkillsStore(deps: SkillsStoreDeps) {
  const [installedSkills, setInstalledSkills] = createSignal<InstalledSkill[]>([]);
  const [installedSkillsLoadFailed, setInstalledSkillsLoadFailed] = createSignal(false);
  const [installedSkillsReload, setInstalledSkillsReload] = createSignal(0);
  let installedSkillsRequest = 0;
  let installedSkillsSourceId: string | undefined;
  let failedInstalledSkillsAttempt: { serverId: string; sourceId: string; connectionSequence: number } | undefined;
  let skillsByAgent = new Map<string, InstalledSkill[]>();
  let skillsServerId: string | undefined;
  let skillsConnectionSequence: number | undefined;
  let lastReload = 0;
  let lastSettingsOpen = false;
  let lastTurnKey = "";
  const showLoadedSkills = (agentIds: readonly string[]) =>
    setInstalledSkills(mergedSkills(agentIds.map((agentId) => skillsByAgent.get(agentId) ?? [])));
  const agentIdsKey = createMemo(() => skillAgentIds(deps.props).join(SKILL_AGENT_ID_SEPARATOR));
  const installedSkillsSource = createMemo(() =>
    installedSkillsRequestKey(agentIdsKey(), deps.props.server, deps.props.skillsMarketplaceOpen === true),
  );
  createEffect(
    () =>
      `${deps.props.server?.id ?? "local"}\0${deps.props.server?.connectionSequence ?? 0}\0${deps.props.server?.kind === "remote" ? deps.props.server.state : "online"}`,
    (source) => {
      const [serverId = "", connectionSequenceText, serverState = "online"] = source.split("\0");
      const connectionSequence = Number(connectionSequenceText);
      if (skillsServerId !== serverId || skillsConnectionSequence !== connectionSequence || serverState !== "online") {
        installedSkillsRequest += 1;
        skillsByAgent = new Map();
        skillsServerId = serverId;
        skillsConnectionSequence = connectionSequence;
      }
      const failedAttempt = failedInstalledSkillsAttempt;
      if (
        failedAttempt?.serverId === serverId &&
        failedAttempt.sourceId === `${serverId}\0${untrack(agentIdsKey)}` &&
        failedAttempt.connectionSequence !== connectionSequence
      ) {
        setInstalledSkillsReload((reload) => reload + 1);
      }
    },
  );
  createEffect(
    () => skillChanges(deps.props),
    (subscribe) => {
      if (!subscribe) return;
      return subscribe((agentId) => {
        skillsByAgent.delete(agentId);
        const current = untrack(agentIdsKey);
        if (current?.split(SKILL_AGENT_ID_SEPARATOR).includes(agentId))
          setInstalledSkillsReload((reload) => reload + 1);
      });
    },
  );
  const refreshSource = createMemo(
    () => {
      const server = deps.props.server;
      const eventsSupported =
        server?.kind !== "remote" || server.compatibility?.capabilities.includes(SKILLS_EVENTS_CAPABILITY) === true;
      return {
        key: `${installedSkillsSource()}\0${installedSkillsReload()}\0${deps.props.activeTurnId ?? ""}\0${deps.settingsOpen()}`,
        connectionSequence: server?.connectionSequence ?? 0,
        online: server?.kind !== "remote" || server.state === "online",
        eventsSupported: eventsSupported && skillChanges(deps.props) !== undefined,
      };
    },
    {
      equals: (before, after) =>
        before.key === after.key &&
        before.connectionSequence === after.connectionSequence &&
        before.online === after.online &&
        before.eventsSupported === after.eventsSupported,
    },
  );
  createEffect(refreshSource, ({ key: source, connectionSequence, online, eventsSupported }) => {
    const request = ++installedSkillsRequest;
    const [
      serverId = "",
      agentIdsText = "",
      support,
      visibility,
      reloadText = "0",
      turnId = "",
      settingsText = "false",
    ] = source.split("\0");
    const reload = Number(reloadText);
    const settingsOpen = settingsText === "true";
    const turnKey = `${serverId}\0${agentIdsText}\0${turnId}`;
    const turnFinished =
      lastTurnKey.startsWith(`${serverId}\0${agentIdsText}\0`) &&
      lastTurnKey.length > `${serverId}\0${agentIdsText}\0`.length &&
      turnId === "";
    const settingsOpened = settingsOpen && !lastSettingsOpen;
    const forcedReload = reload !== lastReload;
    lastReload = reload;
    lastSettingsOpen = settingsOpen;
    lastTurnKey = turnKey;
    if (!agentIdsText) {
      installedSkillsSourceId = undefined;
      failedInstalledSkillsAttempt = undefined;
      setInstalledSkills([]);
      setInstalledSkillsLoadFailed(false);
      return;
    }
    if (visibility === "hidden") return;
    const sourceId = `${serverId}\0${agentIdsText}`;
    const agentIds = agentIdsText.split(SKILL_AGENT_ID_SEPARATOR);
    if (skillsServerId !== serverId || skillsConnectionSequence !== connectionSequence) {
      skillsByAgent = new Map();
      skillsServerId = serverId;
      skillsConnectionSequence = connectionSequence;
    }
    if (installedSkillsSourceId !== sourceId) {
      installedSkillsSourceId = sourceId;
      showLoadedSkills(agentIds);
      setInstalledSkillsLoadFailed(false);
    }
    if (support === "unsupported") {
      failedInstalledSkillsAttempt = undefined;
      skillsByAgent = new Map();
      setInstalledSkills([]);
      setInstalledSkillsLoadFailed(false);
      return;
    }
    if (!online) return;
    const canReuseCache = !forcedReload && !settingsOpened && !turnFinished && eventsSupported;
    const toFetch = canReuseCache ? agentIds.filter((agentId) => !skillsByAgent.has(agentId)) : agentIds;
    if (toFetch.length === 0) {
      failedInstalledSkillsAttempt = undefined;
      showLoadedSkills(agentIds);
      setInstalledSkillsLoadFailed(false);
      return;
    }
    failedInstalledSkillsAttempt = undefined;
    const agentApi = deps.props.runtime?.agent ?? window.openbot.agent;
    void Promise.allSettled(toFetch.map((agentId) => agentApi.listInstalledSkills(agentId))).then((results) => {
      if (request !== installedSkillsRequest) return;
      results.forEach((result, index) => {
        if (result.status === "fulfilled") skillsByAgent.set(toFetch[index] ?? "", result.value);
      });
      showLoadedSkills(agentIds);
      const failed = results.some((result) => result.status === "rejected");
      failedInstalledSkillsAttempt = failed ? { serverId, sourceId, connectionSequence } : undefined;
      setInstalledSkillsLoadFailed(failed);
    });
  });

  return {
    installedSkills,
    installedSkillsLoadFailed,
  };
}
