import type { WidgetIconName } from "@openbot/contracts/custom-widget-design";

export const CUSTOM_WIDGET_ART_FOLDER = "custom-widget-art";

interface ArtPoint {
  x: number;
  y: number;
}

export type CustomWidgetArtSpec =
  | {
      kind: "fill";
      width: number;
      height: number;
      colors: string[];
      from: ArtPoint;
      to: ArtPoint;
      shape: "rect" | "capsule" | "circle";
      radius: number;
    }
  | { kind: "picture"; width: number; height: number; picture: string; dim: number }
  | { kind: "icon"; size: number; name: WidgetIconName; color: string }
  | {
      kind: "chart";
      width: number;
      height: number;
      scale: number;
      chart: "bar" | "line" | "area";
      shares: number[];
      color: string;
    }
  | { kind: "ring"; size: number; scale: number; share: number; color: string; track: string };

function fnv(text: string, seed: number): string {
  let hash = seed >>> 0;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function customWidgetArtName(spec: CustomWidgetArtSpec): string {
  const key = JSON.stringify(spec);
  return `${CUSTOM_WIDGET_ART_FOLDER}/${spec.kind}-${fnv(key, 0x811c9dc5)}${fnv(key, 0x01000193)}.png`;
}
