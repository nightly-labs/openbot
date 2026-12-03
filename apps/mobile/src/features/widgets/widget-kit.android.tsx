import { requireOptionalNativeModule } from "expo";
import type { WidgetKit, WidgetKitLoader } from "./widget-kit.types";

let loaded: WidgetKit | null | undefined;

export const widgetKit: WidgetKitLoader = () => {
  if (loaded !== undefined) return loaded;
  if (!requireOptionalNativeModule("ExpoWidgets")) {
    loaded = null;
    return loaded;
  }
  const layouts: typeof import("./widget-layouts.android") = require("./widget-layouts.android");
  loaded = layouts.nativeWidgets;
  return loaded;
};
