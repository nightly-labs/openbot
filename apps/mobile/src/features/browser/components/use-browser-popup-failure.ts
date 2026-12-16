import { useEffect, useRef } from "react";
import { useText } from "@/shared/lib/text";
import type { MobileBrowserTab } from "../model/browser-tabs";

export function useBrowserPopupFailure(tab: MobileBrowserTab | null, notify: (message: string) => void): void {
  const { sourceText } = useText();
  const tabId = tab?.id ?? null;
  const failure = tab?.popupFailure;
  const seen = useRef({ tabId, failureId: failure?.id });

  useEffect(() => {
    const previous = seen.current;
    seen.current = { tabId, failureId: failure?.id };
    if (!failure || previous.tabId !== tabId || previous.failureId === failure.id) return;
    notify(sourceText(failure.message));
  }, [tabId, failure, notify, sourceText]);
}
