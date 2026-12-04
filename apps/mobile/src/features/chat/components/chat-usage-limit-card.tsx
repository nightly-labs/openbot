import {
  AGENT_BACKUP_MODEL_LIMIT,
  type AgentBackupModels,
  type AgentModelChoice,
  DEFAULT_PROVIDER_ACCOUNT_ID,
  sameAgentModelChoice,
} from "@openbot/contracts/ipc";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { create } from "zustand";
import { useAgentBackupModels, useBackupModelOptions } from "@/features/agents/components/agent-backup-models";
import { useProviderAccounts } from "@/features/agents/components/agent-runtime-fields";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useChatCardSurface } from "@/features/chat/components/chat-bubble-fill";
import { useServerProviderStatus } from "@/features/servers/model/use-server-providers";
import { useAgentAccessLevels } from "@/features/servers/model/use-server-roles";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { MobileAgent, MobileServer } from "@/features/workspace/model/workspace-types";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import type { ChatQueueController } from "./use-chat-queue";

const SHOWN_CHOICES = 3;
const BUTTON_SHAPE = "rounded-[8px]";

const useUsageLimitWaits = create<{ waited: Record<string, number | null> }>(() => ({ waited: {} }));

function rememberedBackupModels(choice: AgentModelChoice, current: AgentBackupModels | null): AgentBackupModels {
  const rest = (current?.order ?? []).filter((other) => !sameAgentModelChoice(other, choice));
  return { automatic: true, order: [choice, ...rest].slice(0, AGENT_BACKUP_MODEL_LIMIT) };
}

