import type { RemoteConnectionStage } from "@openbot/team-client";
import type { RemoteTeamDiagnostic } from "@openbot/team-client/remote-peer";
import type { PhoneVpnState } from "@/features/support/model/phone-network";
import type { MobileAnalytics } from "./analytics-core";
import { isConnectionRoute, type MobileEventProperties } from "./events";
import { appStartTime } from "./startup-timing";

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

function firstLaunchTime(started: number): { launch_ms?: number } {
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
  waitingForHost?: boolean;
  peerConnected?: boolean;
}

type FailurePhase = NonNullable<MobileEventProperties<"mobile_connection_action">["failure_phase"]>;

function failurePhase(steps: AttemptSteps, stage: RemoteConnectionStage, reference: string | null): FailurePhase {
  const { times } = steps;
  if (stage === "preferences") return "before_signal";
  if (stage !== "connection" || times.auth_ms !== undefined) return "after_auth";
  if (reference === "signal/host_unavailable" || steps.waitingForHost) return "host_unavailable";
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
  ) {}

  attempt() {
    const scope = this.analytics.scope();
    const started = performance.now();
    const steps: AttemptSteps = { started, times: {}, launch: firstLaunchTime(started) };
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
          ? { failure_code: "connection_failed", failure_phase: failurePhase(steps, stage, reference) }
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
    if (step === "host-waiting" || step === "signal-ready") steps.waitingForHost = step === "host-waiting";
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
