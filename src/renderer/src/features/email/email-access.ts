import type { ServerSummary } from "@openbot/contracts/ipc";
import { EMAIL_DRAFTS_CAPABILITY } from "@openbot/contracts/team-protocol/email-drafts-v1";
import {
  EMAIL_CAPABILITY,
  EMAIL_DEFAULT_MAILBOX_CAPABILITY,
  EMAIL_DOMAIN_RULES_CAPABILITY,
  EMAIL_FILES_CAPABILITY,
  EMAIL_MULTI_ACCOUNT_CAPABILITY,
  EMAIL_ORDER_CAPABILITY,
  EMAIL_SIGNATURE_CARDS_CAPABILITY,
  EMAIL_SUGGEST_CAPABILITY,
  EMAIL_TEMPLATES_CAPABILITY,
} from "@openbot/contracts/team-protocol/email-v1";
import { serverRoleCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";
import type { EmailFeatures } from "./email-port";

export function serverHasEmail(server: ServerSummary | undefined): server is ServerSummary {
  return server !== undefined && serverSupportsCapability(server, EMAIL_CAPABILITY);
}

export function serverManagesEmail(server: ServerSummary | undefined): boolean {
  return serverHasEmail(server) && serverRoleCanAdminister(server);
}

export function serverHasEmailTemplates(server: ServerSummary | undefined): boolean {
  return serverHasEmail(server) && serverSupportsCapability(server, EMAIL_TEMPLATES_CAPABILITY);
}

export function serverHasEmailMultiAccount(server: ServerSummary | undefined): boolean {
  return serverHasEmail(server) && serverSupportsCapability(server, EMAIL_MULTI_ACCOUNT_CAPABILITY);
}

export function serverHasEmailDefaultMailbox(server: ServerSummary | undefined): boolean {
  return serverHasEmail(server) && serverSupportsCapability(server, EMAIL_DEFAULT_MAILBOX_CAPABILITY);
}

export function serverEmailFeatures(server: ServerSummary | undefined): EmailFeatures {
  return {
    suggest: serverSupportsCapability(server, EMAIL_SUGGEST_CAPABILITY),
    files: serverSupportsCapability(server, EMAIL_FILES_CAPABILITY),
    signatureCards: serverSupportsCapability(server, EMAIL_SIGNATURE_CARDS_CAPABILITY),
    domainRules: serverSupportsCapability(server, EMAIL_DOMAIN_RULES_CAPABILITY),
  };
}

export function serverHasEmailDrafts(server: ServerSummary | undefined): boolean {
  return serverHasEmail(server) && serverSupportsCapability(server, EMAIL_DRAFTS_CAPABILITY);
}

export function serverOrdersEmail(server: ServerSummary | undefined): boolean {
  return serverSupportsCapability(server, EMAIL_ORDER_CAPABILITY);
}
