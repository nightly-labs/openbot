import {
  HOST_AGENT_LIMIT_MAX,
  HOST_AGENT_TASK_LIMIT_MAX,
  HOST_TURN_LIMIT_MAX,
  type HostAgentLimit,
  type HostTurnLimit,
  type HostTurnLimits,
  type HostTurnLimitsInput,
} from "@openbot/contracts/ipc";
import { AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS } from "@openbot/contracts/team-protocol/large-agent-lists-v1";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Gauge from "lucide-react-native/icons/gauge";
import Layers from "lucide-react-native/icons/layers";
import UsersRound from "lucide-react-native/icons/users-round";
import { useState } from "react";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { choicesWithSaved, HostChoicePage, HostSettingLinkRow } from "@/features/servers/components/host-setting-pages";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { haptics } from "@/shared/lib/haptics";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";

type TurnLimitChoice = "default" | HostTurnLimit;
type AgentTaskLimitChoice = "default" | number;
type AgentLimitChoice = "default" | number;

const TURN_LIMIT_CHOICES: readonly TurnLimitChoice[] = [
  "default",
  "unlimited",
  1,
  2,
  4,
  8,
  16,
  32,
  64,
  HOST_TURN_LIMIT_MAX,
];

const AGENT_TASK_LIMIT_CHOICES: readonly AgentTaskLimitChoice[] = [
  "default",
  1,
  2,
  4,
  8,
  16,
  32,
  HOST_AGENT_TASK_LIMIT_MAX,
];

const AGENT_LIMIT_CHOICES: readonly AgentLimitChoice[] = ["default", 25, 50, 150, 200, 300, 400, HOST_AGENT_LIMIT_MAX];

function useServerTurnLimits(serverId: string) {
  const { t, errorMessage, format } = useText();
  const { loadServerTurnLimits, setServerTurnLimits } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const queryKey = queryKeys.serverTurnLimits(useQueryScope(), serverId);
  const query = useQuery({
    queryKey,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: () => loadServerTurnLimits(serverId),
  });
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  const current = query.data;

  function save(limits: HostTurnLimits, change: Partial<HostTurnLimitsInput>) {
    const input: HostTurnLimitsInput = {
      turnLimit: limits.turnLimit,
      agentTaskLimit: limits.agentTaskLimit,
      ...change,
    };
    if (saving || (input.turnLimit === limits.turnLimit && input.agentTaskLimit === limits.agentTaskLimit)) return;
    void haptics.selection();
    setSaving(true);
    setFailure(null);
    setServerTurnLimits(input, serverId)
      .then(async (saved) => {
        await queryClient.cancelQueries({ queryKey, exact: true });
        queryClient.setQueryData(queryKey, saved);
        void haptics.notification("success");
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setFailure({ message: errorMessage(cause, t("mobile.server.settings.turnLimitsSaveFailed")), cause });
      })
      .finally(() => setSaving(false));
  }

  const turnLimitLabel = (choice: TurnLimitChoice) => {
    if (choice === "unlimited") return t("mobile.server.settings.turnLimitUnlimited");
    if (choice !== "default") return format.number(choice);
    const automatic = current?.automaticTurnLimit ?? null;
    return automatic === null
      ? t("mobile.server.settings.turnLimitAutomaticUnlimited")
      : t("mobile.server.settings.turnLimitAutomatic", { count: automatic });
  };
  const turnLimit: TurnLimitChoice | undefined = current ? (current.turnLimit ?? "default") : undefined;
  const agentTaskLimit: AgentTaskLimitChoice | undefined = current ? (current.agentTaskLimit ?? "default") : undefined;
  const turnLimitShortLabel = (choice: TurnLimitChoice) =>
    choice === "default" && (current?.automaticTurnLimit ?? null) === null
      ? t("mobile.server.settings.turnLimitAutomaticShort")
      : turnLimitLabel(choice);
  const agentTaskLimitLabel = (choice: AgentTaskLimitChoice) =>
    choice === "default"
      ? t("mobile.server.settings.agentTaskLimitDefault", { count: current?.defaultAgentTaskLimit ?? 0 })
      : format.number(choice);
  return {
    query,
    saving,
    failure,
    loadFailed: t("mobile.server.settings.turnLimitsLoadFailed"),
    turnLimit,
    agentTaskLimit,
    turnLimitLabel,
    turnLimitShortLabel,
    agentTaskLimitLabel,
    setTurnLimit: (choice: TurnLimitChoice) => {
      if (current) save(current, { turnLimit: choice === "default" ? null : choice });
    },
    setAgentTaskLimit: (choice: AgentTaskLimitChoice) => {
      if (current) save(current, { agentTaskLimit: choice === "default" ? null : choice });
    },
  };
}

