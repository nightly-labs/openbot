import { createEffect, createSignal } from "solid-js";
import type { EmailHost } from "./email-port";

export interface EmailMailboxOption {
  id: string;
  label: string;
}

export interface EmailMailboxOptions {
  options: () => readonly EmailMailboxOption[];
}

export function createEmailMailboxOptions(host: () => EmailHost | undefined): EmailMailboxOptions {
  const [options, setOptions] = createSignal<readonly EmailMailboxOption[]>([]);
  let generation = 0;
  createEffect(host, (current) => {
    generation += 1;
    setOptions([]);
    if (!current) return;
    const read = () => {
      const request = generation;
      current.overview().then(
        (overview) => {
          if (request === generation)
            setOptions(
              overview.accounts.map((account) => ({
                id: account.id,
                label: account.name || account.address,
              })),
            );
        },
        () => undefined,
      );
    };
    read();
    const stop = current.onChanged(read);
    return () => {
      generation += 1;
      stop();
    };
  });
  return { options };
}
