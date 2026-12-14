import type { AgentStatus, ScreenAskRect } from "@openbot/contracts/ipc";
import { createSignal, onSettled, Show } from "solid-js";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { dockAgent } from "../src/features/agent-dock/agent-dock-presentation";
import { hostSetupProviderProps } from "../src/features/onboarding/host-setup-provider-props";
import { ServerOnboarding } from "../src/features/onboarding/ServerOnboarding";
import { ScreenSelection } from "../src/features/screen-ask/ScreenSelection";
import type { ScreenPoint } from "../src/features/screen-ask/screen-targets";
import { requireFixture, STORY_AGENTS } from "./fixtures";
import {
  FakeProviderDownloads,
  lazyProviderAgentStatus,
  lazyProviders,
  MockedOnboardingApi,
} from "./onboarding-fixture";

const meta = {
  title: "Screen Ask/ScreenSelection",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const research = requireFixture(
  STORY_AGENTS.find((agent) => agent.id === "research"),
  "Research",
);
const agent = dockAgent(research);

const providerStatus: AgentStatus = {
  ...lazyProviderAgentStatus,
  providers: lazyProviders.map((option) =>
    option.id === "opencode" ? { ...option, state: "sign-in-required", version: "1.18.27" } : option,
  ),
};

function viewport() {
  return { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
}

function SelectAreaStory() {
  const [view, setView] = createSignal(viewport());
  const [selection, setSelection] = createSignal<ScreenAskRect | null>(null);
  const [open, setOpen] = createSignal(true);
  const start = { x: window.innerWidth / 2 + 56, y: window.innerHeight / 2 - 52 };
  let backdrop!: HTMLDivElement;

  function target(point: ScreenPoint) {
    const areas = backdrop.querySelectorAll(
      ".onboarding-panel button, .onboarding-next, h1, .onboarding-description, .provider-picker-option",
    );
    let best: ScreenAskRect | null = null;
    for (const area of areas) {
      const rect = area.getBoundingClientRect();
      if (point.x < rect.left || point.x >= rect.right || point.y < rect.top || point.y >= rect.bottom) continue;
      if (!best || rect.width * rect.height < best.width * best.height) {
        best = { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      }
    }
    return best;
  }

  function close() {
    setSelection(null);
    setOpen(false);
  }

  onSettled(() => {
    const resize = () => setView(viewport());
    const focusSelection = (event: PointerEvent) => {
      if (event.target instanceof HTMLElement && event.target.matches(".screen-selection") && !document.hasFocus()) {
        event.target.focus({ preventScroll: true });
      }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (selection()) setSelection(null);
        else close();
      }
      if (event.altKey && event.code === "Space") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("resize", resize);
    window.addEventListener("pointerover", focusSelection);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerover", focusSelection);
      window.removeEventListener("keydown", key);
    };
  });

  return (
    <div style={{ height: "100%" }}>
      <div ref={backdrop} inert={open()} style={{ height: "100%", isolation: "isolate" }}>
        <MockedOnboardingApi>
          <FakeProviderDownloads
            initialAgentStatus={providerStatus}
            render={(settings) => (
              <ServerOnboarding
                serverName="OpenBot"
                setup={hostSetupProviderProps(settings)}
                onClose={fn()}
                onContinue={fn()}
              />
            )}
          />
        </MockedOnboardingApi>
      </div>
      <Show when={open()}>
        <ScreenSelection
          welcome={false}
          onDismissWelcome={() => {}}
          view={view()}
          workArea={view()}
          cursor={start}
          agent={agent}
          targets={target}
          selection={selection()}
          disabled={false}
          onSelect={(rect) => setSelection(rect)}
          onDrag={() => {}}
          onClose={close}
        />
      </Show>
    </div>
  );
}

export const SelectArea: Story = { render: () => <SelectAreaStory /> };
