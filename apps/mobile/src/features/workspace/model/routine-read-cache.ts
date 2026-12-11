import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";

const SHARED_ROUTINE_READ_MS = 15_000;

const routineReads = new Map<string, { serverId: string; until: number; read: Promise<unknown> }>();

export function forgetRoutineReads(serverId?: string): void {
  for (const [key, entry] of routineReads)
    if (serverId === undefined || entry.serverId === serverId) routineReads.delete(key);
}

export function sharedRoutineReads(serverId: string, request: TeamApiRequest): TeamApiRequest {
  return (method, path, decode, body, upload) => {
    const key = `${serverId}\n${method}\n${path}\n${JSON.stringify(body ?? null)}`;
    const now = Date.now();
    for (const [cached, entry] of routineReads) if (entry.until <= now) routineReads.delete(cached);
    const known = routineReads.get(key);
    if (known) return known.read.then(decode);
    const read = request(method, path, (value) => value, body, upload);
    routineReads.set(key, { serverId, until: now + SHARED_ROUTINE_READ_MS, read });
    read.catch(() => routineReads.delete(key));
    return read.then(decode);
  };
}
