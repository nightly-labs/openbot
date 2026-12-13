import { COMPUTER_USE_MCP_SERVER_ID, type McpServerConfig } from "@openbot/contracts/ipc";
import { codexMcpServerKey } from "../mcp-provider-shapes";

const MCP_STOP_REFRESHES_WITHOUT_ANSWER = 2;
const MCP_STOP_REFRESH_WINDOW_MS = 30 * 60_000;

export interface CodexMcpStopRecoveryOptions {
  servers(agentId: string): readonly McpServerConfig[];
  refresh(agentId: string): void;
  notify(agentId: string, threadId: string, serverName: string): void;
}

interface StopRefresh {
  turnId: string;
  refreshes: number;
  firstAt: number;
}

export class CodexMcpStopRecovery {
  readonly #options: CodexMcpStopRecoveryOptions;
  readonly #refreshed = new Map<string, StopRefresh>();

  constructor(options: CodexMcpStopRecoveryOptions) {
    this.#options = options;
  }

  callEnded(agentId: string, threadId: string, turnId: string, serverKey: string, transportClosed: boolean): void {
    const config = this.#options
      .servers(agentId)
      .find(
        (row) =>
          row.transport === "stdio" && row.id !== COMPUTER_USE_MCP_SERVER_ID && codexMcpServerKey(row) === serverKey,
      );
    if (!config) return;
    const key = `${agentId}\u0000${config.id}`;
    if (!transportClosed) {
      this.#refreshed.delete(key);
      return;
    }
    const now = Date.now();
    const kept = this.#refreshed.get(key);
    const last = kept && now - kept.firstAt < MCP_STOP_REFRESH_WINDOW_MS ? kept : undefined;
    if (last && (last.turnId === turnId || last.refreshes >= MCP_STOP_REFRESHES_WITHOUT_ANSWER)) return;
    this.#refreshed.set(key, { turnId, refreshes: (last?.refreshes ?? 0) + 1, firstAt: last?.firstAt ?? now });
    this.#options.notify(agentId, threadId, config.name);
    this.#options.refresh(agentId);
  }
}
