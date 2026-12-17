import {
  CHANNEL_ASSIGNMENT_LIMIT,
  CHANNEL_ASSIGNMENT_LIMIT_MAX,
  CHANNEL_PARALLEL_LIMIT,
  CHANNEL_PARALLEL_LIMIT_MAX,
  type HostAdminDesktopApi,
  type HostChannelAssignmentLimits,
  parseHostChannelAssignmentLimitsInput,
} from "@openbot/contracts/ipc";

export interface MockChannelAssignmentLimitChannel {
  id: string;
  name: string;
  archived: boolean;
}

export function createMockHostChannelAssignmentLimits(
  listChannels: () => Promise<readonly MockChannelAssignmentLimitChannel[]>,
): Pick<HostAdminDesktopApi, "getChannelAssignmentLimits" | "setChannelAssignmentLimits"> {
  const overrides = new Map<string, { running: number | null; perRequest: number | null }>();
  const snapshot = async (): Promise<HostChannelAssignmentLimits> => ({
    defaultRunning: CHANNEL_PARALLEL_LIMIT,
    defaultPerRequest: CHANNEL_ASSIGNMENT_LIMIT,
    maxRunning: CHANNEL_PARALLEL_LIMIT_MAX,
    maxPerRequest: CHANNEL_ASSIGNMENT_LIMIT_MAX,
    channels: (await listChannels()).map((channel) => {
      const override = overrides.get(channel.id);
      return {
        id: channel.id,
        name: channel.name,
        archived: channel.archived,
        running: override?.running ?? null,
        perRequest: override?.perRequest ?? null,
      };
    }),
  });
  return {
    getChannelAssignmentLimits: async () => snapshot(),
    setChannelAssignmentLimits: async (input) => {
      const parsed = parseHostChannelAssignmentLimitsInput(input);
      if (parsed.running === null && parsed.perRequest === null) overrides.delete(parsed.channelId);
      else overrides.set(parsed.channelId, { running: parsed.running, perRequest: parsed.perRequest });
      return snapshot();
    },
  };
}
