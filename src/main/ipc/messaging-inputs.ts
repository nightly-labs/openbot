import type {
  AddMessagingOrchestratorInput,
  AddTelegramOrchestratorInput,
  AnswerWhatsAppRequestInput,
  ConnectorMessagingPlatform,
  ConnectTelegramChatInput,
  ConnectWhatsAppAgentInput,
  HostAddMessagingOrchestratorInput,
  HostMessagingConnectInput,
  HostMessagingPlatformInput,
  HostMessagingWorkspaceInput,
  HostSetMessagingEnabledInput,
  MessagingStatusInput,
  MessagingWorkspaceInput,
  RemoveWhatsAppSenderInput,
  SetDiscordAccessInput,
  SetMessagingEnabledInput,
  SetWhatsAppFailureNoticesInput,
  SetWhatsAppGroupEveryMessageInput,
  SetWhatsAppOwnNumberInput,
  SetWhatsAppSenderReadOnlyInput,
  SetWhatsAppStatusReactionsInput,
  SetWhatsAppWorkingMessageInput,
  StartWhatsAppLinkInput,
  WhatsAppSenderInput,
} from "@openbot/contracts/ipc";
import {
  CONNECTOR_MESSAGING_PLATFORMS,
  isAgentModel,
  isAgentProvider,
  isMessagingStatusPatch,
  isReasoningEffort,
  isWhatsAppFailureNoticeUpdate,
  isWhatsAppSender,
  MESSAGING_PLATFORMS,
  parseDiscordAllowedRoles,
  parseWhatsAppAgentToken,
  parseWhatsAppPhoneNumber,
  parseWhatsAppRequestCode,
} from "@openbot/contracts/ipc";
import { isBoolean, isOneOf } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { isObject, requireString } from "./validation";

export function parseMessagingStatusInput(value: unknown): MessagingStatusInput {
  if (
    !isObject(value) ||
    !isOneOf(MESSAGING_PLATFORMS, value.platform) ||
    typeof value.workspaceId !== "string" ||
    !value.workspaceId.trim() ||
    value.workspaceId.length > 128 ||
    (value.texts !== undefined && !isMessagingStatusPatch(value.texts))
  )
    throw new Error("Invalid messaging status request.");
  return {
    platform: value.platform,
    workspaceId: value.workspaceId,
    ...(value.texts !== undefined ? { texts: value.texts } : {}),
  };
}

export function parseMessagingWorkspaceInput(value: unknown): MessagingWorkspaceInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  return { workspaceId: requireString(value.workspaceId, "Workspace id") };
}

export function parseSetMessagingEnabledInput(value: unknown): SetMessagingEnabledInput {
  if (!isObject(value) || !isBoolean(value.enabled)) throw new Error("A messaging request is invalid.");
  return { workspaceId: requireString(value.workspaceId, "Workspace id"), enabled: value.enabled };
}

export function parseConnectTelegramChatInput(value: unknown): ConnectTelegramChatInput {
  if (!isObject(value) || (value.place !== "group" && value.place !== "direct"))
    throw new Error("A messaging request is invalid.");
  return { place: value.place };
}

export function parseAddMessagingOrchestratorInput(value: unknown): AddMessagingOrchestratorInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  return { workspaceId: requireString(value.workspaceId, "Workspace id"), ...parseAddTelegramOrchestratorInput(value) };
}

export function parseAddTelegramOrchestratorInput(value: unknown): AddTelegramOrchestratorInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  const result: AddTelegramOrchestratorInput = {};
  if (value.provider !== undefined) {
    if (!isAgentProvider(value.provider)) throw new Error("A messaging request is invalid.");
    result.provider = value.provider;
  }
  if (value.model !== undefined) {
    if (!isAgentModel(value.model)) throw new Error("A messaging request is invalid.");
    result.model = value.model;
  }
  if (value.reasoningEffort !== undefined) {
    if (!isReasoningEffort(value.reasoningEffort)) throw new Error("A messaging request is invalid.");
    result.reasoningEffort = value.reasoningEffort;
  }
  return result;
}

function parsePlatform(value: unknown): ConnectorMessagingPlatform {
  if (!isOneOf(CONNECTOR_MESSAGING_PLATFORMS, value)) throw new Error("A messaging request is invalid.");
  return value;
}

export function parseHostMessagingPlatformInput(value: unknown): HostMessagingPlatformInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  return { platform: parsePlatform(value.platform) };
}

export function parseHostMessagingConnectInput(value: unknown): HostMessagingConnectInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  if (value.place !== null && value.place !== "group" && value.place !== "direct")
    throw new Error("A messaging request is invalid.");
  return { platform: parsePlatform(value.platform), place: value.place };
}

export function parseHostMessagingWorkspaceInput(value: unknown): HostMessagingWorkspaceInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  return { platform: parsePlatform(value.platform), ...parseMessagingWorkspaceInput(value) };
}

export function parseHostSetMessagingEnabledInput(value: unknown): HostSetMessagingEnabledInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  return { platform: parsePlatform(value.platform), ...parseSetMessagingEnabledInput(value) };
}

export function parseHostAddMessagingOrchestratorInput(value: unknown): HostAddMessagingOrchestratorInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  return {
    platform: parsePlatform(value.platform),
    workspaceId: value.workspaceId === null ? null : requireString(value.workspaceId, "Workspace id"),
  };
}

