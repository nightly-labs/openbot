import type { WorkflowOutputTarget, WorkflowTriggerType } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { Bell, CalendarClock, FileText, Hash, MessageSquare, MousePointerClick, Webhook } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import type { WfnFields } from "./workflow-board";
import { DISCORD_OUTPUT_DEFAULTS, DISCORD_TRIGGER_DEFAULTS, DiscordIcon } from "./workflow-discord-parts";
import { EmailIcon, emailOutputDefaults, emailTriggerDefaults } from "./workflow-email-parts";
import { GITHUB_OUTPUT_DEFAULTS, GITHUB_TRIGGER_DEFAULTS, GitHubIcon } from "./workflow-github-parts";
import type { WorkflowCatalogs } from "./workflow-model";
import { SLACK_OUTPUT_DEFAULTS, SLACK_TRIGGER_DEFAULTS, SlackIcon } from "./workflow-slack-parts";
import { TELEGRAM_OUTPUT_DEFAULTS, TELEGRAM_TRIGGER_DEFAULTS, TelegramIcon } from "./workflow-telegram-parts";

export type TriggerType = WorkflowTriggerType;
export type OutputTarget = WorkflowOutputTarget;

export interface NodeTypeChoice<T extends string> {
  value: T;
  label: AppTextKey;
  icon: () => JSX.Element;
}

export const TRIGGER_CHOICES: readonly NodeTypeChoice<TriggerType>[] = [
  { value: "schedule", label: "workflow.trigger.type.schedule", icon: () => <CalendarClock aria-hidden="true" /> },
  { value: "manual", label: "workflow.trigger.type.manual", icon: () => <MousePointerClick aria-hidden="true" /> },
  { value: "webhook", label: "workflow.trigger.type.webhook", icon: () => <Webhook aria-hidden="true" /> },
  { value: "message", label: "workflow.trigger.type.message", icon: () => <MessageSquare aria-hidden="true" /> },
  { value: "github", label: "workflow.trigger.type.github", icon: () => <GitHubIcon /> },
  { value: "discord", label: "workflow.trigger.type.discord", icon: () => <DiscordIcon /> },
  { value: "telegram", label: "workflow.trigger.type.telegram", icon: () => <TelegramIcon /> },
  { value: "slack", label: "workflow.trigger.type.slack", icon: () => <SlackIcon /> },
  { value: "email", label: "workflow.trigger.type.email", icon: () => <EmailIcon /> },
];

export const OUTPUT_CHOICES: readonly NodeTypeChoice<OutputTarget>[] = [
  { value: "channel", label: "workflow.node.place.channel", icon: () => <Hash aria-hidden="true" /> },
  { value: "file", label: "workflow.output.target.file", icon: () => <FileText aria-hidden="true" /> },
  { value: "notify", label: "workflow.output.target.notify", icon: () => <Bell aria-hidden="true" /> },
  { value: "github", label: "workflow.output.target.github", icon: () => <GitHubIcon /> },
  { value: "discord", label: "workflow.output.target.discord", icon: () => <DiscordIcon /> },
  { value: "telegram", label: "workflow.output.target.telegram", icon: () => <TelegramIcon /> },
  { value: "slack", label: "workflow.output.target.slack", icon: () => <SlackIcon /> },
  { value: "email", label: "workflow.output.target.email", icon: () => <EmailIcon /> },
];

export const TRIGGER_TYPES: readonly TriggerType[] = TRIGGER_CHOICES.map((choice) => choice.value);

export const TARGET_TYPES: readonly OutputTarget[] = [...OUTPUT_CHOICES.map((choice) => choice.value), "chat-channel"];

export const HOST_TYPES: readonly TriggerType[] = ["github", "discord", "telegram", "slack", "email"];

export const HOST_TARGETS: readonly OutputTarget[] = ["github", "discord", "telegram", "slack", "email"];

export const TRIGGER_DEFAULTS: Partial<Record<TriggerType, Record<string, string>>> = {
  github: GITHUB_TRIGGER_DEFAULTS,
  discord: DISCORD_TRIGGER_DEFAULTS,
  telegram: TELEGRAM_TRIGGER_DEFAULTS,
  slack: SLACK_TRIGGER_DEFAULTS,
};

export const TARGET_DEFAULTS: Partial<Record<OutputTarget, Record<string, string>>> = {
  github: GITHUB_OUTPUT_DEFAULTS,
  discord: DISCORD_OUTPUT_DEFAULTS,
  telegram: TELEGRAM_OUTPUT_DEFAULTS,
  slack: SLACK_OUTPUT_DEFAULTS,
};

export const triggerOffered = (type: TriggerType, triggers: readonly TriggerType[] | undefined) =>
  HOST_TYPES.includes(type) ? triggers?.includes(type) === true : (triggers?.includes(type) ?? true);

export const outputOffered = (target: OutputTarget, outputs: readonly OutputTarget[] | undefined) => {
  if (target === "channel" && outputs?.includes("chat-channel")) return true;
  return HOST_TARGETS.includes(target) ? outputs?.includes(target) === true : (outputs?.includes(target) ?? true);
};

const triggerFields = (type: TriggerType, catalogs: WorkflowCatalogs): WfnFields => ({
  trigger: type,
  ...(type === "email" ? emailTriggerDefaults(catalogs.email ?? []) : TRIGGER_DEFAULTS[type]),
});

function outputFields(target: OutputTarget, catalogs: WorkflowCatalogs): WfnFields {
  if (target === "email") return { target, ...emailOutputDefaults(catalogs.email ?? [], false) };
  if (target !== "channel") return { target, ...TARGET_DEFAULTS[target] };
  const place = catalogs.places[0];
  if (place) return { target, connectionId: place.connectionId, placeId: place.placeId };
  const channel = catalogs.channels?.[0];
  return channel ? { target: "chat-channel", channelId: channel.id } : { target };
}

export function presetFields(kind: string, fields: WfnFields | undefined, catalogs: WorkflowCatalogs): WfnFields {
  const trigger = TRIGGER_TYPES.find((type) => type === fields?.trigger);
  if (kind === "trigger" && trigger) return triggerFields(trigger, catalogs);
  const target = TARGET_TYPES.find((type) => type === fields?.target);
  if (kind === "output" && target) return outputFields(target, catalogs);
  return {};
}

export const repliesToEmail = (kind: string, fields: WfnFields | undefined, emailTriggerBefore: boolean) =>
  kind === "output" && fields?.target === "email" && emailTriggerBefore;

export const emailReplyFields = (catalogs: WorkflowCatalogs): WfnFields => ({
  target: "email",
  ...emailOutputDefaults(catalogs.email ?? [], true),
});
