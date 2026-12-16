import { canAdministerServer, type ServerSummary } from "@openbot/contracts/ipc";
import { Alert, AlertContent, AlertDescription } from "@openbot/ui";
import { type ServerLinkNode, type ServerLinkState, ServerLinks } from "@openbot/ui/features/servers/ServerLinks";
import { useText } from "@openbot/ui/text";
import { createMemo, createStore, onSettled, Show, untrack } from "solid-js";
import type { OpenBotMcpCalls } from "./OpenBotMcpPanel";

export type LinkServer = Pick<ServerSummary, "id" | "name" | "logoUrl" | "appearance" | "state" | "kind" | "role">;

type HostLinks = { hostId: string; links: string[] };

function pairKey(first: string, second: string) {
  return [first, second].sort().join("|");
}

function managedServer(server: LinkServer) {
  return server.kind === "local" || canAdministerServer(server.role);
}

export function OpenBotMcpLinks(props: {
  serverId: string;
  hostId: string;
  links: string[];
  servers: readonly LinkServer[];
  calls: OpenBotMcpCalls;
}) {
  const { t } = useText();
  const [view, setView] = createStore<{
    hosts: Record<string, HostLinks | "asleep" | "none">;
    own: string[];
    pending: Record<string, true>;
    busy: boolean;
    error: string;
  }>({ hosts: {}, own: untrack(() => [...props.links]), pending: {}, busy: false, error: "" });

  const current = () => props.servers.find((server) => server.id === props.serverId);
  const others = () => props.servers.filter((server) => server.id !== props.serverId && managedServer(server));
  const asleep = (server: LinkServer) => server.state === "offline";
  const hostOf = (serverId: string): string | null => {
    if (serverId === props.serverId) return props.hostId;
    const known = view.hosts[serverId];
    if (known === undefined || known === "none") return null;
    if (known !== "asleep") return known.hostId;
    const server = props.servers.find((item) => item.id === serverId);
    return server?.kind === "remote" ? server.id : null;
  };
  const linksOf = (serverId: string): string[] | null => {
    if (serverId === props.serverId) return view.own;
    const known = view.hosts[serverId];
    return known && known !== "asleep" && known !== "none" ? known.links : null;
  };

  const read = (serverId: string) =>
    props.calls.manageOpenBotMcp({ action: "list" }, serverId).then(
      (state): HostLinks | "none" =>
        state.hostId ? { hostId: state.hostId, links: (state.links ?? []).map((link) => link.hostId) } : "none",
      (): "none" => "none",
    );

  async function refresh(servers: readonly LinkServer[]) {
    const results = await Promise.all(
      servers.map(async (server) => [server.id, asleep(server) ? "asleep" : await read(server.id)] as const),
    );
    setView((state) => {
      for (const [id, value] of results) state.hosts[id] = value;
    });
  }

  onSettled(() => {
    void refresh(others());
  });

  const nodes = createMemo((): ServerLinkNode[] => {
    const self = current();
    const list: ServerLinkNode[] = [];
    if (self)
      list.push({ id: self.id, name: self.name, logoUrl: self.logoUrl, appearance: self.appearance, asleep: false });
    for (const server of others()) {
      if (!hostOf(server.id)) continue;
      list.push({
        id: server.id,
        name: server.name,
        logoUrl: server.logoUrl,
        appearance: server.appearance,
        asleep: asleep(server),
      });
    }
    return list;
  });

  const state = (first: string, second: string): ServerLinkState => {
    if (view.pending[pairKey(first, second)]) return "linking";
    const firstHost = hostOf(first);
    const secondHost = hostOf(second);
    if (!firstHost || !secondHost) return "off";
    const firstLinks = linksOf(first);
    const secondLinks = linksOf(second);
    const forward = firstLinks?.includes(secondHost) ?? null;
    const backward = secondLinks?.includes(firstHost) ?? null;
    if (forward && backward) return "linked";
    if ((forward && backward === null) || (backward && forward === null)) return "waiting";
    return "off";
  };

  const serverById = (id: string) => props.servers.find((server) => server.id === id);

  async function change(first: string, second: string, on: boolean) {
    const a = serverById(first);
    const b = serverById(second);
    const aHost = hostOf(first);
    const bHost = hostOf(second);
    if (!a || !b || !aHost || !bHost) return;
    const key = pairKey(first, second);
    setView((draft) => {
      draft.pending[key] = true;
      draft.error = "";
    });
    const failed: string[] = [];
    for (const [side, peerHost, peer] of [
      [a, bHost, b],
      [b, aHost, a],
    ] as const) {
      if (asleep(side)) continue;
      const input = on
        ? ({ action: "link", peerHostId: peerHost, peerName: peer.name } as const)
        : ({ action: "unlink", peerHostId: peerHost } as const);
      await props.calls.manageOpenBotMcp(input, side.id).catch(() => failed.push(side.name));
    }
    await refresh([a, b].filter((server) => server.id !== props.serverId));
    if (first === props.serverId || second === props.serverId) {
      const own = await read(props.serverId);
      if (own !== "none")
        setView((draft) => {
          draft.own = own.links;
        });
    }
    setView((draft) => {
      delete draft.pending[key];
      if (failed[0]) draft.error = t("server.links.failed", { name: failed[0] });
    });
  }

  async function run(work: () => Promise<void>) {
    if (view.busy) return;
    setView((draft) => {
      draft.busy = true;
    });
    try {
      await work();
    } finally {
      setView((draft) => {
        draft.busy = false;
      });
    }
  }

  return (
    <Show when={nodes().length >= 2}>
      <Show when={view.error}>
        <Alert role="alert" tone="danger">
          <AlertContent>
            <AlertDescription>{view.error}</AlertDescription>
          </AlertContent>
        </Alert>
      </Show>
      <ServerLinks
        servers={nodes()}
        state={state}
        busy={view.busy}
        onToggle={(first, second, on) => void run(() => change(first, second, on))}
        onLinkAll={(on) =>
          void run(async () => {
            for (const node of nodes().slice(1)) {
              const linked = state(props.serverId, node.id) !== "off";
              if (linked !== on) await change(props.serverId, node.id, on);
            }
          })
        }
      />
    </Show>
  );
}
