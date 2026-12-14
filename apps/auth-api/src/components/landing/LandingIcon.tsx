import {
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Bot,
  Check,
  ChevronDown,
  Clock3,
  Cloud,
  Code,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Folder,
  Globe2,
  Heart,
  KeyRound,
  Laptop,
  Lock,
  MessageSquare,
  Mic,
  MonitorSmartphone,
  Puzzle,
  RefreshCw,
  Smartphone,
  Tag,
  UserCheck,
  UserPlus,
  UsersRound,
  Zap,
} from "@openbot/ui/icons";
import { Dynamic } from "@solidjs/web";

const landingIcons = {
  "arrow-right": ArrowRight,
  "arrow-up-right": ArrowUpRight,
  blocks: Blocks,
  bot: Bot,
  check: Check,
  "chevron-down": ChevronDown,
  clock: Clock3,
  cloud: Cloud,
  code: Code,
  contact: MessageSquare,
  cpu: Cpu,
  devices: MonitorSmartphone,
  download: Download,
  folder: Folder,
  globe: Globe2,
  heart: Heart,
  key: KeyRound,
  laptop: Laptop,
  lock: Lock,
  mic: Mic,
  phone: Smartphone,
  puzzle: Puzzle,
  refresh: RefreshCw,
  tag: Tag,
  "user-check": UserCheck,
  "user-plus": UserPlus,
  users: UsersRound,
  zap: Zap,
  copy: Copy,
  open: ExternalLink,
};

export type LandingIconName = keyof typeof landingIcons;

export interface LandingIconProps {
  name: LandingIconName;
  class?: string;
  label?: string;
}

export function LandingIcon(props: LandingIconProps) {
  return (
    <Dynamic
      component={landingIcons[props.name]}
      class={props.class ?? ""}
      aria-hidden={props.label ? undefined : "true"}
      aria-label={props.label}
      role={props.label ? "img" : undefined}
      data-icon={props.name}
    />
  );
}
