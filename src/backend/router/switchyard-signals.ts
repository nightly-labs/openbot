import type { JevonianTaskType, JevonianWorkloadCategory } from "@openbot/contracts/jevonian";

/**
 * Ported from @french-castle/jev-router (src/core/decide.ts):
 * - Tracks per-agent consecutive failure escalation (FAILURE_OVERRIDE_THRESHOLD = 3)
 * - Tracks short session leases (LEASE_MAX_TURNS = 6) so clean continuations can skip redundant judge calls
 * - Computes effort-first step-up & counterfactual cost savings estimate.
 */

const FAILURE_OVERRIDE_THRESHOLD = 3;
const LEASE_MAX_TURNS = 6;
const EFFORT_STEPS = ["minimal", "low", "medium", "high", "xhigh"] as const;

interface AgentSignalState {
  consecutiveFailures: number;
  holdUntilTurn: number;
  turnCount: number;
  lastTaskType: JevonianTaskType | null;
  lastModel: string | null;
  leaseRemaining: number;
}

export class SwitchyardSignalTracker {
  readonly #byAgent = new Map<string, AgentSignalState>();

  #state(agentId: string): AgentSignalState {
    let s = this.#byAgent.get(agentId);
    if (!s) {
      s = {
        consecutiveFailures: 0,
        holdUntilTurn: 0,
        turnCount: 0,
        lastTaskType: null,
        lastModel: null,
        leaseRemaining: 0,
      };
      this.#byAgent.set(agentId, s);
    }
    return s;
  }

  recordOutcome(agentId: string, succeeded: boolean): void {
    const s = this.#state(agentId);
    s.turnCount += 1;
    if (succeeded) {
      s.consecutiveFailures = 0;
    } else {
      s.consecutiveFailures += 1;
      if (s.consecutiveFailures >= FAILURE_OVERRIDE_THRESHOLD) {
        s.holdUntilTurn = s.turnCount + 2;
      }
    }
  }

  recordLease(agentId: string, taskType: JevonianTaskType, model: string): void {
    const s = this.#state(agentId);
    s.lastTaskType = taskType;
    s.lastModel = model;
    s.leaseRemaining = LEASE_MAX_TURNS;
  }

  consumeEvaluation(agentId: string): {
    escalateEffort: boolean;
    consecutiveFailures: number;
    hasCleanLease: boolean;
  } {
    const s = this.#state(agentId);
    const escalateEffort = s.consecutiveFailures >= FAILURE_OVERRIDE_THRESHOLD || s.turnCount < s.holdUntilTurn;
    const hasCleanLease = !escalateEffort && s.leaseRemaining > 0 && s.lastModel !== null;
    if (s.leaseRemaining > 0) s.leaseRemaining -= 1;
    return {
      escalateEffort,
      consecutiveFailures: s.consecutiveFailures,
      hasCleanLease,
    };
  }
}

export function stepUpReasoningEffort(current: string | null | undefined): string {
  const norm = (current ?? "medium").toLowerCase();
  const idx = EFFORT_STEPS.indexOf(norm as (typeof EFFORT_STEPS)[number]);
  if (idx === -1) return "high";
  return EFFORT_STEPS[Math.min(EFFORT_STEPS.length - 1, idx + 1)] ?? "xhigh";
}

/**
 * Ported from @french-castle/jev-router cost counterfactuals + @codeandbird 3x benchmark:
 * estimates percentage cost saved compared to running an always-frontier model.
 */
export function estimateCounterfactualSavingsPct(params: {
  selectedModel: string;
  selectedEffort: string | null;
  workloadCategory: JevonianWorkloadCategory;
}): number {
  const m = params.selectedModel.toLowerCase();
  if (m.includes("flash") || m.includes("mini") || m.includes("haiku") || m.includes("nano") || m.includes("4.5-air")) {
    return params.selectedEffort === "low" || params.selectedEffort === "minimal" ? 72 : 65;
  }
  if (m.includes("glm-4.7") || m.includes("deepseek") || m.includes("sonnet")) {
    return 45;
  }
  if (
    params.workloadCategory === "lightweight" &&
    (params.selectedEffort === "low" || params.selectedEffort === "minimal")
  ) {
    return 28;
  }
  return 0;
}
