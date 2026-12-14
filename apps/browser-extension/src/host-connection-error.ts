type HostProblem = "identity_changed" | "update_required" | "unavailable" | "server_off";

export class HostConnectionError extends Error {
  constructor(
    readonly problem: HostProblem,
    message: string,
  ) {
    super(message);
  }
}

export function hostProblem(error: unknown): HostProblem | null {
  return error instanceof HostConnectionError ? error.problem : null;
}
