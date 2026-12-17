import { createEffect, createSignal } from "solid-js";

export interface SwitchChoice {
  shown: (saved: boolean) => boolean;
  choose: (next: boolean, save: () => Promise<boolean>) => void;
}

export function createSwitchChoice(scope: () => unknown): SwitchChoice {
  const [chosen, setChosen] = createSignal<boolean | undefined>(undefined);
  let latest = 0;
  createEffect(scope, () => {
    latest += 1;
    setChosen(undefined);
  });
  return {
    shown: (saved) => chosen() ?? saved,
    choose(next, save) {
      const click = ++latest;
      setChosen(next);
      void save().finally(() => {
        if (click === latest) setChosen(undefined);
      });
    },
  };
}
