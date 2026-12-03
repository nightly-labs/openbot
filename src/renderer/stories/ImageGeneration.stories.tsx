import type { AttachmentSummary } from "@openbot/contracts/ipc";
import { ImageGeneration, type ImageGenerationProps } from "@openbot/ui/features/conversation/ImageGeneration";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";

const generatedPreview = new URL("../src/assets/openbot-logo-production.png", import.meta.url).href;

const generatedAttachment: AttachmentSummary = {
  id: "generated-image-1",
  name: "generated-image.png",
  size: 184_320,
  kind: "image",
  mimeType: "image/png",
  previewKind: "image",
  previewUrl: generatedPreview,
};

function sampleAttachment(id: string, width: number, height: number, hue: number): AttachmentSummary {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='hsl(${hue} 70% 58%)'/><stop offset='1' stop-color='hsl(${hue + 50} 65% 32%)'/></linearGradient></defs><rect width='100%' height='100%' fill='url(#g)'/></svg>`;
  return {
    id,
    name: `${id}.png`,
    size: 24_000,
    kind: "image",
    mimeType: "image/png",
    previewKind: "image",
    previewUrl: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    width,
    height,
  };
}

const baseArgs: ImageGenerationProps = {
  status: "generating",
  prompt: "A quiet observatory above the clouds at blue hour",
  resolution: "1024 × 1024",
  aspectRatio: "square",
  onPreview: fn(),
  onDownload: fn(),
};

const meta = {
  title: "Conversation/ImageGeneration",
  component: ImageGeneration,
  args: baseArgs,
  parameters: { layout: "centered" },
  render: (storyArgs) => (
    <div style={{ width: "min(440px, 92vw)" }}>
      <ImageGeneration {...storyArgs} />
    </div>
  ),
} satisfies Meta<typeof ImageGeneration>;

export default meta;
type Story = StoryObj<typeof meta>;

export const GeneratingSquare: Story = {};

export const GeneratingPortrait: Story = {
  args: { aspectRatio: "portrait", resolution: "1024 × 1280" },
};

export const GeneratingLandscape: Story = {
  args: { aspectRatio: "landscape", resolution: "1536 × 1024" },
};

export const Completed: Story = {
  args: { status: "completed", attachment: generatedAttachment },
};

export const Failed: Story = {
  args: {
    status: "failed",
    error: "The image provider could not finish this request.",
  },
};

export const Interrupted: Story = {
  args: { status: "interrupted", error: "Generation stopped before the image was ready." },
};

export const LongPrompt: Story = {
  args: {
    prompt:
      "A cinematic editorial still of a glass observatory floating above a sleeping alpine valley, subtle aurora reflections, paper grain, restrained color, soft atmospheric perspective, architectural photography, no text",
  },
};

export const AttachmentNarrow: Story = {
  args: {
    status: "completed",
    presentation: "attachment",
    prompt: "narrow-crop.png",
    attachment: sampleAttachment("narrow-crop", 49, 379, 210),
  },
};

export const AttachmentSmall: Story = {
  args: {
    status: "completed",
    presentation: "attachment",
    prompt: "small-icon.png",
    attachment: sampleAttachment("small-icon", 40, 40, 140),
  },
};

export const AttachmentPortrait: Story = {
  args: {
    status: "completed",
    presentation: "attachment",
    prompt: "portrait.png",
    attachment: sampleAttachment("portrait", 1024, 1536, 280),
  },
};
