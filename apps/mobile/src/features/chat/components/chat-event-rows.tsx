import type { AgentProviderId } from "@openbot/contracts/agent-providers";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import ArrowLeftRight from "lucide-react-native/icons/arrow-left-right";
import CircleCheck from "lucide-react-native/icons/circle-check";
import CirclePause from "lucide-react-native/icons/circle-pause";
import CircleX from "lucide-react-native/icons/circle-x";
import FileText from "lucide-react-native/icons/file-text";
import Globe from "lucide-react-native/icons/globe";
import Hash from "lucide-react-native/icons/hash";
import KeyRound from "lucide-react-native/icons/key-round";
import ListChecks from "lucide-react-native/icons/list-checks";
import LogIn from "lucide-react-native/icons/log-in";
import MessageCircle from "lucide-react-native/icons/message-circle";
import MessageCircleX from "lucide-react-native/icons/message-circle-x";
import Puzzle from "lucide-react-native/icons/puzzle";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import { createContext, useContext } from "react";
import { Pressable, View } from "react-native";
import type { ChatMessage, ChatNoticeKind, CompactionMarker } from "@/features/chat/model/chat-messages";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { ACTIVITY_ICON_SIZE, type ActivityColors, ChatActivityLine, useActivityColors } from "./chat-activity-line";
import { ChatAgentNotice } from "./chat-agent-notice";
import { openLinkUrl } from "./chat-markdown";
import { Spinner } from "./chat-subagents";

type SkillRow = Extract<ChatMessage, { kind: "skill" }>;
type SiteRow = Extract<ChatMessage, { kind: "site" }>;
type NoticeRow = Extract<ChatMessage, { kind: "notice" }>;

export interface ChatEventActions {
  openSkills: (() => void) | null;
  openInstructions: (() => void) | null;
  openProvider: ((provider: AgentProviderId) => void) | null;
}

export const ChatEventActionsContext = createContext<ChatEventActions>({
  openSkills: null,
  openInstructions: null,
  openProvider: null,
});

const SKILL_LABELS = {
  created: "mobile.chat.skill.created",
  revised: "mobile.chat.skill.revised",
  installed: "mobile.chat.skill.installed",
} as const satisfies Record<SkillRow["action"], MobileTextKey>;

export function SkillEventRow({ message }: { message: SkillRow }) {
  const { t } = useText();
  const colors = useActivityColors();
  const { openSkills } = useContext(ChatEventActionsContext);
  const label = t(SKILL_LABELS[message.action]);
  const agents = message.agentCount > 1 ? t("mobile.chat.skill.agentCount", { count: message.agentCount }) : null;
  return (
    <ChatActivityLine
      icon={<Puzzle size={ACTIVITY_ICON_SIZE} color={colors.muted} />}
      label={label}
      name={message.skillName}
      {...(agents ? { meta: agents } : {})}
      accessibilityLabel={[label, message.skillName, agents].filter(Boolean).join(", ")}
      {...(openSkills ? { onPress: openSkills } : {})}
    />
  );
}

const SITE_LABELS = {
  publish: {
    running: "mobile.chat.site.deploying",
    succeeded: "mobile.chat.site.published",
    failed: "mobile.chat.site.deployFailed",
    interrupted: "mobile.chat.site.deployInterrupted",
    cancelled: "mobile.chat.site.deployCancelled",
  },
  replace: {
    running: "mobile.chat.site.updating",
    succeeded: "mobile.chat.site.updated",
    failed: "mobile.chat.site.updateFailed",
    interrupted: "mobile.chat.site.updateInterrupted",
    cancelled: "mobile.chat.site.updateCancelled",
  },
  delete: {
    running: "mobile.chat.site.deleting",
    succeeded: "mobile.chat.site.deleted",
    failed: "mobile.chat.site.deleteFailed",
    interrupted: "mobile.chat.site.deleteInterrupted",
    cancelled: "mobile.chat.site.deleteCancelled",
  },
} as const satisfies Record<SiteRow["action"], Record<SiteRow["status"], MobileTextKey>>;

function SiteIcon({ status }: { status: SiteRow["status"] }) {
  const colors = useActivityColors();
  if (status === "running") return <Spinner color={colors.running} size={ACTIVITY_ICON_SIZE} />;
  if (status === "failed") return <CircleX size={ACTIVITY_ICON_SIZE} color={colors.danger} />;
  const Icon = status === "succeeded" ? Globe : CirclePause;
  return <Icon size={ACTIVITY_ICON_SIZE} color={colors.muted} />;
}

export function SiteEventRow({ message }: { message: SiteRow }) {
  const { t } = useText();
  const label = t(SITE_LABELS[message.action][message.status]);
  const url = message.status === "succeeded" && message.action !== "delete" ? message.url : null;
  return (
    <ChatActivityLine
      icon={<SiteIcon status={message.status} />}
      label={label}
      name={message.name}
      accessibilityLabel={`${label}, ${message.name}`}
      {...(url ? { onPress: () => openLinkUrl(url) } : {})}
    />
  );
}

