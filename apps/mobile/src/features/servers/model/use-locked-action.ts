import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export function useLockedAction() {
  const { t } = useText();
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cause, setCause] = useState<unknown>();
  async function perform(
    operation: (cancel: () => void) => Promise<void>,
    failure?: (error: unknown) => string | null,
  ): Promise<void> {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(null);
    setCause(undefined);
    try {
      let cancelled = false;
      await operation(() => {
        cancelled = true;
      });
      if (!cancelled) void haptics.notification("success");
    } catch (caught) {
      const message = failure ? failure(caught) : t("mobile.server.settings.updateFailed");
      setError(message);
      setCause(caught);
      if (message !== null) void haptics.notification("error");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return { busy, error, cause, perform };
}

export function useLockedMutation(after: { success?: () => void; settled?: () => void } = {}) {
  const locked = useRef(false);
  const sheetReportsFailure = useRef(false);
  const action = useMutation({
    mutationFn: (operation: () => Promise<void>) => operation(),
    onSuccess: () => {
      void haptics.notification("success");
      after.success?.();
    },
    onError: () => {
      if (!sheetReportsFailure.current) void haptics.notification("error");
    },
    onSettled: () => {
      locked.current = false;
      after.settled?.();
    },
  });
  return {
    action,
    perform(
      operation: () => Promise<void>,
      { failureSheet = false }: { failureSheet?: boolean } = {},
    ): Promise<boolean> {
      if (locked.current) return Promise.resolve(false);
      locked.current = true;
      sheetReportsFailure.current = failureSheet;
      return action.mutateAsync(operation).then(
        () => true,
        () => false,
      );
    },
  };
}
