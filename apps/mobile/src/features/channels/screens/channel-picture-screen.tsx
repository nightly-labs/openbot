import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useMemo, useRef, useState } from "react";
import { ChannelPictureEditor } from "@/features/channels/components/channel-picture-editor";
import { useChannels } from "@/features/channels/components/use-channels";
import {
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { UnavailableView } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

export function ChannelPictureScreen() {
  const { t } = useText();
  const params = useLocalSearchParams<{ serverId?: string; channelId?: string }>();
  const workspace = useMobileWorkspaceReader();
  const [serverId] = useState(params.serverId ?? workspace().activeServer.id);
  const channelId = params.channelId ?? "";
  const state = useChannels(serverId);
  const current = state.channels.find((channel) => channel.id === channelId);
  const last = useRef(current);
  if (current) last.current = current;
  const channel = current ?? last.current;
  const online = useMobileWorkspaceSelector((current) =>
    current.servers.some((server) => server.id === serverId && server.state === "online"),
  );
  const agents = useMobileWorkspaceSelector((current) => current.agents);
  const agentsById = useMemo(
    () => new Map(agents.filter((agent) => agent.serverId === serverId).map((agent) => [agent.id, agent])),
    [agents, serverId],
  );
  return (
    <SheetScrollView className="bg-sheet" contentContainerClassName="gap-5 px-5 pt-5 pb-safe-offset-5">
      {channel ? (
        <ChannelPictureEditor
          channel={channel}
          serverId={serverId}
          agents={agentsById}
          store={state.store}
          disabled={!state.supported || !state.canSetPicture || !online || !current || channel.archived}
        />
      ) : (
        <Typography.Paragraph>
          {t(state.loading ? "mobile.channel.form.loading" : "mobile.channel.form.gone")}
        </Typography.Paragraph>
      )}
      {!channel ? null : !online ? (
        <UnavailableView cause="offline" />
      ) : !state.supported || !state.canSetPicture ? (
        <UnavailableView cause="update" />
      ) : !current ? (
        <Typography.Paragraph className="text-text-secondary">{t("mobile.channel.form.gone")}</Typography.Paragraph>
      ) : null}
    </SheetScrollView>
  );
}
