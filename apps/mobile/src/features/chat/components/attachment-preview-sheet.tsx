import { Image } from "expo-image";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import type { LucideIcon } from "lucide-react-native";
import X from "lucide-react-native/icons/x";
import { useRef } from "react";
import { FlatList, Modal, Platform, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { useLiquidGlass } from "@/shared/lib/use-liquid-glass";
import { ChatGlassButton, ChatGlassIconButton, ChatGlassLabel } from "./chat-glass-icon-button";

const GLASS_FALLBACK = "rgba(255, 255, 255, 0.14)";

export interface AttachmentPreview {
  key: string;
  name: string;
  uri: string | null;
  type: string;
  size: string;
}

export interface AttachmentPreviewAction {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  variant?: "secondary" | "danger-soft";
  disabled?: boolean;
}

function PreviewPage({ preview, width }: { preview: AttachmentPreview; width: number }) {
  if (preview.uri)
    return (
      <Image
        source={preview.uri}
        contentFit="contain"
        accessibilityLabel={preview.name}
        style={{ width, flex: 1 }}
        transition={0}
      />
    );
  return (
    <View className="flex-1 items-center justify-center" style={{ width }}>
      <View className="size-28 items-center justify-center rounded-3xl bg-white/10">
        <Typography.Heading type="h4" className="text-white">
          {preview.type}
        </Typography.Heading>
      </View>
    </View>
  );
}

export function AttachmentPreviewSheet({
  previews,
  index,
  actions,
  onIndexChange,
  onClose,
}: {
  previews: readonly AttachmentPreview[];
  index: number | null;
  actions: AttachmentPreviewAction[];
  onIndexChange?: (index: number) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t } = useText();
  const danger = String(useThemeColor("danger"));
  const liquidGlassAvailable = useLiquidGlass();
  const afterClose = useRef<(() => void) | null>(null);
  const open = index !== null && previews.length > 0;
  const wasOpen = useRef(false);
  const session = useRef(0);
  if (open && !wasOpen.current) session.current += 1;
  wasOpen.current = open;
  const last = useRef({ previews, index: index ?? 0, actions });
  if (open) last.current = { previews, index: Math.min(index, previews.length - 1), actions };
  const shown = last.current;
  const current = shown.previews[shown.index];
  function run(action: AttachmentPreviewAction) {
    void haptics.selection();
    if (Platform.OS === "ios") {
      afterClose.current = action.onPress;
      onClose();
    } else {
      onClose();
      action.onPress();
    }
  }
  return (
    <Modal
      visible={open}
      animationType="fade"
      presentationStyle="overFullScreen"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
      onDismiss={() => {
        const action = afterClose.current;
        afterClose.current = null;
        action?.();
      }}
    >
      {current ? (
        <View
          accessibilityViewIsModal
          className="flex-1 bg-black"
          style={{ paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <View className="flex-row items-center gap-3 px-4">
            <ChatGlassIconButton
              accessibilityLabel={t("common.close")}
              colorScheme="dark"
              fallbackBackground={GLASS_FALLBACK}
              liquidGlassAvailable={liquidGlassAvailable}
              onPress={() => {
                void haptics.impact("soft");
                onClose();
              }}
            >
              <X size={22} color="white" />
            </ChatGlassIconButton>
            <View className="flex-1 gap-0.5">
              <Typography.Paragraph numberOfLines={1} ellipsizeMode="middle" className="font-semibold text-white">
                {current.name}
              </Typography.Paragraph>
              <Typography.Paragraph type="body-sm" className="text-white/60">
                {`${current.type} · ${current.size}`}
              </Typography.Paragraph>
            </View>
            {shown.previews.length > 1 ? (
              <ChatGlassLabel
                colorScheme="dark"
                fallbackBackground={GLASS_FALLBACK}
                liquidGlassAvailable={liquidGlassAvailable}
              >
                <Typography.Paragraph type="body-sm" className="font-semibold text-white">
                  {t("mobile.chat.imageViewer.position", {
                    current: shown.index + 1,
                    total: shown.previews.length,
                  })}
                </Typography.Paragraph>
              </ChatGlassLabel>
            ) : null}
          </View>
          <FlatList
            key={session.current}
            data={shown.previews}
            keyExtractor={(preview) => preview.key}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={shown.index}
            getItemLayout={(_, item) => ({ length: width, offset: width * item, index: item })}
            onMomentumScrollEnd={(event) => {
              const next = Math.round(event.nativeEvent.contentOffset.x / width);
              if (next !== shown.index && next >= 0 && next < shown.previews.length) {
                void haptics.selection();
                onIndexChange?.(next);
              }
            }}
            style={{ flex: 1, marginVertical: 16 }}
            renderItem={({ item }) => <PreviewPage preview={item} width={width} />}
          />
          <View className="flex-row gap-3 px-4">
            {shown.actions.map((action) => {
              const Icon = action.icon;
              const color = action.variant === "danger-soft" ? danger : "white";
              return (
                <View key={action.label} className="flex-1">
                  <ChatGlassButton
                    accessibilityLabel={action.label}
                    className="flex-1 flex-row items-center justify-center gap-2"
                    colorScheme="dark"
                    disabled={action.disabled}
                    fallbackBackground={GLASS_FALLBACK}
                    height={52}
                    liquidGlassAvailable={liquidGlassAvailable}
                    onPress={() => run(action)}
                  >
                    {Icon ? <Icon size={19} color={color} /> : null}
                    <Typography.Paragraph numberOfLines={1} className="font-semibold" style={{ color }}>
                      {action.label}
                    </Typography.Paragraph>
                  </ChatGlassButton>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </Modal>
  );
}
