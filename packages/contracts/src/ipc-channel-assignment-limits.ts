import { isBoundedString, isIdentifier } from "./ipc-bounded-values";
import { isChannelAssignmentLimit, isChannelParallelLimit } from "./ipc-chat-channels";
import { isDynamicRecord } from "./runtime-values";

export const CHANNEL_ASSIGNMENT_LIMITS_CHANNEL_LIMIT = 100_000;

export interface ChannelAssignmentLimits {
  running: number;
  perRequest: number;
}

export interface ChannelAssignmentLimitChannel {
  id: string;
  name: string;
  archived: boolean;
  running: number | null;
  perRequest: number | null;
}

export interface HostChannelAssignmentLimits {
  defaultRunning: number;
  defaultPerRequest: number;
  maxRunning: number;
  maxPerRequest: number;
  channels: ChannelAssignmentLimitChannel[];
}

export interface HostChannelAssignmentLimitsInput {
  channelId: string;
  running: number | null;
  perRequest: number | null;
}

function nullableLimit<Limit>(value: unknown, valid: (value: unknown) => value is Limit): Limit | null {
  if (value !== null && !valid(value)) throw new Error("Invalid channel assignment limit.");
  return value;
}

function decodedChannel(value: unknown): ChannelAssignmentLimitChannel {
  if (
    !isDynamicRecord(value) ||
    !isIdentifier(value.id) ||
    !isBoundedString(value.name, 200) ||
    typeof value.archived !== "boolean"
  )
    throw new Error("Invalid channel assignment limit channel.");
  return {
    id: value.id,
    name: value.name,
    archived: value.archived,
    running: nullableLimit(value.running, isChannelParallelLimit),
    perRequest: nullableLimit(value.perRequest, isChannelAssignmentLimit),
  };
}

export function decodeHostChannelAssignmentLimits(value: unknown): HostChannelAssignmentLimits {
  if (
    !isDynamicRecord(value) ||
    !isChannelParallelLimit(value.defaultRunning) ||
    !isChannelAssignmentLimit(value.defaultPerRequest) ||
    !isChannelParallelLimit(value.maxRunning) ||
    !isChannelAssignmentLimit(value.maxPerRequest) ||
    !Array.isArray(value.channels) ||
    value.channels.length > CHANNEL_ASSIGNMENT_LIMITS_CHANNEL_LIMIT
  )
    throw new Error("Invalid channel assignment limits.");
  return {
    defaultRunning: value.defaultRunning,
    defaultPerRequest: value.defaultPerRequest,
    maxRunning: value.maxRunning,
    maxPerRequest: value.maxPerRequest,
    channels: value.channels.map(decodedChannel),
  };
}

export function parseHostChannelAssignmentLimitsInput(value: unknown): HostChannelAssignmentLimitsInput {
  if (!isDynamicRecord(value) || !isIdentifier(value.channelId)) throw new Error("Invalid channel assignment limits.");
  return {
    channelId: value.channelId,
    running: nullableLimit(value.running, isChannelParallelLimit),
    perRequest: nullableLimit(value.perRequest, isChannelAssignmentLimit),
  };
}
