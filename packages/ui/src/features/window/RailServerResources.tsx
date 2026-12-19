import { type MachineMetric, type MachineMetrics, machineMetricPercent } from "@openbot/contracts/ipc";
import { buttonVariants, Gauge, Popover, SwitchField } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, onCleanup, Show } from "solid-js";
import { MachineMetricDetail } from "../usage/UsageMachineMeter";

export interface RailServerResourcesData {
  title: string;
  metrics: MachineMetrics;
  onOpenChange: (open: boolean) => void;
}

type ResourceTone = "normal" | "warning" | "danger";

const RAIL_METRICS = ["memory", "cpu"] as const satisfies readonly MachineMetric[];
const POPOVER_METRICS = [...RAIL_METRICS, "disk"] as const satisfies readonly MachineMetric[];
const WARNING_PERCENT = 75;
const DANGER_PERCENT = 90;
const RING = { size: 34, stroke: 2.25, spacing: 4.5 };
const OUTER_RADIUS = (RING.size - RING.stroke) / 2;
const RING_TONES = { normal: undefined, warning: "warning", danger: "critical" } as const satisfies Record<
  ResourceTone,
  string | undefined
>;

function resourceTone(percent: number | null): ResourceTone {
  if (percent === null || percent < WARNING_PERCENT) return "normal";
  return percent >= DANGER_PERCENT ? "danger" : "warning";
}

export function RailServerResources(props: {
  resources: RailServerResourcesData;
  always: boolean;
  onAlwaysChange: ((always: boolean) => void) | undefined;
}) {
  const [open, setOpen] = createSignal(false);
  const percent = (metric: MachineMetric) => machineMetricPercent(props.resources.metrics, metric);
  const known = () => RAIL_METRICS.some((metric) => percent(metric) !== null);
  const high = () => RAIL_METRICS.some((metric) => resourceTone(percent(metric)) === "danger");
  let openedWith: ((open: boolean) => void) | undefined;
  const changeOpen = (next: boolean) => {
    openedWith = props.resources.onOpenChange;
    setOpen(next);
    openedWith(next);
  };
  const closeRemoved = () => {
    if (!open()) return;
    setOpen(false);
    openedWith?.(false);
  };
  return (
    <Show when={known() && (props.always || high() || open())}>
      <RailServerResourcesGauge
        resources={props.resources}
        always={props.always}
        onAlwaysChange={props.onAlwaysChange}
        onOpenChange={changeOpen}
        onRemoved={closeRemoved}
      />
    </Show>
  );
}

function RailServerResourcesGauge(props: {
  resources: RailServerResourcesData;
  always: boolean;
  onAlwaysChange: ((always: boolean) => void) | undefined;
  onOpenChange: (open: boolean) => void;
  onRemoved: () => void;
}) {
  const { t, format } = useText();
  const percent = (metric: MachineMetric) => machineMetricPercent(props.resources.metrics, metric);
  const percentText = (metric: MachineMetric) => {
    const value = percent(metric);
    return value === null ? t("files.machine.unknown") : format.percent(value / 100);
  };
  onCleanup(() => props.onRemoved());
  return (
    <Popover.Root placement="right-end" gutter={8} onOpenChange={props.onOpenChange}>
      <Popover.Trigger
        class={`${buttonVariants({ variant: "ghost" })} window-rail-button window-rail-usage window-rail-server`}
        aria-label={t("usage.machine.label", { cpu: percentText("cpu"), memory: percentText("memory") })}
      >
        <svg class="window-rail-usage-ring" viewBox={`0 0 ${RING.size} ${RING.size}`} fill="none" aria-hidden="true">
          <For each={RAIL_METRICS}>
            {(metric, index) => (
              <g>
                <circle
                  class="window-rail-usage-track"
                  cx={RING.size / 2}
                  cy={RING.size / 2}
                  r={OUTER_RADIUS - index() * RING.spacing}
                  stroke-width={RING.stroke}
                />
                <circle
                  class="window-rail-usage-arc"
                  data-usage-tone={RING_TONES[resourceTone(percent(metric))]}
                  cx={RING.size / 2}
                  cy={RING.size / 2}
                  r={OUTER_RADIUS - index() * RING.spacing}
                  stroke-width={RING.stroke}
                  stroke-linecap="round"
                  pathLength={100}
                  stroke-dasharray={`${percent(metric) ?? 0} 100`}
                />
              </g>
            )}
          </For>
        </svg>
        <Gauge class="window-rail-server-icon" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content class="ui-popover-menu-surface context-meter-popover usage-machine-popover">
          <header class="context-meter-header">
            <Popover.Title class="context-meter-title">{props.resources.title}</Popover.Title>
          </header>
          <For each={POPOVER_METRICS}>
            {(metric) => (
              <div class="usage-machine-detail" data-tone={resourceTone(percent(metric))}>
                <MachineMetricDetail metrics={props.resources.metrics} metric={metric} />
              </div>
            )}
          </For>
          <Show when={props.onAlwaysChange}>
            {(onAlwaysChange) => (
              <SwitchField
                class="rail-server-always"
                size="sm"
                checked={props.always}
                onChange={(checked) => onAlwaysChange()(checked)}
                label={t("app.rail.serverResourcesPin")}
              />
            )}
          </Show>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
