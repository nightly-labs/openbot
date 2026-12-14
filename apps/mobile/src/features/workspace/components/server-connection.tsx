import { sourceText } from "@openbot/i18n/source";
import {
  createRemoteConnectionRecovery,
  type RemoteConnectionFailure,
  type RemoteConnectionStage,
  type RemoteRecoveryStatus,
  type RemoteTeamDirectoryClient,
  remoteConnectionFailureDetails,
} from "@openbot/team-client";
import {
  REMOTE_PEER_LOST_AFTER_MS,
  type RemoteTeamConnectionUpdate,
  type RemoteTeamDiagnostic,
  type RemoteTeamEvent,
} from "@openbot/team-client/remote-peer";
import { errorReference } from "@openbot/user-errors/reference";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { type ConnectPhase, MobileConnectionAnalytics } from "@/features/analytics/connection";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { appStartTime } from "@/features/analytics/startup-timing";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { phoneVpn } from "@/features/support/model/phone-network-capture";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { referencedError } from "@/features/workspace/model/referenced-error";
import { nativeTransportFailed, useWebViewTeamTransport } from "@/features/workspace/model/team-transport-mode";
import type { MobileServerSync } from "@/features/workspace/sync/server-sync";
import { type NetworkChange, strongerChange } from "@/shared/lib/network-change";
import { subscribeNetworkMoves } from "@/shared/lib/network-path";
import {
  createNativeTeamTransport,
  type NativeTeamTransport,
  type NativeTeamTransportHandlers,
  nativeTeamTransportAvailable,
} from "./native-team-transport";
import { RemoteTeamTransport, type RemoteTeamTransportRef } from "./remote-team-transport";

const QUIET_RESUME_MS = 5_000;
const HANDOVER_RESUME_MS = 10_000;
const GATHERING_STALLS_BEFORE_WEB_VIEW = 2;

function endsQuietResume(status: RemoteRecoveryStatus): boolean {
  return (
    status.phase === "online" ||
    status.phase === "suspended" ||
    status.phase === "cooldown" ||
    (status.phase === "waiting" && status.attempt > 0)
  );
}

export interface ServerConnectionHandle {
  client: RemoteTeamTransportRef;
  refresh(): void;
  reconnect(): void;
  quietStart(): void;
  hostPresence(online: boolean): void;
  hostPresenceCleared(): void;
}

export interface ServerLoadContext {
  isCurrent(): boolean;
  stage: RemoteConnectionStage;
  check: boolean;
  phase(phase: ConnectPhase): void;
}

interface Props {
  hostId: string;
  publicKey: string;
  active: boolean;
  handover: boolean;
  background: boolean;
  fullLoad?: boolean;
  directory: RemoteTeamDirectoryClient;
  sync: MobileServerSync;
  register(hostId: string, handle: ServerConnectionHandle | null): void;
  load(hostId: string, publicKey: string, client: RemoteTeamTransportRef, context: ServerLoadContext): Promise<void>;
  onStatus(
    hostId: string,
    status: RemoteRecoveryStatus,
    failure: RemoteConnectionFailure | null,
    resuming: boolean,
  ): void;
  onMembershipChanged?(): Promise<void>;
  onTeamEvent(hostId: string, event: RemoteTeamEvent): void;
  onUnavailable?(hostId: string): void;
}