export function parseSetDiscordAccessInput(value: unknown): SetDiscordAccessInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  const allowedRoles = parseDiscordAllowedRoles(value.allowedRoles);
  if (!allowedRoles) throw new Error("A messaging request is invalid.");
  return { workspaceId: requireString(value.workspaceId, "Workspace id"), allowedRoles };
}

export function parseConnectWhatsAppAgentInput(value: unknown): ConnectWhatsAppAgentInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  const token = parseWhatsAppAgentToken(value.token);
  if (!token) throw new Error(sourceText("error.messaging.whatsappAgentTokenRefused"));
  const replace = value.replaceWorkspaceId;
  if (replace !== undefined && replace !== null && typeof replace !== "string")
    throw new Error("A messaging request is invalid.");
  return {
    token,
    agentId: requireString(value.agentId, "Agent id"),
    replaceWorkspaceId: typeof replace === "string" && replace ? replace : null,
  };
}

export function parseStartWhatsAppLinkInput(value: unknown): StartWhatsAppLinkInput {
  if (!isObject(value) || (value.method !== "qr" && value.method !== "code") || !isBoolean(value.ownNumber))
    throw new Error("A messaging request is invalid.");
  if (value.method === "qr") return { method: "qr", phoneNumber: null, ownNumber: value.ownNumber };
  const phoneNumber = parseWhatsAppPhoneNumber(value.phoneNumber);
  if (!phoneNumber) throw new Error("A messaging request is invalid.");
  return { method: "code", phoneNumber, ownNumber: value.ownNumber };
}

export function parseWhatsAppSenderInput(value: unknown): WhatsAppSenderInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  const sender =
    isObject(value.sender) && value.sender.kind === "contact"
      ? { ...value.sender, id: parseWhatsAppPhoneNumber(value.sender.id) ?? "" }
      : value.sender;
  if (!isWhatsAppSender(sender)) throw new Error("A messaging request is invalid.");
  return {
    workspaceId: requireString(value.workspaceId, "Workspace id"),
    sender: { id: sender.id, kind: sender.kind, name: sender.name.trim() || sender.id },
  };
}

export function parseRemoveWhatsAppSenderInput(value: unknown): RemoveWhatsAppSenderInput {
  if (!isObject(value)) throw new Error("A messaging request is invalid.");
  return {
    workspaceId: requireString(value.workspaceId, "Workspace id"),
    senderId: requireString(value.senderId, "Sender id"),
  };
}

export function parseAnswerWhatsAppRequestInput(value: unknown): AnswerWhatsAppRequestInput {
  if (!isObject(value) || !isBoolean(value.approve)) throw new Error("A messaging request is invalid.");
  const code = parseWhatsAppRequestCode(value.code);
  if (!code) throw new Error("A messaging request is invalid.");
  return { workspaceId: requireString(value.workspaceId, "Workspace id"), code, approve: value.approve };
}

export function parseSetWhatsAppOwnNumberInput(value: unknown): SetWhatsAppOwnNumberInput {
  if (!isObject(value) || !isBoolean(value.ownNumber)) throw new Error("A messaging request is invalid.");
  return { workspaceId: requireString(value.workspaceId, "Workspace id"), ownNumber: value.ownNumber };
}

export function parseSetWhatsAppWorkingMessageInput(value: unknown): SetWhatsAppWorkingMessageInput {
  if (!isObject(value) || !isBoolean(value.workingMessage)) throw new Error("A messaging request is invalid.");
  return { workspaceId: requireString(value.workspaceId, "Workspace id"), workingMessage: value.workingMessage };
}

export function parseSetWhatsAppFailureNoticesInput(value: unknown): SetWhatsAppFailureNoticesInput {
  if (!isObject(value) || !isWhatsAppFailureNoticeUpdate(value.failureNotices))
    throw new Error(sourceText("error.team.requestFailed"));
  const { privateGroups, language } = value.failureNotices;
  return {
    workspaceId: requireString(value.workspaceId, "Workspace id"),
    failureNotices: {
      ...(privateGroups !== undefined ? { privateGroups } : {}),
      ...(language !== undefined ? { language } : {}),
    },
  };
}

export function parseSetWhatsAppStatusReactionsInput(value: unknown): SetWhatsAppStatusReactionsInput {
  if (!isObject(value) || !isBoolean(value.statusReactions)) throw new Error("A messaging request is invalid.");
  return { workspaceId: requireString(value.workspaceId, "Workspace id"), statusReactions: value.statusReactions };
}

export function parseSetWhatsAppGroupEveryMessageInput(value: unknown): SetWhatsAppGroupEveryMessageInput {
  if (!isObject(value) || !isBoolean(value.everyMessage)) throw new Error("A messaging request is invalid.");
  return {
    workspaceId: requireString(value.workspaceId, "Workspace id"),
    groupId: requireString(value.groupId, "Group id"),
    everyMessage: value.everyMessage,
  };
}

export function parseSetWhatsAppSenderReadOnlyInput(value: unknown): SetWhatsAppSenderReadOnlyInput {
  if (!isObject(value) || !isBoolean(value.readOnly)) throw new Error("A messaging request is invalid.");
  return {
    workspaceId: requireString(value.workspaceId, "Workspace id"),
    senderId: requireString(value.senderId, "Sender id"),
    readOnly: value.readOnly,
  };
}
