import { sourceText } from "@openbot/i18n/source";

export type HostMemoryLevel = "ok" | "low" | "critical";

export interface HostMemory {
  level(): HostMemoryLevel;
  recentShortage(): boolean;
  turnLimit(): number;
  reserveTurn(): () => void;
  subscribe(listener: () => void): () => void;
  readonly hostedPlan: boolean;
}

export function lowMemoryStopText(memory: HostMemory | null, provider: string): string | null {
  if (!memory?.recentShortage()) return null;
  return memory.hostedPlan
    ? sourceText("error.provider.lowMemoryStoppedHosted", { provider })
    : sourceText("error.provider.lowMemoryStopped", { provider });
}

export interface HostProcessLimit {
  limitHits(): number | null;
  reachedLimit(hitsAtStart: number | null): number | null;
}
