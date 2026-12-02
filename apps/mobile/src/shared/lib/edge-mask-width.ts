import { useWindowDimensions } from "react-native";

export function useEdgeMaskWidth(): number {
  const { width, height } = useWindowDimensions();
  return Math.ceil(Math.max(width, height));
}
