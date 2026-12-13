import { SERVER_RECAP_LIMITS } from "../ipc-server-recap";
import { adminRoute, count, fields, list, type OptionalRouteCodec, string } from "./admin-wire";

export const SERVER_RECAP_CAPABILITY = "server-recap-v1";
export const SERVER_RECAP_ROUTES = { recap: "/v1/recap" } as const;

const name = string(SERVER_RECAP_LIMITS.name);
const days = list(count, SERVER_RECAP_LIMITS.days);
const weeks = list(count, SERVER_RECAP_LIMITS.weeks);
const hours = list(count, 24);

const recap = fields({
  year: count,
  start: string(10),
  end: string(10),
  timeZone: string(128),
  daily: days,
  userDaily: days,
  hourly: hours,
  dayparts: fields({ morning: weeks, afternoon: weeks, evening: weeks, night: weeks }),
  activeAgents: count,
  agents: list(fields({ id: name, name, turns: count, weekly: weeks }), SERVER_RECAP_LIMITS.agents),
  models: list(
    fields({ id: name, turns: count, tokens: count, outputTokens: count, weekly: weeks }),
    SERVER_RECAP_LIMITS.models,
  ),
  tokens: count,
  outputTokens: count,
  otherRuns: count,
  routines: list(
    fields({ id: name, name, scheduledRuns: count, weekly: weeks, hourly: hours }),
    SERVER_RECAP_LIMITS.routines,
  ),
});

export const SERVER_RECAP_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [SERVER_RECAP_ROUTES.recap, adminRoute(fields({ year: count }), recap)],
]);
