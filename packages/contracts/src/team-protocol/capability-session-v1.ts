export const CAPABILITY_SESSION_CAPABILITY = "capability-session-v1";

export const CAPABILITIES_REQUIRED_CODE = "capabilities_required";

export function teamCapabilityListKey(capabilities: readonly string[], absent: readonly string[] | undefined): string {
  return JSON.stringify([capabilities, absent ?? []]);
}
