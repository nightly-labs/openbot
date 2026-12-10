import { sourceText } from "@openbot/i18n/source";
import {
  createRemoteConnectionRecovery,
  type RemoteConnectionFailure,
  type RemoteRecoveryStatus,
  remoteConnectionFailureDetails,
} from "@openbot/team-client";
import type { RemoteTeamConnectionUpdate, RemoteTeamEvent } from "@openbot/team-client/remote-peer";
import { errorReference } from "@openbot/user-errors/reference";
import { memo, useCallback, useEffect, useRef } from "react";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import type { RemoteTeamTransportRef } from "@/features/workspace/components/remote-team-transport";
import { referencedError } from "@/features/workspace/model/referenced-error";
import { createDirectTeamTransport } from "./direct-team-transport";
import type { ServerConnectionHandle, ServerLoadContext } from "./server-connection";

export const DirectServerConnection = memo(function DirectServerConnection({
  serverId,
  address,
  token,
  active,
  background,
  register,
  load,
  onStatus,
  onTeamEvent,
  onSessionEnded,
}: {
  serverId: string;
  address: string;
  token: string;
  active: boolean;
  background: boolean;
  register(hostId: string, handle: ServerConnectionHandle | null): void;
  load(hostId: string, publicKey: string, client: RemoteTeamTransportRef, context: ServerLoadContext): Promise<void>;
  onStatus(
    serverId: string,
    status: RemoteRecoveryStatus,
    failure: RemoteConnectionFailure | null,
    resuming: boolean,
  ): void;
  onTeamEvent(hostId: string, event: RemoteTeamEvent): void;
  onSessionEnded(serverId: string): void;
}) {
  const activeRef = useRef(active);
  activeRef.current = active;
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  const onTeamEventRef = useRef(onTeamEvent);
  onTeamEventRef.current = onTeamEvent;
  const onSessionEndedRef = useRef(onSessionEnded);
  onSessionEndedRef.current = onSessionEnded;
  const generation = useRef(0);
  const controller = useRef<ReturnType<typeof createRemoteConnectionRecovery> | null>(null);
  const teamEvent = useCallback(
    (hostId: string, event: RemoteTeamEvent) => {
      if (hostId === serverId) onTeamEventRef.current(hostId, event);
    },
    [serverId],
  );

  useEffect(() => {
    const transport = createDirectTeamTransport({
      hostId: serverId,
      address,
      token,
      handlers: {
        onTeamEvent: teamEvent,
        onConnectionUpdate: (update: RemoteTeamConnectionUpdate) => {
          if (update.hostId !== serverId) return;
          supportLog.add(
            update.state === "offline" ? "warn" : "info",
            "connection",
            `${serverId} direct ${update.state}${update.code ? ` (${update.code})` : ""}${update.message ? `: ${update.message}` : ""}`,
          );
          if (update.state === "online") {
            controller.current?.hostOnline();
            return;
          }
          controller.current?.offline(
            referencedError(
              update.message ?? sourceText("error.remote.hostConnectionOffline"),
              update.reference ?? null,
            ),
          );
        },
        onDiagnostic: (step, detail) => {
          supportLog.add("info", "connection", `${serverId} direct ${step}${detail ? `: ${detail}` : ""}`);
        },
        onSessionEnded: () => onSessionEndedRef.current(serverId),
      },
    });
    let disposed = false;
    let failure: RemoteConnectionFailure | null = null;
    let context: ServerLoadContext = {
      stage: "connection",
      isCurrent: () => false,
      check: false,
      phase: () => undefined,
    };
    const recovery = createRemoteConnectionRecovery(
      (check) => {
        const attempt = ++generation.current;
        const isCurrent = () => !disposed && activeRef.current && attempt === generation.current;
        context = {
          stage: "connection",
          isCurrent,
          check,
          phase: () => undefined,
        };
        const started = Date.now();
        supportLog.add("info", "connection", `${serverId} direct attempt ${attempt} started`);
        return load(serverId, "", transport.client, context).then(
          () => supportLog.add("info", "connection", `${serverId} direct loaded (${Date.now() - started} ms)`),
          (error: unknown) => {
            const reference = errorReference(error);
            supportLog.add(
              "warn",
              "connection",
              `${serverId} direct attempt ${attempt} failed (${Date.now() - started} ms): ${supportLogValue(error)}${reference ? ` [${reference}]` : ""}`,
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
        if (status.phase === "online") failure = null;
        onStatusRef.current(serverId, status, failure, false);
      },
    );
    controller.current = recovery;
    register(serverId, {
      client: transport.client,
      refresh: () => recovery.refresh(),
      reconnect: () => {
        transport.client.newPage();
        recovery.refresh();
      },
      quietStart: () => undefined,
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
      register(serverId, null);
      transport.close();
    };
  }, [serverId, address, token, register, load, teamEvent]);

  useEffect(() => {
    controller.current?.setActive(active);
    if (active) controller.current?.resume();
  }, [active]);

  useEffect(() => {
    if (!background) controller.current?.resetBackoff();
  }, [background]);

  return null;
});