export function ChatUsageLimitCard({
  agent,
  server,
  queue,
}: {
  agent: MobileAgent;
  server: MobileServer | undefined;
  queue: Pick<ChatQueueController, "usageLimit" | "limitedModels" | "deliveries">;
}) {
  const { t, errorMessage } = useText();
  const { theme } = useUniwind();
  const card = useChatCardSurface();
  const workspace = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const queryScope = useQueryScope();
  const access = useAgentAccessLevels(agent.serverId);
  const waitKey = `${agent.serverId}:${agent.id}`;
  const waited = useUsageLimitWaits((store) => store.waited);
  const [remember, setRemember] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const limit = queue.usageLimit;
  const available =
    limit !== null &&
    showsOnline(server) &&
    (!access.limited || access.level(agent.id) === "manage") &&
    queue.deliveries.some((delivery) => delivery.status === "queued") &&
    !(waitKey in waited && waited[waitKey] === limit.resetsAt);
  const backup = useAgentBackupModels({ agent, server, available });
  const { accounts } = useProviderAccounts(agent, available);
  const models = useQuery({
    queryKey: queryKeys.agentModels(queryScope, agent.serverId),
    queryFn: () => workspace.loadAgentModels(agent.serverId),
    enabled: available,
    retry: false,
  });
  const providerStatus = useServerProviderStatus(agent.serverId);
  const { option, all } = useBackupModelOptions(models.data, accounts);
  if (!available || !agent.provider || !agent.model || !models.data) return null;
  if (backup.canManage && !backup.current && !backup.failed) return null;

  const ownAccount =
    accounts?.agents.find((entry) => entry.agentId === agent.id)?.accountId ?? DEFAULT_PROVIDER_ACCOUNT_ID;
  const own: AgentModelChoice = {
    provider: agent.provider,
    model: agent.model,
    ...(ownAccount === DEFAULT_PROVIDER_ACCOUNT_ID ? {} : { providerAccountId: ownAccount }),
  };
  const backupModels = backup.current?.backupModels ?? null;
  const saved = (backupModels?.order ?? []).filter((choice) => !sameAgentModelChoice(choice, own));
  const providers = providerStatus.data?.providers;
  const kept = (choice: AgentModelChoice) =>
    models.data.some(
      (model) => model.listing === "kept" && model.provider === choice.provider && model.id === choice.model,
    );
  const options = [
    ...saved.map((choice) => option(choice, true)),
    ...all([own, ...saved]).filter((candidate) => !kept(candidate.choice)),
  ].filter(
    (candidate) =>
      candidate.ready &&
      !queue.limitedModels.some((held) => sameAgentModelChoice(held, candidate.choice)) &&
      (providers === undefined ||
        providers.some(
          (entry) => entry.id === candidate.choice.provider && entry.state === "available" && entry.off !== true,
        )),
  );
  if (
    options.length === 0 ||
    (backupModels?.automatic &&
      backupModels.order.some((choice) => options.some((candidate) => sameAgentModelChoice(candidate.choice, choice))))
  )
    return null;
  const ownModel = models.data.find((model) => model.provider === own.provider && model.id === own.model);
  const agentEffort = backup.current?.usageLimitReturn?.reasoningEffort ?? agent.reasoningEffort;

  const send = async (candidate: (typeof options)[number]) => {
    const model = models.data.find(
      (entry) => entry.provider === candidate.choice.provider && entry.id === candidate.choice.model,
    );
    const savedChoice = saved.find((choice) => sameAgentModelChoice(choice, candidate.choice));
    const effort = savedChoice?.reasoningEffort ?? agentEffort;
    const reasoningEffort =
      model && (!effort || !model.supportedReasoningEfforts.includes(effort)) ? model.defaultReasoningEffort : effort;
    if (!reasoningEffort) return;
    void haptics.selection();
    setSending(true);
    setError(null);
    try {
      if (
        remember &&
        backup.canManage &&
        backup.current &&
        !(await backup.save(backup.current, {
          backupModels: rememberedBackupModels(savedChoice ?? candidate.choice, backupModels),
        }))
      )
        return;
      await workspace.switchAgentAtUsageLimit(agent.serverId, {
        agentId: agent.id,
        provider: candidate.choice.provider,
        model: candidate.choice.model,
        reasoningEffort,
        ...(candidate.choice.providerAccountId ? { providerAccountId: candidate.choice.providerAccountId } : {}),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.agentUsageLimits(queryScope, agent.serverId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.chatQueue(agent.serverId, agent.id) }),
      ]);
    } catch (cause) {
      void haptics.notification("error");
      setError(errorMessage(cause, t("mobile.chat.usageLimit.failed")));
    } finally {
      setSending(false);
    }
  };

  return (
    <View className="items-start pb-3">
      <View className={`w-full max-w-[92%] gap-2.5 rounded-[20px] ${card.fillClass} p-3`} style={card.style}>
        <View className="gap-0.5">
          <Typography weight="medium">
            {t("mobile.chat.usageLimit.title", { model: ownModel?.name ?? agent.model })}
          </Typography>
          <Typography type="body-xs" className="text-text-secondary">
            {t("mobile.chat.usageLimit.body")}
          </Typography>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {options.slice(0, SHOWN_CHOICES).map((candidate, index) => (
            <Button
              key={candidate.key}
              size="sm"
              variant={index === 0 ? "primary" : "secondary"}
              className={BUTTON_SHAPE}
              isDisabled={sending}
              onPress={() => void send(candidate)}
            >
              <Button.Label className="font-sans font-semibold" numberOfLines={1}>
                {t("mobile.chat.usageLimit.send", { model: candidate.label })}
              </Button.Label>
            </Button>
          ))}
          <Button
            size="sm"
            variant="tertiary"
            className={BUTTON_SHAPE}
            isDisabled={sending}
            onPress={() => {
              void haptics.selection();
              useUsageLimitWaits.setState((store) => ({ waited: { ...store.waited, [waitKey]: limit.resetsAt } }));
            }}
          >
            <Button.Label className="font-sans font-semibold">{t("mobile.chat.usageLimit.wait")}</Button.Label>
          </Button>
        </View>
        {backup.canManage && backup.current ? (
          <SettingsSwitch
            value={remember}
            disabled={sending}
            label={t("mobile.chat.usageLimit.remember")}
            dark={theme === "dark"}
            onValueChange={setRemember}
          />
        ) : null}
        {error || backup.error ? (
          <Typography type="body-xs" className="text-danger-text" accessibilityRole="alert">
            {error ?? backup.error}
          </Typography>
        ) : null}
      </View>
    </View>
  );
}
