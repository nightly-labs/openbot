import { Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { InlineAction } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";

export type AgentNoticeTone = "warning" | "danger" | "muted";

export interface AgentNoticeAction {
  label: string;
  onPress: () => void;
}

const NOTICE_ICON_SIZE = 12;
const ICON_GAP = " ";

const TONE_VARIABLE = {
  warning: "--openbot-warning-text",
  danger: "--openbot-danger-text",
  muted: "--openbot-text-secondary",
} as const satisfies Record<AgentNoticeTone, string>;

const TONE_CLASS = {
  warning: "text-warning-text",
  danger: "text-danger-text",
  muted: "text-text-secondary",
} as const satisfies Record<AgentNoticeTone, string>;

export function ChatAgentNotice({
  icon: Icon,
  tone,
  text,
  accessibilityLabel,
  alert = false,
  action,
}: {
  icon: LucideIcon;
  tone: AgentNoticeTone;
  text: string;
  accessibilityLabel?: string;
  alert?: boolean;
  action?: AgentNoticeAction | null;
}) {
  const color = String(useCSSVariable(TONE_VARIABLE[tone]));
  return (
    <View className="max-w-[88%] items-end self-end px-1">
      <View accessible accessibilityRole={alert ? "alert" : "text"} accessibilityLabel={accessibilityLabel ?? text}>
        <Typography.Paragraph type="body-xs" align="end" numberOfLines={6} className={TONE_CLASS[tone]}>
          <Icon size={NOTICE_ICON_SIZE} color={color} />
          {ICON_GAP}
          {text}
        </Typography.Paragraph>
      </View>
      {action ? (
        <InlineAction
          label={action.label}
          onPress={() => {
            void haptics.selection();
            action.onPress();
          }}
        />
      ) : null}
    </View>
  );
}
