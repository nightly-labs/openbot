import { tintRamp } from "@norbert_bodziony/bloub/plush";
import type { BloubAvatarProfile, SupportedAvatarSilhouetteId } from "@openbot/ui/bloub-avatar";
import openBotMark from "../../assets/felt-card/openbot-mark.svg?url";

const WORLDS = import.meta.glob<string>("../../assets/felt-card/world/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const BODIES = import.meta.glob<string>("../../assets/felt-card/felt/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const EYES = import.meta.glob<string>("../../assets/felt-card/eyes/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

export interface FeltPlacement {
  bodyX: number;
  shadowX: number;
  shadowY: number;
}

const FELT_PLACEMENTS: Record<SupportedAvatarSilhouetteId, FeltPlacement> = {
  cercle: { bodyX: 45, shadowX: 175, shadowY: 514 },
  galet: { bodyX: 48.6, shadowX: 175, shadowY: 514 },
  squircle: { bodyX: 44.5, shadowX: 175, shadowY: 514 },
  capsule: { bodyX: 45, shadowX: 175, shadowY: 522 },
  triangle: { bodyX: 45.5, shadowX: 175, shadowY: 544 },
  hexagone: { bodyX: -9.5, shadowX: 120, shadowY: 544 },
  nuage: { bodyX: 47.5, shadowX: 175, shadowY: 544 },
  carre: { bodyX: 46, shadowX: 175, shadowY: 544 },
  losange: { bodyX: 44.5, shadowX: 175, shadowY: 544 },
  pentagone: { bodyX: 42.5, shadowX: 175, shadowY: 514 },
  fantome: { bodyX: 44, shadowX: 175, shadowY: 554 },
  meduse: { bodyX: 45, shadowX: 175, shadowY: 559 },
  poulpe: { bodyX: 44, shadowX: 175, shadowY: 514 },
};

export interface FeltCardArt {
  world: HTMLImageElement;
  body: HTMLCanvasElement;
  eyes: HTMLImageElement;
  mark: HTMLImageElement;
  placement: FeltPlacement;
  shadowColor: string;
}

export async function loadFeltCardArt(profile: BloubAvatarProfile): Promise<FeltCardArt> {
  const worldUrl = WORLDS[`../../assets/felt-card/world/${profile.shape}.webp`];
  const bodyUrl = BODIES[`../../assets/felt-card/felt/${profile.shape}.webp`];
  const eyesUrl = EYES[`../../assets/felt-card/eyes/${profile.shape}-${profile.expression}.webp`];
  if (!worldUrl || !bodyUrl || !eyesUrl) throw new Error(`The share card has no felt for ${profile.shape}.`);
  const [world, grey, eyes, mark] = await Promise.all([
    loadUrl(worldUrl),
    loadUrl(bodyUrl),
    loadUrl(eyesUrl),
    loadUrl(openBotMark),
  ]);
  return {
    world,
    body: tinted(grey, profile.color),
    eyes,
    mark,
    placement: FELT_PLACEMENTS[profile.shape],
    shadowColor: feltShadowColor(profile.color),
  };
}

const GROUND = [42, 19, 10] as const;

function feltShadowColor(color: string): string {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return `rgb(${GROUND.join(", ")})`;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  const mix = (channel: number, ground: number) => Math.round(channel * 0.44 + ground * 0.2);
  return `rgb(${mix(red, GROUND[0])}, ${mix(green, GROUND[1])}, ${mix(blue, GROUND[2])})`;
}

async function loadUrl(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function tinted(grey: HTMLImageElement, color: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = grey.naturalWidth;
  canvas.height = grey.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The share card cannot be drawn.");
  context.drawImage(grey, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const ramp = tintRamp(color);
  const data = pixels.data;
  for (let index = 0; index < data.length; index += 4) {
    const level = (data[index] ?? 0) * 3;
    data[index] = ramp[level] ?? 0;
    data[index + 1] = ramp[level + 1] ?? 0;
    data[index + 2] = ramp[level + 2] ?? 0;
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}
