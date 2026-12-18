import { Button, Check, Hand, Send, Textarea, Trash2, Undo2 } from "@openbot/ui";
import { createEffect, createMemo, createSignal, For, onSettled, Show } from "solid-js";

import { useText } from "../../text";
import {
  annotationRectBetween,
  buildImageAnnotationReport,
  clampNumber,
  type ImageAnnotation,
  type ImageAnnotationPoint,
  type ImageAnnotationRect,
} from "./image-annotation";
import { MAX_SCALE, ZOOM_STEP, ZoomControls } from "./ZoomControls";

const MIN_SCALE = 0.5;
const WHEEL_ZOOM_RATE = 0.0015;
const MIN_SELECTION_PX = 6;
const UNDO_LIMIT = 50;
const MAX_NOTE_HEIGHT = 120;
const WORKSPACE_SIDE = 12;
const WORKSPACE_TOP = 44;
const WORKSPACE_BOTTOM = 56;
const POPOVER_ESTIMATE = 176;
const POPOVER_GAP = 8;
const MIN_VISIBLE_IMAGE = 48;

interface ImageSize {
  width: number;
  height: number;
}

interface ViewState {
  zoom: number;
  x: number;
  y: number;
}

interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface EditingAnnotation {
  id: number | null;
  rect: ImageAnnotationRect;
  text: string;
  existing: boolean;
}

type Gesture =
  | { kind: "draw"; pointerId: number; start: ImageAnnotationPoint }
  | { kind: "pan"; pointerId: number; startX: number; startY: number; originX: number; originY: number };

export interface ImageAnnotationPreviewProps {
  src: string;
  name: string;
  onSend?: ((text: string) => void) | undefined;
}

