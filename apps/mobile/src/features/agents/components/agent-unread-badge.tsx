import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { useAvatarHole } from "@/features/agents/components/avatar-cutout";
import { FeltSurface } from "@/features/agents/components/felt-surface";
import { useText } from "@/shared/lib/text";

const DESKTOP_AVATAR = 46;
const LARGEST_BADGE_AVATAR = 54;
const FELT = 16 / DESKTOP_AVATAR;
const RING = 3 / LARGEST_BADGE_AVATAR;
const INSET = 1 / DESKTOP_AVATAR;
const DIGITS = 13 / DESKTOP_AVATAR;

export function AgentUnreadBadge({
  count,
  avatarSize,
  ringColor,
}: {
  count: number;
  avatarSize: number;
  ringColor?: string;
}) {
  const { format } = useText();
  const [background] = useThemeColor(["background"]);
  const [plum, cream] = useCSSVariable(["--openbot-felt-plum-bottom", "--openbot-felt-cream"]);
  const scale = Math.min(avatarSize, LARGEST_BADGE_AVATAR);
  const baseFelt = Math.round(scale * FELT);
  const baseRing = Math.round(scale * RING);
  const extraPadding = count > 0 && baseRing > 1 ? 1 : 0;
  const felt = baseFelt + 2 * extraPadding;
  const ring = baseRing - extraPadding;
  const offset = Math.round(scale * INSET) - baseRing;
  const fontSize = Math.round(scale * DIGITS);
  const reportHole = useAvatarHole();
  return (
    <View
      pointerEvents="none"
      className="absolute"
      onLayout={reportHole}
      style={{
        right: offset,
        bottom: offset,
        padding: ring,
        borderRadius: felt / 2 + ring,
        backgroundColor: reportHole ? "transparent" : (ringColor ?? String(background)),
      }}
    >
      <View
        className="items-center justify-center rounded-full"
        style={{
          minWidth: felt,
          height: felt,
          paddingHorizontal: Math.round(baseFelt * 0.2) + extraPadding,
          backgroundColor: String(plum),
        }}
      >
        <FeltSurface tone="plum" />
        {count > 0 ? (
          <Typography.Paragraph
            className="font-extrabold"
            style={{
              color: String(cream),
              fontSize,
              fontVariant: ["tabular-nums"],
              lineHeight: felt,
              includeFontPadding: false,
            }}
            numberOfLines={1}
          >
            {format.number(Math.min(count, 99))}
          </Typography.Paragraph>
        ) : null}
      </View>
    </View>
  );
}
