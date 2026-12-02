import { useEffect, useRef, useState } from "react";
import { backgroundRefreshNative } from "@/features/background-refresh/background-refresh-native";

const BACKGROUND_GRACE_SECONDS = 25;

export function useBackgroundGrace(foreground: boolean): boolean {
  const canGrace = typeof backgroundRefreshNative?.beginGrace === "function";
  const [grace, setGrace] = useState(false);
  const previousForeground = useRef(foreground);
  const enteringBackground = canGrace && previousForeground.current && !foreground;
  if (enteringBackground && !grace) {
    setGrace(true);
  } else if (foreground && grace) {
    setGrace(false);
  }
  previousForeground.current = foreground;
  const active = !foreground && (grace || enteringBackground);

  useEffect(() => {
    if (!active) return;
    const begin = backgroundRefreshNative?.beginGrace;
    if (!begin) {
      setGrace(false);
      return;
    }
    let current = true;
    const stop = begin(BACKGROUND_GRACE_SECONDS, () => {
      if (current) setGrace(false);
    });
    return () => {
      current = false;
      stop();
    };
  }, [active]);

  return active;
}
