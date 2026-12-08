import type { ChannelSummary } from "@openbot/contracts/ipc";
import { useEffect, useState } from "react";
import type { ChannelState, MobileChannelStore } from "@/features/channels/model/channel-store";
import type { ShareChannels } from "../model/share-choice";

const NO_CHANNELS: ShareChannels = new Map();

function openChannels(state: ChannelState): readonly ChannelSummary[] {
  return state.supported ? state.channels.filter((channel) => !channel.archived) : [];
}

export function useShareChannels(channelStore: MobileChannelStore, serverIds: readonly string[]): ShareChannels {
  const [channels, setChannels] = useState<ShareChannels>(NO_CHANNELS);
  const serverKey = serverIds.join("\n");
  useEffect(() => {
    const ids = serverKey ? serverKey.split("\n") : [];
    const sources = new Map<string, ChannelState["channels"]>();
    const read = () => {
      const states = ids.map((id) => [id, channelStore.get(id)] as const);
      if (states.every(([id, state]) => sources.get(id) === state.channels)) return;
      for (const [id, state] of states) sources.set(id, state.channels);
      setChannels(new Map(states.map(([id, state]) => [id, openChannels(state)])));
    };
    read();
    const stops = ids.map((id) => channelStore.subscribe(id, read));
    return () => {
      for (const stop of stops) stop();
    };
  }, [channelStore, serverKey]);
  return channels;
}
