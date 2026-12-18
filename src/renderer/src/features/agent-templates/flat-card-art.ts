import type { AvatarColor, AvatarHue } from "@openbot/contracts/ipc";
import { type BloubAvatarProfile, createStaticAvatarSvg } from "@openbot/ui/bloub-avatar";
import openBotMark from "../../assets/felt-card/openbot-mark.svg?url";
import { loadSvg } from "../../avatar-canvas";
import { CARD_PLACEMENTS, type CardArt, cardShadowColor, loadCardImage } from "./card-art";

const WORLDS = import.meta.glob<string>("../../assets/flat-card/world/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const FLAT_BODY_SIZE = 510;

export interface FlatCardAvatar {
  seed: string;
  hue: AvatarHue | null;
  color: AvatarColor | null;
}

export async function loadFlatCardArt(profile: BloubAvatarProfile, avatar: FlatCardAvatar): Promise<CardArt> {
  const worldUrl = WORLDS[`../../assets/flat-card/world/${profile.shape}.webp`];
  if (!worldUrl) throw new Error(`The share card has no flat world for ${profile.shape}.`);
  const [world, body, mark] = await Promise.all([
    loadCardImage(worldUrl),
    loadSvg(createStaticAvatarSvg(avatar.seed, avatar.hue, avatar.color), FLAT_BODY_SIZE),
    loadCardImage(openBotMark),
  ]);
  return {
    world,
    layers: [body],
    mark,
    placement: CARD_PLACEMENTS[profile.shape],
    shadowColor: cardShadowColor(profile.color),
  };
}
