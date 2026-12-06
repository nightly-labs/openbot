import type { MessagingConnection, WeChatLinkState } from "@openbot/contracts/ipc";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { App } from "../src/App";
import type { WeChatPort } from "../src/features/connectors/wechat-connector";
import { createMockOpenBot, type MockOpenBotControls, type MockOpenBotOptions } from "../src/preview/mock-openbot";
import { OpenBotPlayground } from "../src/preview/OpenBotPlayground";

const IDLE: WeChatLinkState = { status: "idle", qr: null, workspaceId: null, error: null };

function connection(workspaceId: string): MessagingConnection {
  return {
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
}

interface WeChatLifecycleControls {
  confirm: () => void;
  completeSave: () => void;
  saving: () => boolean;
  status: () => WeChatLinkState["status"];
  qr: () => string | null;
  connectionCount: () => number;
  cancelCalls: () => number;
}

declare global {
  interface Window {
    __wechatLinkLifecycle?: WeChatLifecycleControls;
  }
}

class FakeWeChatBackend {
  state: WeChatLinkState = IDLE;
  connections: MessagingConnection[] = [];
  cancelCalls = 0;
  #confirmed = false;
  #commit: Promise<void> | null = null;
  #settle: (() => void) | null = null;
  #qr = 0;

  get saving(): boolean {
    return this.#commit !== null;
  }

  confirm(): void {
    this.#confirmed = true;
  }

  completeSave(outcome: "linked" | "failed"): void {
    if (!this.#commit) throw new Error("No WeChat save is in progress.");
    if (outcome === "linked") {
      const workspaceId = "e2e-wechat-bot";
      this.connections = [connection(workspaceId)];
      this.state = { status: "linked", qr: null, workspaceId, error: null };
    } else {
      this.state = { status: "failed", qr: null, workspaceId: null, error: "unavailable" };
    }
    const settle = this.#settle;
    this.#commit = null;
    this.#settle = null;
    settle?.();
  }

  #beginCommit(): void {
    this.#commit = new Promise<void>((resolve) => {
      this.#settle = resolve;
    });
  }

  readonly port: WeChatPort = {
    getWeChatOverview: async () => ({ connections: [...this.connections] }),
    startWeChatLink: async () => {
      if (this.#commit) {
        await this.#commit;
        return this.state;
      }
      this.state = IDLE;
      this.#qr += 1;
      this.#confirmed = false;
      this.state = { status: "waiting", qr: `qr-${this.#qr}`, workspaceId: null, error: null };
      return this.state;
    },
    getWeChatLinkState: async () => {
      if (this.state.status === "waiting") {
        this.state = { ...this.state, status: "scanned" };
        return this.state;
      }
      if (this.state.status === "scanned" && this.#confirmed && this.#commit === null) this.#beginCommit();
      return this.state;
    },
    cancelWeChatLink: async () => {
      this.cancelCalls += 1;
      if (this.#commit) return;
      this.state = IDLE;
    },
    disconnectWeChatAccount: async () => undefined,
    reconnectWeChatAccount: async () => undefined,
    setWeChatEnabled: async () => undefined,
    addWeChatOrchestrator: async () => ({ agentId: "", sectionId: null }),
  };
}

function WeChatLifecyclePlayground(props: { outcome: "linked" | "failed" }) {
  const backend = new FakeWeChatBackend();
  return (
    <OpenBotPlayground
      dependencies={{
        createMock: (options?: MockOpenBotOptions): MockOpenBotControls => {
          const mock = createMockOpenBot(options);
          Object.assign(mock.api.messaging, backend.port);
          window.__wechatLinkLifecycle = {
            confirm: () => backend.confirm(),
            completeSave: () => backend.completeSave(props.outcome),
            saving: () => backend.saving,
            status: () => backend.state.status,
            qr: () => backend.state.qr,
            connectionCount: () => backend.connections.length,
            cancelCalls: () => backend.cancelCalls,
          };
          return mock;
        },
        renderApp: () => <App />,
      }}
    />
  );
}

const meta = {
  title: "App/WeChatLinkLifecycle",
  component: WeChatLifecyclePlayground,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof WeChatLifecyclePlayground>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Linked: Story = {
  args: { outcome: "linked" },
  render: (args) => <WeChatLifecyclePlayground outcome={args.outcome} />,
};

export const Failed: Story = {
  args: { outcome: "failed" },
  render: (args) => <WeChatLifecyclePlayground outcome={args.outcome} />,
};
