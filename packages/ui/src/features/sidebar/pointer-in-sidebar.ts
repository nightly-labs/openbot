import type { Accessor } from "solid-js";
import { createRecentInput } from "../../recent-input";

export function createPointerInSidebar(card: () => HTMLElement | undefined): Accessor<boolean> {
  return createRecentInput({
    area: () => {
      const element = card();
      return element?.closest(".sidebar") ?? element;
    },
    events: ["pointerover", "pointermove"],
    inUseAtStart: false,
    inputOutsideAreaStops: true,
  });
}
