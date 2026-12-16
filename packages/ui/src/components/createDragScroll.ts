const REFERENCE_FRAME_MS = 1_000 / 60;
const MAX_FRAME_MS = 50;

export function createDragScrollStep() {
  let lastTime: number | undefined;
  let fraction = 0;
  return (pixelsPerFrame: number, time: number) => {
    const elapsed = lastTime === undefined ? REFERENCE_FRAME_MS : time - lastTime;
    lastTime = pixelsPerFrame === 0 ? undefined : time;
    const resumed = elapsed > MAX_FRAME_MS;
    if (!pixelsPerFrame || resumed) fraction = 0;
    const distance = pixelsPerFrame * (resumed ? 1 : elapsed / REFERENCE_FRAME_MS) + fraction;
    const step = Math.round(distance);
    fraction = distance - step;
    return step;
  };
}

export function createVerticalDragScroll(
  getList: () => HTMLElement | undefined,
  afterScroll: (clientY: number) => void,
) {
  const step = createDragScrollStep();
  let frame: number | undefined;
  let speed = 0;
  let pointerY = 0;

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    speed = 0;
  }

  function scroll(time: number) {
    frame = undefined;
    const list = getList();
    if (!list || !speed) return;
    const pixels = step(speed, time);
    if (pixels) {
      const before = list.scrollTop;
      list.scrollTop += pixels;
      if (list.scrollTop === before) return;
      afterScroll(pointerY);
    }
    frame = requestAnimationFrame(scroll);
  }

  function update(clientY: number) {
    const bounds = getList()?.getBoundingClientRect();
    if (!bounds?.height) return stop();
    pointerY = clientY;
    const edge = Math.min(36, bounds.height / 3);
    const top = clientY - bounds.top;
    const bottom = bounds.bottom - clientY;
    const distance = Math.min(top, bottom);
    if (distance >= edge) return stop();
    const amount = Math.min(8, Math.max(2, Math.ceil((1 - distance / edge) * 8)));
    speed = top < bottom ? -amount : amount;
    if (frame === undefined) frame = requestAnimationFrame(scroll);
  }

  return { update, stop };
}
