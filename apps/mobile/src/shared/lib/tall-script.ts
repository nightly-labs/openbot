import type { TextStyle } from "react-native";
import { isIOS } from "@/shared/lib/platform";

const TALL_SCRIPT = /[\p{Script=Khmer}\p{Script=Myanmar}]/u;

export function hasTallScript(...texts: ReadonlyArray<string | null | undefined>): boolean {
  return isIOS && texts.some((text) => text != null && TALL_SCRIPT.test(text));
}

export function withoutLineHeight({ lineHeight: _lineHeight, ...style }: TextStyle): TextStyle {
  return style;
}

export function fitTallScript(style: TextStyle, ...texts: ReadonlyArray<string | null | undefined>): TextStyle {
  return hasTallScript(...texts) ? withoutLineHeight(style) : style;
}
