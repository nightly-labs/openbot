import { useEffect, useMemo, useRef, useState } from "react";
import { useCSSVariable } from "uniwind";
import { useAppLock } from "@/features/app-lock/model/app-lock";
import { appLockEnabled } from "@/features/app-lock/model/app-lock-storage";
import type { MobileChannelStore } from "@/features/channels/model/channel-store";
import type { MobileAgent, MobileServer } from "@/features/workspace/model/workspace-types";
import { useText } from "@/shared/lib/text";
import { useShareChannels } from "./components/use-share-channels";
import { useLastShareTarget } from "./model/last-share-target";
import {
  forgetShareTargets,
  lockShareExtension,
  readShareExtensionTargets,
  type ShareExtensionAgent,
  type ShareExtensionChannel,
  type ShareExtensionDirectory,
  setShareExtensionSession,
  shareAvatarName,
  shareConversationId,
  writeShareExtensionDirectory,
} from "./model/share-extension";

interface ShareExtensionSyncProps {
  apiUrl: string;
  userId: string;
  sessionToken: string;
  servers: readonly MobileServer[];
  serversReady: boolean;
  agents: readonly MobileAgent[];
  channelStore: MobileChannelStore;
}

export function ShareExtensionSync({
  apiUrl,
  userId,
  sessionToken,
  servers,
  serversReady,
  agents,
  channelStore,
}: ShareExtensionSyncProps): null {
  const { t } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const locked = useAppLock((state) => state.status !== "ready" || appLockEnabled(state.config));
  const [saved] = useState(() => readShareExtensionTargets(apiUrl, userId) ?? { agents: [], channels: [] });
  const offered = useRef(new Set(saved.agents.map((agent) => shareConversationId(agent.serverId, agent.id))));
  const lastTarget = useLastShareTarget(apiUrl, userId);
  const channels = useShareChannels(
    channelStore,
    servers.map((server) => server.id),
  );

  useEffect(() => {
    setShareExtensionSession({ apiUrl, userId, sessionToken });
  }, [apiUrl, userId, sessionToken]);

  const text = useMemo(
    () => ({
      "mobile.app.route.share": t("mobile.app.route.share"),
      "mobile.share.content": t("mobile.share.content"),
      "mobile.share.lastUsed": t("mobile.share.lastUsed"),
      "mobile.share.noAgents": t("mobile.share.noAgents"),
      "mobile.share.extension.send": t("mobile.share.extension.send"),
      "mobile.share.extension.footer": t("mobile.share.extension.footer"),
      "mobile.share.extension.message": t("mobile.share.extension.message"),
      "mobile.share.extension.sending": t("mobile.share.extension.sending", { name: "{name}" }),
      "mobile.share.extension.sent": t("mobile.share.extension.sent", { name: "{name}" }),
      "mobile.share.extension.failed": t("mobile.share.extension.failed"),
      "mobile.share.extension.unconfirmed": t("mobile.share.extension.unconfirmed"),
      "mobile.share.extension.openApp": t("mobile.share.extension.openApp"),
      "common.cancel": t("common.cancel"),
      "common.done": t("common.done"),
    }),
    [t],
  );

  const directory = useMemo((): ShareExtensionDirectory | null => {
    if (!serversReady) return null;
    const reachable = servers.filter((server) => server.publicKey);
    const offeredAgents: ShareExtensionAgent[] = [];
    const offeredChannels: ShareExtensionChannel[] = [];
    for (const server of reachable) {
      const loaded = agents.filter((agent) => agent.serverId === server.id);
      const current =
        server.state === "online" || loaded.length > 0
          ? loaded.map((agent) => ({
              serverId: agent.serverId,
              id: agent.id,
              name: agent.name,
              avatar: shareAvatarName(agent),
            }))
          : saved.agents.filter((agent) => agent.serverId === server.id);
      offeredAgents.push(...current);
      const loadedChannels = channels.get(server.id);
      offeredChannels.push(
        ...(loadedChannels
          ? loadedChannels.map((channel) => ({ serverId: server.id, id: channel.id, name: channel.name }))
          : saved.channels.filter((channel) => channel.serverId === server.id)),
      );
    }
    return {
      version: 1,
      apiUrl,
      userId,
      locked,
      servers: reachable.map((server) => ({
        id: server.id,
        name: server.name,
        publicKey: server.publicKey,
        hosted: server.hosted === true,
      })),
      agents: offeredAgents,
      channels: offeredChannels,
      lastTarget: lastTarget && "agentId" in lastTarget ? lastTarget : null,
      text,
      accent,
    };
  }, [serversReady, servers, agents, channels, saved, apiUrl, userId, locked, lastTarget, text, accent]);

  useEffect(() => {
    if (!directory) {
      if (locked) lockShareExtension();
      return;
    }
    writeShareExtensionDirectory(directory, agents);
    const next = new Set(directory.agents.map((agent) => shareConversationId(agent.serverId, agent.id)));
    forgetShareTargets([...offered.current].filter((id) => !next.has(id)));
    offered.current = next;
  }, [directory, agents, locked]);

  return null;
}
