import { useCSSVariable } from "uniwind";
import type { OpenBotIcon } from "@/shared/ui/icons";

const TONE_COLORS = {
  muted: "--openbot-text-grouped-secondary",
  accent: "--openbot-accent",
  danger: "--openbot-danger-text",
} as const;

export function RowIcon({ icon: Icon, tone = "muted" }: { icon: OpenBotIcon; tone?: keyof typeof TONE_COLORS }) {
  const color = String(useCSSVariable(TONE_COLORS[tone]));
  return <Icon size={20} color={color} />;
}
