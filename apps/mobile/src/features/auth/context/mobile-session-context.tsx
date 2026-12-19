import type { AccountLivePresence } from "@openbot/contracts/account-live";
import type { RemoteSessionTicket } from "@openbot/contracts/remote-control-plane";
import { createRemoteAccountRefresh, runTeamEffect } from "@openbot/team-client";
import {
  ACCOUNT_LIVE_CHECK_INTERVAL_MS,
  type AccountLiveClient,
  type AccountLiveHostList,
} from "@openbot/team-client/account-live";
import { REMOTE_ACCOUNT_CHECK_INTERVAL_MS } from "@openbot/team-client/remote-directory";
import { Effect } from "effect";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import {
  followAccountAnalytics,
  loadAnalyticsPreference,
  type SendAnalyticsChoice,
  sendAnalyticsChoice,
} from "@/features/analytics/preference";
import {
  logoutMobileSession,
  type MobileProfileChange,
  type MobileSession,
  MobileSessionExpiredError,
  readMobileSession,
  recordMobileAnalyticsRegion,
  retryMobileSessionRevocations,
  sameCredential,
  updateMobileProfile,
  validateMobileSession,
} from "@/features/auth/api/mobile-auth";
import { startMobileAccountLive } from "@/features/auth/model/mobile-account-live";
import { deleteChatMedia } from "@/features/chat/model/chat-media-folder";
import { deleteSavedComposerDrafts, openAccountComposerDrafts } from "@/features/chat/model/composer-drafts";
import { deleteHealthAlwaysAllowed } from "@/features/chat/model/health-always-allowed";
import { deleteLocationAlwaysAllowed } from "@/features/chat/model/location-always-allowed";
import { deleteSideQuestions } from "@/features/chat/model/side-questions";
import { clearPushNotificationInbox } from "@/features/push-notifications/push-notification-inbox";
import { perfMarks } from "@/features/screen-metrics/perf-marks";
import { deleteMcpSignInReturns } from "@/features/servers/model/mcp-sign-in-returns";
import { deleteAgentBackdrops } from "@/features/settings/model/chat-backdrop";
import { deleteAgentAvatars } from "@/features/workspace/model/agent-avatar-cache";
import { type QueryScope, queryKeys } from "@/features/workspace/model/query-keys";
import { deleteSignalHomes } from "@/features/workspace/model/signal-homes";
import { prefetchTrustedHostKeys } from "@/features/workspace/model/trusted-host-keys";
import {
  deleteWorkspaceCaches,
  openWorkspaceCache,
  prefetchWorkspaceCacheKey,
} from "@/features/workspace/model/workspace-cache";
import { clearStateLayer } from "@/shared/components/states/state-layer-store";
import { queryClient } from "@/shared/lib/query-client";
import { untilForeground } from "@/shared/lib/until-foreground";
import { useAppForeground } from "@/shared/lib/use-app-foreground";

import { resolveSessionValidation } from "./session-validation";

export type MobileAccountLiveEvent = "servers" | "live";

interface HostPresenceListener {
  accept(presence: AccountLivePresence): void;
  lost(): void;
}

interface MobileSessionContextValue {
  loading: boolean;
  session: MobileSession | null;
  sessionScope: number;
  refreshProfile: () => Promise<void>;
  handleSessionError: (error: unknown, initiatingSession: MobileSession) => void;
  connect: (session: MobileSession) => void;
  signOut: () => Promise<void>;
  updateProfile: (change: MobileProfileChange) => Promise<MobileSession>;
  sendAnalyticsChoice: () => Promise<void>;
  accountCheckIntervalMs: () => number;
  subscribeAccountLive: (listener: (event: MobileAccountLiveEvent) => void) => () => void;
  subscribeHostPresence: (listener: HostPresenceListener) => () => void;
  requestLiveTicket: (sessionId: string, clientPublicKey: string) => Promise<RemoteSessionTicket | null>;
  requestLiveHosts: (bookmark: string | null) => Promise<AccountLiveHostList | null>;
}

