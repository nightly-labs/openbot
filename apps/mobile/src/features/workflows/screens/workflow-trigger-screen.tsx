import { canAdministerServer, type RoutineSchedule, type WorkflowTriggerType } from "@openbot/contracts/ipc";
import { webhookUrlWithToken } from "@openbot/contracts/signal-protocol/webhook-route";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import {
  type RoutineScheduleDraft,
  routineDraftProblemCode,
  routineScheduleFromDraft,
  routineScheduleToDraft,
  switchDraftKind,
} from "@openbot/team-client/routine-schedule-draft";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { useCSSVariable } from "uniwind";
import { RoutineScheduleFields } from "@/features/agents/components/routine-schedule-fields";
import { RoutineTriggerPicker } from "@/features/agents/components/routine-trigger-picker";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import {
  SlackTriggerFields,
  TelegramTriggerFields,
  useChatAccess,
} from "@/features/workflows/components/workflow-chat-fields";
import { DiscordTriggerFields } from "@/features/workflows/components/workflow-discord-fields";
import { GitHubTriggerFields } from "@/features/workflows/components/workflow-github-fields";
import { showWorkflowFailure } from "@/features/workflows/model/use-workflow-step-actions";
import { useWorkflowDetail, useWorkflowGitHubSupported } from "@/features/workflows/model/use-workflows";
import {
  SLACK_TRIGGER_DEFAULTS,
  slackWorkspaces,
  TELEGRAM_TRIGGER_DEFAULTS,
  telegramChats,
} from "@/features/workflows/model/workflow-chats";
import { useWorkflowDraft } from "@/features/workflows/model/workflow-draft";
import { GITHUB_TRIGGER_DEFAULTS } from "@/features/workflows/model/workflow-github";
import { triggerType } from "@/features/workflows/model/workflow-steps";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { copyWithHaptic } from "@/shared/lib/clipboard";
import { haptics } from "@/shared/lib/haptics";
import { currentText, useText } from "@/shared/lib/text";
import { Check } from "@/shared/ui/icons";

const NEW_SCHEDULE: RoutineSchedule = { kind: "daily", time: "09:00" };

const CHOICES = [
  { type: "manual", title: "mobile.workflow.trigger.manual", description: "mobile.workflow.trigger.manualHint" },
  { type: "schedule", title: "mobile.workflow.trigger.schedule", description: "mobile.workflow.trigger.scheduleHint" },
  { type: "webhook", title: "mobile.workflow.trigger.webhook", description: "mobile.workflow.trigger.webhookHint" },
] as const satisfies readonly TriggerChoice[];

interface TriggerChoice {
  type: WorkflowTriggerType;
  title: MobileTextKey;
  description: MobileTextKey;
}

const GITHUB_CHOICE: TriggerChoice = {
  type: "github",
  title: "mobile.workflow.trigger.github",
  description: "mobile.workflow.trigger.githubHint",
};
const MESSAGE_CHOICE: TriggerChoice = {
  type: "message",
  title: "mobile.workflow.trigger.message",
  description: "mobile.workflow.trigger.messageHint",
};
const DISCORD_CHOICE: TriggerChoice = {
  type: "discord",
  title: "mobile.workflow.trigger.discord",
  description: "mobile.workflow.discord.triggerComputerOnly",
};
const TELEGRAM_CHOICE: TriggerChoice = {
  type: "telegram",
  title: "mobile.workflow.trigger.telegram",
  description: "mobile.workflow.trigger.telegramHint",
};
const SLACK_CHOICE: TriggerChoice = {
  type: "slack",
  title: "mobile.workflow.trigger.slack",
  description: "mobile.workflow.trigger.slackHint",
};

const EMAIL_CHOICE: TriggerChoice = {
  type: "email",
  title: "mobile.workflow.trigger.email",
  description: "mobile.workflow.discord.triggerComputerOnly",
};

const HOST_TYPES: readonly WorkflowTriggerType[] = ["github", "discord", "telegram", "slack", "email"];
const TRIGGER_DEFAULTS: Partial<Record<WorkflowTriggerType, Record<string, string>>> = {
  github: GITHUB_TRIGGER_DEFAULTS,
  telegram: TELEGRAM_TRIGGER_DEFAULTS,
  slack: SLACK_TRIGGER_DEFAULTS,
};

