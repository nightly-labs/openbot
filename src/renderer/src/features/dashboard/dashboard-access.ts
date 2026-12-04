import type { ServerSummary } from "@openbot/contracts/ipc";
import { DASHBOARD_CAPABILITY } from "@openbot/contracts/team-protocol/dashboard-v1";
import { serverSupportsCapability } from "../servers/server-capabilities";

export function serverHasDashboard(server: ServerSummary | undefined): server is ServerSummary {
  return server !== undefined && serverSupportsCapability(server, DASHBOARD_CAPABILITY);
}