const MobileSessionContext = createContext<MobileSessionContextValue | null>(null);

const WORKSPACE_CACHE_WAIT_MS = 60;

function workspaceCacheReady(session: MobileSession): Promise<void> {
  const ready = openWorkspaceCache(`${session.apiUrl}:${session.user.id}`)?.ready();
  if (!ready) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, WORKSPACE_CACHE_WAIT_MS);
    void ready.then((hostIds) => {
      prefetchTrustedHostKeys(session.apiUrl, session.user.id, hostIds);
      clearTimeout(timer);
      resolve();
    });
  });
}

function deletePhoneCopy() {
  void deleteWorkspaceCaches();
  clearPushNotificationInbox();
  deleteAgentBackdrops();
  deleteAgentAvatars();
  deleteChatMedia();
  deleteLocationAlwaysAllowed();
  deleteHealthAlwaysAllowed();
  deleteSignalHomes();
  deleteMcpSignInReturns();
  clearStateLayer();
  deleteSavedComposerDrafts();
}

export function MobileSessionProvider({ children }: PropsWithChildren) {
  const [sessionState, setSessionState] = useState<MobileSession | null | undefined>(undefined);
  const sessionRef = useRef<MobileSession | null>(null);
  const sessionScope = useRef(0);
  const foreground = useAppForeground();
  const foregroundRef = useRef(foreground);
  foregroundRef.current = foreground;
  const validation = useRef<ReturnType<typeof createRemoteAccountRefresh> | null>(null);
  const refreshProfileRef = useRef<() => Promise<void>>(async () => undefined);
  const refreshProfile = useCallback(() => refreshProfileRef.current(), []);
  const accountLive = useRef<AccountLiveClient | null>(null);
  const accountLiveActive = useRef(false);
  const accountLiveListeners = useRef(new Set<(event: MobileAccountLiveEvent) => void>());
  const accountCheckIntervalMs = useCallback(
    () => (accountLiveActive.current ? ACCOUNT_LIVE_CHECK_INTERVAL_MS : REMOTE_ACCOUNT_CHECK_INTERVAL_MS),
    [],
  );
  const subscribeAccountLive = useCallback((listener: (event: MobileAccountLiveEvent) => void) => {
    const listeners = accountLiveListeners.current;
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  const hostPresenceListeners = useRef(new Set<HostPresenceListener>());
  const subscribeHostPresence = useCallback((listener: HostPresenceListener) => {
    const listeners = hostPresenceListeners.current;
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  const requestLiveTicket = useCallback(
    (sessionId: string, clientPublicKey: string) =>
      accountLive.current?.requestTicket(sessionId, clientPublicKey) ?? Promise.resolve(null),
    [],
  );
  const requestLiveHosts = useCallback(
    (bookmark: string | null) => accountLive.current?.requestHosts(bookmark) ?? Promise.resolve(null),
    [],
  );
  const notifyAccountLive = useCallback((event: MobileAccountLiveEvent) => {
    for (const listener of accountLiveListeners.current) listener(event);
  }, []);

  const setCurrentSession = useCallback((session: MobileSession | null) => {
    if (sessionRef.current?.sessionToken !== session?.sessionToken || sessionRef.current?.apiUrl !== session?.apiUrl) {
      sessionScope.current += 1;
      queryClient.removeQueries({ queryKey: queryKeys.accountSessions() });
      queryClient.removeQueries({ queryKey: queryKeys.hostedServerPlans() });
      queryClient.removeQueries({ queryKey: queryKeys.hostedServerCatalog() });
      queryClient.removeQueries({ queryKey: queryKeys.billing() });
      queryClient.removeQueries({ queryKey: queryKeys.credits() });
      queryClient.removeQueries({ queryKey: queryKeys.creditActivity() });
      queryClient.removeQueries({ queryKey: queryKeys.referrals() });
      queryClient.removeQueries({ queryKey: queryKeys.extensionSignIn() });
      queryClient.removeQueries({ queryKey: queryKeys.marketplaceSubmissions() });
      openAccountComposerDrafts(session ? `${session.apiUrl}:${session.user.id}` : null);
      deleteSideQuestions();
    }
    if (sessionRef.current && !session) deletePhoneCopy();
    mobileAnalytics.setUser(session?.user ?? null);
    sessionRef.current = session;
    setSessionState(session);
  }, []);

  const handleSessionError = useCallback(
    (error: unknown, initiatingSession: MobileSession) => {
      if (
        error instanceof MobileSessionExpiredError &&
        sessionRef.current &&
        sameCredential(sessionRef.current, initiatingSession)
      ) {
        setCurrentSession(null);
      }
    },
    [setCurrentSession],
  );

  useEffect(() => {
    let active = true;
    const scope = sessionScope.current;
    void untilForeground().then(loadAnalyticsPreference);
    prefetchWorkspaceCacheKey();
    const read = () =>
      readMobileSession().then(async (stored) => {
        if (!active || scope !== sessionScope.current) return;
        if (!stored) deletePhoneCopy();
        else {
          perfMarks.cacheStage("session");
          await workspaceCacheReady(stored);
          if (!active || scope !== sessionScope.current) return;
        }
        setCurrentSession(stored);
      });
    void read()
      .catch(() => untilForeground().then(read))
      .catch(() => {
        if (active && scope === sessionScope.current) setCurrentSession(null);
      });
    return () => {
      active = false;
    };
  }, [setCurrentSession]);

  const credentialToken = sessionState?.sessionToken;
  const credentialApiUrl = sessionState?.apiUrl;
  useEffect(() => {
    if (!credentialToken || !credentialApiUrl) return;
    let active = true;
    const controller = createRemoteAccountRefresh(
      () =>
        Effect.tryPromise(async () => {
          const current = sessionRef.current;
          if (!current) return;
          await validateMobileSession(current, (validated) => {
            if (!active) return;
            const next = resolveSessionValidation(sessionRef.current, current, validated);
            if (next === sessionRef.current) return;
            setCurrentSession(next);
          });
        }),
      Date.now,
      accountCheckIntervalMs,
    );
    validation.current = controller;
    refreshProfileRef.current = () => {
      controller.invalidate();
      return runTeamEffect(controller.refresh()).catch(() => undefined);
    };
    controller.setActive(foregroundRef.current);
    const live = startMobileAccountLive(
      { apiUrl: credentialApiUrl, sessionToken: credentialToken },
      {
        changed: (topics) => {
          if (!active) return;
          if (topics.has("profile")) void refreshProfileRef.current();
          if (topics.has("credits")) {
            void queryClient.invalidateQueries({ queryKey: queryKeys.credits() });
            void queryClient.invalidateQueries({ queryKey: queryKeys.creditActivity() });
          }
          if (topics.has("servers")) notifyAccountLive("servers");
        },
        liveChanged: (next) => {
          if (!active) return;
          accountLiveActive.current = next;
          controller.intervalChanged();
          notifyAccountLive("live");
          if (!next) for (const listener of hostPresenceListeners.current) listener.lost();
        },
        presence: (presence) => {
          if (!active) return;
          for (const listener of hostPresenceListeners.current) listener.accept(presence);
        },
        signInRequests: () => {
          if (active) void queryClient.invalidateQueries({ queryKey: queryKeys.extensionSignIn() });
        },
      },
    );
    if (!foregroundRef.current) live.suspend();
    accountLive.current = live;
    return () => {
      active = false;
      live.stop();
      accountLive.current = null;
      accountLiveActive.current = false;
      notifyAccountLive("live");
      controller.dispose();
      validation.current = null;
      refreshProfileRef.current = async () => undefined;
    };
  }, [credentialToken, credentialApiUrl, setCurrentSession, accountCheckIntervalMs, notifyAccountLive]);

  useEffect(() => {
    validation.current?.setActive(foreground);
    if (foreground) accountLive.current?.resume();
    else accountLive.current?.suspend();
    if (foreground) void retryMobileSessionRevocations();
    if (foreground) void queryClient.refetchQueries({ queryKey: queryKeys.extensionSignIn(), stale: true });
  }, [foreground]);

  const signOut = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) return;
    await mobileAnalytics.operation("account_sign_out", {}, () => logoutMobileSession(current));
    deleteAgentAvatars();
    if (sessionRef.current && sameCredential(sessionRef.current, current)) setCurrentSession(null);
  }, [setCurrentSession]);

  const updateProfile = useCallback(
    async (change: MobileProfileChange) => {
      const current = sessionRef.current;
      if (!current) throw new MobileSessionExpiredError();
      try {
        return await updateMobileProfile(current, change, (updated) => {
          const next = resolveSessionValidation(sessionRef.current, current, updated);
          if (next !== sessionRef.current) setCurrentSession(next);
        });
      } catch (error) {
        handleSessionError(error, current);
        throw error;
      }
    },
    [handleSessionError, setCurrentSession],
  );

  const sendAnalytics = useCallback<SendAnalyticsChoice>(
    async (enabled, ageMs) => (await updateProfile({ analyticsEnabled: enabled, ageMs })).user.analyticsEnabled ?? null,
    [updateProfile],
  );
  const sendUnsentAnalytics = useCallback(() => sendAnalyticsChoice(sendAnalytics), [sendAnalytics]);

  const accountAnalytics = sessionState?.user.analyticsEnabled;
  const signedIn = Boolean(sessionState);
  useEffect(() => {
    if (!signedIn) return;
    void followAccountAnalytics(accountAnalytics, sendAnalytics).catch(() => undefined);
  }, [signedIn, accountAnalytics, sendAnalytics]);

  const analyticsRegionUserId = useRef<string | null>(null);
  const userId = sessionState?.user.id;
  useEffect(() => {
    const current = sessionRef.current;
    if (!userId || !current || analyticsRegionUserId.current === userId) return;
    analyticsRegionUserId.current = userId;
    void recordMobileAnalyticsRegion(current).catch(() => {
      if (analyticsRegionUserId.current === userId) analyticsRegionUserId.current = null;
    });
  }, [userId]);

  const value = useMemo<MobileSessionContextValue>(
    () => ({
      loading: sessionState === undefined,
      session: sessionState ?? null,
      sessionScope: sessionScope.current,
      refreshProfile,
      handleSessionError,
      connect: setCurrentSession,
      signOut,
      updateProfile,
      sendAnalyticsChoice: sendUnsentAnalytics,
      accountCheckIntervalMs,
      subscribeAccountLive,
      subscribeHostPresence,
      requestLiveTicket,
      requestLiveHosts,
    }),
    [
      sessionState,
      setCurrentSession,
      signOut,
      updateProfile,
      sendUnsentAnalytics,
      handleSessionError,
      refreshProfile,
      accountCheckIntervalMs,
      subscribeAccountLive,
      subscribeHostPresence,
      requestLiveTicket,
      requestLiveHosts,
    ],
  );

  return <MobileSessionContext.Provider value={value}>{children}</MobileSessionContext.Provider>;
}

export function useMobileSession(): MobileSessionContextValue {
  const value = useContext(MobileSessionContext);
  if (!value) throw new Error("useMobileSession must be used within MobileSessionProvider.");
  return value;
}

export function useQueryScope(): QueryScope {
  const { session, sessionScope } = useMobileSession();
  return [session?.apiUrl, session?.user.id, sessionScope];
}
