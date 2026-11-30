import { useQueryClient } from "@tanstack/react-query";
import { openBrowserAsync } from "expo-web-browser";
import { useRef, useState } from "react";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export async function openWebCheckout(url: string): Promise<void> {
  await openBrowserAsync(url, { dismissButtonStyle: "done" });
}

export function useWebCheckout(fallbackError: string) {
  const { errorMessage } = useText();
  const queryClient = useQueryClient();
  const queryScope = useQueryScope();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const run = async (key: string, open: () => Promise<void>): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setPending(key);
    setError(null);
    try {
      await open();
      return true;
    } catch (cause) {
      void haptics.notification("error");
      setError(errorMessage(cause, fallbackError));
      return false;
    } finally {
      running.current = false;
      setPending(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing(queryScope) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.credits(queryScope) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.creditActivity(queryScope) });
    }
  };

  return { run, pending, error };
}
