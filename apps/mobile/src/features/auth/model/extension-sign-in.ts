import type { ExtensionSignInRequests } from "@openbot/contracts/extension-sign-in";
import type { AppFormat } from "@openbot/i18n/mobile";
import { REMOTE_ACCOUNT_CHECK_INTERVAL_MS } from "@openbot/team-client/remote-directory";
import { skipToken, useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { readExtensionSignInRequests } from "@/features/auth/api/extension-sign-in";
import { MobileSessionExpiredError } from "@/features/auth/api/mobile-auth";
import { useMobileSession, useQueryScope } from "@/features/auth/context/mobile-session-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { queryClient } from "@/shared/lib/query-client";

const SAME_DAY_TIME: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
const OTHER_DAY_TIME: Intl.DateTimeFormatOptions = { weekday: "short", hour: "numeric", minute: "2-digit" };

export const useExtensionSignInSheet = create<{ requestId: string | null }>(() => ({ requestId: null }));

export function useExtensionSignInRequests() {
  const { session, handleSessionError } = useMobileSession();
  const queryScope = useQueryScope();
  return useQuery({
    queryKey: queryKeys.extensionSignIn(queryScope),
    queryFn: session
      ? async () => {
          try {
            return await readExtensionSignInRequests(session);
          } catch (error) {
            handleSessionError(error, session);
            throw error;
          }
        }
      : skipToken,
    staleTime: REMOTE_ACCOUNT_CHECK_INTERVAL_MS,
    retry: (count, error) => !(error instanceof MobileSessionExpiredError) && count < 2,
  });
}

export function refreshExtensionSignInRequests(): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: queryKeys.extensionSignIn() });
}

export function saveExtensionSignInSnooze(snoozedUntil: number | null): void {
  queryClient.setQueriesData<ExtensionSignInRequests>({ queryKey: queryKeys.extensionSignIn() }, (current) =>
    current ? { ...current, snoozedUntil } : current,
  );
}

export function snoozeEndText(format: AppFormat, snoozedUntil: number, now = Date.now()): string {
  const sameDay = new Date(snoozedUntil).toDateString() === new Date(now).toDateString();
  return format.date(snoozedUntil, sameDay ? SAME_DAY_TIME : OTHER_DAY_TIME);
}
