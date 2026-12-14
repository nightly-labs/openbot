import { shortcutKey } from "@openbot/contracts/shortcut-key";
import { prefersReducedMotion } from "@openbot/ui/utils";
import { createSignal, onSettled } from "solid-js";
import { useText } from "../../text";
import { type Camera, DOUBLE_CLICK_ZOOM, MAX_SCALE, WHEEL_ZOOM_RATE, ZOOM_STEP, ZoomControls } from "./ZoomControls";

const KEY_STEP = 48;
const FIT_MARGIN = 24;

export function DiagramCanvas(props: { url: string; title: string }) {
  const { t } = useText();
  const [zoom, setZoom] = createSignal(1);
  let viewport: HTMLDivElement | undefined;
  let image: HTMLImageElement | undefined;
  let camera: Camera = { x: 0, y: 0, scale: 1 };
  let natural = { width: 0, height: 0 };

  const view = () => ({ width: viewport?.clientWidth ?? 0, height: viewport?.clientHeight ?? 0 });
  const fitScale = () => {
    const { width, height } = view();
    if (!natural.width || !natural.height) return 1;
    return Math.min((width - FIT_MARGIN * 2) / natural.width, (height - FIT_MARGIN * 2) / natural.height, 1);
  };
  const settled = (from: Camera): Camera => {
    const { width, height } = view();
    const scale = Math.min(Math.max(from.scale, Math.min(fitScale(), 1)), MAX_SCALE);
    const axis = (position: number, size: number, length: number) =>
      size <= length ? (length - size) / 2 : Math.min(Math.max(position, length - size - FIT_MARGIN), FIT_MARGIN);
    return { scale, x: axis(from.x, natural.width * scale, width), y: axis(from.y, natural.height * scale, height) };
  };
  const fitted = () => settled({ x: 0, y: 0, scale: fitScale() });
  const zoomAround = (scale: number, point: { x: number; y: number }): Camera => ({
    scale,
    x: point.x - ((point.x - camera.x) * scale) / camera.scale,
    y: point.y - ((point.y - camera.y) * scale) / camera.scale,
  });
  const centre = () => ({ x: view().width / 2, y: view().height / 2 });
  const move = (next: Camera, animate: boolean) => {
    camera = settled(next);
    setZoom(camera.scale);
    if (!image) return;
    if (animate && !prefersReducedMotion()) image.dataset.settling = "";
    else delete image.dataset.settling;
    image.style.width = `${natural.width * camera.scale}px`;
    image.style.transform = `translate(${camera.x}px, ${camera.y}px)`;
  };
  const zoomBy = (factor: number, point = centre()) => move(zoomAround(camera.scale * factor, point), true);
  const local = (event: MouseEvent) => {
    const rect = viewport?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };

  onSettled(() => {
    const area = viewport;
    const picture = image;
    if (!area || !picture) return;
    let drag: { x: number; y: number; camera: Camera } | undefined;
    let placed = false;
    const place = () => {
      if (placed || !natural.width || !view().width) return;
      placed = true;
      move(fitted(), false);
      picture.dataset.ready = "";
    };
    const onLoad = () => {
      natural = { width: picture.naturalWidth, height: picture.naturalHeight };
      place();
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        move(zoomAround(camera.scale * Math.exp(-event.deltaY * WHEEL_ZOOM_RATE), local(event)), false);
        return;
      }
      const sideways = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
      const down = event.shiftKey && event.deltaX === 0 ? 0 : event.deltaY;
      move({ ...camera, x: camera.x - sideways, y: camera.y - down }, false);
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      area.setPointerCapture(event.pointerId);
      drag = { ...local(event), camera };
      area.dataset.dragging = "";
    };
    const onMove = (event: PointerEvent) => {
      if (!drag) return;
      const point = local(event);
      move({ ...drag.camera, x: drag.camera.x + point.x - drag.x, y: drag.camera.y + point.y - drag.y }, false);
    };
    const onUp = () => {
      drag = undefined;
      delete area.dataset.dragging;
    };
    const onResize = new ResizeObserver(() => {
      if (placed) move(camera, false);
      else place();
    });
    picture.addEventListener("load", onLoad);
    if (picture.complete && picture.naturalWidth) onLoad();
    area.addEventListener("wheel", onWheel, { passive: false });
    area.addEventListener("pointerdown", onDown);
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerup", onUp);
    area.addEventListener("pointercancel", onUp);
    onResize.observe(area);
    return () => {
      picture.removeEventListener("load", onLoad);
      area.removeEventListener("wheel", onWheel);
      area.removeEventListener("pointerdown", onDown);
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerup", onUp);
      area.removeEventListener("pointercancel", onUp);
      onResize.disconnect();
    };
  });

  return (
    <div class="message-preview-canvas">
      <div
        ref={(element) => (viewport = element)}
        class="message-preview-canvas-viewport"
        role="application"
        aria-label={t("chat.preview.canvasLabel", { title: props.title })}
        tabindex="0"
        onDblClick={(event: MouseEvent) => {
          if (camera.scale > fitScale() * 1.05) move(fitted(), true);
          else move(zoomAround(Math.min(fitScale() * DOUBLE_CLICK_ZOOM, MAX_SCALE), local(event)), true);
        }}
        onKeyDown={(event: KeyboardEvent) => {
          const step = {
            ArrowLeft: [KEY_STEP, 0],
            ArrowRight: [-KEY_STEP, 0],
            ArrowUp: [0, KEY_STEP],
            ArrowDown: [0, -KEY_STEP],
          }[event.key];
          if (step) move({ ...camera, x: camera.x + (step[0] ?? 0), y: camera.y + (step[1] ?? 0) }, true);
          else if (shortcutKey(event) === "+" || shortcutKey(event) === "=") zoomBy(ZOOM_STEP);
          else if (shortcutKey(event) === "-") zoomBy(1 / ZOOM_STEP);
          else if (shortcutKey(event) === "0") move(fitted(), true);
          else return;
          event.preventDefault();
        }}
      >
        <img
          ref={(element) => (image = element)}
          class="message-preview-canvas-image"
          src={props.url}
          alt={props.title}
          draggable={false}
        />
      </div>
      <ZoomControls
        class="message-preview-zoom"
        levelClass="message-preview-zoom-level"
        zoom={zoom()}
        onZoomOut={() => zoomBy(1 / ZOOM_STEP)}
        onFit={() => move(fitted(), true)}
        onZoomIn={() => zoomBy(ZOOM_STEP)}
      />
    </div>
  );
}
