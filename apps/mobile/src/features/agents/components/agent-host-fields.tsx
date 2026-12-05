import {
  AGENT_TASK_LIMIT_DEFAULT,
  AGENT_TASK_LIMIT_MAX,
  type AgentBuiltinMemorySettings,
  type AgentHostSettings,
  type AgentModelOption,
  type AgentNewChatSettings,
  type AgentPlanCardSettings,
  type AgentSpeed,
  type AgentSpeedSettings,
  type AgentTaskLimitSettings,
  agentProviderDescriptor,
  agentProviderName,
  type BusyMessageMode,
  canAdministerServer,
  type UpdateAgentHostSettingsInput,
  type UpdateAgentSpeedInput,
} from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Typography } from "heroui-native";
import { useRef, useState } from "react";
import { Alert, View } from "react-native";
import { useUniwind } from "uniwind";
import { useAgentSteers } from "@/features/agents/model/use-agent-steers";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { PlanStartPicker, planStartNote } from "@/features/settings/components/plan-start-picker";
import { SettingsGroupRow, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { useAgentDefaults } from "@/features/settings/model/agent-defaults";
import {
  type MobileAgent,
  type MobileServer,
  useMobileWorkspaceActions,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

type TaskLimitChoice = "default" | number;
const TASK_LIMIT_CHOICES: readonly TaskLimitChoice[] = [
  "default",
  ...Array.from({ length: AGENT_TASK_LIMIT_MAX }, (_, index) => index + 1),
];

type BusyMessageChoice = "default" | BusyMessageMode;

const BUSY_MESSAGE_LABEL = {
  queue: "mobile.agent.busyMessage.queue",
  steer: "mobile.agent.busyMessage.steer",
} as const satisfies Record<BusyMessageMode, MobileTextKey>;

const HOST_DEFAULT_LABEL = {
  queue: "mobile.agent.busyMessage.hostDefaultQueue",
  steer: "mobile.agent.busyMessage.hostDefaultSteer",
} as const satisfies Record<BusyMessageMode, MobileTextKey>;

export interface AgentHostFieldsProps {
  agent: MobileAgent;
  server: MobileServer | undefined;
  available: boolean;
}

export function useAgentHostRecord<Settings extends object, Input extends Partial<Settings>>(
  { agent, server, available }: AgentHostFieldsProps,
  part: "host" | "task-limit" | "new-chat" | "plan-card" | "builtin-memory" | "backup-models" | "fast-mode",
  load: (agentId: string, serverId: string) => Promise<Settings | null>,
  update: (input: Input & { agentId: string }, serverId: string) => Promise<Settings>,
  members = false,
) {
  const { t, errorMessage } = useText();
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const canRead = members || canAdministerServer(server?.role);
  const queryKey = queryKeys.agentRecord(queryScope, agent.serverId, agent.id, part);
  const settings = useQuery({
    queryKey,
    queryFn: () => load(agent.id, agent.serverId),
    enabled: available && canRead,
    retry: false,
    staleTime: 0,
  });

  async function save(current: Settings, input: Input): Promise<boolean> {
    if (pending.current) return false;
    pending.current = true;
    setSaving(true);
    setError(null);
    await queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData<Settings | null>(queryKey, { ...current, ...input });
    try {
      const saved = await update({ ...input, agentId: agent.id }, agent.serverId);
      queryClient.setQueryData<Settings | null>(queryKey, saved);
      void haptics.notification("success");
      return true;
    } catch (cause) {
      queryClient.setQueryData<Settings | null>(queryKey, current);
      void haptics.notification("error");
      setError(errorMessage(cause, t("mobile.agent.host.failed")));
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const current = canRead ? (settings.data ?? null) : null;
  return {
    current,
    enabled: available && !saving,
    failed: settings.isError,
    retry: () => void settings.refetch(),
    error,
    save,
  };
}

function useAgentHostSettings(props: AgentHostFieldsProps) {
  const workspace = useMobileWorkspaceActions();
  return useAgentHostRecord<AgentHostSettings, Omit<UpdateAgentHostSettingsInput, "agentId">>(
    props,
    "host",
    workspace.loadAgentHostSettings,
    workspace.updateAgentHostSettings,
  );
}

function RowSaveError({ error }: { error: string | null }) {
  return error ? (
    <View className="px-4 pb-3">
      <SaveError error={error} />
    </View>
  ) : null;
}

export function AgentHostPermissionFields(props: AgentHostFieldsProps) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { current, enabled, error, save } = useAgentHostSettings(props);
  if (!current) return null;
  return (
    <>
      <SettingsSection footer={t("mobile.agent.host.computerUseFooter")}>
        <SettingsRow>
          <SettingsSwitch
            value={current.computerUse}
            disabled={!enabled}
            label={t("mobile.agent.host.computerUse")}
            dark={theme === "dark"}
            onValueChange={(computerUse) => void save(current, { computerUse })}
          />
        </SettingsRow>
      </SettingsSection>
      <SettingsSection footer={t("mobile.agent.host.automationFooter")}>
        <SettingsRow>
          <SettingsSwitch
            value={current.allowAutomation}
            disabled={!enabled}
            label={t("mobile.agent.host.automation")}
            dark={theme === "dark"}
            onValueChange={(allowAutomation) => void save(current, { allowAutomation })}
          />
        </SettingsRow>
      </SettingsSection>
      <SaveError error={error} />
    </>
  );
}

export function AgentBusyMessageField(props: AgentHostFieldsProps) {
  const { t } = useText();
  const { theme } = useUniwind();
  const { current, enabled, error, save } = useAgentHostSettings(props);
  const steering = useAgentSteers(props.agent);
  if (!current) return null;
  const { agent } = props;
  const choice: BusyMessageChoice = current.busyMessageMode ?? "default";
  const mode = current.busyMessageMode ?? current.defaultBusyMessageMode;
  const steerUnsupported = mode === "steer" && steering.known && !steering.steers;
  return (
    <SettingsGroupRow>
      <SettingsRow
        description={
          steerUnsupported && agent.provider
            ? t("mobile.agent.busyMessage.steerUnsupported", { provider: agentProviderName(agent.provider) })
            : t("mobile.agent.busyMessage.footer")
        }
        trailing={
          <SettingsPicker<BusyMessageChoice>
            value={choice}
            options={[
              { value: "default", label: t(HOST_DEFAULT_LABEL[current.defaultBusyMessageMode]) },
              { value: "queue", label: t(BUSY_MESSAGE_LABEL.queue) },
              { value: "steer", label: t(BUSY_MESSAGE_LABEL.steer) },
            ]}
            enabled={enabled}
            dark={theme === "dark"}
            label={t("mobile.agent.busyMessage.label")}
            onChange={(next) => {
              if (next !== choice) void save(current, { busyMessageMode: next === "default" ? null : next });
            }}
          />
        }
      >
        <Typography.Paragraph>{t("mobile.agent.busyMessage.label")}</Typography.Paragraph>
      </SettingsRow>
      <RowSaveError error={error} />
    </SettingsGroupRow>
  );
}

export function AgentTaskLimitField(props: AgentHostFieldsProps) {
  const { t, format } = useText();
  const { theme } = useUniwind();
  const workspace = useMobileWorkspaceActions();
  const { current, enabled, error, save } = useAgentHostRecord<AgentTaskLimitSettings, AgentTaskLimitSettings>(
    props,
    "task-limit",
    workspace.loadAgentTaskLimit,
    workspace.updateAgentTaskLimit,
  );
  if (!current) return null;
  const { agent } = props;

  const oneTurnAtATime = agent.provider !== undefined && !agentProviderDescriptor(agent.provider).concurrentTurns;
  const choice: TaskLimitChoice = oneTurnAtATime ? 1 : (current.taskLimit ?? "default");
  return (
    <SettingsGroupRow>
      <SettingsRow
        description={
          oneTurnAtATime && agent.provider
            ? t("mobile.agent.taskLimit.oneTurn", { provider: agentProviderName(agent.provider) })
            : t("mobile.agent.taskLimit.footer")
        }
        trailing={
          <SettingsPicker<TaskLimitChoice>
            value={choice}
            options={TASK_LIMIT_CHOICES.map((value) => ({
              value,
              label:
                value === "default"
                  ? t("mobile.agent.taskLimit.default", { count: AGENT_TASK_LIMIT_DEFAULT })
                  : format.number(value),
            }))}
            enabled={enabled && !oneTurnAtATime}
            dark={theme === "dark"}
            label={t("mobile.agent.taskLimit.footer")}
            onChange={(next) => {
              if (next !== choice) void save(current, { taskLimit: next === "default" ? null : next });
            }}
          />
        }
      >
        <Typography.Paragraph>{t("mobile.agent.taskLimit.label")}</Typography.Paragraph>
      </SettingsRow>
      <RowSaveError error={error} />
    </SettingsGroupRow>
  );
}

export function AgentNewChatAllowedField(props: AgentHostFieldsProps) {
  const { t } = useText();
  const { theme } = useUniwind();
  const workspace = useMobileWorkspaceActions();
  const { current, enabled, error, save } = useAgentHostRecord<AgentNewChatSettings, AgentNewChatSettings>(
    props,
    "new-chat",
    workspace.loadAgentNewChat,
    workspace.updateAgentNewChat,
  );
  if (!current) return null;
  return (
    <SettingsGroupRow>
      <SettingsRow description={t("mobile.agent.agentNewChat.footer")}>
        <SettingsSwitch
          value={current.allowNewChat}
          disabled={!enabled}
          label={t("mobile.agent.agentNewChat.title")}
          dark={theme === "dark"}
          onValueChange={(allowNewChat) => void save(current, { allowNewChat })}
        />
      </SettingsRow>
      <RowSaveError error={error} />
    </SettingsGroupRow>
  );
}

export function AgentPlanCardField(props: AgentHostFieldsProps) {
  const text = useText();
  const { t } = text;
  const { theme } = useUniwind();
  const workspace = useMobileWorkspaceActions();
  const { current, enabled, error, save } = useAgentHostRecord<AgentPlanCardSettings, AgentPlanCardSettings>(
    props,
    "plan-card",
    workspace.loadAgentPlanCard,
    workspace.updateAgentPlanCard,
  );
  const defaults = useAgentDefaults(props.agent.serverId);
  if (!current) return null;
  const planStartAfterMs = defaults.overview?.defaults.planStartAfterMs;
  return (
    <SettingsGroupRow>
      <SettingsRow
        description={
          planStartAfterMs === undefined ? t("mobile.agent.planCard.footer") : t("mobile.agent.planCard.shortFooter")
        }
      >
        <SettingsSwitch
          value={current.quickAcknowledgement}
          disabled={!enabled}
          label={t("mobile.agent.planCard.label")}
          dark={theme === "dark"}
          onValueChange={(quickAcknowledgement) => void save(current, { quickAcknowledgement })}
        />
      </SettingsRow>
      {planStartAfterMs !== undefined && current.quickAcknowledgement ? (
        <SettingsRow
          description={t("mobile.agent.planCard.startFooter", { note: planStartNote(text, planStartAfterMs) })}
          trailing={
            <PlanStartPicker
              value={planStartAfterMs}
              enabled={defaults.enabled}
              dark={theme === "dark"}
              onChange={(next) => void defaults.updateDefaults({ planStartAfterMs: next })}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.settings.agents.planStart.title")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      <RowSaveError error={error ?? defaults.error} />
    </SettingsGroupRow>
  );
}

export function AgentBuiltinMemoryField(props: AgentHostFieldsProps) {
  const { t } = useText();
  const { theme } = useUniwind();
  const workspace = useMobileWorkspaceActions();
  const { current, enabled, error, save } = useAgentHostRecord<AgentBuiltinMemorySettings, AgentBuiltinMemorySettings>(
    props,
    "builtin-memory",
    workspace.loadAgentBuiltinMemory,
    workspace.updateAgentBuiltinMemory,
  );
  if (!current) return null;
  return (
    <SettingsGroupRow>
      <SettingsRow description={t("mobile.agent.builtinMemory.footer")}>
        <SettingsSwitch
          value={current.memory}
          disabled={!enabled}
          label={t("mobile.agent.builtinMemory.label")}
          dark={theme === "dark"}
          onValueChange={(memory) => void save(current, { memory })}
        />
      </SettingsRow>
      <RowSaveError error={error} />
    </SettingsGroupRow>
  );
}

const SPEED_LABEL = {
  standard: "mobile.agent.fastMode.standard",
  fast: "mobile.agent.fastMode.fast",
  ultrafast: "mobile.agent.fastMode.ultrafast",
} as const satisfies Record<AgentSpeed, MobileTextKey>;

export function AgentSpeedField(props: AgentHostFieldsProps & { model: AgentModelOption }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const workspace = useMobileWorkspaceActions();
  const { current, enabled, error, save } = useAgentHostRecord<
    AgentSpeedSettings,
    Omit<UpdateAgentSpeedInput, "agentId">
  >(props, "fast-mode", workspace.loadAgentSpeed, workspace.updateAgentSpeed, true);
  if (!current) return null;
  const settings = current;
  const value = settings.speed ?? "standard";
  const speeds: AgentSpeed[] =
    props.model.ultrafastServiceTier || value === "ultrafast"
      ? ["standard", "fast", "ultrafast"]
      : ["standard", "fast"];
  const claude = props.agent.provider === "claude" || props.model.provider === "claude";

  function change(speed: AgentSpeed): void {
    if (speed === value) return;
    if (speed === "standard" || !claude) {
      void save(settings, { speed });
      return;
    }
    Alert.alert(t("mobile.agent.fastMode.confirmTitle"), t("mobile.agent.fastMode.confirmBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("mobile.agent.fastMode.confirm"), onPress: () => void save(settings, { speed }) },
    ]);
  }

  return (
    <>
      <SettingsSection footer={t("mobile.agent.fastMode.footer")}>
        <SettingsRow
          trailing={
            <SettingsPicker<AgentSpeed>
              value={value}
              options={speeds.map((speed) => ({ value: speed, label: t(SPEED_LABEL[speed]) }))}
              enabled={enabled}
              dark={theme === "dark"}
              label={t("mobile.agent.fastMode.speed")}
              onChange={change}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.agent.fastMode.speed")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SaveError error={error} />
    </>
  );
}
