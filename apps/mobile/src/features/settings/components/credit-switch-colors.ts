import { useCSSVariable } from "uniwind";

const HEX_COLOR = /^#([0-9a-f]{6})$/i;
const TRACK_START_STAR_SHARE = 0.62;

function channels(color: string): number[] | null {
  const match = HEX_COLOR.exec(color.trim());
  const hex = match?.[1];
  if (!hex) return null;
  return [0, 2, 4].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
}

function mixColors(first: string, second: string, firstShare: number): string {
  const a = channels(first);
  const b = channels(second);
  if (!a || !b) return first;
  const mixed = a.map((value, index) => Math.round(value * firstShare + (b[index] ?? value) * (1 - firstShare)));
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

export interface CreditSwitchColors {
  trackOn: [string, string];
  trackOff: string;
  thumbOn: string;
  thumbOff: string;
  starOn: string;
  starOff: string;
}

export function useCreditSwitchColors(): CreditSwitchColors {
  const [star, light, ink, control, muted] = useCSSVariable([
    "--openbot-credit-star-fill",
    "--openbot-surface-light",
    "--openbot-credit-tile-ink",
    "--openbot-bg-control-active",
    "--openbot-text-muted",
  ]);
  const starColor = String(star);
  return {
    trackOn: [mixColors(starColor, String(light), TRACK_START_STAR_SHARE), starColor],
    trackOff: String(control),
    thumbOn: String(ink),
    thumbOff: String(muted),
    starOn: starColor,
    starOff: String(control),
  };
}
