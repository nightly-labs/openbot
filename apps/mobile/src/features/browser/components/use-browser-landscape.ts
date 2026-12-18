import { Dimensions, Platform, useWindowDimensions } from "react-native";

export function useBrowserLandscape() {
  const { width, height } = useWindowDimensions();
  if (width <= height || height >= 600) return false;
  if (Platform.OS === "ios") return !Platform.isPad;
  const screen = Dimensions.get("screen");
  return Math.min(screen.width, screen.height) < 600;
}
