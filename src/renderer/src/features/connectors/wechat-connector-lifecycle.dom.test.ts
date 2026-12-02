import type { MessagingConnection, WeChatLinkState } from "@openbot/contracts/ipc";
import type { WeChatIntegrationPanelProps } from "@openbot/ui/features/settings/WeChatIntegrationPanel";
import { createRoot } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWeChatConnector, type WeChatPort } from "./wechat-connector";

vi.mock("../../analytics", () => ({
  desktopAnalytics: { track: vi.fn() },
}));
vi.mock("../../action-toast", () => ({
  actionToast: { error: vi.fn() },
}));

const IDLE: WeChatLinkState = { status: "idle", qr: null, workspaceId: null, error: null };
const WAITING = (qr: string): WeChatLinkState => ({ status: "waiting", qr, workspaceId: null, error: null });
const SCANNED = (qr: string): WeChatLinkState => ({ status: "scanned", qr, workspaceId: null, error: null });
const LINKED = (workspaceId: string): WeChatLinkState => ({ status: "linked", qr: null, workspaceId, error: null });
const FAILED: WeChatLinkState = { status: "failed", qr: null, workspaceId: null, error: "unavailable" };

function connection(workspaceId: string): MessagingConnection {
  const value: MessagingConnection = {
    workspaceId,
    platform: "wechat",
    enabled: true,
    state: "connected",
    workspaceName: workspaceId,
    botUserId: workspaceId,
    missingScopes: [],
    retryAt: null,
    credentials: "saved",
    orchestratorAgentId: null,
  };
  return value;
}

/**
 * Mirrors WeChatConnect: cancel during #commit is a no-op; startLink during
 * #commit awaits the save and returns the saved state; after the save has
 * settled, startLink cancels the old link and fetches a new QR.
 */
class MockWeChatBackend {
  state: WeChatLinkState = IDLE;
  connections: MessagingConnection[] = [];
  qrSeq = 0;
  startCalls = 0;
  cancelCalls = 0;
  pollCalls = 0;
  overviewCalls = 0;
  failStateReads = false;
  private commit: Promise<void> | null = null;
  private resolveCommit: (() => void) | null = null;

  beginCommit(): void {
    this.commit = new Promise<void>((resolve) => {
      this.resolveCommit = resolve;
    });
  }

  finishCommitSuccess(workspaceId: string): void {
    this.connections.push(connection(workspaceId));
    this.state = LINKED(workspaceId);
    this.settleCommit();
  }

  finishCommitFailure(): void {
    this.state = FAILED;
    this.settleCommit();
  }

  private settleCommit(): void {
    this.commit = null;
    this.resolveCommit?.();
    this.resolveCommit = null;
  }

  readonly port: WeChatPort = {
    getWeChatOverview: async () => {
      this.overviewCalls += 1;
      return { connections: [...this.connections] };
    },
    startWeChatLink: async () => {
      this.startCalls += 1;
      if (this.commit) {
        await this.commit;
        return this.state;
      }
      // cancelLink()
      this.state = IDLE;
      this.qrSeq += 1;
      this.state = WAITING(`qr-${this.qrSeq}`);
      return this.state;
    },
    getWeChatLinkState: async () => {
      this.pollCalls += 1;
      if (this.failStateReads) throw new Error("state read failed");
      return this.state;
    },
    cancelWeChatLink: async () => {
      this.cancelCalls += 1;
      if (this.commit) return;
      this.state = IDLE;
    },
    disconnectWeChatAccount: async () => undefined,
    reconnectWeChatAccount: async () => undefined,
    setWeChatEnabled: async () => undefined,
    addWeChatOrchestrator: async () => ({ agentId: "", sectionId: null }),
  };
}

const flush = async (ticks = 8) => {
  for (let i = 0; i < ticks; i += 1) await Promise.resolve();
};

let dispose: () => void;

function panelProps(connector: ReturnType<typeof createWeChatConnector>): WeChatIntegrationPanelProps {
  const detail = connector.detail;
  if (detail.id !== "wechat") throw new Error("expected a WeChat connector");
  return detail.props;
}

function setup() {
  const backend = new MockWeChatBackend();
  const connector = createRoot((rootDispose) => {
    dispose = rootDispose;
    return createWeChatConnector(() => backend.port, { agents: () => [] });
  });
  return {
    backend,
    connector,
    props: panelProps(connector),
  };
}

