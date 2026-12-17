import { canAdministerServer } from "@openbot/contracts/ipc";
import type { McpManagementInput, McpManagementState } from "@openbot/contracts/openbot-mcp";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { MobileServer } from "@/features/workspace/model/workspace-types";

export type ServerLinkState = "off" | "linked" | "waiting" | "partial";
export type LinkSideResult = "done" | "waiting" | "failed";

function withoutOneTimeValues(state: McpManagementState): McpManagementState {
  const { connection: _connection, config: _config, invite: _invite, ...kept } = state;
  return kept;
}

const sameIds = (previous: readonly string[], next: readonly string[]) =>
  previous.length === next.length && previous.every((id, index) => id === next[index]);

export function useOpenBotMcp(serverId: string) {
  const { manageOpenBotMcp } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const scope = useQueryScope();
  const snapshot = useQuery({
    queryKey: queryKeys.openbotMcp(scope, serverId),
    queryFn: async () => withoutOneTimeValues(await manageOpenBotMcp({ action: "list" }, serverId)),
    retry: false,
  });
  async function manage(input: McpManagementInput, target = serverId): Promise<McpManagementState> {
    const updated = await manageOpenBotMcp(input, target);
    const key = queryKeys.openbotMcp(scope, target);
    await queryClient.cancelQueries({ queryKey: key, exact: true });
    queryClient.setQueryData(key, withoutOneTimeValues(updated));
    return updated;
  }
  return { snapshot, state: snapshot.data, manage };
}

export function useServerLinks(serverId: string) {
  const scope = useQueryScope();
  const { manageOpenBotMcp } = useMobileWorkspaceActions();
  const own = useOpenBotMcp(serverId);
  const servers = useMobileWorkspaceSelector((workspace) => workspace.servers);
  const self = servers.find((server) => server.id === serverId);
  const peers = servers.filter(
    (server) => server.id !== serverId && !server.hidden && canAdministerServer(server.role),
  );
  const reachableIds = useMobileWorkspaceSelector(
    (workspace) =>
      workspace.servers
        .filter((server) => server.id !== serverId && workspace.canManageOpenBotMcp(server.id))
        .map((server) => server.id),
    sameIds,
  );
  const peerStates = useQueries({
    queries: reachableIds.map((id) => ({
      queryKey: queryKeys.openbotMcp(scope, id),
      queryFn: async () => withoutOneTimeValues(await manageOpenBotMcp({ action: "list" }, id)),
      retry: false,
    })),
  });
  const peerState = (peerId: string) => {
    const index = reachableIds.indexOf(peerId);
    return index < 0 ? undefined : peerStates[index]?.data;
  };
  const asleep = (server: MobileServer) => server.state === "offline";
  const hostIdOf = (server: MobileServer) =>
    (server.id === serverId ? own.state?.hostId : peerState(server.id)?.hostId) ?? server.id;
  const linkable = (server: MobileServer) =>
    asleep(server) || (reachableIds.includes(server.id) && Boolean(peerState(server.id)?.hostId));
  const selfLinksTo = (peer: MobileServer) => (own.state?.links ?? []).some((link) => link.hostId === hostIdOf(peer));
  const stateOf = (peer: MobileServer): ServerLinkState => {
    const forward = own.state ? selfLinksTo(peer) : null;
    const remote = peerState(peer.id);
    const selfHostId = own.state?.hostId ?? serverId;
    const backward = remote?.hostId ? (remote.links ?? []).some((link) => link.hostId === selfHostId) : null;
    if (forward && backward) return "linked";
    if ((forward && backward === null) || (backward && forward === null)) return "waiting";
    if (forward || backward) return "partial";
    return "off";
  };
  const missingSide = (peer: MobileServer): MobileServer | undefined => (selfLinksTo(peer) ? peer : self);
  async function change(peer: MobileServer, on: boolean) {
    const sides: { server: MobileServer | undefined; peerHostId: string; peerName: string }[] = [
      { server: self, peerHostId: hostIdOf(peer), peerName: peer.name },
      { server: peer, peerHostId: self ? hostIdOf(self) : serverId, peerName: self?.name ?? serverId },
    ];
    const results: LinkSideResult[] = [];
    for (const side of sides) {
      if (results[0] === "failed") {
        results.push("failed");
        continue;
      }
      if (!side.server || !showsOnline(side.server) || !reachableIds.concat(serverId).includes(side.server.id)) {
        results.push("waiting");
        continue;
      }
      const input: McpManagementInput = on
        ? { action: "link", peerHostId: side.peerHostId, peerName: side.peerName }
        : { action: "unlink", peerHostId: side.peerHostId };
      results.push(
        await own.manage(input, side.server.id).then(
          (): LinkSideResult => "done",
          (): LinkSideResult => "failed",
        ),
      );
    }
    return { self: results[0] ?? "failed", peer: results[1] ?? "failed" };
  }
  return {
    self,
    own,
    peers,
    linkable,
    asleep,
    stateOf,
    missingSide,
    change,
    linkedPeers: peers.filter((peer) => stateOf(peer) !== "off"),
    loading: own.snapshot.isPending || peerStates.some((query) => query.isPending),
  };
}
