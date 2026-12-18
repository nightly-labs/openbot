import { onCleanup } from "solid-js";

const MOST_COLUMNS = 4;
const LEAST_TILE_WIDTH = 220;
const TILE_WIDTH = "--library-tile-width";
const TILE_X = "--library-tile-x";
const TILE_Y = "--library-tile-y";

interface TileSpot {
  x: number;
  y: number;
}

function pixels(value: string): number {
  return Number.parseFloat(value) || 0;
}

function columnCount(width: number, gap: number): number {
  return Math.min(MOST_COLUMNS, Math.max(1, Math.floor((width + gap) / (LEAST_TILE_WIDTH + gap))));
}

function setPixels(element: HTMLElement, name: string, value: number | null): void {
  const next = value === null ? "" : `${value}px`;
  if (element.style.getPropertyValue(name) !== next) element.style.setProperty(name, next);
}

function tilesOf(grid: HTMLElement): HTMLElement[] {
  return [...grid.children].filter((child) => child instanceof HTMLElement);
}

function measuredHeight(entry: ResizeObserverEntry): number {
  return entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height;
}

function shortestColumn(tops: number[]): number {
  let shortest = 0;
  for (let column = 1; column < tops.length; column++) {
    if ((tops[column] ?? 0) < (tops[shortest] ?? 0)) shortest = column;
  }
  return shortest;
}

export function createLibraryMosaic() {
  let grid: HTMLElement | undefined;
  let placed = false;
  const heights = new WeakMap<Element, number>();
  const spots = new WeakMap<HTMLElement, TileSpot>();

  const heightOf = (tile: HTMLElement): number => {
    const known = heights.get(tile);
    if (known !== undefined) return known;
    const height = tile.getBoundingClientRect().height;
    heights.set(tile, height);
    return height;
  };

  const moveTile = (tile: HTMLElement, x: number, y: number): void => {
    const spot = spots.get(tile);
    if (spot?.x === x && spot.y === y) return;
    tile.style.setProperty(TILE_X, `${x}px`);
    tile.style.setProperty(TILE_Y, `${y}px`);
    spots.set(tile, { x, y });
  };

  const place = (element: HTMLElement): void => {
    if (element.dataset.layout !== "mosaic") {
      setPixels(element, "height", null);
      return;
    }
    const style = getComputedStyle(element);
    const columnGap = pixels(style.columnGap);
    const rowGap = pixels(style.rowGap);
    const width = element.clientWidth;
    const columns = columnCount(width, columnGap);
    const tileWidth = (width - (columns - 1) * columnGap) / columns;
    setPixels(element, TILE_WIDTH, tileWidth);
    const tops = Array.from({ length: columns }, () => 0);
    for (const tile of tilesOf(element)) {
      const column = shortestColumn(tops);
      const top = tops[column] ?? 0;
      moveTile(tile, column * (tileWidth + columnGap), top);
      tops[column] = top + heightOf(tile) + rowGap;
    }
    setPixels(element, "height", Math.max(0, Math.max(...tops) - rowGap));
  };

  const placeGrid = () => {
    if (!grid) return;
    place(grid);
    placed = true;
  };
  const sized =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver((entries) => {
          for (const entry of entries) {
            if (entry.target !== grid) heights.set(entry.target, measuredHeight(entry));
          }
          placeGrid();
        });
  const changed =
    typeof MutationObserver === "undefined"
      ? undefined
      : new MutationObserver((records) => {
          let moved = false;
          for (const record of records) {
            if (record.type === "attributes") moved = true;
            for (const node of record.removedNodes) {
              if (!(node instanceof HTMLElement)) continue;
              sized?.unobserve(node);
              moved = true;
            }
            for (const node of record.addedNodes) if (node instanceof HTMLElement) sized?.observe(node);
          }
          if (sized === undefined || (placed && moved)) placeGrid();
        });
  onCleanup(() => {
    sized?.disconnect();
    changed?.disconnect();
  });
  return {
    attach(element: HTMLElement): void {
      if (grid === element) return;
      sized?.disconnect();
      changed?.disconnect();
      grid = element;
      placed = false;
      sized?.observe(element);
      for (const tile of tilesOf(element)) sized?.observe(tile);
      changed?.observe(element, { childList: true, attributes: true, attributeFilter: ["data-layout"] });
    },
  };
}
