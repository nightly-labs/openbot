import { useThemeColor } from "heroui-native/hooks";
import { View } from "react-native";
import type { OpenBotIcon } from "@/shared/ui/icons";

export function CreditRowIcon({ icon: Icon }: { icon: OpenBotIcon }) {
  const [foreground] = useThemeColor(["foreground"]);
  return (
    <View className="mr-1">
      <Icon color={foreground} size={22} />
    </View>
  );
}
