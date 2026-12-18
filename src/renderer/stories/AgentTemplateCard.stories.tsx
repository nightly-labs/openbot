import type { AgentTemplatePreview } from "@openbot/contracts/ipc";
import { avatarDefaultSeed } from "@openbot/ui/bloub-avatar";
import { createSignal, onSettled, Show } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { renderAgentTemplateCard } from "../src/features/agent-templates/agent-template-card";
import { storyAgentTemplatePreview } from "../src/preview/agent-template-fixtures";

function CardPreview(props: { preview: () => Promise<AgentTemplatePreview> }) {
  const [url, setUrl] = createSignal<string | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  onSettled(() => {
    let objectUrl: string | undefined;
    void props
      .preview()
      .then(renderAgentTemplateCard)
      .then((bytes) => {
        objectUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
        setUrl(objectUrl);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)));
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  });
  return (
    <div style={{ padding: "24px", background: "var(--openbot-bg-notch)", "min-height": "100vh" }}>
      <Show
        when={url()}
        fallback={<p style={{ color: "var(--openbot-text-primary)" }}>{error() ?? "Drawing the card…"}</p>}
      >
        {(src) => <img src={src()} alt="Agent share card" width={1200} height={630} style={{ display: "block" }} />}
      </Show>
    </div>
  );
}

const meta = {
  title: "Agents/AgentTemplateCard",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const GeneratedAvatar: Story = {
  render: () => <CardPreview preview={async () => storyAgentTemplatePreview("dr-eggbot")} />,
};

export const FlatAvatar: Story = {
  render: () => (
    <CardPreview
      preview={async () => ({
        ...storyAgentTemplatePreview("dr-eggbot"),
        avatarSeed: avatarDefaultSeed("dr-eggbot", "flat"),
      })}
    />
  ),
};

export const FlatPresetColor: Story = {
  render: () => (
    <CardPreview
      preview={async () => ({
        ...storyAgentTemplatePreview("dr-eggbot"),
        avatarSeed: avatarDefaultSeed("dr-eggbot", "flat"),
        avatarColor: "#34479c",
      })}
    />
  ),
};

export const PlushPresetColor: Story = {
  render: () => (
    <CardPreview preview={async () => ({ ...storyAgentTemplatePreview("dr-eggbot"), avatarColor: "#f27ba5" })} />
  ),
};

export const LongName: Story = {
  render: () => (
    <CardPreview
      preview={async () => ({
        ...storyAgentTemplatePreview("launch"),
        name: "Go-to-market launch coordinator for the autumn release",
        avatarSeed: "launch",
        avatarHue: 320,
        title: "",
      })}
    />
  ),
};
