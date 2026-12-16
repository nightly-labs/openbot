import type { McpServerConfig } from "@openbot/contracts/ipc";
import { mcpModelTextValues, mcpSecretValues } from "./mcp-redaction";

export class McpHandoffLog {
  readonly #names = new Set<string>();
  readonly #values = new Set<string>();
  readonly #modelTextValues = new Set<string>();

  record(configs: readonly McpServerConfig[]): McpServerConfig[] {
    for (const config of configs) this.#names.add(config.name);
    for (const value of mcpSecretValues(configs)) this.#values.add(value);
    for (const value of mcpModelTextValues(configs)) this.#modelTextValues.add(value);
    return [...configs];
  }

  recordSecret(value: string): void {
    if (value.length < 4) return;
    this.#values.add(value);
    this.#modelTextValues.add(value);
  }

  names(): string[] {
    return [...this.#names];
  }

  values(): string[] {
    return [...this.#values];
  }

  modelTextValues(): string[] {
    return [...this.#modelTextValues];
  }
}
