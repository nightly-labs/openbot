import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type RemoteEventLiveTransport, RemoteEventStream } from "./remote-server-event-stream";
import type { RemoteServerDirectory, StoredRemoteServerView } from "./remote-server-store";
import { RemoteWorkflowError } from "./remote-service-effects";

const SERVER_ID = "server-1";

function createWebRtcServer(): StoredRemoteServerView {
  return {
    id: SERVER_ID,
    name: "Test server",
    apiUrl: `webrtc://${SERVER_ID}`,
    fingerprint: "fp",
    publicKey: "pk",
    username: "user",
    encryptedToken: "enc",
    remoteDesktopAvailable: false,
    logoVersion: null,
    appearance: null,
    role: "owner",
    memberLimit: 3,
    licenseRaisesMemberLimit: false,
    hosted: false,
    transport: "webrtc-v2",
  };
}

function createDirectory(server: StoredRemoteServerView): RemoteServerDirectory {
  return {
    activeServerId: server.id,
    servers: [server],
    find: (id) => (id === server.id ? server : null),
    has: (id) => id === server.id,
    require: (id) => {
      if (id !== server.id) throw new Error("Missing server.");
      return server;
    },
    token: () => "token",
  };
}

function createHarness(overrides?: { retry?: ReturnType<typeof vi.fn<RemoteEventLiveTransport["retry"]>> }) {
  const server = createWebRtcServer();
  const connect = vi.fn<RemoteEventLiveTransport["connect"]>(() => Effect.void);
  const retry = overrides?.retry ?? vi.fn<RemoteEventLiveTransport["retry"]>(() => Effect.void);
  const isConnected = vi.fn<RemoteEventLiveTransport["isConnected"]>(() => true);
  const isWaitingForHost = vi.fn<RemoteEventLiveTransport["isWaitingForHost"]>(() => false);
  const requestRuntimeSnapshot = vi.fn<RemoteEventLiveTransport["requestRuntimeSnapshot"]>(() => Effect.void);
  const onTransportReady = vi.fn();
  const transport: RemoteEventLiveTransport = {
    connect,
    retry,
    isConnected,
    isWaitingForHost,
    requestRuntimeSnapshot,
  };
  const stream = new RemoteEventStream({
    appVersion: "0.81.1",
    servers: createDirectory(server),
    client: {
      ensureCompatibility: () => Effect.die("unused"),
      requestProtocol: () => ({}),
    },
    connections: {
      markConnected: vi.fn(),
      setState: vi.fn(),
      setCompatibility: vi.fn(),
      compatibilityFor: () => null,
      reportError: vi.fn(),
      reportUnreachable: vi.fn(),
    },
    agents: {
      refreshAgentState: () => Effect.void,
      forward: () => Effect.void,
    },
    transport,
    onServerIdentity: vi.fn(),
    onPresence: vi.fn(),
    onDirectMessage: vi.fn(),
    onDirectTyping: vi.fn(),
    onHostRestart: vi.fn(),
    onHostAppearance: vi.fn(),
    onRemoteChatContent: vi.fn(),
    onMachineAlert: vi.fn(),
    onLiveVoice: vi.fn(),
    onOffline: vi.fn(),
    onChanged: vi.fn(),
    onEventsOpen: vi.fn(),
    onEventsClosed: vi.fn(),
    onSync: vi.fn(),
    onTransportReady,
  });
  return { stream, connect, retry, isConnected, isWaitingForHost, onTransportReady };
}

describe("RemoteEventStream WebRTC recovery", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("probes a live WebRTC connection and restores ready state instead of short-circuiting on connect()", async () => {
    const { stream, connect, retry, onTransportReady } = createHarness();
    await Effect.runPromise(stream.start());
    await Effect.runPromise(stream.ensure(SERVER_ID));
    expect(retry).toHaveBeenCalledWith(SERVER_ID);
    expect(connect).not.toHaveBeenCalled();
    expect(onTransportReady).toHaveBeenCalledWith(SERVER_ID);
    await Effect.runPromise(stream.stop());
  });

  it("cancels reconnect backoff and probes the live connection when retryNow is forced on signalReady", async () => {
    vi.useFakeTimers();
    const { stream, retry, onTransportReady } = createHarness();
    await Effect.runPromise(stream.start());
    stream.markHostOffline(SERVER_ID);
    stream.scheduleReconnect(SERVER_ID);
    retry.mockClear();
    onTransportReady.mockClear();
    await Effect.runPromise(stream.retryNow(SERVER_ID, true));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(retry).toHaveBeenCalledWith(SERVER_ID);
    expect(onTransportReady).toHaveBeenCalledWith(SERVER_ID);
    await Effect.runPromise(stream.stop());
  });

  it("does not report ready when probing a broken WebRTC connection fails", async () => {
    const { stream, retry, onTransportReady } = createHarness({
      retry: vi.fn(() => Effect.fail(new RemoteWorkflowError({ cause: new Error("timeout") }))),
    });
    await Effect.runPromise(stream.start());
    await Effect.runPromise(stream.ensure(SERVER_ID));
    expect(retry).toHaveBeenCalledWith(SERVER_ID);
    expect(onTransportReady).not.toHaveBeenCalled();
    await Effect.runPromise(stream.stop());
  });
});
