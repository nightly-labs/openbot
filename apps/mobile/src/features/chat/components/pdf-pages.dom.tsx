"use dom";

import { getDocument, type PDFDocumentProxy, type RenderTask, TouchManager } from "pdfjs-dist/legacy/build/pdf.mjs";
import "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { useEffect, useRef, useState } from "react";
import { type ReadFileChunk, readChunkedFile } from "../model/chunked-file";
import { BundledPdfBinaryData } from "../model/pdf-cmaps";

interface PdfPagesProps {
  source: string;
  size: number;
  readChunk: ReadFileChunk;
  title: string;
  insets: { top: number; bottom: number };
  background: string;
  muted: string;
  loadingText: string;
  failedText: string;
  dom?: import("expo/dom").DOMProps;
}

interface PageFrame {
  element: HTMLDivElement;
  aspect: number;
}

interface PendingGesture {
  factor: number;
  originX: number;
  originY: number;
  panX: number;
  panY: number;
}

const PAGE_GAP = 12;
const SIDE_MARGIN = 12;
const MAX_PIXEL_RATIO = 2;
const MAX_CANVAS_PIXELS = 5_242_880;
const DRAW_MARGIN = "100% 0px";
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

const NO_INSETS = { top: 0, bottom: 0 };
export default function PdfPages({
  source = "",
  size = 0,
  readChunk,
  title = "",
  insets = NO_INSETS,
  background,
  muted,
  loadingText = "",
  failedText = "",
}: PdfPagesProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const reader = useRef(readChunk);
  reader.current = readChunk;

  useEffect(() => {
    const root = pages.current;
    const view = scroller.current;
    if (!source || !size || !root || !view) return;
    setFailed(false);
    setLoading(true);
    let task: ReturnType<typeof getDocument> | null = null;
    let viewer: { destroy: () => void } | null = null;
    let cancelled = false;
    void (async () => {
      try {
        const data = await readChunkedFile(size, reader.current);
        if (cancelled) return;
        setLoading(false);
        task = getDocument({ data, useSystemFonts: true, BinaryDataFactory: BundledPdfBinaryData });
        const pdf = await task.promise;
        if (cancelled) return;
        viewer = await layOutPages(pdf, view, root, () => cancelled);
      } catch {
        if (cancelled) return;
        setLoading(false);
        setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      viewer?.destroy();
      root.replaceChildren();
      root.style.width = "";
      void task?.destroy();
    };
  }, [source, size]);

  return (
    <div
      ref={scroller}
      role="document"
      aria-label={title}
      style={{
        position: "fixed",
        inset: 0,
        overflow: "auto",
        background,
        paddingTop: insets.top + PAGE_GAP,
        paddingBottom: insets.bottom + PAGE_GAP,
        boxSizing: "border-box",
      }}
    >
      {failed || loading ? (
        <p style={{ color: muted, textAlign: "center", font: "15px system-ui", margin: "48px 24px" }}>
          {failed ? failedText : loadingText}
        </p>
      ) : null}
      <div ref={pages} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: PAGE_GAP }} />
    </div>
  );
}