export function ImageAnnotationPreview(props: ImageAnnotationPreviewProps) {
  const { t } = useText();
  const [imageSize, setImageSize] = createSignal<ImageSize | null>(null);
  const [viewportSize, setViewportSize] = createSignal<ImageSize>({ width: 0, height: 0 });
  const [view, setView] = createSignal<ViewState>({ zoom: 1, x: 0, y: 0 });
  const [annotations, setAnnotations] = createSignal<ImageAnnotation[]>([]);
  const [history, setHistory] = createSignal<ImageAnnotation[][]>([]);
  const [draft, setDraft] = createSignal<ImageAnnotationRect | null>(null);
  const [editing, setEditing] = createSignal<EditingAnnotation | null>(null);
  const [panMode, setPanMode] = createSignal(false);
  const [spaceHeld, setSpaceHeld] = createSignal(false);
  const [panning, setPanning] = createSignal(false);
  const [hovered, setHovered] = createSignal(false);
  const [revision, setRevision] = createSignal(0);
  const [sentRevision, setSentRevision] = createSignal<number | null>(null);
  let viewport!: HTMLDivElement;
  let noteInput: HTMLTextAreaElement | undefined;
  let gesture: Gesture | undefined;
  let nextAnnotationId = 1;
  let focusFrame: number | undefined;

  const fitted = createMemo(() => {
    const natural = imageSize();
    const viewport = viewportSize();
    const areaWidth = Math.max(1, viewport.width - WORKSPACE_SIDE * 2);
    const areaHeight = Math.max(1, viewport.height - WORKSPACE_TOP - WORKSPACE_BOTTOM);
    if (!natural || viewport.width < 2 || viewport.height < 2) {
      return { width: 0, height: 0, areaTop: WORKSPACE_TOP, areaHeight };
    }
    const scale = Math.min(areaWidth / natural.width, areaHeight / natural.height);
    return {
      width: natural.width * scale,
      height: natural.height * scale,
      areaTop: WORKSPACE_TOP,
      areaHeight,
    };
  });

  const display = createMemo(() => {
    const sized = fitted();
    const viewport = viewportSize();
    const camera = view();
    const width = sized.width * camera.zoom;
    const height = sized.height * camera.zoom;
    return {
      left: (viewport.width - width) / 2 + camera.x,
      top: sized.areaTop + (sized.areaHeight - height) / 2 + camera.y,
      width,
      height,
    };
  });

  const screenRect = (rect: ImageAnnotationRect): ScreenRect | null => {
    const natural = imageSize();
    const shown = display();
    if (!natural || shown.width <= 0 || shown.height <= 0) return null;
    return {
      left: shown.left + (rect.x / natural.width) * shown.width,
      top: shown.top + (rect.y / natural.height) * shown.height,
      width: (rect.width / natural.width) * shown.width,
      height: (rect.height / natural.height) * shown.height,
    };
  };

  const clampViewAxis = (offset: number, displaySize: number, viewportSize: number) => {
    const centered = (viewportSize - displaySize) / 2;
    const left = clampNumber(centered + offset, -displaySize + MIN_VISIBLE_IMAGE, viewportSize - MIN_VISIBLE_IMAGE);
    return left - centered;
  };

  const setCamera = (zoom: number, x: number, y: number) => {
    const sized = fitted();
    const viewport = viewportSize();
    setView({
      zoom,
      x: clampViewAxis(x, sized.width * zoom, viewport.width),
      y: clampViewAxis(y, sized.height * zoom, viewport.height),
    });
  };

  const resetView = () => {
    setView({ zoom: 1, x: 0, y: 0 });
  };

  const zoomAt = (clientX: number, clientY: number, factor: number) => {
    const sized = fitted();
    const viewport = viewportSize();
    const current = view();
    if (sized.width <= 0 || viewport.width <= 0) return;
    const zoom = clampNumber(current.zoom * factor, MIN_SCALE, MAX_SCALE);
    if (zoom === current.zoom) return;
    const bounds = viewportRect();
    const pointX = clientX - bounds.left;
    const pointY = clientY - bounds.top;
    const shown = display();
    const fractionX = (pointX - shown.left) / shown.width;
    const fractionY = (pointY - shown.top) / shown.height;
    const nextWidth = sized.width * zoom;
    const nextHeight = sized.height * zoom;
    const left = pointX - fractionX * nextWidth;
    const top = pointY - fractionY * nextHeight;
    setCamera(zoom, left - (viewport.width - nextWidth) / 2, top - sized.areaTop - (sized.areaHeight - nextHeight) / 2);
  };

  const viewportRect = () => viewport.getBoundingClientRect();

  const zoomAroundCenter = (factor: number) => {
    const bounds = viewportRect();
    zoomAt(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, factor);
  };

  const pointerToImage = (event: PointerEvent): ImageAnnotationPoint | null => {
    const natural = imageSize();
    const shown = display();
    if (!natural || shown.width <= 0 || shown.height <= 0) return null;
    const bounds = viewportRect();
    const pointX = event.clientX - bounds.left;
    const pointY = event.clientY - bounds.top;
    return {
      x: clampNumber(((pointX - shown.left) / shown.width) * natural.width, 0, natural.width),
      y: clampNumber(((pointY - shown.top) / shown.height) * natural.height, 0, natural.height),
    };
  };

  const pointerInsideImage = (event: PointerEvent) => {
    const shown = display();
    const bounds = viewportRect();
    const pointX = event.clientX - bounds.left;
    const pointY = event.clientY - bounds.top;
    return (
      pointX >= shown.left &&
      pointX <= shown.left + shown.width &&
      pointY >= shown.top &&
      pointY <= shown.top + shown.height
    );
  };

  const mutateAnnotations = (next: ImageAnnotation[]) => {
    setHistory((current) => [...current.slice(-(UNDO_LIMIT - 1)), annotations()]);
    setAnnotations(next);
    setRevision((value) => value + 1);
  };

  const undo = () => {
    const stack = history();
    const previous = stack[stack.length - 1];
    if (!previous) return;
    setHistory(stack.slice(0, -1));
    setAnnotations(previous);
    setRevision((value) => value + 1);
    setEditing(null);
    setDraft(null);
  };

  const clearAnnotations = () => {
    if (annotations().length === 0) return;
    mutateAnnotations([]);
    setEditing(null);
    setDraft(null);
  };

  const focusNote = () => {
    if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
    focusFrame = requestAnimationFrame(() => {
      focusFrame = undefined;
      const input = noteInput;
      if (!input) return;
      input.focus();
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, MAX_NOTE_HEIGHT)}px`;
    });
  };

  const beginEditing = (annotation: ImageAnnotation) => {
    setDraft(null);
    setEditing({
      id: annotation.id,
      rect: { x: annotation.x, y: annotation.y, width: annotation.width, height: annotation.height },
      text: annotation.text,
      existing: true,
    });
    focusNote();
  };

  const cancelEditing = () => {
    setEditing(null);
    setDraft(null);
  };

  const submitEditing = () => {
    const current = editing();
    if (!current) return;
    const text = current.text.trim();
    if (!text) return;
    if (current.id === null) {
      mutateAnnotations([
        ...annotations(),
        {
          ...current.rect,
          id: nextAnnotationId++,
          text,
        },
      ]);
    } else {
      mutateAnnotations(
        annotations().map((annotation) => (annotation.id === current.id ? { ...annotation, text } : annotation)),
      );
    }
    setEditing(null);
  };

  const deleteEditing = () => {
    const current = editing();
    if (!current || current.id === null) return;
    mutateAnnotations(annotations().filter((annotation) => annotation.id !== current.id));
    setEditing(null);
  };

  const sendAnnotations = () => {
    const natural = imageSize();
    if (!natural || !props.onSend || annotations().length === 0 || sentRevision() === revision()) return;
    const report = buildImageAnnotationReport(props.name, natural.width, natural.height, annotations(), {
      header: (params) => t("preview.imageAnnotations.reportHeader", params),
      item: (params) => t("preview.imageAnnotations.reportItem", params),
    });
    if (!report) return;
    props.onSend(report);
    setSentRevision(revision());
  };

  const sent = () => annotations().length > 0 && sentRevision() === revision();

  const panRequested = (event: PointerEvent) => event.button === 1 || panMode() || spaceHeld();

  const handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0 && event.button !== 1) return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        "button, textarea, .image-annotation-toolbar, .image-annotation-actions, .image-annotation-popover, .image-annotation-hint",
      )
    ) {
      return;
    }
    if (panRequested(event)) {
      if (event.button === 1) event.preventDefault();
      setPanning(true);
      gesture = {
        kind: "pan",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: view().x,
        originY: view().y,
      };
      viewport.setPointerCapture(event.pointerId);
      return;
    }
    if (editing() || !imageSize() || !pointerInsideImage(event)) return;
    const point = pointerToImage(event);
    if (!point) return;
    gesture = { kind: "draw", pointerId: event.pointerId, start: point };
    viewport.setPointerCapture(event.pointerId);
    setDraft({ x: point.x, y: point.y, width: 0, height: 0 });
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (gesture.kind === "pan") {
      const sized = fitted();
      const viewport = viewportSize();
      const zoom = view().zoom;
      setView({
        zoom,
        x: clampViewAxis(gesture.originX + event.clientX - gesture.startX, sized.width * zoom, viewport.width),
        y: clampViewAxis(gesture.originY + event.clientY - gesture.startY, sized.height * zoom, viewport.height),
      });
      return;
    }
    const point = pointerToImage(event);
    if (!point) return;
    setDraft(annotationRectBetween(gesture.start, point));
  };

  const finishGesture = (event: PointerEvent, cancelled: boolean) => {
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const current = gesture;
    gesture = undefined;
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    setPanning(false);
    if (current.kind === "pan") return;
    const rectangle = draft();
    setDraft(null);
    if (cancelled || !rectangle) return;
    const natural = imageSize();
    const shown = display();
    if (!natural || shown.width <= 0 || shown.height <= 0) return;
    const widthPx = (rectangle.width / natural.width) * shown.width;
    const heightPx = (rectangle.height / natural.height) * shown.height;
    if (widthPx < MIN_SELECTION_PX || heightPx < MIN_SELECTION_PX) return;
    setEditing({ id: null, rect: rectangle, text: "", existing: false });
    focusNote();
  };

  const isInteractiveTarget = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.tagName === "TEXTAREA" ||
      target.tagName === "INPUT" ||
      target.isContentEditable ||
      target.closest("button, a, [role='button']") !== null);

  onSettled(() => {
    if (!viewport) return;
    const observer = new ResizeObserver((entries) => {
      const bounds = entries[0]?.contentRect;
      if (!bounds) return;
      const next = { width: bounds.width, height: bounds.height };
      const previous = viewportSize();
      if (Math.abs(next.width - previous.width) < 0.5 && Math.abs(next.height - previous.height) < 0.5) return;
      setViewportSize(next);
      resetView();
    });
    observer.observe(viewport);

    const wheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      if (event.target instanceof HTMLElement && event.target.closest(".image-annotation-popover")) return;
      event.preventDefault();
      zoomAt(event.clientX, event.clientY, Math.exp(-event.deltaY * WHEEL_ZOOM_RATE));
    };
    viewport.addEventListener("wheel", wheel, { passive: false });

    const keyDown = (event: KeyboardEvent) => {
      if (isInteractiveTarget(event.target)) return;
      if (event.code === "Space" && hovered()) {
        event.preventDefault();
        setSpaceHeld(true);
        return;
      }
      if (event.key === "Escape") {
        cancelEditing();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
      }
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpaceHeld(false);
    };
    const clearSpace = () => setSpaceHeld(false);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", clearSpace);

    return () => {
      observer.disconnect();
      viewport.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", clearSpace);
      if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
    };
  });

  createEffect(
    () => props.src,
    () => {
      setImageSize(null);
      setAnnotations([]);
      setHistory([]);
      setDraft(null);
      setEditing(null);
      setPanMode(false);
      setPanning(false);
      setRevision(0);
      setSentRevision(null);
      nextAnnotationId = 1;
      gesture = undefined;
      resetView();
    },
  );

  const popoverLayout = createMemo(() => {
    const current = editing();
    if (!current) return null;
    const rectangle = screenRect(current.rect);
    const viewport = viewportSize();
    if (!rectangle) return null;
    const width = Math.min(300, Math.max(220, viewport.width - 16));
    const left = clampNumber(rectangle.left, 8, Math.max(8, viewport.width - width - 8));
    const belowSpace = viewport.height - (rectangle.top + rectangle.height) - POPOVER_GAP;
    const aboveSpace = rectangle.top - POPOVER_GAP;
    const above = belowSpace < POPOVER_ESTIMATE && aboveSpace > belowSpace;
    return {
      left,
      top: above ? rectangle.top - POPOVER_GAP : rectangle.top + rectangle.height + POPOVER_GAP,
      width,
      above,
    };
  });

  const draftRectangle = () => {
    const activeDraft = draft();
    if (activeDraft) return activeDraft;
    const current = editing();
    return current && current.id === null ? current.rect : null;
  };

  const countLabel = () => t("preview.imageAnnotations.count", { count: annotations().length });

  return (
    <div class="image-annotation">
      <div
        ref={(element) => {
          viewport = element;
        }}
        class="image-annotation-viewport"
        data-pan={panMode() || spaceHeld() ? "" : undefined}
        data-panning={panning() ? "" : undefined}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishGesture(event, false)}
        onPointerCancel={(event) => finishGesture(event, true)}
      >
        <img
          class="image-annotation-image"
          src={props.src}
          alt={props.name}
          draggable={false}
          style={{
            left: `${display().left}px`,
            top: `${display().top}px`,
            width: `${display().width}px`,
            height: `${display().height}px`,
          }}
          onLoad={(event) => {
            const image = event.currentTarget;
            if (image.naturalWidth <= 0 || image.naturalHeight <= 0) return;
            setImageSize({ width: image.naturalWidth, height: image.naturalHeight });
            resetView();
          }}
        />

        <Show when={imageSize()}>
          <For each={annotations()}>
            {(annotation, position) => (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class={`image-annotation-box${editing()?.id === annotation.id ? " image-annotation-box-selected" : ""}`}
                data-align={(() => {
                  const rectangle = screenRect(annotation);
                  return rectangle && rectangle.left + rectangle.width / 2 > viewportSize().width / 2
                    ? "end"
                    : undefined;
                })()}
                style={(() => {
                  const rectangle = screenRect(annotation);
                  return rectangle
                    ? {
                        left: `${rectangle.left}px`,
                        top: `${rectangle.top}px`,
                        width: `${rectangle.width}px`,
                        height: `${rectangle.height}px`,
                      }
                    : undefined;
                })()}
                aria-label={t("preview.imageAnnotations.region", {
                  index: position() + 1,
                  comment: annotation.text,
                })}
                title={annotation.text}
                onClick={() => beginEditing(annotation)}
              >
                <span class="image-annotation-tag">
                  <span class="image-annotation-tag-number">{position() + 1}</span>
                  <span class="image-annotation-tag-text">{annotation.text}</span>
                </span>
              </Button>
            )}
          </For>
          <Show when={draftRectangle()}>
            {(rectangle) => (
              <div
                class="image-annotation-box image-annotation-box-draft"
                style={(() => {
                  const shown = screenRect(rectangle());
                  return shown
                    ? {
                        left: `${shown.left}px`,
                        top: `${shown.top}px`,
                        width: `${shown.width}px`,
                        height: `${shown.height}px`,
                      }
                    : undefined;
                })()}
              >
                <Show when={editing()?.id === null && editing()?.existing === false}>
                  <span class="image-annotation-tag">
                    <span class="image-annotation-tag-number">{annotations().length + 1}</span>
                  </span>
                </Show>
              </div>
            )}
          </Show>
        </Show>

        <Show when={annotations().length === 0 && !draft() && !editing()}>
          <div class="image-annotation-hint">{t("preview.imageAnnotations.hint")}</div>
        </Show>

        <Show when={props.onSend && annotations().length > 0}>
          <div class="image-annotation-actions">
            <Button
              type="button"
              size="sm"
              variant="default"
              class="image-annotation-send"
              disabled={sent()}
              onClick={sendAnnotations}
            >
              <Show when={sent()} fallback={<Send aria-hidden="true" />}>
                <Check aria-hidden="true" />
              </Show>
              {sent() ? t("preview.imageAnnotations.sent") : t("preview.imageAnnotations.send")}
            </Button>
          </div>
        </Show>

        <div class="image-annotation-toolbar" role="toolbar" aria-label={t("preview.imageAnnotations.toolbar")}>
          <ZoomControls
            class="image-annotation-zoom"
            levelClass="image-annotation-zoom-level"
            buttonClass="image-annotation-tool"
            zoom={view().zoom}
            canZoomOut={view().zoom > MIN_SCALE + 0.001}
            canZoomIn={view().zoom < MAX_SCALE - 0.001}
            onZoomOut={() => zoomAroundCenter(1 / ZOOM_STEP)}
            onFit={resetView}
            onZoomIn={() => zoomAroundCenter(ZOOM_STEP)}
          />
          <span class="image-annotation-divider" aria-hidden="true" />
          <Button
            type="button"
            variant={panMode() ? "secondary" : "ghost"}
            size="icon-sm"
            class="image-annotation-tool"
            aria-label={t("preview.imageAnnotations.pan")}
            title={t("preview.imageAnnotations.pan")}
            aria-pressed={panMode() ? "true" : "false"}
            onClick={() => setPanMode((active) => !active)}
          >
            <Hand aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="image-annotation-tool"
            aria-label={t("preview.imageAnnotations.undo")}
            title={t("preview.imageAnnotations.undo")}
            disabled={history().length === 0}
            onClick={undo}
          >
            <Undo2 aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="image-annotation-tool"
            aria-label={t("preview.imageAnnotations.clear")}
            title={t("preview.imageAnnotations.clear")}
            disabled={annotations().length === 0}
            onClick={clearAnnotations}
          >
            <Trash2 aria-hidden="true" />
          </Button>
          <Show when={annotations().length > 0}>
            <span class="image-annotation-count">{countLabel()}</span>
          </Show>
        </div>

        <Show when={editing()}>
          {(current) => (
            <Show when={popoverLayout()}>
              {(layout) => (
                <div
                  class="image-annotation-popover"
                  data-above={layout().above ? "" : undefined}
                  style={{
                    left: `${layout().left}px`,
                    top: `${layout().top}px`,
                    width: `${layout().width}px`,
                  }}
                >
                  <Textarea
                    ref={(element) => {
                      noteInput = element;
                    }}
                    class="image-annotation-note"
                    rows={1}
                    value={current().text}
                    placeholder={t("preview.imageAnnotations.commentPlaceholder")}
                    aria-label={t("preview.imageAnnotations.commentPlaceholder")}
                    onInput={(event) => {
                      const input = event.currentTarget;
                      input.style.height = "auto";
                      input.style.height = `${Math.min(input.scrollHeight, MAX_NOTE_HEIGHT)}px`;
                      const value = input.value;
                      setEditing((active) => (active ? { ...active, text: value } : active));
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.preventDefault();
                        cancelEditing();
                        return;
                      }
                      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                        event.preventDefault();
                        submitEditing();
                      }
                    }}
                  />
                  <div class="image-annotation-popover-actions">
                    <Show when={current().existing}>
                      <Button
                        type="button"
                        variant="destructive-ghost"
                        size="icon-sm"
                        class="image-annotation-tool"
                        aria-label={t("common.delete")}
                        title={t("common.delete")}
                        onClick={deleteEditing}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </Show>
                    <span class="image-annotation-popover-spacer" />
                    <Button type="button" variant="ghost" size="sm" onClick={cancelEditing}>
                      {t("common.cancel")}
                    </Button>
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      disabled={current().text.trim().length === 0}
                      onClick={submitEditing}
                    >
                      {current().existing
                        ? t("preview.imageAnnotations.saveComment")
                        : t("preview.imageAnnotations.addComment")}
                    </Button>
                  </div>
                </div>
              )}
            </Show>
          )}
        </Show>
      </div>
    </div>
  );
}
