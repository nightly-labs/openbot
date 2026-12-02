import type { MessagingConnection, WeChatLinkState } from "@openbot/contracts/ipc";
import {
  WeChatIntegrationPanel,
  type WeChatIntegrationPanelProps,
} from "@openbot/ui/features/settings/WeChatIntegrationPanel";
import { cleanup as cleanupDom, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { createRoot } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { createWeChatConnector, type WeChatPort } from "./wechat-connector";

vi.mock("../../analytics", () => ({ desktopAnalytics: { track: vi.fn() } }));
vi.mock("../../action-toast", () => ({ actionToast: { error: vi.fn() } }));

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

class MockWeChatBackend {
  state: WeChatLinkState = IDLE;
  connections: MessagingConnection[] = [];
  qrSeq = 0;
  startCalls = 0;
  cancelCalls = 0;
  overviewCalls = 0;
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
    this.settle();
  }

  finishCommitFailure(): void {
    this.state = FAILED;
    this.settle();
  }

  private settle(): void {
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
      this.state = IDLE;
      this.qrSeq += 1;
      this.state = WAITING(`qr-${this.qrSeq}`);
      return this.state;
    },
    getWeChatLinkState: async () => this.state,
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

function panelProps(connector: ReturnType<typeof createWeChatConnector>): WeChatIntegrationPanelProps {
  const detail = connector.detail;
  if (detail.id !== "wechat") throw new Error("expected a WeChat connector");
  return detail.props;
}

let dispose: (() => void) | undefined;

function mount() {
  const backend = new MockWeChatBackend();
  let connector: ReturnType<typeof createWeChatConnector> | undefined;
  const rootDispose = createRoot((d) => {
    connector = createWeChatConnector(() => backend.port, { agents: () => [] });
    return d;
  });
  dispose = rootDispose;
  if (!connector) throw new Error("WeChat connector was not created");
  const props = panelProps(connector);
  render(() => (
    <WeChatIntegrationPanel
      agents={[]}
      connections={props.connections}
      busy={props.busy}
      link={props.link}
      onStartLink={props.onStartLink}
      onEndLink={props.onEndLink}
      onDisconnectAccount={props.onDisconnectAccount}
      onDisconnectAll={props.onDisconnectAll}
      onReconnect={props.onReconnect}
      onSetEnabled={props.onSetEnabled}
      onAddOrchestrator={props.onAddOrchestrator}
      {...(props.loadError !== undefined ? { loadError: props.loadError } : {})}
      {...(props.onRetry !== undefined ? { onRetry: props.onRetry } : {})}
    />
  ));
  return { backend, connector, props };
}

async function openDialog() {
  const [button] = screen.getAllByRole("button", { name: "Connect WeChat" });
  if (!button) throw new Error("Connect WeChat button not found");
  fireEvent.click(button);
  return await screen.findByRole("dialog");
}

async function closeDialog(dialog: HTMLElement) {
  const [button] = within(dialog).getAllByRole("button", { name: "Close" });
  if (!button) throw new Error("Close button not found");
  fireEvent.click(button);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

afterEach(() => {
  cleanupDom();
  dispose?.();
  dispose = undefined;
  vi.clearAllMocks();
});

it("normal close before scanning cancels the link and closes the dialog", async () => {
  const { backend } = mount();

  const dialog = await openDialog();
  await within(dialog).findByText("Waiting for WeChat confirmation…");

  await closeDialog(dialog);
  expect(backend.cancelCalls).toBe(1);
  expect(backend.state.status).toBe("idle");
  expect(screen.queryByText("Could not link WeChat")).toBeNull();
});

it("close during save and reopen before the save settles shows success and the new account", async () => {
  const { backend } = mount();

  const dialog = await openDialog();
  backend.state = SCANNED("qr-1");
  await within(dialog).findByText("QR code scanned. Confirm on your phone…");

  backend.beginCommit();
  await closeDialog(dialog);

  // Reopen while the credential save is still in flight.
  const reopened = await openDialog();
  backend.finishCommitSuccess("bot-success");

  await screen.findByText("bot-success");
  expect(backend.overviewCalls).toBeGreaterThanOrEqual(1);
  expect(screen.queryByText("Could not link WeChat")).toBeNull();
  expect(within(reopened).queryByText("Waiting for WeChat confirmation…")).toBeNull();
});

it("close during save and reopen before the save settles shows the failure", async () => {
  const { backend } = mount();

  const dialog = await openDialog();
  backend.state = SCANNED("qr-1");
  await within(dialog).findByText("QR code scanned. Confirm on your phone…");

  backend.beginCommit();
  await closeDialog(dialog);

  await openDialog();
  backend.finishCommitFailure();

  await screen.findByText("Could not link WeChat");
  expect(screen.getByText("OpenBot could not reach WeChat iLink. Check your connection and try again.")).toBeTruthy();
  expect(screen.queryByText("bot-success")).toBeNull();
});

it("close during save, save finishes while closed, reopen: shows success instead of a new QR", async () => {
  const { backend } = mount();

  const dialog = await openDialog();
  backend.state = SCANNED("qr-1");
  await within(dialog).findByText("QR code scanned. Confirm on your phone…");

  backend.beginCommit();
  await closeDialog(dialog);

  // The save completes while the dialog is closed.
  backend.finishCommitSuccess("bot-success");
  await waitFor(() => expect(backend.state.status).toBe("linked"));
  expect(screen.queryByText("bot-success")).toBeNull();

  const reopened = await openDialog();
  await screen.findByText("bot-success");
  expect(backend.state.status).toBe("linked");
  expect(within(reopened).queryByText("Waiting for WeChat confirmation…")).toBeNull();
  expect(screen.queryByText("Could not link WeChat")).toBeNull();
});

it("close during save, reopen after the save finished: shows the failure instead of a new QR", async () => {
  const { backend } = mount();

  const dialog = await openDialog();
  backend.state = SCANNED("qr-1");
  await within(dialog).findByText("QR code scanned. Confirm on your phone…");

  backend.beginCommit();
  await closeDialog(dialog);
  backend.finishCommitFailure();
  await waitFor(() => expect(backend.state.status).toBe("failed"));

  const reopened = await openDialog();
  await screen.findByText("Could not link WeChat");
  expect(
    within(reopened).getByText("OpenBot could not reach WeChat iLink. Check your connection and try again."),
  ).toBeTruthy();
  expect(within(reopened).queryByText("Waiting for WeChat confirmation…")).toBeNull();
});

it("after a resumed result closes, reopening starts a new QR", async () => {
  const { backend } = mount();

  const dialog = await openDialog();
  backend.state = SCANNED("qr-1");
  await within(dialog).findByText("QR code scanned. Confirm on your phone…");

  backend.beginCommit();
  await closeDialog(dialog);
  backend.finishCommitSuccess("bot-success");
  await waitFor(() => expect(backend.state.status).toBe("linked"));

  const resumed = await openDialog();
  await screen.findByText("bot-success");
  expect(within(resumed).queryByText("Waiting for WeChat confirmation…")).toBeNull();

  await closeDialog(resumed);
  const reopened = await openDialog();
  await within(reopened).findByText("Waiting for WeChat confirmation…");
  expect(backend.state.status).toBe("waiting");
  expect(backend.startCalls).toBe(2);
});
