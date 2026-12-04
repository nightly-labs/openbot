import * as Clipboard from "expo-clipboard";
import { Button, Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import BellOff from "lucide-react-native/icons/bell-off";
import Camera from "lucide-react-native/icons/camera";
import Copy from "lucide-react-native/icons/copy";
import ImageOff from "lucide-react-native/icons/image-off";
import MapPinOff from "lucide-react-native/icons/map-pin-off";
import MicOff from "lucide-react-native/icons/mic-off";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";
import { useCSSVariable } from "uniwind";
import { BloubFace } from "@/shared/components/states/bloub-face";
import {
  closeStateSheet,
  type StatePermission,
  type StateSheet,
  type StateSheetAction,
  useStateLayer,
} from "@/shared/components/states/state-layer-store";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";

const ENTER_MS = 120;
const EXIT_MS = 80;
const SHEET_GAP = 8;
const SHEET_RADIUS = isIOS ? 40 : 28;

const PERMISSION_ICON: Record<StatePermission, LucideIcon> = {
  camera: Camera,
  microphone: MicOff,
  photos: ImageOff,
  notifications: BellOff,
  location: MapPinOff,
};

export function StateLayer() {
  const sheet = useStateLayer((state) => state.sheets[0] ?? null);
  if (!sheet) return null;
  const sheetView = <StateSheetPanel key={sheet.id} sheet={sheet} />;
  if (isIOS)
    return (
      <FullWindowOverlay>
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {sheetView}
        </View>
      </FullWindowOverlay>
    );
  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        if (sheet.kind !== "confirm" || sheet.onDismiss || sheet.actions.some((action) => action.tone === "plain"))
          dismissSheet(sheet);
      }}
    >
      {sheetView}
    </Modal>
  );
}

function dismissSheet(sheet: StateSheet) {
  closeStateSheet(sheet.id);
  sheet.onDismiss?.();
}

function runAction(sheet: StateSheet, action: StateSheetAction) {
  closeStateSheet(sheet.id);
  action.onPress?.();
}

function StateSheetPanel({ sheet }: { sheet: StateSheet }) {
  const { t } = useText();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const scrim = String(useCSSVariable("--openbot-bg-overlay") ?? "rgba(0,0,0,0.4)");
  const hasPlain = sheet.actions.some((action) => action.tone === "plain");
  const dismissible = sheet.kind !== "confirm" || sheet.onDismiss !== undefined || hasPlain;
  const extraClose = dismissible && !hasPlain && sheet.actions.some((action) => action.onPress !== undefined);
  const single = sheet.actions.length === 1 && !extraClose;
  const permission = sheet.kind === "permission";

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        entering={reduced ? undefined : FadeIn.duration(ENTER_MS)}
        exiting={reduced ? undefined : FadeOut.duration(EXIT_MS)}
        style={[StyleSheet.absoluteFill, { backgroundColor: scrim }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={false}
          importantForAccessibility="no"
          onPress={dismissible ? () => dismissSheet(sheet) : undefined}
        />
      </Animated.View>
      <Animated.View
        entering={reduced ? undefined : SlideInDown.duration(ENTER_MS).easing(Easing.out(Easing.cubic))}
        exiting={reduced ? undefined : FadeOut.duration(EXIT_MS)}
        accessibilityViewIsModal
        className="bg-sheet"
        style={[
          styles.sheet,
          {
            marginBottom: Math.max(insets.bottom, SHEET_GAP),
            borderRadius: SHEET_RADIUS,
            alignItems: permission ? "stretch" : "center",
          },
        ]}
      >
        {permission && sheet.permission ? (
          <PermissionHeader permission={sheet.permission} title={sheet.title} />
        ) : (
          <>
            <BloubFace size={72} mood={sheet.kind === "confirm" ? "meh" : sheet.kind === "warning" ? "down" : "sad"} />
            <Typography.Heading type="h3" align="center" accessibilityRole="header" className="mt-3">
              {sheet.title}
            </Typography.Heading>
          </>
        )}
        {sheet.message ? (
          <Typography.Paragraph
            align={permission ? undefined : "center"}
            className={permission ? "mt-2 text-text-secondary" : "mt-1.5 text-text-secondary"}
          >
            {sheet.message}
          </Typography.Paragraph>
        ) : null}
        {sheet.reference ? <ReferenceRow reference={sheet.reference} /> : null}
        <View className="mt-5 gap-1.5 self-stretch">
          {sheet.actions.map((action) => (
            <Button
              key={action.label}
              size="lg"
              variant={
                action.tone === "destructive" ? "danger" : action.tone === "primary" || single ? "primary" : "ghost"
              }
              className="rounded-full"
              onPress={() => runAction(sheet, action)}
            >
              <Button.Label className="font-sans font-semibold">{action.label}</Button.Label>
            </Button>
          ))}
        </View>
        {extraClose ? (
          <Button
            size="lg"
            variant="ghost"
            className="mt-1.5 self-stretch rounded-full"
            onPress={() => dismissSheet(sheet)}
          >
            <Button.Label className="font-sans font-semibold">{t("common.close")}</Button.Label>
          </Button>
        ) : null}
      </Animated.View>
    </View>
  );
}

function PermissionHeader({ permission, title }: { permission: StatePermission; title: string }) {
  const muted = String(useCSSVariable("--openbot-text-muted") ?? "#979797");
  const Icon = PERMISSION_ICON[permission];
  return (
    <View className="flex-row items-center gap-3">
      <View className="size-9 items-center justify-center rounded-xl bg-control">
        <Icon color={muted} size={20} />
      </View>
      <Typography.Heading type="h4" accessibilityRole="header" className="flex-1">
        {title}
      </Typography.Heading>
    </View>
  );
}

function ReferenceRow({ reference }: { reference: string }) {
  const { t } = useText();
  const muted = String(useCSSVariable("--openbot-text-muted") ?? "#979797");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("error.reference.copy")}
      accessibilityHint={t("error.reference.label", { code: reference })}
      hitSlop={8}
      onPress={() => void Clipboard.setStringAsync(reference).then(() => haptics.notification("success"))}
      className="mt-3 flex-row items-center gap-1.5"
    >
      <Typography.Paragraph type="body-xs" className="text-muted" maxFontSizeMultiplier={1.2} selectable>
        {t("error.reference.label", { code: reference })}
      </Typography.Paragraph>
      <Copy color={muted} size={14} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: SHEET_GAP,
    right: SHEET_GAP,
    bottom: 0,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 18,
    borderCurve: "continuous",
  },
});