export const ServerConnection = memo(function ServerConnection({
  hostId,
  publicKey,
  active,
  handover,
  background,
  fullLoad = false,
  directory,
  sync,
  register,
  load,
  onStatus,
  onTeamEvent,
  onMembershipChanged,
  onUnavailable,
}: Props) {
  const { refreshProfile } = useMobileSession();
  const refreshProfileRef = useRef(refreshProfile);
  refreshProfileRef.current = refreshProfile;
  const webViewTransport = useWebViewTeamTransport(hostId);
  const nativeForeground = nativeTeamTransportAvailable && !webViewTransport;
  const wantsNative = nativeForeground || handover;
  const onUnavailableRef = useRef(onUnavailable);
  onUnavailableRef.current = onUnavailable;
  const [client, setClient] = useState<RemoteTeamTransportRef | null>(null);
  const controller = useRef<ReturnType<typeof createRemoteConnectionRecovery> | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const backgroundRef = useRef(background);
  backgroundRef.current = background;
  const fullLoadRef = useRef(fullLoad);
  fullLoadRef.current = fullLoad;
  const generation = useRef(0);
  const [analytics] = useState(() => new MobileConnectionAnalytics(mobileAnalytics, phoneVpn, appStartTime));
  const membershipRefreshPending = useRef(false);
  const inactiveSince = useRef<number | null>(null);
  const lastStatus = useRef<{ status: RemoteRecoveryStatus; failure: RemoteConnectionFailure | null } | null>(null);
  const resuming = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const resumeOnReturn = useRef(false);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  const endResume = useCallback(() => {
    clearTimeout(resumeTimer.current);
    resumeTimer.current = undefined;
    if (!resuming.current) return;
    resuming.current = false;
    const last = lastStatus.current;
    if (last && last.status.phase !== "online") onStatusRef.current(hostId, last.status, last.failure, false);
  }, [hostId]);
  useEffect(() => () => clearTimeout(resumeTimer.current), []);
  const quietStartUsed = useRef(false);
  const quietStart = useCallback(() => {
    const last = lastStatus.current;
    if (quietStartUsed.current || !activeRef.current || resuming.current || inactiveSince.current !== null) return;
    quietStartUsed.current = true;
    if (last && (last.status.phase !== "connecting" || last.status.attempt > 1)) return;
    resuming.current = true;
    resumeTimer.current = setTimeout(endResume, QUIET_RESUME_MS);
    if (last) onStatusRef.current(hostId, last.status, last.failure, true);
  }, [hostId, endResume]);
  const attach = useCallback((value: RemoteTeamTransportRef | null) => setClient(value), []);
  const [nativeClient, setNativeClient] = useState<RemoteTeamTransportRef | null>(null);
  const current = nativeClient ?? client;
  const onMembershipChangedRef = useRef(onMembershipChanged);
  onMembershipChangedRef.current = onMembershipChanged;
  const handleNetworkRestored = useCallback(() => {
    supportLog.add("info", "connection", `${hostId} network restored`);
    controller.current?.networkRestored();
  }, [hostId]);
  const networkMoved = useRef<NetworkChange | null>(null);
  const clientRef = useRef(current);
  clientRef.current = current;
  useEffect(() => {
    if (!current) return;
    return subscribeNetworkMoves((change) => {
      supportLog.add("info", "connection", `${hostId} network ${change}${activeRef.current ? "" : " while inactive"}`);
      if (activeRef.current) current.networkChanged(change);
      else networkMoved.current = strongerChange(networkMoved.current, change);
    });
  }, [current, hostId]);
  const handleDiagnostic = useCallback(
    (step: RemoteTeamDiagnostic["step"], detail: string | undefined) => analytics.diagnostic(step, detail),
    [analytics],
  );
  const handlePhase = useCallback((phase: ConnectPhase) => analytics.phase(phase), [analytics]);
  const lostAfterMs = useRef(REMOTE_PEER_LOST_AFTER_MS);
  const handleConnectionUpdate = useCallback(
    (update: RemoteTeamConnectionUpdate) => {
      if (update.hostId !== hostId) return;
      sync.connection(hostId, update);
      supportLog.add(
        update.state === "offline" ? "warn" : "info",
        "connection",
        `${hostId} ${update.state}${update.code ? ` (${update.code})` : ""}${update.message ? `: ${update.message}` : ""}${update.reference ? ` [${update.reference}]` : ""}${update.hostOffline ? ", host not on Signal" : ""}${update.resync ? ", resync" : ""}`,
      );
      if (update.hostOffline && activeRef.current) onUnavailableRef.current?.(hostId);
      if (update.state === "online" && update.lostAfterMs !== undefined) lostAfterMs.current = update.lostAfterMs;
      if (update.state === "offline") {
        if (activeRef.current && !backgroundRef.current) analytics.lost(update.reference);
        if (update.code === "session_revoked") {
          if (activeRef.current) void onMembershipChangedRef.current?.().catch(() => undefined);
          else membershipRefreshPending.current = true;
        }
        const error = referencedError(update.message ?? sourceText("error.remote.desktopOffline"), update.reference);
        if (update.code === "protocol_error") controller.current?.suspend(error);
        else controller.current?.offline(error);
      }
      if (update.resync) controller.current?.refresh();
    },
    [hostId, analytics, sync],
  );
  const handleSyncEvent = useCallback(
    (id: string, value: unknown) => {
      if (id === hostId) sync.receive(hostId, value);
    },
    [sync, hostId],
  );
  const handleNewPage = useCallback(() => sync.transportReset(hostId), [sync, hostId]);
  useEffect(() => sync.setActive(hostId, active), [sync, hostId, active]);

  const nativeActive = useRef(false);
  nativeActive.current = nativeClient !== null;
  const nativeForegroundRef = useRef(nativeForeground);
  nativeForegroundRef.current = nativeForeground;
  const gatheringStalls = useRef(0);
  const switchToWebView = useCallback(
    (reason: string) => {
      if (!nativeForegroundRef.current) return;
      supportLog.add("warn", "connection", `${hostId} native transport ${reason}, web view from now on`);
      nativeTransportFailed(hostId);
    },
    [hostId],
  );
  const handlers: NativeTeamTransportHandlers = {
    onTeamEvent: (id, event) => {
      if (nativeActive.current) onTeamEvent(id, event);
    },
    onSyncEvent: (id, value) => {
      if (nativeActive.current) handleSyncEvent(id, value);
    },
    onConnectionUpdate: (update) => {
      if (nativeActive.current) handleConnectionUpdate(update);
    },
    onDiagnostic: (step, detail) => {
      handleDiagnostic(step, detail);
      if (step === "authenticated") gatheringStalls.current = 0;
      if (step === "ice-gathering-stalled" && ++gatheringStalls.current >= GATHERING_STALLS_BEFORE_WEB_VIEW)
        switchToWebView("stalled in ICE gathering");
    },
    onPhase: handlePhase,
    onMembershipChanged: async () => onMembershipChangedRef.current?.(),
    onAccountProfileChanged: () => refreshProfileRef.current(),
    onNetworkRestored: handleNetworkRestored,
    onNewPage: handleNewPage,
  };
  const nativeHandlers = useRef(handlers);
  nativeHandlers.current = handlers;
  const webTeamEvent = useCallback(
    (id: string, event: RemoteTeamEvent) => {
      if (!nativeActive.current) onTeamEvent(id, event);
    },
    [onTeamEvent],
  );
  const webSyncEvent = useCallback(
    (id: string, value: unknown) => {
      if (!nativeActive.current) handleSyncEvent(id, value);
    },
    [handleSyncEvent],
  );
  const webConnectionUpdate = useCallback(
    (update: RemoteTeamConnectionUpdate) => {
      if (!nativeActive.current) handleConnectionUpdate(update);
    },
    [handleConnectionUpdate],
  );
  const nativeTransport = useRef<NativeTeamTransport | null>(null);
  useEffect(() => {
    if (!wantsNative) return;
    let transport: NativeTeamTransport | null;
    try {
      transport = createNativeTeamTransport(hostId, directory, nativeHandlers, { endsSession: nativeForeground });
    } catch (error) {
      supportLog.add("warn", "connection", `${hostId} native transport failed to start: ${supportLogValue(error)}`);
      nativeTransportFailed(hostId);
      return;
    }
    if (!transport) return;
    transport.setActive(activeRef.current);
    nativeTransport.current = transport;
    gatheringStalls.current = 0;
    setNativeClient(transport.client);
    return () => {
      nativeTransport.current = null;
      setNativeClient(null);
      transport.close();
    };
  }, [wantsNative, nativeForeground, hostId, directory]);
  useEffect(() => {
    nativeTransport.current?.setActive(active);
  }, [active]);
  useEffect(() => analytics.usesTransport(nativeClient ? "native" : "web_view"), [analytics, nativeClient]);

  const shownClient = useRef(current);
  useEffect(() => {
    if (!current) return;
    const previous = shownClient.current;
    shownClient.current = current;
    if (!previous || previous === current) return;
    supportLog.add("info", "connection", `${hostId} transport ${nativeClient ? "native" : "web view"}`);
    sync.transportReset(hostId);
    clearTimeout(resumeTimer.current);
    resuming.current = true;
    resumeTimer.current = setTimeout(endResume, HANDOVER_RESUME_MS);
  }, [current, nativeClient, hostId, sync, endResume]);

  useEffect(() => {
    if (!current) return;
    const client = current;
    let disposed = false;
    let failure: RemoteConnectionFailure | null = null;
    let loggedStatus = "";
    let context: ServerLoadContext = {
      stage: "connection",
      isCurrent: () => false,
      check: false,
      phase: () => undefined,
    };
    const recovery = createRemoteConnectionRecovery(
      (quickCheck) => {
        const attempt = ++generation.current;
        const check = quickCheck && !fullLoadRef.current;
        const isCurrent = () => !disposed && activeRef.current && attempt === generation.current;
        context = {
          stage: "connection",
          isCurrent,
          check,
          phase: (phase) => {
            if (isCurrent()) analytics.phase(phase);
          },
        };
        const finish = backgroundRef.current ? null : analytics.attempt();
        const initiatingContext = context;
        const started = Date.now();
        supportLog.add("info", "connection", `${hostId} attempt ${attempt} started${check ? ", check" : ""}`);
        return load(hostId, publicKey, client, initiatingContext).then(
          () => {
            if (initiatingContext.isCurrent()) finish?.("succeeded", initiatingContext.stage);
            supportLog.add("info", "connection", `${hostId} attempt ${attempt} loaded (${Date.now() - started} ms)`);
          },
          (error) => {
            const reference = errorReference(error);
            if (initiatingContext.isCurrent()) {
              finish?.("failed", initiatingContext.stage, reference);
              onUnavailableRef.current?.(hostId);
            }
            supportLog.add(
              "warn",
              "connection",
              `${hostId} attempt ${attempt} failed at ${initiatingContext.stage} (${Date.now() - started} ms): ${supportLogValue(error)}${reference ? ` [${reference}]` : ""}`,
            );
            throw error;
          },
        );
      },
      (error) => {
        failure = remoteConnectionFailureDetails(context.stage, error);
      },
      (status) => {
        if (disposed) return;
        const logged = `${status.phase}:${status.attempt}`;
        if (logged !== loggedStatus) {
          loggedStatus = logged;
          supportLog.add(
            "info",
            "connection",
            `${hostId} recovery ${status.phase}, attempt ${status.attempt}${status.phase !== "connecting" && status.remainingSeconds ? `, retry in ${status.remainingSeconds} s` : ""}`,
          );
        }
        if (status.phase === "online") failure = null;
        if (resuming.current && endsQuietResume(status)) {
          clearTimeout(resumeTimer.current);
          resumeTimer.current = undefined;
          resuming.current = false;
        }
        lastStatus.current = { status, failure };
        onStatus(hostId, status, failure, resuming.current);
      },
    );
    controller.current = recovery;
    register(hostId, {
      client,
      refresh: () => recovery.refresh(),
      reconnect: () => {
        if (activeRef.current && lastStatus.current && lastStatus.current.status.phase !== "online") client.newPage();
        recovery.refresh();
      },
      quietStart,
      hostPresence: (online) => {
        if (online) recovery.hostOnline();
        else recovery.hostOffline();
      },
      hostPresenceCleared: () => recovery.hostPresenceCleared(),
    });
    recovery.setActive(activeRef.current);
    return () => {
      disposed = true;
      generation.current += 1;
      recovery.dispose();
      controller.current = null;
      register(hostId, null);
    };
  }, [current, hostId, publicKey, register, load, onStatus, analytics, quietStart]);

  useEffect(() => {
    const returned = active && inactiveSince.current !== null;
    if (!active) {
      generation.current += 1;
      analytics.background();
      inactiveSince.current ??= Date.now();
      resumeOnReturn.current ||= resuming.current || lastStatus.current?.status.phase === "online";
      clearTimeout(resumeTimer.current);
      resumeTimer.current = undefined;
      resuming.current = false;
    } else if (inactiveSince.current !== null) {
      if (resumeOnReturn.current) {
        resumeOnReturn.current = false;
        resuming.current = true;
        resumeTimer.current = setTimeout(endResume, QUIET_RESUME_MS);
        const last = lastStatus.current;
        if (last && last.status.phase !== "online") onStatusRef.current(hostId, last.status, last.failure, true);
      }
      if (Date.now() - inactiveSince.current >= lostAfterMs.current) controller.current?.offline();
      inactiveSince.current = null;
    }
    controller.current?.setActive(active);
    const moved = networkMoved.current;
    if (active && moved) {
      networkMoved.current = null;
      clientRef.current?.networkChanged(moved);
    }
    const phase = lastStatus.current?.status.phase;
    if (returned && (phase === "waiting" || phase === "cooldown")) controller.current?.resume();
    if (active && membershipRefreshPending.current) {
      membershipRefreshPending.current = false;
      void onMembershipChanged?.().catch(() => undefined);
    }
  }, [active, hostId, onMembershipChanged, analytics, endResume]);

  const wasBackground = useRef(background);
  useEffect(() => {
    const opened = wasBackground.current && !background;
    wasBackground.current = background;
    if (opened) controller.current?.resetBackoff();
  }, [background]);

  if (nativeForeground) return null;
  return (
    <RemoteTeamTransport
      ref={attach}
      hostId={hostId}
      active={active && !nativeClient}
      directory={directory}
      onMembershipChanged={onMembershipChanged}
      onNetworkRestored={handleNetworkRestored}
      onTeamEvent={webTeamEvent}
      onConnectionUpdate={webConnectionUpdate}
      onDiagnostic={handleDiagnostic}
      onPhase={handlePhase}
      onSyncEvent={webSyncEvent}
      onNewPage={handleNewPage}
    />
  );
});
