import type { InstalledSkill } from "@openbot/contracts/ipc";
import { createEffect, createMemo, createSignal, untrack } from "solid-js";
import { agentSkillCalls } from "../../../skills-port";
import { conversationRuntime } from "../conversation-runtime";
import type { ConversationProps } from "../conversation-types";
import { installedSkillsRequestKey } from "../installed-skills-source";

const SKILL_AGENT_ID_SEPARATOR = "\u0001";

type SkillsStoreProps = Pick<
  ConversationProps,
  "channel" | "mentionAgents" | "agent" | "server" | "skillsMarketplaceOpen" | "activeTurnId" | "runtime"
>;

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
  const showLoadedSkills = (agentIds: readonly string[]) =>
    setInstalledSkills(mergedSkills(agentIds.map((agentId) => skillsByAgent.get(agentId) ?? [])));
  const agentIdsKey = createMemo(() => skillAgentIds(deps.props).join(SKILL_AGENT_ID_SEPARATOR));
  const installedSkillsSource = createMemo(() =>
    installedSkillsRequestKey(agentIdsKey(), deps.props.server, deps.props.skillsMarketplaceOpen === true),
  );
  createEffect(
    () => `${deps.props.server?.id ?? "local"}\0${deps.props.server?.connectionSequence ?? 0}`,
    (source) => {
      const [serverId = "", connectionSequenceText] = source.split("\0");
      const failedAttempt = failedInstalledSkillsAttempt;
      if (
        failedAttempt?.serverId === serverId &&
        failedAttempt.sourceId === `${serverId}\0${untrack(agentIdsKey)}` &&
        failedAttempt.connectionSequence !== Number(connectionSequenceText)
      ) {
        setInstalledSkillsReload((reload) => reload + 1);
      }
    },
  );
  createEffect(
    () => ({ agentIdsText: agentIdsKey(), subscribe: skillChanges(deps.props) }),
    ({ agentIdsText, subscribe }) => {
      if (!agentIdsText || !subscribe) return;
      const agentIds = new Set(agentIdsText.split(SKILL_AGENT_ID_SEPARATOR));
      return subscribe((agentId) => {
        if (agentIds.has(agentId)) setInstalledSkillsReload((reload) => reload + 1);
      });
    },
  );
  const refreshKey = createMemo(
    () =>
      `${installedSkillsSource()}\0${installedSkillsReload()}\0${deps.props.activeTurnId ?? ""}\0${deps.settingsOpen()}`,
  );
  createEffect(refreshKey, (source) => {
    const request = ++installedSkillsRequest;
    const [serverId = "", agentIdsText = "", support, visibility] = source.split("\0");
    if (!agentIdsText) {
      installedSkillsSourceId = undefined;
      failedInstalledSkillsAttempt = undefined;
      skillsByAgent = new Map();
      setInstalledSkills([]);
      setInstalledSkillsLoadFailed(false);
      return;
    }
    if (visibility === "hidden") return;
    const sourceId = `${serverId}\0${agentIdsText}`;
    const agentIds = agentIdsText.split(SKILL_AGENT_ID_SEPARATOR);
    if (installedSkillsSourceId !== sourceId) {
      installedSkillsSourceId = sourceId;
      const kept = skillsServerId === serverId ? skillsByAgent : new Map<string, InstalledSkill[]>();
      skillsByAgent = new Map(
        agentIds.flatMap((agentId) => {
          const skills = kept.get(agentId);
          return skills ? [[agentId, skills] as const] : [];
        }),
      );
      skillsServerId = serverId;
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
    const connectionSequence = untrack(() => deps.props.server?.connectionSequence) ?? 0;
    failedInstalledSkillsAttempt = undefined;
    const runtime = conversationRuntime(deps.props);
    void Promise.allSettled(agentIds.map((agentId) => runtime.agent.listInstalledSkills(agentId))).then((results) => {
      if (request !== installedSkillsRequest) return;
      results.forEach((result, index) => {
        if (result.status === "fulfilled") skillsByAgent.set(agentIds[index] ?? "", result.value);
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
