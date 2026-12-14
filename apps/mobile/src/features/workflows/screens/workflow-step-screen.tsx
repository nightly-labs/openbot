import {
  type AgentReasoningEffort,
  canAdministerServer,
  type WorkflowNode,
  workflowReasoningEfforts,
} from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { useQuery } from "@tanstack/react-query";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import { useCSSVariable, useUniwind } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { cursorModelSelected, cursorModelSpeedLabel } from "@/features/agents/model/cursor-model-speed";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker } from "@/features/settings/components/settings-controls";
import { AssetFields } from "@/features/workflows/components/workflow-asset-fields";
import {
  SlackOutputFields,
  TelegramOutputFields,
  useChatAccess,
} from "@/features/workflows/components/workflow-chat-fields";
import { DiscordOutputFields } from "@/features/workflows/components/workflow-discord-fields";
import { GitHubOutputFields } from "@/features/workflows/components/workflow-github-fields";
import { MediaFields } from "@/features/workflows/components/workflow-media-fields";
import { confirmRemove } from "@/features/workflows/model/use-workflow-step-menu";
import { useWorkflowGitHubSupported } from "@/features/workflows/model/use-workflows";
import {
  SLACK_OUTPUT_DEFAULTS,
  slackWorkspaces,
  TELEGRAM_OUTPUT_DEFAULTS,
  telegramChats,
} from "@/features/workflows/model/workflow-chats";
import { useWorkflowDraft, type WorkflowDraft } from "@/features/workflows/model/workflow-draft";
import { GITHUB_OUTPUT_DEFAULTS } from "@/features/workflows/model/workflow-github";
import { fieldText } from "@/features/workflows/model/workflow-node-fields";
import { canMove, outlineListOf } from "@/features/workflows/model/workflow-outline";
import { draftProblems } from "@/features/workflows/model/workflow-problems";
import { addKeyLabel, kindLabel } from "@/features/workflows/model/workflow-steps";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";

const EFFORT_LABEL = {
  none: "mobile.agent.runtime.effort.none",
  minimal: "mobile.agent.runtime.effort.minimal",
  low: "mobile.agent.runtime.effort.low",
  medium: "mobile.agent.runtime.effort.medium",
  high: "mobile.agent.runtime.effort.high",
  xhigh: "mobile.agent.runtime.effort.xhigh",
  max: "mobile.agent.runtime.effort.max",
  ultra: "mobile.agent.runtime.effort.ultra",
  persistent: "mobile.agent.runtime.effort.persistent",
} as const satisfies Record<AgentReasoningEffort, MobileTextKey>;

const FIELD_LIMIT = 20_000;

function TextField({
  node,
  name,
  label,
  placeholder,
}: {
  node: WorkflowNode;
  name: string;
  label: string;
  placeholder: string;
}) {
  const setFields = useWorkflowDraft((state) => state.setFields);
  return (
    <SheetFormField
      label={label}
      multiline
      maxLength={FIELD_LIMIT}
      autoCapitalize="sentences"
      placeholder={placeholder}
      value={fieldText(node, name)}
      onChangeText={(value) => setFields(node.id, { [name]: value })}
    />
  );
}

function AgentChoice({ node, agents }: { node: WorkflowNode; agents: readonly MobileAgent[] }) {
  const { t } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const setFields = useWorkflowDraft((state) => state.setFields);
  const selected = fieldText(node, "agentId");
  return (
    <SettingsSection
      title={t("mobile.workflow.step.agent")}
      footer={agents.length === 0 ? t("mobile.workflow.step.noAgents") : t("mobile.workflow.step.agentHint")}
    >
      {agents.map((agent) => (
        <SettingsRow
          key={agent.id}
          checked={agent.id === selected}
          disclosure={false}
          leading={
            <BloubAvatar
              agentId={agent.id}
              serverId={agent.serverId}
              hue={agent.avatarHue}
              color={agent.avatarColor}
              seed={agent.avatarSeed}
              size={30}
              animateIdle={false}
            />
          }
          trailing={agent.id === selected ? <Check size={18} color={accent} /> : null}
          onPress={() => {
            void haptics.selection();
            setFields(node.id, { agentId: agent.id });
          }}
        >
          <Typography.Paragraph numberOfLines={1}>{agent.name}</Typography.Paragraph>
        </SettingsRow>
      ))}
    </SettingsSection>
  );
}

