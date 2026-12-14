import type { UniversalHostProps } from "@expo/ui";
import { View } from "react-native";

export function SwitchHost({ children, style }: UniversalHostProps) {
  return <View style={style}>{children}</View>;
}
