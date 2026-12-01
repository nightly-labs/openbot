import { createSignal, onCleanup, untrack } from "solid-js";
import type { AnswerStep } from "./result-waves";

const ANSWER_DWELL_MS = 1200;

export type HoldAnswer = ((held: boolean) => void) | undefined;

export function createAnswerHold(hold: () => HoldAnswer) {
  const [step, setStep] = createSignal<AnswerStep>("pending");
  let held = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const release = () => {
    clearTimeout(timer);
    if (!held) return;
    held = false;
    untrack(hold)?.(false);
  };

  onCleanup(release);

  return {
    step,
    begin() {
      const keep = untrack(hold);
      if (!keep) return;
      held = true;
      keep(true);
    },
    answered(next: Exclude<AnswerStep, "pending">) {
      if (held) setStep(next);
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
