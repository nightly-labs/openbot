import { isString } from "./runtime-values";

export type AvatarColor = `#${string}`;

const AVATAR_COLOR_PATTERN = /^#[0-9a-f]{6}$/;

export function isAvatarColor(value: unknown): value is AvatarColor {
  return isString(value) && AVATAR_COLOR_PATTERN.test(value);
}
