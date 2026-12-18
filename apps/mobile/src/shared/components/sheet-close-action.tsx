import { Stack } from "expo-router";
import { AndroidHeaderButton } from "@/shared/components/android-header-button";
import { isAndroid, isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { X } from "@/shared/ui/icons";

export function SheetCloseAction({
  disabled = false,
  hidden = false,
  onPress,
}: {
  disabled?: boolean;
  hidden?: boolean;
  onPress: () => void;
}) {
  const { t } = useText();
  const label = t("common.close");
  if (isAndroid)
    return (
      <AndroidHeaderButton
        placement="left"
        icon={X}
        accessibilityLabel={label}
        hidden={hidden}
        disabled={disabled}
        onPress={onPress}
      />
    );
  return (
    <Stack.Toolbar placement="left">
      <Stack.Toolbar.Button
        icon={isIOS ? "xmark" : undefined}
        accessibilityLabel={label}
        hidden={hidden}
        disabled={disabled}
        onPress={onPress}
      >
        {isIOS ? label : "×"}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}
