import type { Page } from "playwright-core";

declare global {
  interface Window {
    __STORYBOOK_ADDONS_CHANNEL__?: {
      emit<Args>(event: "updateStoryArgs", payload: { storyId: string; updatedArgs: Args }): void;
    };
  }
}

export function updateStoryArgs<Args>(page: Page, storyId: string, updatedArgs: Args): Promise<void> {
  return page.evaluate(
    ({ storyId, updatedArgs }) => {
      const channel = window.__STORYBOOK_ADDONS_CHANNEL__;
      if (!channel) throw new Error("Storybook has no channel.");
      channel.emit("updateStoryArgs", { storyId, updatedArgs });
    },
    { storyId, updatedArgs },
  );
}
