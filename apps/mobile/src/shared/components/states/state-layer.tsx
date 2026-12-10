import * as Clipboard from "expo-clipboard";
import { Button, Typography } from "heroui-native";
import Copy from "lucide-react-native/icons/copy";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";
import { useCSSVariable } from "uniwind";
import { BloubFace } from "@/shared/components/states/bloub-face";
import { OverlayModal, SHEET_GAP, sheetBottomSpace, useSettledOverlay } from "@/shared/components/states/overlay-modal";
import {
  closeStateSheet,
  type StatePermission,
  type StateSheet,
  type StateSheetAction,
  useStateLayer,
} from "@/shared/components/states/state-layer-store";
import { PERMISSION_ICON } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";

const ENTER_MS = 120;
const EXIT_MS = 80;
const SHEET_RADIUS = isIOS ? 40 : 28;

export function StateLayer({ hidden }: { hidden: boolean }) {
  const sheet = useStateLayer((state) => state.sheets[0] ?? null);
  const [open, setOpen] = useState(false);
  if (sheet && !open) setOpen(true);
  useEffect(() => {
    if (sheet || !open) return;
    const timer = setTimeout(() => setOpen(false), EXIT_MS);
    return () => clearTimeout(timer);
  }, [sheet, open]);
  if (!open || hidden) return null;
  const sheetView = sheet ? <StateSheetPanel key={sheet.id} sheet={sheet} /> : null;
  if (isIOS)
    return (
      <FullWindowOverlay>
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {sheetView}
        </View>
      </FullWindowOverlay>
    );
  return (
    <OverlayModal
      onRequestClose={() => {
        if (sheet && sheetDismissible(sheet)) dismissSheet(sheet);
      }}
    >
      {sheetView}
    </OverlayModal>
  );
}

function sheetDismissible(sheet: StateSheet): boolean {
  if (sheet.dismissible !== undefined) return sheet.dismissible;
  return (
    sheet.kind !== "confirm" || sheet.onDismiss !== undefined || sheet.actions.some((action) => action.tone === "plain")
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
  const dismissible = sheetDismissible(sheet);
  const extraClose = dismissible && !hasPlain && sheet.actions.some((action) => action.onPress !== undefined);
  const single = sheet.actions.length === 1 && !extraClose;
  const permission = sheet.kind === "permission";
  const { settled, onLayout } = useSettledOverlay();

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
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
      {settled ? (
        <Animated.View
          entering={reduced ? undefined : SlideInDown.duration(ENTER_MS).easing(Easing.out(Easing.cubic))}
          exiting={reduced ? undefined : FadeOut.duration(EXIT_MS)}
          accessibilityViewIsModal
          className="bg-sheet"
          style={[
            styles.sheet,
            {
              ...sheetBottomSpace(insets.bottom),
              borderRadius: SHEET_RADIUS,
              alignItems: permission ? "stretch" : "center",
            },
          ]}
        >
          {permission && sheet.permission ? (
            <PermissionHeader permission={sheet.permission} title={sheet.title} />
          ) : (
            <>
              <BloubFace size={72} mood={sheet.kind === "failure" ? "sorry" : "puzzled"} />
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
                key={action.id}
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
      ) : null}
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
    borderCurve: "continuous",
  },
});
