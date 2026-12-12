import type { RemoteConnectionStage } from "@openbot/team-client";
import type { RemoteTeamDiagnostic } from "@openbot/team-client/remote-peer";
import { type CauseCode, httpStatusCause } from "@openbot/telemetry";
import type { PhoneVpnState } from "../support/model/phone-network";
import type { MobileAnalytics } from "./analytics-core";
import { isConnectionRoute, type MobileEventProperties } from "./events";

type StepTime = "signal_socket_ms" | "signal_ms" | "channels_ms" | "auth_ms";
export type ConnectPhase = "ticket" | "bridge" | "compatibility";
type PhaseTime = "ticket_ms" | "bridge_ms" | "compatibility_ms";

const PHASE_TIMES: Readonly<Record<ConnectPhase, PhaseTime>> = {
  ticket: "ticket_ms",
  bridge: "bridge_ms",
  compatibility: "compatibility_ms",
};
const LAUNCH_LIMIT_MS = 10 * 60 * 1_000;
let launchAttemptStarted = false;

function firstLaunchTime(started: number, appStartTime: () => number | null): { launch_ms?: number } {
  if (launchAttemptStarted) return {};
  launchAttemptStarted = true;
  const start = appStartTime();
  if (start === null) return {};
  const launch = started - start;
  return launch >= 0 && launch <= LAUNCH_LIMIT_MS ? { launch_ms: Math.round(launch) } : {};
}

const STEP_TIMES = new Map<RemoteTeamDiagnostic["step"], StepTime>([
  ["signal-open", "signal_socket_ms"],
  ["signal-ready", "signal_ms"],
  ["channels-open", "channels_ms"],
  ["authenticated", "auth_ms"],
]);

interface AttemptSteps {
  readonly started: number;
  readonly times: Partial<Record<StepTime | PhaseTime, number>>;
  readonly launch: { launch_ms?: number };
  route?: string;
  signalBlock?: "host_unavailable" | "rate_limited" | undefined;
  peerConnected?: boolean;
}

function connectionCause(reference: string | null | undefined): CauseCode {
  const status = reference?.match(/^(?:http|host)\/(400|401|403|404|408|409|422|429|504)(?:\/|$)/u)?.[1];
  if (status) return httpStatusCause(Number(status)) ?? "unknown";
  if (reference?.startsWith("timeout/")) return "timeout";
  if (
    reference === "websocket/closed" ||
    reference?.startsWith("network/") ||
    reference === "signal/close" ||
    reference?.startsWith("signal/close/") ||
    reference?.startsWith("webrtc/ice/") ||
    reference?.startsWith("webrtc/channel/")
  )
    return "network";
  switch (reference) {
    case "signal/authentication_required":
    case "signal/session_revoked":
      return "authentication";
    case "signal/permission_denied":
      return "permission";
    case "signal/rate_limited":
      return "rate_limit";
    case "signal/host_busy":
      return "conflict";
    case "signal/invalid_message":
    case "signal/protocol_error":
      return "invalid_request";
    default:
      return "unknown";
  }
}

type FailurePhase = NonNullable<MobileEventProperties<"mobile_connection_action">["failure_phase"]>;

function failurePhase(steps: AttemptSteps, stage: RemoteConnectionStage, reference: string | null): FailurePhase {
  const { times } = steps;
  if (stage === "preferences") return "before_signal";
  if (stage !== "connection" || times.auth_ms !== undefined) return "after_auth";
  if (reference === "signal/host_unavailable" || steps.signalBlock === "host_unavailable") return "host_unavailable";
  if (
    reference === "signal/no_ice_servers" ||
    reference === "timeout/connect/ice" ||
    reference?.startsWith("webrtc/ice/")
  )
    return "ice";
  if (reference === "timeout/connect/signal" || reference?.startsWith("signal/"))
    return times.signal_socket_ms === undefined ? "signal_socket" : "signal";
  if (
    reference === "timeout/connect/auth" ||
    reference === "webrtc/channel/sign_in_closed" ||
    times.channels_ms !== undefined
  )
    return "auth";
  if (
    reference === "timeout/connect/channels" ||
    reference?.startsWith("webrtc/channel/") ||
    steps.peerConnected ||
    steps.route === "websocket"
  )
    return "channels";
  if (times.signal_ms !== undefined) return "ice";
  if (times.signal_socket_ms !== undefined) return "signal";
  return times.ticket_ms === undefined ? "before_signal" : "signal_socket";
}

export type ConnectionTransport = "native" | "web_view";

export class MobileConnectionAnalytics {
  private connected = false;
  private transport: ConnectionTransport = "web_view";
  private everConnected = false;
  private steps: AttemptSteps | null = null;

  constructor(
    private readonly analytics: MobileAnalytics,
    private readonly vpn: () => PhoneVpnState,
    private readonly appStartTime: () => number | null,
  ) {}

  attempt() {
    const scope = this.analytics.scope();
    const started = performance.now();
    const steps: AttemptSteps = { started, times: {}, launch: firstLaunchTime(started, this.appStartTime) };
    this.steps = steps;
    const action = this.everConnected ? "reconnect" : "connect";
    return (result: "succeeded" | "failed", stage: RemoteConnectionStage, reference: string | null = null) => {
      if (this.steps === steps) this.steps = null;
      if (result === "succeeded") {
        this.analytics.retryReports();
        this.connected = true;
        this.everConnected = true;
      }
      if (reference === "websocket/closed") steps.route = "websocket";
      scope.track("mobile_connection_action", {
        action,
        result,
        stage,
        duration_ms: performance.now() - steps.started,
        ...steps.times,
        ...steps.launch,
        ...(steps.route ? { route: steps.route } : {}),
        vpn: this.vpn(),
        transport: this.transport,
        ...(result === "failed"
          ? {
              failure_code: "connection_failed",
              failure_phase: failurePhase(steps, stage, reference),
              cause_code: steps.signalBlock === "rate_limited" ? "rate_limit" : connectionCause(reference),
            }
          : {}),
      });
    };
  }

  diagnostic(step: RemoteTeamDiagnostic["step"], detail: string | undefined): void {
    const steps = this.steps;
    if (!steps) return;
    if (step === "route") {
      if (isConnectionRoute(detail)) steps.route = detail;
      return;
    }
    if (step === "signal-error")
      steps.signalBlock = detail === "rate_limited" || detail === "host_unavailable" ? detail : undefined;
    if (step === "host-waiting") steps.signalBlock = "host_unavailable";
    if (step === "signal-ready" || (step === "signal-open" && steps.signalBlock === "rate_limited"))
      steps.signalBlock = undefined;
    if (step === "peer-state") steps.peerConnected = detail === "connected";
    const time = STEP_TIMES.get(step);
    if (time) steps.times[time] = performance.now() - steps.started;
  }

  phase(phase: ConnectPhase): void {
    const steps = this.steps;
    if (!steps) return;
    steps.times[PHASE_TIMES[phase]] ??= performance.now() - steps.started;
  }

  lost(reference?: string): void {
    if (!this.connected) return;
    this.connected = false;
    this.analytics.track("mobile_connection_action", {
      action: "lost",
      result: "failed",
      failure_code: "connection_failed",
      failure_phase: "after_auth",
      cause_code: connectionCause(reference),
      ...(reference === "websocket/closed" ? { route: "websocket" } : {}),
      vpn: this.vpn(),
      transport: this.transport,
    });
  }

  usesTransport(transport: ConnectionTransport): void {
    this.transport = transport;
  }

  background(): void {
    this.connected = false;
  }
}
