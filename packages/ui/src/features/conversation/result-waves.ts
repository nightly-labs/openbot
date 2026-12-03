import type { WaveStyleInput } from "../../distortion-wave";
import type { WaveTone } from "./wave-tones";

export interface ResultWaveTransition {
  source: string;
  tone: WaveTone;
  waveStyle: WaveStyleInput;
  sweep?: "top";
}

const PRIMARY_BUTTON = ".ui-block-actions > .ui-button:last-child";
const SECONDARY_BUTTON = ".ui-block-actions > .ui-button:first-child";
const CARD_ICON = ".ui-block-icon";
export const MEDIA_STAGE = ":is(.image-generation-stage, .media-generation-stage)";

const RESULT_RING: WaveStyleInput = {
  strength: 0.85,
  rimStrength: 0.95,
  rimWidth: 18,
  swell: 18,
  amplitude: 28,
  hairlineWhite: 0.5,
  rimFade: 1.5,
  hairlineLinger: 0.2,
  hairlineFade: 1.2,
  particleCount: 160,
  particleSize: 2.2,
  particleReach: 160,
  particleFlight: 28,
};

const FAIL_RING: WaveStyleInput = {
  ...RESULT_RING,
  strength: 0.7,
  amplitude: 18,
  hairlineWhite: 0.2,
  particleCount: 60,
  particleReach: 90,
  particleFlight: 14,
};

const ANSWER_BEAT: WaveStyleInput = {
  strength: 0.5,
  rimStrength: 0.55,
  travel: 2,
  rimFade: 1.2,
  hairlineLinger: 0.4,
  hairlineFade: 1,
  particleCount: 0,
  particleLife: 0.6,
};

const DECLINE_BEAT: WaveStyleInput = { ...ANSWER_BEAT, strength: 0.4, rimStrength: 0.4, hairlineWhite: 0 };

export const ANSWERED: ResultWaveTransition = { source: PRIMARY_BUTTON, tone: "accent", waveStyle: ANSWER_BEAT };
export const DECLINED: ResultWaveTransition = { source: SECONDARY_BUTTON, tone: "muted", waveStyle: DECLINE_BEAT };
export const SUCCEEDED: ResultWaveTransition = { source: CARD_ICON, tone: "success", waveStyle: RESULT_RING };
export const FAILED: ResultWaveTransition = { source: CARD_ICON, tone: "danger", waveStyle: FAIL_RING };
export const MEDIA_READY: ResultWaveTransition = {
  source: MEDIA_STAGE,
  tone: "success",
  waveStyle: RESULT_RING,
  sweep: "top",
};
export const MEDIA_FAILED: ResultWaveTransition = {
  source: MEDIA_STAGE,
  tone: "danger",
  waveStyle: FAIL_RING,
  sweep: "top",
};

export type AnswerStep = "pending" | "accepted" | "declined";

export function answerTransition(from: string, to: string): ResultWaveTransition | null {
  if (from !== "pending") return null;
  if (to === "accepted") return ANSWERED;
  if (to === "declined") return DECLINED;
  return null;
}

export type MediaStep = "generating" | "completed" | "failed" | "interrupted";

export function mediaTransition(from: string, to: string): ResultWaveTransition | null {
  if (from !== "generating") return null;
  if (to === "completed") return MEDIA_READY;
  if (to === "failed") return MEDIA_FAILED;
  return null;
}

export function paymentRecordTransition(from: string, to: string): ResultWaveTransition | null {
  if (from !== "sending") return null;
  if (to === "paid") return SUCCEEDED;
  if (to === "failed" || to === "uncertain") return FAILED;
  return null;
}

const SIGN_IN_WAITS = new Set(["sign-in", "checking"]);

export function signInTransition(from: string, to: string): ResultWaveTransition | null {
  if (SIGN_IN_WAITS.has(from) && (to === "signed-in" || to === "not-needed")) return SUCCEEDED;
  if (from === "signed-in" && to === "sent") return ANSWERED;
  if (from === "not-needed" && to === "not-needed-sent") return ANSWERED;
  return null;
}
