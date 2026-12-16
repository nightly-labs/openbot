import type { PageHeaderFrame } from "@openbot/ui/features/window/PageHeader";
import type { Accessor } from "solid-js";
import { usePlatform } from "../../platform";
import { createNarrowWindow } from "./narrow-window";

export function createPageHeaderFrame(): Accessor<PageHeaderFrame | undefined> {
  const platform = usePlatform();
  const narrow = createNarrowWindow();
  return () => (platform.appInfo() !== null && !narrow() ? "window" : undefined);
}
