import type { ServerSummary } from "@openbot/contracts/ipc";
import { EMAIL_DRAFTS_CAPABILITY } from "@openbot/contracts/team-protocol/email-drafts-v1";
import { EMAIL_CAPABILITY, EMAIL_ORDER_CAPABILITY } from "@openbot/contracts/team-protocol/email-v1";
import { serverRoleCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";

export function serverHasEmail(server: ServerSummary | undefined): server is ServerSummary {
  return server !== undefined && serverSupportsCapability(server, EMAIL_CAPABILITY);
}

export function serverManagesEmail(server: ServerSummary | undefined): boolean {
  return serverHasEmail(server) && serverRoleCanAdminister(server);
}

export function serverHasEmailDrafts(server: ServerSummary | undefined): boolean {
  return serverHasEmail(server) && serverSupportsCapability(server, EMAIL_DRAFTS_CAPABILITY);
}

export function serverOrdersEmail(server: ServerSummary | undefined): boolean {
  return serverSupportsCapability(server, EMAIL_ORDER_CAPABILITY);
}
