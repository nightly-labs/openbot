import { IconButton } from "@openbot/ui";
import * as icons from "@openbot/ui/icons";
import { For } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";

const meta = {
  title: "Foundations/Icons",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

export const Gallery: StoryObj<typeof meta> = {
  render: () => (
    <main class="foundation-story">
      <div class="foundation-story-row">
        <For each={Object.entries(icons)}>
          {([name, Icon]) => (
            <IconButton label={name} title={name} variant="ghost">
              <Icon />
            </IconButton>
          )}
        </For>
      </div>
    </main>
  ),
};
