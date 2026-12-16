import type { AttachmentSummary, ConversationNearPayment, NearPaymentState } from "@openbot/contracts/ipc";
import { Button } from "@openbot/ui";
import { ImageGeneration } from "@openbot/ui/features/conversation/ImageGeneration";
import { McpSignInCard, type McpSignInCardState } from "@openbot/ui/features/conversation/McpSignInCard";
import { ResultWave } from "@openbot/ui/features/conversation/ResultWave";
import { type MediaStep, mediaTransition } from "@openbot/ui/features/conversation/result-waves";
import { NearPaymentRecordCard } from "@openbot/ui/features/vault/NearPaymentRecordCard";
import type { JSX } from "@solidjs/web";
import { createSignal, For } from "solid-js";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";

const PICTURE: AttachmentSummary = {
  id: "result-wave-picture",
  name: "plush-fishing.webp",
  size: 48_000,
  kind: "image",
  mimeType: "image/webp",
  previewKind: "image",
  previewUrl: new URL("../../../packages/ui/src/assets/plush/fishing-still.webp", import.meta.url).href,
};

const PAYMENT: ConversationNearPayment = {
  domain: "api.exa.ai",
  amount: "0.40",
  symbol: "USDC",
  reason: "Search credits for the source check",
  state: "sending",
  automatic: false,
  transactionHash: null,
  detail: null,
};

interface StepChoice<S extends string> {
  label: string;
  step: S;
}

function StepButtons<S extends string>(props: { choices: StepChoice<S>[]; onChoose: (step: S) => void }) {
  return (
    <div style={{ display: "flex", gap: "var(--openbot-space-2)" }}>
      <For each={props.choices}>
        {(choice) => (
          <Button type="button" size="sm" variant="secondary" onClick={() => props.onChoose(choice.step)}>
            {choice.label}
          </Button>
        )}
      </For>
    </div>
  );
}

function Frame(props: { children: JSX.Element }) {
  return (
    <main
      style={{
        display: "grid",
        gap: "var(--openbot-space-4)",
        width: "min(560px, 100vw)",
        padding: "var(--openbot-space-4)",
      }}
    >
      {props.children}
    </main>
  );
}

function PaymentRecordWave() {
  const [state, setState] = createSignal<NearPaymentState>("sending");
  const payment = () => ({
    ...PAYMENT,
    state: state(),
    detail: state() === "failed" ? "The wallet refused the transfer." : null,
  });
  return (
    <Frame>
      <NearPaymentRecordCard payment={payment()} onOpenLink={fn()} />
      <StepButtons
        choices={[
          { label: "Sending", step: "sending" },
          { label: "Paid", step: "paid" },
          { label: "Failed", step: "failed" },
        ]}
        onChoose={setState}
      />
    </Frame>
  );
}

function SignInWave() {
  const [state, setState] = createSignal<McpSignInCardState>("checking");
  return (
    <Frame>
      <McpSignInCard
        name="example"
        address="https://example.com/mcp"
        state={state()}
        notNeededText="example works now without a sign-in."
        onSignIn={fn()}
        onContinue={() => setState(state() === "not-needed" ? "not-needed-sent" : "sent")}
      />
      <StepButtons
        choices={[
          { label: "Checking", step: "checking" },
          { label: "Sign in", step: "sign-in" },
          { label: "Signed in", step: "signed-in" },
          { label: "Not needed", step: "not-needed" },
        ]}
        onChoose={setState}
      />
    </Frame>
  );
}

function ImageWave() {
  const [step, setStep] = createSignal<MediaStep>("generating");
  const attachment = (current: MediaStep) => (current === "completed" ? PICTURE : undefined);
  const error = (current: MediaStep) =>
    current === "failed" ? "The image provider could not finish this request." : undefined;
  return (
    <Frame>
      <ResultWave
        media
        step={step()}
        transition={mediaTransition}
        render={(current) => (
          <ImageGeneration
            status={current()}
            prompt="A plush toy fishing from a small wooden pier at sunset"
            resolution="480 × 480"
            aspectRatio="square"
            attachment={attachment(current())}
            error={error(current())}
            onPreview={fn()}
            onDownload={fn()}
          />
        )}
      />
      <StepButtons
        choices={[
          { label: "Generating", step: "generating" },
          { label: "Ready", step: "completed" },
          { label: "Failed", step: "failed" },
        ]}
        onChoose={setStep}
      />
    </Frame>
  );
}

const meta = {
  title: "Conversation/Result wave",
  parameters: { layout: "centered", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const PaymentRecord: Story = { render: () => <PaymentRecordWave /> };
export const AppSignIn: Story = { render: () => <SignInWave /> };
export const Image: Story = { render: () => <ImageWave /> };
