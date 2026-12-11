import type { MachineMetrics } from "@openbot/contracts/ipc";
import type { RailServerResourcesData } from "@openbot/ui/features/window/RailServerResources";
import { type Accessor, createMemo, createSignal, untrack } from "solid-js";
import { createUsageRefreshPoll } from "../account/usage-refresh-poll";

const CLOSED_REFRESH_MS = 30_000;
const CLOSED_REFRESH_CHECK_MS = 5_000;
const OPEN_REFRESH_MS = 5_000;
const OPEN_REFRESH_CHECK_MS = 1_000;

export interface RailServerResourcesOptions {
  target: Accessor<string | null>;
  title: Accessor<string>;
  read: (serverId: string) => Promise<MachineMetrics | null>;
}

export function createRailServerResources(
  options: RailServerResourcesOptions,
): Accessor<RailServerResourcesData | null> {
  const [reading, setReading] = createSignal<{ serverId: string; metrics: MachineMetrics } | null>(null);
  const [open, setOpen] = createSignal(false);
  let pending: string | null = null;

  function refresh(serverId: string): void {
    if (pending === serverId) return;
    pending = serverId;
    options
      .read(serverId)
      .finally(() => {
        if (pending === serverId) pending = null;
      })
      .then(
        (metrics) => {
          if (untrack(options.target) === serverId) setReading(metrics ? { serverId, metrics } : null);
        },
        () => {
          if (untrack(options.target) === serverId) setReading(null);
        },
      );
  }

  createUsageRefreshPoll({
    target: options.target,
    refresh,
    refreshAtStart: true,
    refreshMs: CLOSED_REFRESH_MS,
    checkMs: CLOSED_REFRESH_CHECK_MS,
  });
  createUsageRefreshPoll({
    target: () => (open() ? options.target() : null),
    refresh,
    refreshAtStart: true,
    refreshMs: OPEN_REFRESH_MS,
    checkMs: OPEN_REFRESH_CHECK_MS,
  });

  const shown = createMemo(() => {
    const current = reading();
    return current && current.serverId === options.target() ? current.metrics : null;
  });
  return () => {
    const metrics = shown();
    return metrics ? { title: options.title(), metrics, onOpenChange: setOpen } : null;
  };
}
