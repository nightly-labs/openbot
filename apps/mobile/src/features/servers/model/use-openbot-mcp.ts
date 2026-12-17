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

export type ServerLinkState = "off" | "linked" | "waiting";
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
  const asleep = (server: MobileServer) => !showsOnline(server);
  const linkable = (server: MobileServer) =>
    asleep(server) || (reachableIds.includes(server.id) && Boolean(peerState(server.id)?.hostId));
  const stateOf = (peerId: string): ServerLinkState => {
    const forward = own.state ? (own.state.links ?? []).some((link) => link.hostId === peerId) : null;
    const remote = peerState(peerId);
    const backward = remote?.hostId ? (remote.links ?? []).some((link) => link.hostId === serverId) : null;
    if (forward && backward) return "linked";
    if ((forward && backward === null) || (backward && forward === null)) return "waiting";
    return "off";
  };
  async function change(peer: MobileServer, on: boolean) {
    const sides: { server: MobileServer | undefined; peerHostId: string; peerName: string }[] = [
      { server: self, peerHostId: peer.id, peerName: peer.name },
      { server: peer, peerHostId: serverId, peerName: self?.name ?? serverId },
    ];
    const results: LinkSideResult[] = [];
    for (const side of sides) {
      if (!side.server || asleep(side.server) || !reachableIds.concat(serverId).includes(side.server.id)) {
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
    change,
    linkedPeers: peers.filter((peer) => stateOf(peer.id) !== "off"),
    loading: own.snapshot.isPending || peerStates.some((query) => query.isPending),
  };
}
