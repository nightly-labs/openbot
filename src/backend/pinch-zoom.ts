import type { WebContents } from "electron";

const MAX_PINCH_ZOOM = 5;

const pinchContents = new WeakSet<WebContents>();
const blockedContents = new WeakSet<WebContents>();

function applyLimits(contents: WebContents): void {
  if (contents.isDestroyed()) return;
  const max = blockedContents.has(contents) ? 1 : MAX_PINCH_ZOOM;
  void contents.setVisualZoomLevelLimits(1, max).catch(() => undefined);
}

export function allowPinchZoom(contents: WebContents): void {
  pinchContents.add(contents);
  applyLimits(contents);
  contents.on("did-finish-load", () => applyLimits(contents));
}

export function blockPinchZoom(contents: WebContents, blocked: boolean): void {
  if (blockedContents.has(contents) === blocked) return;
  if (blocked) blockedContents.add(contents);
  else blockedContents.delete(contents);
  applyLimits(contents);
}

export function resetPinchZoom(contents: WebContents): void {
  if (!pinchContents.has(contents) || contents.isDestroyed()) return;
  void contents.setVisualZoomLevelLimits(1, 1).then(
    () => applyLimits(contents),
    () => undefined,
  );
}
