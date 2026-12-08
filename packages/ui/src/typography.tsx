import { Dynamic, type JSX } from "@solidjs/web";
import { createMemo, createSignal, omit, onSettled } from "solid-js";
import { cx } from "./utils";

export type TextVariant = "caption" | "label-sm" | "label" | "body-sm" | "body";
export type HeadingSize = "sm" | "md" | "lg";
export type TextTone = "primary" | "secondary" | "muted" | "danger" | "success" | "warning";

type TextElement = "span" | "p" | "div" | "small" | "strong" | "label";
type HeadingElement = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

export interface TextProps extends JSX.HTMLAttributes<HTMLElement> {
  as?: TextElement;
  variant?: TextVariant;
  tone?: TextTone;
  truncate?: boolean;
}

export function Text(props: TextProps): JSX.Element {
  const local = props;
  const others = omit(props, "as", "variant", "tone", "truncate", "class");
  return (
    <Dynamic
      component={local.as ?? "span"}
      class={cx("ui-text", local.truncate && "ui-text-truncate", local.class)}
      data-variant={local.variant ?? "body-sm"}
      data-tone={local.tone ?? "primary"}
      {...others}
    />
  );
}

const FILE_NAME_ELLIPSIS = "…";
const FILE_NAME_LONGEST_EXTENSION = 8;
const FILE_NAME_END_SHARE = 0.4;
const FILE_NAME_SHORTEST_START = 3;
const FILE_NAME_CUT_SAFETY = 0.5;

interface FileNameBox {
  width: number;
  fonts: number;
}

let fileNameSegmenter: Intl.Segmenter | undefined;
let fileNameMeasureContext: OffscreenCanvasRenderingContext2D | null | undefined;
let fileNameObserver: ResizeObserver | undefined;
let fileNameFontsVersion = 0;
const fileNameBoxSetters = new Map<Element, (box: FileNameBox) => void>();

function fileNameCharacters(name: string): string[] {
  if (typeof Intl.Segmenter !== "function") return Array.from(name);
  fileNameSegmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return Array.from(fileNameSegmenter.segment(name), (part) => part.segment);
}

function fileNameMeasurer(element: Element): ((text: string) => number) | undefined {
  if (fileNameMeasureContext === undefined) {
    fileNameMeasureContext = typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(1, 1).getContext("2d");
  }
  const context = fileNameMeasureContext;
  if (!context) return undefined;
  const style = getComputedStyle(element);
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  return (text) => context.measureText(text).width;
}

function middleEndLength(extensionLength: number, kept: number): number {
  const stemEndLength = Math.max(1, Math.floor((kept - extensionLength) * FILE_NAME_END_SHARE));
  const endLength = extensionLength + stemEndLength;
  return kept - endLength >= FILE_NAME_SHORTEST_START ? endLength : 0;
}

function cutFileName(characters: string[], extensionLength: number, kept: number): string {
  const endLength = middleEndLength(extensionLength, kept);
  return `${characters.slice(0, kept - endLength).join("")}${FILE_NAME_ELLIPSIS}${characters.slice(characters.length - endLength).join("")}`;
}

function fitFileName(name: string, width: number, measure: (text: string) => number): string {
  if (measure(name) <= width) return name;
  const cutWidth = width - FILE_NAME_CUT_SAFETY;
  const characters = fileNameCharacters(name);
  const dot = characters.lastIndexOf(".");
  const extensionLength =
    dot > 0 && characters.length - dot <= FILE_NAME_LONGEST_EXTENSION ? characters.length - dot : 0;
  let fitting = 1;
  let low = 2;
  let high = characters.length - 1;
  while (low <= high) {
    const kept = Math.floor((low + high) / 2);
    if (measure(cutFileName(characters, extensionLength, kept)) <= cutWidth) {
      fitting = kept;
      low = kept + 1;
    } else {
      high = kept - 1;
    }
  }
  return cutFileName(characters, extensionLength, fitting);
}

function fileNameBox(element: Element): FileNameBox {
  return { width: Number.parseFloat(getComputedStyle(element).width) || 0, fonts: fileNameFontsVersion };
}

function sameFileNameBox(previous: FileNameBox, next: FileNameBox): boolean {
  return previous.width === next.width && previous.fonts === next.fonts;
}

function observeFileNameBox(element: Element, setBox: (box: FileNameBox) => void): () => void {
  if (typeof ResizeObserver === "undefined") return () => undefined;
  fileNameObserver ??= createFileNameObserver();
  fileNameBoxSetters.set(element, setBox);
  fileNameObserver.observe(element);
  return () => {
    fileNameBoxSetters.delete(element);
    fileNameObserver?.unobserve(element);
  };
}

function createFileNameObserver(): ResizeObserver {
  document.fonts?.addEventListener("loadingdone", () => {
    fileNameFontsVersion += 1;
    for (const [element, setBox] of fileNameBoxSetters) setBox(fileNameBox(element));
  });
  return new ResizeObserver((entries) => {
    for (const entry of entries) fileNameBoxSetters.get(entry.target)?.(fileNameBox(entry.target));
  });
}

export function fileNameHiddenWidth(container: Element): number {
  const full = container.querySelector(".ui-file-name-full");
  return full ? Math.max(0, full.scrollWidth - full.clientWidth) : 0;
}

export function FileNameText(props: { name: string }): JSX.Element {
  let element: HTMLSpanElement | undefined;
  const [box, setBox] = createSignal<FileNameBox>({ width: 0, fonts: 0 }, { equals: sameFileNameBox });
  const shown = createMemo(() => {
    const available = box().width;
    const measure = element && available > 0 ? fileNameMeasurer(element) : undefined;
    return measure ? fitFileName(props.name, available, measure) : props.name;
  });
  onSettled(() => (element ? observeFileNameBox(element, setBox) : undefined));
  return (
    <span ref={element} class="ui-file-name" data-shown={shown()}>
      <span class="ui-file-name-full">{props.name}</span>
    </span>
  );
}

export interface HeadingProps extends JSX.HTMLAttributes<HTMLHeadingElement> {
  as?: HeadingElement;
  size?: HeadingSize;
  tone?: TextTone;
  truncate?: boolean;
}

export function Heading(props: HeadingProps): JSX.Element {
  const local = props;
  const others = omit(props, "as", "size", "tone", "truncate", "class");
  return (
    <Dynamic
      component={local.as ?? "h2"}
      class={cx("ui-heading", local.truncate && "ui-text-truncate", local.class)}
      data-size={local.size ?? "md"}
      data-tone={local.tone ?? "primary"}
      {...others}
    />
  );
}
