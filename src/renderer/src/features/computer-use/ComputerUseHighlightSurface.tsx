import type { ComputerUseHighlightPlacement } from "@openbot/contracts/ipc";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { ComputerUseAgentCursor } from "./ComputerUseAgentCursor";
import { ComputerUseWindowHighlight } from "./ComputerUseWindowHighlight";
import { computerUsePort } from "./computer-use-port";

function PlacementCursor(props: { placement: ComputerUseHighlightPlacement }) {
  const shown = createMemo<{ x: number; y: number; pressedAt?: number; anchor: { x: number; y: number } } | undefined>(
    (previous) => {
      const { cursor, x, y } = props.placement;
      return cursor ? { ...cursor, anchor: { x, y } } : previous;
    },
  );
  const hidden = () => !props.placement.cursor;
  return (
    <Show when={shown()}>
      <ComputerUseAgentCursor
        x={shown()?.x ?? 0}
        y={shown()?.y ?? 0}
        anchor={shown()?.anchor}
        pressedAt={shown()?.pressedAt}
        covered={props.placement.covered}
        hidden={hidden()}
        name={props.placement.agent?.name}
        color={props.placement.agent?.color}
      />
    </Show>
  );
}

export function ComputerUseHighlightSurface() {
  const [placements, setPlacements] = createSignal<readonly ComputerUseHighlightPlacement[]>([]);
  onSettled(() => computerUsePort().computerUse.onHighlightPlacement(setPlacements));
  const agentColors = createMemo(() => placements().filter((placement) => placement.agent).length > 1);
  const agentOf = (placement: ComputerUseHighlightPlacement) => (agentColors() ? placement.agent : undefined);
  return (
    <div class="computer-use-highlight-surface">
      <For each={placements()} keyed={(placement) => placement.id}>
        {(current) => (
          <div
            class="computer-use-highlight-surface-frame"
            style={{
              left: `${current().x}px`,
              top: `${current().y}px`,
              width: `${current().width}px`,
              height: `${current().height}px`,
            }}
          >
            <ComputerUseWindowHighlight
              windowTitle={current().windowTitle}
              cornerRadius={current().cornerRadius}
              width={current().width}
              height={current().height}
              color={agentOf(current())?.color}
              name={current().cursor ? undefined : agentOf(current())?.name}
              covered={current().covered.map((area) => ({
                ...area,
                x: area.x - current().x,
                y: area.y - current().y,
              }))}
            />
          </div>
        )}
      </For>
      <For each={placements()} keyed={(placement) => placement.id}>
        {(current) => <PlacementCursor placement={current()} />}
      </For>
    </div>
  );
}
