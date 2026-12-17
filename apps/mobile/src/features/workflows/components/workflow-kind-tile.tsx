import {
  type WorkflowFields,
  type WorkflowNodeKind,
  type WorkflowTriggerType,
  workflowMediaKind,
} from "@openbot/contracts/ipc";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import {
  AtSign,
  Bot,
  Clock,
  File,
  Film,
  GitBranch,
  GitPullRequest,
  Image,
  Mail,
  MessageSquare,
  MessageSquareText,
  type OpenBotIcon,
  Send,
  Sparkles,
  StickyNote,
  UserRoundCheck,
  Webhook,
  Zap,
} from "@/shared/ui/icons";

const KIND_TINT: Record<WorkflowNodeKind, string> = {
  trigger: "default",
  agent: "blue",
  llm: "pink",
  condition: "yellow",
  approval: "orange",
  output: "green",
  prompt: "teal",
  image: "teal",
  asset: "teal",
  text: "default",
  note: "default",
  shape: "default",
};

const KIND_ICON: Record<WorkflowNodeKind, OpenBotIcon> = {
  trigger: Zap,
  agent: Bot,
  llm: Sparkles,
  condition: GitBranch,
  approval: UserRoundCheck,
  output: Send,
  prompt: MessageSquareText,
  image: Image,
  asset: File,
  text: StickyNote,
  note: StickyNote,
  shape: StickyNote,
};

const TRIGGER_ICON: Record<WorkflowTriggerType, OpenBotIcon> = {
  manual: Zap,
  schedule: Clock,
  webhook: Webhook,
  message: MessageSquare,
  github: GitPullRequest,
  discord: AtSign,
  telegram: Send,
  slack: AtSign,
  email: Mail,
};

export function WorkflowKindTile({
  kind,
  trigger,
  fields,
  size = 32,
}: {
  kind: WorkflowNodeKind;
  trigger?: WorkflowTriggerType;
  fields?: WorkflowFields;
  size?: number;
}) {
  const tint = KIND_TINT[kind];
  const [color, background] = useCSSVariable([`--openbot-file-${tint}`, `--openbot-file-${tint}-soft`]);
  const Icon =
    kind === "trigger" && trigger
      ? TRIGGER_ICON[trigger]
      : kind === "image" && fields && workflowMediaKind(fields) === "video"
        ? Film
        : KIND_ICON[kind];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), backgroundColor: String(background) }}
    >
      <Icon color={String(color)} size={Math.round(size * 0.56)} />
    </View>
  );
}
