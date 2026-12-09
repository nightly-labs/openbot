import { remoteHostFingerprint } from "@openbot/team-client";

const scopes = new Map<string, string>();

export function accountScope(apiUrl: string, userId: string): string {
  const key = `${apiUrl}\u0000${userId}`;
  const known = scopes.get(key);
  if (known) return known;
  const scope = remoteHostFingerprint(JSON.stringify([new URL(apiUrl).origin, userId]));
  scopes.set(key, scope);
  return scope;
}