export function ServerTurnLimitRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const limits = useServerTurnLimits(serverId);
  return (
    <HostSettingLinkRow
      icon={Gauge}
      title={t("mobile.server.settings.turnLimit")}
      value={limits.turnLimit === undefined ? undefined : limits.turnLimitShortLabel(limits.turnLimit)}
      serverId={serverId}
      setting="turnLimit"
    />
  );
}

export function ServerTurnLimitPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const limits = useServerTurnLimits(serverId);
  return (
    <HostChoicePage<TurnLimitChoice>
      choices={choicesWithSaved(TURN_LIMIT_CHOICES, limits.turnLimit)}
      selected={limits.turnLimit}
      label={limits.turnLimitLabel}
      enabled={!limits.saving}
      footer={t("mobile.server.settings.turnLimitDescription")}
      failure={limits.failure}
      query={limits.query}
      loadFailed={limits.loadFailed}
      onChoose={limits.setTurnLimit}
    />
  );
}

export function ServerAgentTaskLimitRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const limits = useServerTurnLimits(serverId);
  return (
    <HostSettingLinkRow
      icon={Layers}
      title={t("mobile.server.settings.agentTaskLimit")}
      value={limits.agentTaskLimit === undefined ? undefined : limits.agentTaskLimitLabel(limits.agentTaskLimit)}
      serverId={serverId}
      setting="agentTaskLimit"
    />
  );
}

export function ServerAgentTaskLimitPage({ serverId }: { serverId: string }) {
  const { t } = useText();
  const limits = useServerTurnLimits(serverId);
  return (
    <HostChoicePage<AgentTaskLimitChoice>
      choices={choicesWithSaved(AGENT_TASK_LIMIT_CHOICES, limits.agentTaskLimit)}
      selected={limits.agentTaskLimit}
      label={limits.agentTaskLimitLabel}
      enabled={!limits.saving}
      footer={t("mobile.server.settings.agentTaskLimitDescription")}
      failure={limits.failure}
      query={limits.query}
      loadFailed={limits.loadFailed}
      onChoose={limits.setAgentTaskLimit}
    />
  );
}

function useServerAgentLimit(serverId: string) {
  const { t, errorMessage, format } = useText();
  const { loadServerAgentLimit, setServerAgentLimit } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const queryKey = queryKeys.serverAgentLimit(useQueryScope(), serverId);
  const query = useQuery({
    queryKey,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: () => loadServerAgentLimit(serverId),
  });
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  const current = query.data;

  function save(settings: HostAgentLimit, limit: number | null) {
    if (saving || settings.limit === limit) return;
    void haptics.selection();
    setSaving(true);
    setFailure(null);
    setServerAgentLimit({ limit }, serverId)
      .then(async (saved) => {
        await queryClient.cancelQueries({ queryKey, exact: true });
        queryClient.setQueryData(queryKey, saved);
        void haptics.notification("success");
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setFailure({ message: errorMessage(cause, t("mobile.server.settings.agentLimitSaveFailed")), cause });
      })
      .finally(() => setSaving(false));
  }

  const selected: AgentLimitChoice | undefined = current ? (current.limit ?? "default") : undefined;
  const label = (choice: AgentLimitChoice) =>
    choice === "default"
      ? t("mobile.server.settings.agentLimitDefault", { count: current?.defaultLimit ?? 0 })
      : format.number(choice);
  const description = () => {
    const count = t("mobile.server.settings.agentLimitDescription", { count: current?.agentCount ?? 0 });
    if (!current || (current.limit ?? current.defaultLimit) <= AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS) return count;
    return `${count}\n${t("mobile.server.settings.agentLimitOldApps", { count: AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS })}`;
  };
  return {
    query,
    saving,
    failure,
    loadFailed: t("mobile.server.settings.agentLimitLoadFailed"),
    selected,
    label,
    description,
    choose: (choice: AgentLimitChoice) => {
      if (current) save(current, choice === "default" ? null : choice);
    },
  };
}

export function ServerAgentLimitRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const limit = useServerAgentLimit(serverId);
  return (
    <HostSettingLinkRow
      icon={UsersRound}
      title={t("mobile.server.settings.agentLimit")}
      value={limit.selected === undefined ? undefined : limit.label(limit.selected)}
      serverId={serverId}
      setting="agentLimit"
    />
  );
}

export function ServerAgentLimitPage({ serverId }: { serverId: string }) {
  const limit = useServerAgentLimit(serverId);
  return (
    <HostChoicePage<AgentLimitChoice>
      choices={choicesWithSaved(AGENT_LIMIT_CHOICES, limit.selected)}
      selected={limit.selected}
      label={limit.label}
      enabled={!limit.saving}
      footer={limit.description()}
      failure={limit.failure}
      query={limit.query}
      loadFailed={limit.loadFailed}
      onChoose={limit.choose}
    />
  );
}
