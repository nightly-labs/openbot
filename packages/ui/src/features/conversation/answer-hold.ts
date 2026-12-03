import { createSignal, onCleanup, untrack } from "solid-js";
import type { AnswerStep } from "./result-waves";

const ANSWER_DWELL_MS = 1200;

export type HoldAnswer = ((held: boolean) => void) | undefined;

export function createAnswerHold(hold: () => HoldAnswer) {
  const [step, setStep] = createSignal<AnswerStep>("pending");
  let kept: ((held: boolean) => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const release = () => {
    clearTimeout(timer);
    const keep = kept;
    kept = null;
    keep?.(false);
  };

  onCleanup(release);

  return {
    step,
    begin() {
      const keep = untrack(hold);
      if (!keep) return;
      kept = keep;
      keep(true);
    },
    answered(next: Exclude<AnswerStep, "pending">) {
      if (kept) setStep(next);
    },
    release,
    settle(shown: AnswerStep, waved: boolean) {
      if (shown === "pending") return;
      if (!waved) {
        release();
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(release, ANSWER_DWELL_MS);
    },
  };
}
