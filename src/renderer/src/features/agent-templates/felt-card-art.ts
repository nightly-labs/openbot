import { tintRamp } from "@norbert_bodziony/bloub/plush";
import type { BloubAvatarProfile } from "@openbot/ui/bloub-avatar";
import openBotMark from "../../assets/felt-card/openbot-mark.svg?url";
import { CARD_PLACEMENTS, type CardArt, cardShadowColor, loadCardImage } from "./card-art";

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

export async function loadFeltCardArt(profile: BloubAvatarProfile): Promise<CardArt> {
  const worldUrl = WORLDS[`../../assets/felt-card/world/${profile.shape}.webp`];
  const bodyUrl = BODIES[`../../assets/felt-card/felt/${profile.shape}.webp`];
  const eyesUrl = EYES[`../../assets/felt-card/eyes/${profile.shape}-${profile.expression}.webp`];
  if (!worldUrl || !bodyUrl || !eyesUrl) throw new Error(`The share card has no felt for ${profile.shape}.`);
  const [world, grey, eyes, mark] = await Promise.all([
    loadCardImage(worldUrl),
    loadCardImage(bodyUrl),
    loadCardImage(eyesUrl),
    loadCardImage(openBotMark),
  ]);
  return {
    world,
    layers: [tinted(grey, profile.color), eyes],
    mark,
    placement: CARD_PLACEMENTS[profile.shape],
    shadowColor: cardShadowColor(profile.color),
  };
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