async function scan(backend: MockWeChatBackend, props: WeChatIntegrationPanelProps) {
  props.onStartLink();
  await flush();
  backend.state = SCANNED("qr-1");
  await vi.advanceTimersByTimeAsync(1_000);
  await flush();
  expect(props.link.status).toBe("scanned");
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  dispose?.();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("WeChat link dialog lifecycle", () => {
  it("cancels a waiting link normally: clears the dialog, stops polling, ignores late state", async () => {
    const { backend, props } = setup();

    props.onStartLink();
    await flush();
    expect(backend.startCalls).toBe(1);
    expect(props.link.status).toBe("waiting");

    props.onEndLink();
    await flush();
    expect(props.link.status).toBe("idle");
    expect(backend.cancelCalls).toBe(1);
    expect(backend.state.status).toBe("idle");

    const pollsBefore = backend.pollCalls;
    await vi.advanceTimersByTimeAsync(5_000);
    await flush();
    expect(backend.pollCalls).toBe(pollsBefore);

    // A late server-side transition must not reopen the closed dialog state.
    backend.state = LINKED("bot-late");
    await flush();
    expect(props.link.status).toBe("idle");
  });

  it("normal close before scanning: reopening starts a new QR instead of resuming a late result", async () => {
    const { backend, props } = setup();

    props.onStartLink();
    await flush();
    props.onEndLink();
    await flush();
    expect(props.link.status).toBe("idle");

    // Nothing was scanned, so a link that finishes later is not this attempt's result.
    backend.state = LINKED("bot-late");
    props.onStartLink();
    await flush();
    expect(props.link.status).toBe("waiting");
    expect(props.link.qr).toBe("qr-2");
    expect(backend.startCalls).toBe(2);
  });

  it("close during save, reopen before the save settles: shows the success and reloads the list", async () => {
    const { backend, props } = setup();

    await scan(backend, props);
    backend.beginCommit();
    props.onEndLink();
    await flush();
    expect(props.link.status).toBe("idle");
    expect(backend.cancelCalls).toBe(1);
    expect(backend.state.status).toBe("scanned");

    // Reopen while the save is still in flight.
    props.onStartLink();
    await flush();
    expect(props.link.status).toBe("idle");
    expect(backend.startCalls).toBe(2);

    backend.finishCommitSuccess("bot-success");
    await flush();
    expect(props.link.status).toBe("linked");
    expect(props.link.workspaceId).toBe("bot-success");
    expect(backend.overviewCalls).toBe(1);
    expect(props.connections.map((entry) => entry.workspaceId)).toEqual(["bot-success"]);
  });

  it("close during save, reopen before the save settles: shows the failure", async () => {
    const { backend, props } = setup();

    await scan(backend, props);
    backend.beginCommit();
    props.onEndLink();
    props.onStartLink();
    await flush();

    backend.finishCommitFailure();
    await flush();
    expect(props.link.status).toBe("failed");
    expect(props.link.error).toBe("unavailable");
    expect(backend.overviewCalls).toBe(0);
  });

  it("close during save, reopen after the save finished: shows the success instead of a new QR", async () => {
    const { backend, props } = setup();

    await scan(backend, props);
    backend.beginCommit();
    props.onEndLink();
    await flush();
    expect(props.link.status).toBe("idle");

    // The credential save finishes while the dialog is closed.
    backend.finishCommitSuccess("bot-success");
    await flush();
    expect(backend.state.status).toBe("linked");
    expect(props.link.status).toBe("idle");
    expect(backend.overviewCalls).toBe(0);

    // Reopen after the save settled: show the saved result, do not start a new QR.
    props.onStartLink();
    await flush();
    expect(props.link.status).toBe("linked");
    expect(props.link.workspaceId).toBe("bot-success");
    expect(backend.startCalls).toBe(1);
    expect(backend.overviewCalls).toBe(1);
    expect(props.connections.map((entry) => entry.workspaceId)).toEqual(["bot-success"]);
  });

  it("close during save, reopen after a failed save: shows the failure instead of a new QR", async () => {
    const { backend, props } = setup();

    await scan(backend, props);
    backend.beginCommit();
    props.onEndLink();
    await flush();
    backend.finishCommitFailure();
    await flush();
    expect(backend.state.status).toBe("failed");
    expect(props.link.status).toBe("idle");

    props.onStartLink();
    await flush();
    expect(props.link.status).toBe("failed");
    expect(props.link.error).toBe("unavailable");
    expect(backend.startCalls).toBe(1);
    expect(backend.overviewCalls).toBe(0);
  });

  it("after resuming a saved result: the next open starts a fresh attempt", async () => {
    const { backend, props } = setup();

    await scan(backend, props);
    backend.beginCommit();
    props.onEndLink();
    backend.finishCommitSuccess("bot-success");
    await flush();

    props.onStartLink();
    await flush();
    expect(props.link.status).toBe("linked");

    // Close the resumed result, then open again: a new QR is expected.
    props.onEndLink();
    props.onStartLink();
    await flush();
    expect(props.link.status).toBe("waiting");
    expect(props.link.qr).toBe("qr-2");
    expect(backend.startCalls).toBe(2);
  });

  it("close during save, state read fails after the save settled: falls back to a new QR", async () => {
    const { backend, props } = setup();

    await scan(backend, props);
    backend.beginCommit();
    props.onEndLink();
    backend.finishCommitSuccess("bot-success");
    await flush();
    backend.failStateReads = true;

    props.onStartLink();
    await flush();
    expect(props.link.status).toBe("waiting");
    expect(props.link.qr).toBe("qr-2");
    expect(backend.startCalls).toBe(2);
  });
});
