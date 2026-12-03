import { cubicBezier } from "./chart-motion";

export const SWEEP_EASE = cubicBezier(0, 0.85, 1, 0.15);

export function seededUnit(seed: number, index: number, salt: number): number {
  const modulus = 2_147_483_647;
  const split = 65_536;
  const mulMod = (a: number, b: number) =>
    (((a * Math.floor(b / split)) % modulus) * split + a * (b % split)) % modulus;
  let state = (Math.abs(Math.trunc(seed)) * 7919 + index * 104_729 + salt * 1_299_709 + 1) % modulus;
  for (let round = 0; round < 4; round += 1) {
    state = (mulMod(state, state) + 1_013_904_223) % modulus;
    state = mulMod(state, 48_271);
  }
  return (state / (modulus - 1)) * 2 - 1;
}
