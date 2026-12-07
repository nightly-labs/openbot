import { createSignal } from "solid-js";
import type { SidePanelPane } from "./SidePanel";

export type PaneTabZone = "into" | "above" | "below";

export interface PaneTabBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PaneTabDrop {
  group: number;
  zone: PaneTabZone;
  before: SidePanelPane | null;
  box: PaneTabBox | null;
}

export interface SidePanelPaneDrag {
  group: number;
  areas: () => readonly PaneTabArea[];
  canSplit: (pane: SidePanelPane) => boolean;
  onDrop: (pane: SidePanelPane, drop: PaneTabDrop) => void;
}

export interface PaneTabArea {
  group: number;
  strip: Element;
  bottom: number;
  canSplitAbove: boolean;
}

interface PaneTabCarry {
  pane: SidePanelPane;
  from: number;
  x: number;
  y: number;
  drop: PaneTabDrop | null;
}

const [carried, setCarried] = createSignal<PaneTabCarry | null>(null);

export const carriedPaneTab = carried;
export const setCarriedPaneTab = setCarried;
