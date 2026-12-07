const WHEEL_IDLE_MS = 180;
const AXIS_LOCK_PX = 10;
const PAGE_DISTANCE_PX = 55;
const DISMISS_DISTANCE_PX = 135;
const WHEEL_NOTCH_PX = 50;

export function fittedImageWheel(
  step: (offset: number) => void,
  close: () => void,
  pull: (distance: number) => void,
  drag: (distance: number) => void,
) {
  let x = 0;
  let y = 0;
  let axis: "horizontal" | "vertical" | undefined;
  let consumed = false;
  let samples = 0;
  let started = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const reset = () => {
    clearTimeout(timer);
    x = 0;
    y = 0;
    samples = 0;
    axis = undefined;
    consumed = false;
    pull(0);
    drag(0);
  };

  const wheel = (event: WheelEvent) => {
    if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (axis === "horizontal" && Math.abs(x) >= PAGE_DISTANCE_PX && samples >= 2) step(Math.sign(x));
      reset();
    }, WHEEL_IDLE_MS);
    if (consumed) return;
    if (samples === 0) {
      if (Math.max(Math.abs(event.deltaX), Math.abs(event.deltaY)) >= WHEEL_NOTCH_PX) {
        consumed = true;
        return;
      }
      started = event.timeStamp;
    }
    samples++;
    x += event.deltaX;
    y -= event.deltaY;
    if (!axis && Math.max(Math.abs(x), Math.abs(y)) >= AXIS_LOCK_PX)
      axis = Math.abs(x) > Math.abs(y) ? "horizontal" : "vertical";
    if (samples < 2) return;
    if (axis === "horizontal") drag(-x);
    if (axis !== "vertical") return;
    const fastPull = samples >= 3 && y >= 72 && y > (event.timeStamp - started) * 1.2;
    if (y >= DISMISS_DISTANCE_PX || fastPull) {
      consumed = true;
      clearTimeout(timer);
      close();
    } else pull(Math.max(0, y));
  };

  return { wheel, reset };
}
