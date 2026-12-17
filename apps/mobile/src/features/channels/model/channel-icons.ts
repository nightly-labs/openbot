import {
  type AvatarHue,
  CHANNEL_ICON_NAMES,
  type ChannelIcon,
  type ChannelIconName,
  isAvatarHue,
} from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import {
  BookOpen,
  Brain,
  BriefcaseBusiness,
  CalendarClock,
  ChartArea,
  Code,
  CreditCard,
  Earth,
  Gift,
  LifeBuoy,
  Mail,
  Megaphone,
  type OpenBotIcon,
  Palette,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Workflow,
  Zap,
} from "@/shared/ui/icons";

export const CHANNEL_ICONS = {
  megaphone: { glyph: Megaphone, label: "mobile.channel.picture.icon.megaphone" },
  chart: { glyph: ChartArea, label: "mobile.channel.picture.icon.chart" },
  lifebuoy: { glyph: LifeBuoy, label: "mobile.channel.picture.icon.lifebuoy" },
  search: { glyph: Search, label: "mobile.channel.picture.icon.search" },
  briefcase: { glyph: BriefcaseBusiness, label: "mobile.channel.picture.icon.briefcase" },
  code: { glyph: Code, label: "mobile.channel.picture.icon.code" },
  globe: { glyph: Earth, label: "mobile.channel.picture.icon.globe" },
  mail: { glyph: Mail, label: "mobile.channel.picture.icon.mail" },
  calendar: { glyph: CalendarClock, label: "mobile.channel.picture.icon.calendar" },
  gift: { glyph: Gift, label: "mobile.channel.picture.icon.gift" },
  palette: { glyph: Palette, label: "mobile.channel.picture.icon.palette" },
  brain: { glyph: Brain, label: "mobile.channel.picture.icon.brain" },
  book: { glyph: BookOpen, label: "mobile.channel.picture.icon.book" },
  sparkles: { glyph: Sparkles, label: "mobile.channel.picture.icon.sparkles" },
  star: { glyph: Star, label: "mobile.channel.picture.icon.star" },
  zap: { glyph: Zap, label: "mobile.channel.picture.icon.zap" },
  shield: { glyph: ShieldCheck, label: "mobile.channel.picture.icon.shield" },
  store: { glyph: Store, label: "mobile.channel.picture.icon.store" },
  workflow: { glyph: Workflow, label: "mobile.channel.picture.icon.workflow" },
  card: { glyph: CreditCard, label: "mobile.channel.picture.icon.card" },
} as const satisfies Record<ChannelIconName, { glyph: OpenBotIcon; label: MobileTextKey }>;

export const DEFAULT_CHANNEL_ICON_HUE: AvatarHue = 215;

function isChannelIconName(name: string): name is ChannelIconName {
  return CHANNEL_ICON_NAMES.some((known) => known === name);
}

export function knownChannelIcon(
  icon: ChannelIcon | null | undefined,
): { name: ChannelIconName; hue: AvatarHue } | null {
  if (!icon || !isChannelIconName(icon.name)) return null;
  return { name: icon.name, hue: isAvatarHue(icon.hue) ? icon.hue : DEFAULT_CHANNEL_ICON_HUE };
}
