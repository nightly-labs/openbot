import { useCallback, useState } from "react";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export type SaveFailure = { message: string; cause: unknown };

export function useSaveFailure() {
  const { t } = useText();
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  const clear = useCallback(() => setFailure(null), []);
  const fail = useCallback(
    (cause: unknown, message?: string) => {
      setFailure({ message: message ?? t("mobile.settings.saveFailed"), cause });
      void haptics.notification("error");
    },
    [t],
  );
  return { failure, fail, clear };
}

export function distinctDetail(detail: string, title: string): string | null {
  return detail === title ? null : detail;
}
