import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ReactNode, useState } from "react";
import { type LayoutChangeEvent, useWindowDimensions, View } from "react-native";
import { useTextScale } from "@/features/settings/model/text-size-store";
import { hasTallScript, withoutLineHeight } from "@/shared/lib/tall-script";
import { typeScale } from "@/shared/lib/type-scale";
import { Pin } from "@/shared/ui/icons";

export const CHAT_ROW_AVATAR_SIZE = 60;
export const PINNED_AVATAR_SIZE = 70;
const TITLE_MIN_WIDTH = 64;
const NAME_TITLE_GAP = 6;

type LineBox = { y: number; height: number };

function firstLineHeight(name: LineBox | undefined, title: LineBox | undefined): number | undefined {
  if (!name) return undefined;
  const nameBottom = name.y + name.height;
  const titleBottom = title && title.y < nameBottom ? title.y + title.height : 0;
  return Math.ceil(Math.max(nameBottom, titleBottom));
}

function useLineBox(measured: boolean) {
  const [box, setBox] = useState<LineBox>();
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setBox((current) =>
      current?.y === layout.y && current.height === layout.height ? current : { y: layout.y, height: layout.height },
    );
  return [box, measured ? onLayout : undefined] as const;
}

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
  const tallScript = hasTallScript(name, title);
  const [nameBox, onNameLayout] = useLineBox(tallScript);
  const [titleBox, onTitleLayout] = useLineBox(tallScript);
  const fixedHeight = Math.ceil(typeScale.chatName.lineHeight * textScale);
  return (
    <View className="flex-row items-center gap-2">
      {folderPinned ? <FolderPinMark /> : null}
      <View
        style={{
          flex: 1,
          minWidth: 0,
          height: (tallScript ? firstLineHeight(nameBox, titleBox) : undefined) ?? fixedHeight,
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
          onLayout={onNameLayout}
          style={[tallScript ? withoutLineHeight(typeScale.chatName) : typeScale.chatName, { flexShrink: 1 }]}
        >
          {name}
        </Typography.Paragraph>
        {title ? (
          <Typography.Paragraph
            className="text-muted"
            numberOfLines={1}
            onLayout={onTitleLayout}
            style={[
              tallScript ? withoutLineHeight(typeScale.chatDetail) : typeScale.chatDetail,
              { flexGrow: 1, flexBasis: 0, minWidth: TITLE_MIN_WIDTH * textScale },
            ]}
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
