import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { RemoteTeamHost } from "../packages/team-client/src/remote-directory";
import { createRemoteTeamPeer, type RemoteTeamPeerActions } from "../packages/team-client/src/remote-peer";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "web-hidden-host-peers-e2e");
const WEB_HOST_CONNECTIONS = join(ROOT, "src/renderer/src/features/web-client/web-host-connections.ts");

type AcquireHostLock = (accountId: string, hostId: string, options?: { wait?: AbortSignal }) => Promise<() => void>;

interface WebHostConnectionsModule {
  createWebHostConnections(options: {
    accountId: string;
    channel: BroadcastChannel;
    actions: Pick<RemoteTeamPeerActions, "getBootstrap" | "endSession">;
    createPeer: typeof createRemoteTeamPeer;
    acquireHostLock: AcquireHostLock;
    pinHostKey(host: RemoteTeamHost): void;
    onState(hostId: string, state: string): void;
    onSessionRevoked(): void;
  }): {
    select(hostId: string): Promise<void>;
    setHosts(hosts: readonly RemoteTeamHost[]): void;
    dispose(): Promise<void>;
  };
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function settled<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function host(hostId: string, hidden = false): RemoteTeamHost {
  return {
    hostId,
    name: hostId,
    logoKey: null,
    devicePublicKey: `key-${hostId}`,
    membershipId: `membership-${hostId}`,
    role: "member",
    ...(hidden ? { hidden: true as const } : {}),
  };
}

const STEP_LIMIT_MS = 10_000;

async function within(promise: Promise<void>): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<boolean>((done) => {
    timer = setTimeout(() => done(false), STEP_LIMIT_MS);
  });
  const reached = await Promise.race([promise.then(() => true), limit]);
  clearTimeout(timer);
  return reached;
}

function count(values: readonly string[], value: string): number {
  return values.filter((entry) => entry === value).length;
}

async function run() {
  const { createWebHostConnections }: WebHostConnectionsModule = await import(pathToFileURL(WEB_HOST_CONNECTIONS).href);
  const lockRequests: string[] = [];
  const tickets: string[] = [];
  const released = new Map<string, ReturnType<typeof settled<void>>>();
  const ticketAsked = new Map<string, ReturnType<typeof settled<void>>>();
  const waiter = (map: Map<string, ReturnType<typeof settled<void>>>, hostId: string) => {
    const existing = map.get(hostId) ?? settled<void>();
    map.set(hostId, existing);
    return existing;
  };
  const acquireHostLock: AcquireHostLock = async (_accountId, hostId) => {
    lockRequests.push(hostId);
    return () => waiter(released, hostId).resolve();
  };
  const channel = new BroadcastChannel(`web-hidden-host-peers-${crypto.randomUUID()}`);
  const connections = createWebHostConnections({
    accountId: "account-e2e",
    channel,
    actions: {
      async getBootstrap(hostId) {
        tickets.push(hostId);
        waiter(ticketAsked, hostId).resolve();
        throw Object.assign(new Error("The host is offline."), { reference: "signal/host_unavailable" });
      },
      async endSession() {},
    },
    createPeer: createRemoteTeamPeer,
    acquireHostLock,
    pinHostKey() {},
    onState() {},
    onSessionRevoked() {},
  });

  await connections.select("selected");
  connections.setHosts([host("selected"), host("shown"), host("hidden", true)]);
  check("a shown host that is not selected gets a background peer", count(lockRequests, "shown") === 1, {
    lockRequests: [...lockRequests],
  });
  check("a hidden host gets no background peer", count(lockRequests, "hidden") === 0, {
    lockRequests: [...lockRequests],
  });
  check("the shown host asks for a session ticket", await within(waiter(ticketAsked, "shown").promise));
  check("the hidden host asks for no session ticket", count(tickets, "hidden") === 0, { tickets: [...tickets] });

  connections.setHosts([host("selected"), host("shown", true), host("hidden", true)]);
  check("hiding a host stops its background peer", await within(waiter(released, "shown").promise));

  connections.setHosts([host("selected"), host("shown", true), host("hidden")]);
  check("showing a host again starts its background peer", count(lockRequests, "hidden") === 1, {
    lockRequests: [...lockRequests],
  });
  check("the shown-again host connects", await within(waiter(ticketAsked, "hidden").promise), {
    tickets: [...tickets],
  });

  await connections.dispose();
  channel.close();

  const passed = checks.every((entry) => entry.passed);
  await mkdir(OUT, { recursive: true });
  const report = join(OUT, "report.json");
  await writeFile(
    report,
    `${JSON.stringify({ status: passed ? "passed" : "failed", checks, lockRequests, tickets }, null, 2)}\n`,
  );
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  process.stdout.write(`${report}\n`);
  process.exit(passed ? 0 : 1);
}

await run();
