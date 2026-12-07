import { VOICE_AUDIO_LIMITS } from "@openbot/contracts/ipc";

const LIVE_SEGMENT_SAMPLES = 20 * VOICE_AUDIO_LIMITS.sampleRate;
const LIVE_SPLIT_SEARCH_SAMPLES = 5 * VOICE_AUDIO_LIMITS.sampleRate;
const SPLIT_WINDOW_SAMPLES = VOICE_AUDIO_LIMITS.sampleRate / 50;
const NO_SPACE_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

export function liveSegmentEnd(samples: Float32Array, start: number): number | null {
  const limit = start + LIVE_SEGMENT_SAMPLES;
  if (samples.length <= limit) return null;
  let end = limit;
  let quietest = Number.POSITIVE_INFINITY;
  for (
    let windowStart = limit - SPLIT_WINDOW_SAMPLES;
    windowStart >= limit - LIVE_SPLIT_SEARCH_SAMPLES;
    windowStart -= SPLIT_WINDOW_SAMPLES
  ) {
    let energy = 0;
    for (let index = windowStart; index < windowStart + SPLIT_WINDOW_SAMPLES; index += 1)
      energy += (samples[index] ?? 0) ** 2;
    if (energy < quietest) {
      quietest = energy;
      end = windowStart + SPLIT_WINDOW_SAMPLES / 2;
    }
  }
  return end;
}

export function joinTranscriptText(left: string, right: string): string {
  if (!left || !right) return left || right;
  const noSpace = NO_SPACE_SCRIPT.test(left.at(-1) ?? "") && NO_SPACE_SCRIPT.test(right[0] ?? "");
  return noSpace ? `${left}${right}` : `${left} ${right}`;
}
