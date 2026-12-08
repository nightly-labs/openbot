import { Button, Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";
import { useCSSVariable } from "uniwind";
import { OverlayModal, SHEET_GAP, sheetBottomSpace, useSettledOverlay } from "@/shared/components/states/overlay-modal";
import { isIOS } from "@/shared/lib/platform";

const SHEET_RADIUS = isIOS ? 40 : 28;

export function BlockingOverlay({
  children,
  onAndroidBack = () => BackHandler.exitApp(),
}: {
  children: ReactNode;
  onAndroidBack?: () => void;
}) {
  if (isIOS) return <FullWindowOverlay>{children}</FullWindowOverlay>;
  return <OverlayModal onRequestClose={onAndroidBack}>{children}</OverlayModal>;
}

export function BlockingSheet({
  icon: Icon,
  title,
  message,
  detail,
  actionLabel,
  onAction,
  busy = false,
  secondary,
  backdrop = "scrim",
}: {
  icon: LucideIcon;
  title: string;
  message: string;
  detail?: ReactNode;
  actionLabel: string;
  onAction: () => void;
  busy?: boolean;
  secondary?: ReactNode;
  backdrop?: "scrim" | "canvas";
}) {
  const insets = useSafeAreaInsets();
  const scrim = String(useCSSVariable("--openbot-bg-overlay") ?? "rgba(0,0,0,0.4)");
  const muted = String(useCSSVariable("--openbot-text-muted") ?? "#979797");
  const { settled, onLayout } = useSettledOverlay();
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <View
        className={backdrop === "canvas" ? "bg-background" : undefined}
        style={[StyleSheet.absoluteFill, backdrop === "scrim" ? { backgroundColor: scrim } : null]}
      />
      {settled ? (
        <View
          accessibilityViewIsModal
          className="bg-sheet"
          style={[styles.sheet, sheetBottomSpace(insets.bottom), { borderRadius: SHEET_RADIUS }]}
        >
          <View className="flex-row items-center gap-3">
            <View className="size-9 items-center justify-center rounded-xl bg-control">
              <Icon color={muted} size={20} />
            </View>
            <Typography.Heading type="h4" accessibilityRole="header" className="flex-1">
              {title}
            </Typography.Heading>
          </View>
          <Typography.Paragraph className="mt-2 text-text-secondary">{message}</Typography.Paragraph>
          {detail}
          <Button size="lg" variant="primary" className="mt-5 rounded-full" isDisabled={busy} onPress={onAction}>
            <Button.Label className="font-sans font-semibold">{actionLabel}</Button.Label>
          </Button>
          {secondary}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: SHEET_GAP,
    right: SHEET_GAP,
    bottom: 0,
    paddingHorizontal: 24,
    paddingTop: 24,
    borderCurve: "continuous",
  },
});
