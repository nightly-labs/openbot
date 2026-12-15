import type { ComputerUseCoveredArea } from "@openbot/contracts/ipc";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";

export interface ComputerUseWindowHighlightProps {
  windowTitle: string;
  cornerRadius?: number;
  covered?: readonly ComputerUseCoveredArea[];
  width?: number;
  height?: number;
  color?: string | undefined;
  name?: string | undefined;
}

export function ComputerUseWindowHighlight(props: ComputerUseWindowHighlightProps) {
  const { t } = useText();
  return (
    <div
      class="computer-use-window-highlight"
      data-agent-color={props.color ? "" : undefined}
      style={{
        "--computer-use-window-radius": `${props.cornerRadius ?? 12}px`,
        "--computer-use-agent-color": props.color,
        "clip-path": clipPath(props),
      }}
      role="status"
      aria-label={t("computerUse.highlight.working", { title: props.windowTitle })}
    >
      <Show when={props.color && props.name}>
        {(name) => (
          <span class="computer-use-agent-name computer-use-agent-window-name" aria-hidden="true">
            {name()}
          </span>
        )}
      </Show>
    </div>
  );
}

function clipPath(props: ComputerUseWindowHighlightProps): string | undefined {
  const covered = props.covered ?? [];
  if (covered.length === 0 || !props.width || !props.height) return undefined;
  const holes = covered.map((area) => rectangle(area.x, area.y, area.width, area.height));
  return `path(evenodd, "${[rectangle(0, 0, props.width, props.height), ...holes].join(" ")}")`;
}

function rectangle(x: number, y: number, width: number, height: number): string {
  return `M${x} ${y}H${x + width}V${y + height}H${x}Z`;
}
