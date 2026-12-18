import type { SupportedAvatarSilhouetteId } from "@openbot/ui/bloub-avatar";

export interface CardPlacement {
  bodyX: number;
  shadowX: number;
  shadowY: number;
}

export const CARD_PLACEMENTS: Record<SupportedAvatarSilhouetteId, CardPlacement> = {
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

export interface CardArt {
  world: HTMLImageElement;
  layers: readonly CanvasImageSource[];
  mark: HTMLImageElement;
  placement: CardPlacement;
  shadowColor: string;
}

const GROUND = [42, 19, 10] as const;

export function cardShadowColor(color: string): string {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return `rgb(${GROUND.join(", ")})`;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  const mix = (channel: number, ground: number) => Math.round(channel * 0.44 + ground * 0.2);
  return `rgb(${mix(red, GROUND[0])}, ${mix(green, GROUND[1])}, ${mix(blue, GROUND[2])})`;
}

export async function loadCardImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
