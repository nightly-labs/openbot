import type { CustomWidget } from "@openbot/contracts/custom-widgets";
import { Typography } from "heroui-native";
import { type ReactNode, useState } from "react";
import { Pressable, View } from "react-native";
import { haptics } from "@/shared/lib/haptics";
import { CUSTOM_WIDGET_SIZES, CustomWidgetPreview } from "./custom-widget-preview";

const COLUMN_GAP = 16;
const ROW_GAP = 24;
const COLUMNS = 2;

export interface CustomWidgetTile {
  key: string;
  widget: CustomWidget;
  serverId?: string;
  label: string;
  accessibilityLabel: string;
  disabled?: boolean;
  onPress: () => void;
}

function gridRows(tiles: readonly CustomWidgetTile[]): CustomWidgetTile[][] {
  const rows: CustomWidgetTile[][] = [];
  for (let index = 0; index < tiles.length; index += COLUMNS) rows.push(tiles.slice(index, index + COLUMNS));
  return rows;
}

function Tile({ tile, width }: { tile: CustomWidgetTile; width: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tile.accessibilityLabel}
      accessibilityState={{ disabled: Boolean(tile.disabled) }}
      disabled={tile.disabled}
      onPress={() => {
        void haptics.selection();
        tile.onPress();
      }}
      style={({ pressed }) => ({ width, opacity: tile.disabled ? 0.5 : pressed ? 0.72 : 1 })}
    >
      <View className="gap-2" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <CustomWidgetPreview widget={tile.widget} serverId={tile.serverId} size="small" width={width} />
        <Typography type="body-sm" weight="medium" numberOfLines={1} className="px-1 text-center">
          {tile.label}
        </Typography>
      </View>
    </Pressable>
  );
}

export function CustomWidgetGrid({
  title,
  footer,
  tiles,
}: {
  title?: string;
  footer?: ReactNode;
  tiles: readonly CustomWidgetTile[];
}) {
  const [width, setWidth] = useState(0);
  const tileWidth = Math.floor((width - COLUMN_GAP * (COLUMNS - 1)) / COLUMNS);
  return (
    <View className="gap-2">
      {title ? (
        <Typography type="body-xs" className="px-4 text-grouped-secondary">
          {title}
        </Typography>
      ) : null}
      <View style={{ gap: ROW_GAP }} onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}>
        {width > 0 ? (
          gridRows(tiles).map((row) => (
            <View key={row.map((tile) => tile.key).join("+")} className="flex-row" style={{ gap: COLUMN_GAP }}>
              {row.map((tile) => (
                <Tile key={tile.key} tile={tile} width={tileWidth} />
              ))}
            </View>
          ))
        ) : tiles.length > 0 ? (
          <View style={{ height: CUSTOM_WIDGET_SIZES.small.height }} />
        ) : null}
      </View>
      {footer ? (
        <Typography.Paragraph type="body-xs" className="px-4 text-grouped-secondary">
          {footer}
        </Typography.Paragraph>
      ) : null}
    </View>
  );
}
