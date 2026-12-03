import { isNumber } from "@openbot/contracts/runtime-values";
import type { RemoteConnectionStage } from "@openbot/team-client";
import type { RemoteTeamDiagnostic } from "@openbot/team-client/remote-peer";
import type { PhoneVpnState } from "@/features/support/model/phone-network";
import type { MobileAnalytics } from "./analytics-core";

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

interface ReactNativeStartupTiming {
  readonly startTime?: number | null;
}

declare global {
  interface Performance {
    readonly rnStartupTiming?: ReactNativeStartupTiming;
  }
}

function appStartTime(): number | null {
  try {
    const start = performance.rnStartupTiming?.startTime;
    return isNumber(start) && Number.isFinite(start) && start > 0 ? start : null;
  } catch {
    return null;
  }
}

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
}

export class MobileConnectionAnalytics {
  private connected = false;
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
    return (result: "succeeded" | "failed", stage: RemoteConnectionStage) => {
      if (this.steps === steps) this.steps = null;
      if (result === "succeeded") {
        this.analytics.retryReports();
        this.connected = true;
        this.everConnected = true;
      }
      scope.track("mobile_connection_action", {
        action,
        result,
        stage,
        duration_ms: performance.now() - steps.started,
        ...steps.times,
        ...steps.launch,
        ...(steps.route ? { route: steps.route } : {}),
        vpn: this.vpn(),
        ...(result === "failed" ? { failure_code: "connection_failed" } : {}),
      });
    };
  }

  diagnostic(step: RemoteTeamDiagnostic["step"], detail: string | undefined): void {
    const steps = this.steps;
    if (!steps) return;
    if (step === "route") {
      if (detail) steps.route = detail;
      return;
    }
    const time = STEP_TIMES.get(step);
    if (time) steps.times[time] = performance.now() - steps.started;
  }

  phase(phase: ConnectPhase): void {
    const steps = this.steps;
    if (!steps) return;
    steps.times[PHASE_TIMES[phase]] ??= performance.now() - steps.started;
  }

  lost(): void {
    if (!this.connected) return;
    this.connected = false;
    this.analytics.track("mobile_connection_action", {
      action: "lost",
      result: "failed",
      failure_code: "connection_failed",
      vpn: this.vpn(),
    });
  }

  background(): void {
    this.connected = false;
  }
}