function ModelChoice({ node, serverId }: { node: WorkflowNode; serverId: string }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const queryScope = useQueryScope();
  const { loadAgentModels } = useMobileWorkspaceActions();
  const setFields = useWorkflowDraft((state) => state.setFields);
  const models = useQuery({
    queryKey: queryKeys.agentModels(queryScope, serverId),
    queryFn: () => loadAgentModels(serverId),
    retry: false,
  });
  const provider = fieldText(node, "provider");
  const model = fieldText(node, "model");
  const value = provider && model ? `${provider}:${model}` : "";
  const options = models.data ?? [];
  const current = options.find((option) =>
    provider === "cursor"
      ? option.provider === provider && cursorModelSelected(option.id, model)
      : option.provider === provider && option.id === model,
  );
  const pickerValue = current ? `${current.provider}:${current.id}` : value;
  const efforts =
    current && current.reasoningEffortConfigurable !== false
      ? workflowReasoningEfforts(current.supportedReasoningEfforts)
      : [];
  const effort = fieldText(node, "effort") || current?.defaultReasoningEffort || "";
  return (
    <SettingsSection title={t("mobile.workflow.step.model")}>
      <SettingsRow
        trailing={
          <SettingsPicker<string>
            value={pickerValue}
            enabled={!models.isPending}
            dark={theme === "dark"}
            label={t("mobile.workflow.step.model")}
            options={[
              { value: "", label: t("mobile.workflow.step.defaultModel") },
              ...(value && !current ? [{ value, label: model }] : []),
              ...options.map((option) => ({
                value: `${option.provider}:${option.id}`,
                label:
                  option.provider === "cursor"
                    ? cursorModelSpeedLabel(option.name, option.id, t("mobile.agent.runtime.fast"))
                    : option.name,
              })),
            ]}
            onChange={(next) => {
              const chosen = options.find((option) => `${option.provider}:${option.id}` === next);
              if (chosen && current && chosen.id === current.id && chosen.provider === current.provider) return;
              setFields(
                node.id,
                chosen
                  ? { provider: chosen.provider, model: chosen.id, effort: chosen.defaultReasoningEffort }
                  : { provider: undefined, model: undefined, effort: undefined },
              );
            }}
          />
        }
      >
        <Typography.Paragraph>{t("mobile.workflow.step.model")}</Typography.Paragraph>
      </SettingsRow>
      {efforts.length > 1 ? (
        <SettingsRow
          trailing={
            <SettingsPicker<string>
              value={effort}
              enabled
              dark={theme === "dark"}
              label={t("mobile.workflow.step.effort")}
              options={efforts.map((option) => ({ value: option, label: t(EFFORT_LABEL[option]) }))}
              onChange={(next) => setFields(node.id, { effort: next })}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.workflow.step.effort")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {models.isError ? (
        <SettingsRow disclosure={false}>
          <RetryLine
            message={t("mobile.workflow.step.modelsFailed")}
            retrying={models.isFetching}
            onRetry={() => void models.refetch()}
          />
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}

const SHOWN_TARGET_LABEL = {
  channel: "mobile.workflow.output.channel",
  "chat-channel": "mobile.workflow.output.chatChannel",
  file: "mobile.workflow.output.file",
  discord: "mobile.workflow.output.discord",
  email: "mobile.workflow.output.email",
} as const satisfies Record<string, MobileTextKey>;

const HOST_TARGETS = ["github", "discord", "telegram", "slack", "email"];
const TARGET_DEFAULTS = {
  github: GITHUB_OUTPUT_DEFAULTS,
  telegram: TELEGRAM_OUTPUT_DEFAULTS,
  slack: SLACK_OUTPUT_DEFAULTS,
} as const;

function OutputChoice({ node, draft }: { node: WorkflowNode; draft: WorkflowDraft }) {
  const { t } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const setFields = useWorkflowDraft((state) => state.setFields);
  const admin = useMobileWorkspaceSelector((current) =>
    canAdministerServer(current.servers.find((server) => server.id === draft.serverId)?.role),
  );
  const githubSupported = useWorkflowGitHubSupported(draft.serverId);
  const chats = useChatAccess(draft);
  const target = fieldText(node, "target");
  const shown =
    target === "channel" || target === "chat-channel" || target === "file" || target === "discord" || target === "email"
      ? target
      : null;
  const notify = shown === null && target !== "github" && target !== "telegram" && target !== "slack";
  const telegramOffered = chats.editable && telegramChats(chats.options ?? []).length > 0;
  const slackOffered = chats.editable && slackWorkspaces(chats.options ?? []).length > 0;
  const check = (on: boolean) => (on ? <Check size={18} color={accent} /> : null);
  const choose = (next: "notify" | keyof typeof TARGET_DEFAULTS) => {
    if (next === target || (next === "notify" && notify)) return;
    void haptics.selection();
    if (next === "notify") {
      setFields(node.id, { target: "notify", connectionId: undefined, placeId: undefined });
      return;
    }
    setFields(node.id, {
      target: next,
      ...(node.fields.action === undefined || HOST_TARGETS.includes(target) ? TARGET_DEFAULTS[next] : {}),
    });
  };
  const chatRow = (value: "telegram" | "slack", offered: boolean, label: MobileTextKey, hint: MobileTextKey) =>
    offered || target === value ? (
      <SettingsRow
        checked={target === value}
        disclosure={false}
        disabled={!chats.editable}
        supportingText={t(hint)}
        trailing={check(target === value)}
        onPress={() => choose(value)}
      >
        <Typography.Paragraph>{t(label)}</Typography.Paragraph>
      </SettingsRow>
    ) : null;
  return (
    <SettingsSection
      title={t("mobile.workflow.step.sendTo")}
      footer={
        target === "channel"
          ? t("mobile.workflow.step.channelHint")
          : target === "chat-channel"
            ? t("mobile.workflow.step.chatChannelHint")
            : undefined
      }
    >
      <SettingsRow checked={notify} disclosure={false} trailing={check(notify)} onPress={() => choose("notify")}>
        <Typography.Paragraph>{t("mobile.workflow.output.notify")}</Typography.Paragraph>
      </SettingsRow>
      {(admin && githubSupported) || target === "github" ? (
        <SettingsRow
          checked={target === "github"}
          disclosure={false}
          disabled={!admin}
          supportingText={t("mobile.workflow.output.githubHint")}
          trailing={check(target === "github")}
          onPress={() => choose("github")}
        >
          <Typography.Paragraph>{t("mobile.workflow.output.github")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {chatRow("telegram", telegramOffered, "mobile.workflow.output.telegram", "mobile.workflow.output.telegramHint")}
      {chatRow("slack", slackOffered, "mobile.workflow.output.slack", "mobile.workflow.output.slackHint")}
      {shown ? (
        <SettingsRow checked disclosure={false} trailing={check(true)}>
          <Typography.Paragraph>{t(SHOWN_TARGET_LABEL[shown])}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}

export function WorkflowStepScreen() {
  const { t } = useText();
  const { nodeId } = useLocalSearchParams<{ nodeId: string }>();
  const draft = useWorkflowDraft((state) => state.draft);
  const { move, duplicate, remove, connect } = useWorkflowDraft.getState();
  const agents = useMobileWorkspaceSelector((current) => current.agents);
  const node = draft?.graph.nodes.find((item) => item.id === nodeId);
  if (!draft || !node)
    return (
      <SettingsContent>
        <SettingsNote>{t("mobile.workflow.step.gone")}</SettingsNote>
      </SettingsContent>
    );
  const serverAgents = agents.filter((agent) => agent.serverId === draft.serverId);
  const outline = draft.mode === "outline" ? draft.outline : null;
  const list = outline ? outlineListOf(outline, node.id) : null;
  const problem = draftProblems(draft, serverAgents, t).steps.get(node.id);
  const loose = list === "loose";

  const removeStep = () =>
    confirmRemove(node, draft, (id) => {
      remove(id);
      router.back();
    });

  return (
    <SettingsContent>
      <Stack.Screen
        options={{
          title:
            node.kind === "image" && fieldText(node, "media") === "video"
              ? addKeyLabel("video", t)
              : kindLabel(node.kind, t),
        }}
      />
      {problem ? (
        <Typography.Paragraph className="px-4 font-medium text-danger-text" style={typeScale.caption}>
          {problem}
        </Typography.Paragraph>
      ) : null}
      {node.kind === "agent" ? (
        <>
          <AgentChoice node={node} agents={serverAgents} />
          <TextField
            node={node}
            name="task"
            label={t("mobile.workflow.step.task")}
            placeholder={t("mobile.workflow.step.taskDefault")}
          />
        </>
      ) : null}
      {node.kind === "llm" ? (
        <>
          <ModelChoice node={node} serverId={draft.serverId} />
          <TextField
            node={node}
            name="prompt"
            label={t("mobile.workflow.step.prompt")}
            placeholder={t("mobile.workflow.step.promptDefault")}
          />
          <TextField
            node={node}
            name="system"
            label={t("mobile.workflow.step.system")}
            placeholder={t("mobile.workflow.step.systemPlaceholder")}
          />
        </>
      ) : null}
      {node.kind === "condition" ? (
        <>
          <TextField
            node={node}
            name="rule"
            label={t("mobile.workflow.step.rule")}
            placeholder={t("mobile.workflow.step.ruleDefault")}
          />
          <SettingsNote>{t("mobile.workflow.step.ruleHint")}</SettingsNote>
          <ModelChoice node={node} serverId={draft.serverId} />
        </>
      ) : null}
      {node.kind === "approval" ? (
        <>
          <TextField
            node={node}
            name="question"
            label={t("mobile.workflow.step.question")}
            placeholder={t("mobile.workflow.step.questionDefault")}
          />
          <SettingsNote>{t("mobile.workflow.step.questionHint")}</SettingsNote>
        </>
      ) : null}
      {node.kind === "prompt" ? (
        <TextField
          node={node}
          name="text"
          label={t("mobile.workflow.step.text")}
          placeholder={t("mobile.workflow.step.textPlaceholder")}
        />
      ) : null}
      {node.kind === "image" ? <MediaFields node={node} draft={draft} /> : null}
      {node.kind === "asset" ? <AssetFields node={node} draft={draft} /> : null}
      {node.kind === "output" ? (
        <>
          <OutputChoice node={node} draft={draft} />
          {fieldText(node, "target") === "github" ? <GitHubOutputFields node={node} draft={draft} /> : null}
          {fieldText(node, "target") === "discord" ? <DiscordOutputFields node={node} /> : null}
          {fieldText(node, "target") === "telegram" ? <TelegramOutputFields node={node} draft={draft} /> : null}
          {fieldText(node, "target") === "slack" ? <SlackOutputFields node={node} draft={draft} /> : null}
        </>
      ) : null}
      {outline && (list || node.kind === "condition") ? (
        <SettingsSection>
          {list && canMove(draft.graph, outline, node.id, -1) ? (
            <SettingsRow disclosure={false} onPress={() => move(node.id, -1)}>
              <Typography.Paragraph>{t("mobile.workflow.editor.moveUp")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
          {list && canMove(draft.graph, outline, node.id, 1) ? (
            <SettingsRow disclosure={false} onPress={() => move(node.id, 1)}>
              <Typography.Paragraph>{t("mobile.workflow.editor.moveDown")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
          {loose && node.kind !== "condition" ? (
            <SettingsRow
              disclosure={false}
              onPress={() => {
                connect(node.id);
                router.back();
              }}
            >
              <Typography.Paragraph>{t("mobile.workflow.editor.connect")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
          {list && !loose ? (
            <SettingsRow
              disclosure={false}
              onPress={() => {
                duplicate(node.id);
                router.back();
              }}
            >
              <Typography.Paragraph>{t("mobile.workflow.editor.duplicate")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
          <SettingsRow disclosure={false} onPress={removeStep}>
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.workflow.editor.delete")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}