async function layOutPages(
  pdf: PDFDocumentProxy,
  view: HTMLDivElement,
  root: HTMLDivElement,
  cancelled: () => boolean,
) {
  const fitWidth = root.clientWidth - SIDE_MARGIN * 2;
  const frames: PageFrame[] = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    if (cancelled()) return null;
    const size = page.getViewport({ scale: 1 });
    const element = document.createElement("div");
    element.dataset.page = String(number);
    element.style.cssText = "background:#fff;flex:none;";
    root.append(element);
    frames.push({ element, aspect: size.height / size.width });
  }
  let zoom = MIN_ZOOM;
  const sizeFrames = () => {
    const width = fitWidth * zoom;
    root.style.width = zoom > MIN_ZOOM ? `${width + SIDE_MARGIN * 2}px` : "";
    for (const { element, aspect } of frames) {
      element.style.width = `${width}px`;
      element.style.height = `${width * aspect}px`;
    }
  };
  sizeFrames();

  const drawn = new Map<HTMLDivElement, { cancel: () => void; zoom: number }>();
  const draw = (frame: HTMLDivElement) => ({
    ...drawPage(pdf, frame, fitWidth * zoom, fitWidth),
    zoom,
  });
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const frame = entry.target;
        if (!(frame instanceof HTMLDivElement)) continue;
        if (entry.isIntersecting && !drawn.has(frame)) drawn.set(frame, draw(frame));
        else if (!entry.isIntersecting && drawn.has(frame)) {
          drawn.get(frame)?.cancel();
          drawn.delete(frame);
          frame.replaceChildren();
        }
      }
    },
    { root: view, rootMargin: DRAW_MARGIN },
  );
  for (const { element } of frames) observer.observe(element);

  const zoomAround = (next: number, originX: number, originY: number) => {
    const target = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    if (target === zoom) return;
    const pointX = view.scrollLeft + originX;
    const pointY = view.scrollTop + originY;
    const anchor = (frames.find(({ element }) => element.offsetTop + element.offsetHeight >= pointY) ?? frames.at(-1))
      ?.element;
    if (!anchor) return;
    const fractionX = (pointX - anchor.offsetLeft) / anchor.offsetWidth;
    const fractionY = (pointY - anchor.offsetTop) / anchor.offsetHeight;
    zoom = target;
    sizeFrames();
    view.scrollLeft = anchor.offsetLeft + fractionX * anchor.offsetWidth - originX;
    view.scrollTop = anchor.offsetTop + fractionY * anchor.offsetHeight - originY;
  };

  const pending: PendingGesture = { factor: 1, originX: 0, originY: 0, panX: 0, panY: 0 };
  let frameRequest = 0;
  const applyPending = () => {
    frameRequest = 0;
    const { factor, originX, originY, panX, panY } = pending;
    Object.assign(pending, { factor: 1, panX: 0, panY: 0 });
    if (factor !== 1) zoomAround(zoom * factor, originX, originY);
    if (panX || panY) view.scrollBy(-panX, -panY);
  };
  const queueFrame = () => {
    if (!frameRequest) frameRequest = requestAnimationFrame(applyPending);
  };
  const queuePan = (panX: number, panY: number) => {
    pending.panX += panX;
    pending.panY += panY;
    queueFrame();
  };
  const queuePinch = (origin: [number, number], previous: number, current: number, panX: number, panY: number) => {
    pending.factor *= current / previous;
    [pending.originX, pending.originY] = origin;
    queuePan(panX, panY);
  };
  const redrawShown = () => {
    for (const [frame, shown] of drawn) {
      if (shown.zoom === zoom) continue;
      shown.cancel();
      drawn.set(frame, draw(frame));
    }
  };

  const gestures = new AbortController();
  const touches = supportsTouchZoom()
    ? new TouchManager({
        container: view,
        signal: gestures.signal,
        onPinching: queuePinch,
        onPanning: queuePan,
        onPinchEnd: () => {
          cancelAnimationFrame(frameRequest);
          applyPending();
          redrawShown();
        },
      })
    : null;

  return {
    destroy: () => {
      cancelAnimationFrame(frameRequest);
      touches?.destroy();
      gestures.abort();
      observer.disconnect();
      for (const shown of drawn.values()) shown.cancel();
    },
  };
}

function supportsTouchZoom() {
  return typeof AbortSignal.any === "function";
}

function drawPage(pdf: PDFDocumentProxy, frame: HTMLDivElement, width: number, fitWidth: number) {
  let task: RenderTask | null = null;
  let stopped = false;
  void pdf.getPage(Number(frame.dataset.page)).then((page) => {
    if (stopped) return;
    const size = page.getViewport({ scale: 1 });
    const aspect = size.height / size.width;
    const fullRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    const maxPixels = Math.max(MAX_CANVAS_PIXELS, fitWidth * fitWidth * aspect * fullRatio * fullRatio);
    const pixelRatio = Math.min(fullRatio, Math.sqrt(maxPixels / (width * width * aspect)));
    const viewport = page.getViewport({ scale: (width / size.width) * pixelRatio });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.cssText = "width:100%;height:100%;display:block;";
    task = page.render({ canvas, viewport });
    task.promise.then(
      () => {
        if (!stopped) frame.replaceChildren(canvas);
      },
      () => undefined,
    );
  });
  return {
    cancel: () => {
      stopped = true;
      task?.cancel();
    },
  };
}
