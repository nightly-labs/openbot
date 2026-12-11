import { sourceText } from "@openbot/i18n/source";

export type HostMemoryLevel = "ok" | "low" | "critical";

export type HostMemoryKind = "hosted" | "server" | "computer";

export interface HostMemory {
  level(): HostMemoryLevel;
  recentShortage(): boolean;
  turnLimit(): number | null;
  reserveTurn(): () => void;
  subscribe(listener: () => void): () => void;
  readonly host: HostMemoryKind;
}

export function lowMemoryStopText(memory: HostMemory | null, provider: string): string | null {
  if (!memory?.recentShortage()) return null;
  if (memory.host === "hosted") return sourceText("error.provider.lowMemoryStoppedHosted", { provider });
  if (memory.host === "computer") return sourceText("error.provider.lowMemoryStoppedComputer", { provider });
  return sourceText("error.provider.lowMemoryStopped", { provider });
}

export function lowMemoryWaitText(memory: HostMemory | null): string {
  if (memory?.host === "hosted") return sourceText("error.agent.lowMemory");
  if (memory?.host === "computer") return sourceText("error.agent.lowMemoryComputer");
  return sourceText("error.agent.lowMemoryServer");
}
