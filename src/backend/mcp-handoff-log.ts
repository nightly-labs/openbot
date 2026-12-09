import type { McpServerConfig } from "@openbot/contracts/ipc";
import { mcpReplyValues, mcpSecretValues } from "./mcp-redaction";

export class McpHandoffLog {
  readonly #names = new Set<string>();
  readonly #values = new Set<string>();
  readonly #replyValues = new Set<string>();

  record(configs: readonly McpServerConfig[]): McpServerConfig[] {
    for (const config of configs) this.#names.add(config.name);
    for (const value of mcpSecretValues(configs)) this.#values.add(value);
    for (const value of mcpReplyValues(configs)) this.#replyValues.add(value);
    return [...configs];
  }

  recordSecret(value: string): void {
    if (value.length < 4) return;
    this.#values.add(value);
    this.#replyValues.add(value);
  }

  names(): string[] {
    return [...this.#names];
  }

  values(): string[] {
    return [...this.#values];
  }

  replyValues(): string[] {
    return [...this.#replyValues];
  }
}