const COMPACTION_LABELS = {
  running: "mobile.chat.compaction.running",
  completed: "mobile.chat.compaction.completed",
  failed: "mobile.chat.compaction.failed",
} as const satisfies Record<CompactionMarker["status"], MobileTextKey>;

const CACHE_EXPIRY_COMPACTION_LABELS = {
  running: "mobile.chat.compaction.cacheExpiryRunning",
  completed: "mobile.chat.compaction.cacheExpiryCompleted",
  failed: "mobile.chat.compaction.failed",
} as const satisfies Record<CompactionMarker["status"], MobileTextKey>;

function CompactionIcon({ status, colors }: { status: CompactionMarker["status"]; colors: ActivityColors }) {
  if (status === "running") return <Spinner color={colors.running} size={ACTIVITY_ICON_SIZE} />;
  if (status === "failed") return <TriangleAlert size={ACTIVITY_ICON_SIZE} color={colors.danger} />;
  return <CircleCheck size={ACTIVITY_ICON_SIZE} color={colors.muted} />;
}

export function CompactionRow({ message }: { message: CompactionMarker }) {
  const { t, format } = useText();
  const colors = useActivityColors();
  const labels = message.reason === "cacheExpiry" ? CACHE_EXPIRY_COMPACTION_LABELS : COMPACTION_LABELS;
  const label = t(labels[message.status]);
  const meta =
    message.status === "failed"
      ? t("mobile.chat.compaction.continues")
      : message.tokens
        ? t("mobile.chat.compaction.tokens", {
            before: format.compact(message.tokens.before),
            after: format.compact(message.tokens.after),
          })
        : null;
  return (
    <View
      accessible
      accessibilityLabel={[label, meta].filter(Boolean).join(", ")}
      className="max-w-full flex-row items-start gap-1.5 self-start px-1 py-1"
    >
      <View style={{ marginTop: 2 }}>
        <CompactionIcon status={message.status} colors={colors} />
      </View>
      <Typography.Paragraph
        type="body-xs"
        className="shrink"
        style={{ color: colors.muted, fontVariant: ["tabular-nums"] }}
      >
        {label}
        {meta ? (
          <Typography.Paragraph type="body-xs" style={{ color: colors.dim }}>{` · ${meta}`}</Typography.Paragraph>
        ) : null}
      </Typography.Paragraph>
    </View>
  );
}

const NOTICE_ICONS = {
  "model-switch": ArrowLeftRight,
  "channel-change": Hash,
  "vault-change": KeyRound,
  "plan-continuation": ListChecks,
  "sign-in-failure": LogIn,
  "instructions-change": FileText,
  "feedback-request": MessageCircle,
  "feedback-sent": MessageCircle,
  "feedback-withdrawn": MessageCircleX,
} as const satisfies Record<ChatNoticeKind, LucideIcon>;

function noticeAction(message: NoticeRow, actions: ChatEventActions): (() => void) | null {
  if (message.notice === "instructions-change") return actions.openInstructions;
  const { url } = message;
  return url ? () => openLinkUrl(url) : null;
}

function ProblemNoticeRow({ message }: { message: NoticeRow }) {
  const { t, sourceText } = useText();
  const { openProvider } = useContext(ChatEventActionsContext);
  const { provider } = message;
  const signIn = message.notice === "sign-in-failure";
  return (
    <ChatAgentNotice
      icon={NOTICE_ICONS[message.notice]}
      tone={signIn ? "danger" : "warning"}
      text={sourceText(message.text)}
      action={
        signIn && provider && openProvider
          ? { label: t("mobile.chat.providerSignIn.action"), onPress: () => openProvider(provider) }
          : null
      }
    />
  );
}

export function NoticeRow({ message }: { message: NoticeRow }) {
  if (message.problem) return <ProblemNoticeRow message={message} />;
  return <InfoNoticeRow message={message} />;
}

function InfoNoticeRow({ message }: { message: NoticeRow }) {
  const { sourceText } = useText();
  const { muted: color } = useActivityColors();
  const action = noticeAction(message, useContext(ChatEventActionsContext));
  const text = sourceText(message.text);
  const Icon = NOTICE_ICONS[message.notice];
  const content = (
    <>
      <Icon size={ACTIVITY_ICON_SIZE} color={color} style={{ marginTop: 2 }} />
      <Typography.Paragraph type="body-xs" numberOfLines={6} className="shrink" style={{ color }}>
        {text}
      </Typography.Paragraph>
    </>
  );
  if (!action)
    return (
      <View
        accessible
        accessibilityLabel={text}
        className="max-w-full flex-row items-start gap-1.5 self-start px-1 py-1"
      >
        {content}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      hitSlop={8}
      onPress={() => {
        void haptics.selection();
        action();
      }}
      className="max-w-full flex-row items-start gap-1.5 self-start px-1 py-1"
    >
      {content}
    </Pressable>
  );
}
