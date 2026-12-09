import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Pin from "lucide-react-native/icons/pin";
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { useTextScale } from "@/features/settings/model/text-size-store";
import { typeScale } from "@/shared/lib/type-scale";

export const CHAT_ROW_AVATAR_SIZE = 60;
export const PINNED_AVATAR_SIZE = 70;
const TITLE_MIN_WIDTH = 64;
const NAME_TITLE_GAP = 6;

export function ChatRowHeading({
  name,
  title,
  trailing,
  folderPinned = false,
}: {
  name: string;
  title: string;
  trailing: ReactNode;
  folderPinned?: boolean;
}) {
  const textScale = useWindowDimensions().fontScale * useTextScale();
  return (
    <View className="flex-row items-center gap-2">
      {folderPinned ? <FolderPinMark /> : null}
      <View
        style={{
          flex: 1,
          minWidth: 0,
          height: Math.ceil(typeScale.chatName.lineHeight * textScale),
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "baseline",
          columnGap: NAME_TITLE_GAP,
          overflow: "hidden",
        }}
      >
        <Typography.Paragraph
          className="font-semibold"
          numberOfLines={1}
          style={[typeScale.chatName, { flexShrink: 1 }]}
        >
          {name}
        </Typography.Paragraph>
        {title ? (
          <Typography.Paragraph
            className="text-muted"
            numberOfLines={1}
            style={[typeScale.chatDetail, { flexGrow: 1, flexBasis: 0, minWidth: TITLE_MIN_WIDTH * textScale }]}
          >
            {title}
          </Typography.Paragraph>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

function FolderPinMark() {
  const muted = useThemeColor("muted");
  return <Pin color={String(muted)} size={13} style={{ marginEnd: -2 }} />;
}

export function ChatRowTime({ label }: { label: string }) {
  return (
    <Typography.Paragraph className="text-muted" style={typeScale.chatTime}>
      {label}
    </Typography.Paragraph>
  );
}