export function WorkflowTriggerScreen() {
  const { t } = useText();
  const { nodeId } = useLocalSearchParams<{ nodeId: string }>();
  const accent = String(useCSSVariable("--openbot-accent"));
  const draft = useWorkflowDraft((state) => state.draft);
  const { setFields, setSchedule, setTriggerProblem } = useWorkflowDraft.getState();
  const node = draft?.graph.nodes.find((item) => item.id === nodeId);
  const saved = useWorkflowDetail(draft?.serverId ?? "", draft?.workflowId ?? "");
  const admin = useMobileWorkspaceSelector((current) =>
    canAdministerServer(current.servers.find((server) => server.id === draft?.serverId)?.role),
  );
  const githubSupported = useWorkflowGitHubSupported(draft?.serverId ?? "");
  const chats = useChatAccess(draft);
  const { rotateWorkflowWebhookSecret } = useMobileWorkspaceActions();
  const [schedule, setScheduleDraft] = useState<RoutineScheduleDraft>(() =>
    routineScheduleToDraft(node?.schedule ?? NEW_SCHEDULE),
  );
  useEffect(() => setTriggerProblem(false), [setTriggerProblem]);
  if (!draft || !node)
    return (
      <SettingsContent>
        <SettingsNote>{t("mobile.workflow.step.gone")}</SettingsNote>
      </SettingsContent>
    );
  const type = triggerType(node);
  const editable = draft.mode !== "read-only";
  const timezone = typeof node.fields.timezone === "string" && node.fields.timezone ? node.fields.timezone : null;
  const savedTrigger = saved.data?.triggers.find((state) => state.nodeId === node.id);

  const choose = (next: WorkflowTriggerType) => {
    if (next === type) return;
    void haptics.selection();
    const defaults = TRIGGER_DEFAULTS[next];
    const fromOther = HOST_TYPES.includes(type);
    setFields(node.id, {
      trigger: next,
      ...(defaults && (node.fields.event === undefined || fromOther) ? defaults : {}),
      ...(next === "schedule" && !timezone ? { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } : {}),
    });
    if (next === "schedule") {
      setSchedule(node.id, routineDraftProblemCode(schedule) ? NEW_SCHEDULE : routineScheduleFromDraft(schedule));
    } else {
      setSchedule(node.id, undefined);
      setTriggerProblem(false);
    }
  };
  const changeSchedule = (next: RoutineScheduleDraft) => {
    setScheduleDraft(next);
    const problem = routineDraftProblemCode(next) !== null;
    setTriggerProblem(problem);
    if (!problem) setSchedule(node.id, routineScheduleFromDraft(next));
  };
  const savedWebhookUrl = async () => {
    const reloaded = await saved.refetch();
    return reloaded.data?.triggers.find((state) => state.nodeId === node.id)?.webhookUrl ?? null;
  };
  const makeSecret = async () => {
    if (!draft.workflowId) return;
    const text = currentText();
    try {
      const { secret, urlToken } = await rotateWorkflowWebhookSecret(
        { workflowId: draft.workflowId, nodeId: node.id },
        draft.serverId,
      );
      void haptics.notification("success");
      const webhookUrl = savedTrigger?.webhookUrl ?? (await savedWebhookUrl());
      const secretUrl = webhookUrl && urlToken ? webhookUrlWithToken(webhookUrl, urlToken) : null;
      Alert.alert(text.t("mobile.workflow.webhook.secretTitle"), secret, [
        { text: text.t("mobile.workflow.webhook.copySecret"), onPress: () => copyWithHaptic(secret) },
        ...(secretUrl
          ? [{ text: text.t("mobile.workflow.webhook.copySecretUrl"), onPress: () => copyWithHaptic(secretUrl) }]
          : []),
        { text: text.t("common.done"), style: "cancel" },
      ]);
    } catch (error) {
      showWorkflowFailure(error, "mobile.workflow.webhook.secretFailed");
    }
  };

  const telegramOffered = chats.editable && telegramChats(chats.options ?? []).length > 0;
  const slackOffered = chats.editable && slackWorkspaces(chats.options ?? []).length > 0;
  const webhookSaved = Boolean(draft.workflowId) && savedTrigger?.type === "webhook";
  const webhookNote = !webhookSaved
    ? t("mobile.workflow.webhook.saveFirst")
    : admin
      ? t("mobile.workflow.webhook.secretHint")
      : t("mobile.workflow.webhook.adminOnly");
  const webhookSection =
    savedTrigger?.webhookUrl || (admin && webhookSaved) ? (
      <SettingsSection title={t("mobile.workflow.webhook.title")} footer={webhookNote}>
        {savedTrigger?.webhookUrl ? (
          <SettingsRow
            supportingText={savedTrigger.webhookUrl}
            onPress={() => {
              const url = savedTrigger.webhookUrl;
              if (url) copyWithHaptic(url);
            }}
          >
            <Typography.Paragraph>{t("mobile.workflow.detail.copyWebhook")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {admin && webhookSaved ? (
          <SettingsRow disclosure={false} onPress={() => void makeSecret()}>
            <Typography.Paragraph className="text-accent-text">
              {t("mobile.workflow.webhook.newSecret")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
    ) : (
      <SettingsNote>{webhookNote}</SettingsNote>
    );

  return (
    <SettingsContent>
      <SettingsSection title={t("mobile.workflow.trigger.startsWhen")}>
        {[
          ...CHOICES,
          ...((admin && githubSupported) || type === "github" ? [GITHUB_CHOICE] : []),
          ...(type === "message" ? [MESSAGE_CHOICE] : []),
          ...(type === "discord" ? [DISCORD_CHOICE] : []),
          ...(type === "email" ? [EMAIL_CHOICE] : []),
          ...(telegramOffered || type === "telegram" ? [TELEGRAM_CHOICE] : []),
          ...(slackOffered || type === "slack" ? [SLACK_CHOICE] : []),
        ].map((choice) => (
          <SettingsRow
            key={choice.type}
            checked={choice.type === type}
            disclosure={false}
            disabled={
              !editable ||
              choice.type === "message" ||
              choice.type === "discord" ||
              choice.type === "email" ||
              ((choice.type === "telegram" || choice.type === "slack") && !chats.editable) ||
              (!admin && (HOST_TYPES.includes(choice.type) || HOST_TYPES.includes(type)))
            }
            supportingText={
              (choice.type === "telegram" || choice.type === "slack") && !chats.editable
                ? t("mobile.workflow.discord.triggerComputerOnly")
                : t(choice.description)
            }
            trailing={choice.type === type ? <Check size={18} color={accent} /> : null}
            onPress={() => choose(choice.type)}
          >
            <Typography.Paragraph>{t(choice.title)}</Typography.Paragraph>
          </SettingsRow>
        ))}
      </SettingsSection>
      {type === "schedule" ? (
        <>
          <RoutineScheduleFields
            draft={schedule}
            disabled={!editable}
            timeZone={timezone}
            header={
              <RoutineTriggerPicker
                value={schedule.kind}
                webhook={false}
                disabled={!editable}
                onSelect={(choice) => {
                  if (choice !== "webhook") changeSchedule(switchDraftKind(schedule, choice, new Date()));
                }}
              />
            }
            onChange={changeSchedule}
          />
          <SettingsNote>
            {timezone
              ? t("mobile.workflow.trigger.timezone", { zone: timezone })
              : t("mobile.workflow.trigger.serverZone")}
          </SettingsNote>
        </>
      ) : null}
      {type === "webhook" ? webhookSection : null}
      {type === "github" ? <GitHubTriggerFields node={node} draft={draft} /> : null}
      {type === "discord" ? <DiscordTriggerFields node={node} /> : null}
      {type === "telegram" ? <TelegramTriggerFields node={node} draft={draft} /> : null}
      {type === "slack" ? <SlackTriggerFields node={node} draft={draft} /> : null}
    </SettingsContent>
  );
}
