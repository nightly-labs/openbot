export const TEMPORARY_SPACE_POLL_MS = 30_000;

export interface RestartReadinessInput {
  agentWork: string[];
  hostBlockers: string[];
  activeBrowserControls: number;
  activeFileTransfers: boolean;
  updaterBusy: boolean;
  initializationPending: boolean;
}

export interface RestartReadiness {
  safeToRestart: boolean;
  reasons: string[];
}

export function checkRestartReadiness(input: RestartReadinessInput): RestartReadiness {
  const reasons = [...input.agentWork, ...input.hostBlockers];
  if (input.activeBrowserControls > 0) reasons.push("browser-control");
  if (input.activeFileTransfers) reasons.push("file-transfer");
  if (input.updaterBusy) reasons.push("update-operation");
  if (input.initializationPending) reasons.push("initialization");
  return { safeToRestart: reasons.length === 0, reasons };
}

export function withoutOpenQuestions(readiness: RestartReadiness): RestartReadiness {
  const reasons = readiness.reasons.filter((reason) => reason !== "open-question");
  return { safeToRestart: reasons.length === 0, reasons };
}

const BLOCKERS_IGNORED_AFTER_MAXIMUM_WAIT: ReadonlySet<string> = new Set([
  "client-use",
  "browser-view",
  "browser-control",
  "remote-desktop",
  "open-question",
  "initialization",
  "background-work",
]);

export function blockersAfterMaximumWait(reasons: readonly string[], providerOperationPending: boolean): string[] {
  return reasons.filter((reason) =>
    reason === "provider-process" ? providerOperationPending : !BLOCKERS_IGNORED_AFTER_MAXIMUM_WAIT.has(reason),
  );
}
