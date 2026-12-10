import type { ChannelSummary } from "@openbot/contracts/ipc";
import { useEffect, useState } from "react";
import type { ChannelState, MobileChannelStore } from "@/features/channels/model/channel-store";
import type { ShareChannels } from "../model/share-choice";

const NO_CHANNELS: ShareChannels = new Map();

function openChannels(state: ChannelState): readonly ChannelSummary[] {
  return state.supported ? state.channels.filter((channel) => !channel.archived) : [];
}

function channelsKnown(state: ChannelState): boolean {
  return state.listed || state.channels.length > 0;
}

function sameChannels(before: ChannelState | undefined, after: ChannelState): boolean {
  return before?.channels === after.channels && before.listed === after.listed && before.supported === after.supported;
}

export function useShareChannels(channelStore: MobileChannelStore, serverIds: readonly string[]): ShareChannels {
  const [channels, setChannels] = useState<ShareChannels>(NO_CHANNELS);
  const serverKey = serverIds.join("\n");
  useEffect(() => {
    const ids = serverKey ? serverKey.split("\n") : [];
    const sources = new Map<string, ChannelState>();
    const read = () => {
      const states = ids.map((id) => [id, channelStore.get(id)] as const);
      if (states.every(([id, state]) => sameChannels(sources.get(id), state))) return;
      for (const [id, state] of states) sources.set(id, state);
      setChannels(
        new Map(states.filter(([, state]) => channelsKnown(state)).map(([id, state]) => [id, openChannels(state)])),
      );
    };
    read();
    const stops = ids.map((id) => channelStore.subscribe(id, read));
    return () => {
      for (const stop of stops) stop();
    };
  }, [channelStore, serverKey]);
  return channels;
}
