export interface ImageAnnotationPoint {
  x: number;
  y: number;
}

export interface ImageAnnotationRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageAnnotation extends ImageAnnotationRect {
  id: number;
  text: string;
}

export interface ImageAnnotationReportText {
  header: (params: { name: string; width: number; height: number }) => string;
  item: (params: {
    index: number;
    x: number;
    y: number;
    width: number;
    height: number;
    fromX: number;
    toX: number;
    fromY: number;
    toY: number;
    comment: string;
  }) => string;
}

export function clampNumber(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

export function annotationRectBetween(start: ImageAnnotationPoint, end: ImageAnnotationPoint): ImageAnnotationRect {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export function buildImageAnnotationReport(
  name: string,
  naturalWidth: number,
  naturalHeight: number,
  annotations: readonly ImageAnnotation[],
  text: ImageAnnotationReportText,
): string {
  if (annotations.length === 0) return "";
  const header = text.header({ name, width: Math.round(naturalWidth), height: Math.round(naturalHeight) });
  const items = annotations.map((annotation, position) =>
    text.item({
      index: position + 1,
      x: Math.round(annotation.x),
      y: Math.round(annotation.y),
      width: Math.round(annotation.width),
      height: Math.round(annotation.height),
      fromX: Math.round((annotation.x / naturalWidth) * 100),
      toX: Math.round(((annotation.x + annotation.width) / naturalWidth) * 100),
      fromY: Math.round((annotation.y / naturalHeight) * 100),
      toY: Math.round(((annotation.y + annotation.height) / naturalHeight) * 100),
      comment: annotation.text.trim(),
    }),
  );
  return `${header}\n${items.join("\n")}`;
}
