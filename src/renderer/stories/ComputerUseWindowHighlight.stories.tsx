import { Button } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, onSettled } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ComputerUseAgentCursor } from "../src/features/computer-use/ComputerUseAgentCursor";
import { ComputerUseWindowHighlight } from "../src/features/computer-use/ComputerUseWindowHighlight";

function MockWindow(props: { children?: JSX.Element; dark?: boolean; title?: string }) {
  return (
    <div class="highlight-story-desktop">
      <div class={`highlight-story-window${props.dark ? " highlight-story-window-dark" : ""}`}>
        <div class="highlight-story-titlebar">
          <span class="highlight-story-traffic" />
          <span class="highlight-story-traffic" />
          <span class="highlight-story-traffic" />
          <span class="highlight-story-window-title">{props.title ?? "Notes"}</span>
        </div>
        <div class="highlight-story-body">
          <p>Quarterly review</p>
          <p class="highlight-story-muted">
            The agent is filling this window in. The tint has to stay light enough to read every line of it, and the rim
            has to stay findable without looking for it.
          </p>
          <div class="highlight-story-field">Type the summary here</div>
        </div>
        {props.children}
      </div>
    </div>
  );
}

const meta = {
  title: "Computer Use/WindowHighlight",
  component: ComputerUseWindowHighlight,
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta<typeof ComputerUseWindowHighlight>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Highlighted: Story = {
  render: () => (
    <main class="foundation-story">
      <MockWindow>
        <ComputerUseWindowHighlight windowTitle="Notes" />
      </MockWindow>
    </main>
  ),
};

export const SquareWindow: Story = {
  render: () => (
    <main class="foundation-story">
      <div class="highlight-story-square">
        <MockWindow title="Terminal">
          <ComputerUseWindowHighlight windowTitle="Terminal" cornerRadius={0} />
        </MockWindow>
      </div>
    </main>
  ),
};

export const DarkWindow: Story = {
  render: () => (
    <main class="foundation-story">
      <MockWindow dark title="Terminal">
        <ComputerUseWindowHighlight windowTitle="Terminal" />
      </MockWindow>
    </main>
  ),
};

export const WithAgentCursor: Story = {
  render: () => (
    <main class="foundation-story">
      <MockWindow>
        <ComputerUseWindowHighlight windowTitle="Notes" />
        <ComputerUseAgentCursor x={64} y={150} />
      </MockWindow>
    </main>
  ),
};

const CURSOR_STOPS = [
  { x: 64, y: 150 },
  { x: 300, y: 14 },
  { x: 120, y: 70 },
  { x: 360, y: 160 },
];

function TravellingCursor() {
  const [stop, setStop] = createSignal(0);
  onSettled(() => {
    const timer = setInterval(() => setStop((index) => (index + 1) % CURSOR_STOPS.length), 1500);
    return () => clearInterval(timer);
  });
  const point = () => CURSOR_STOPS[stop()] ?? { x: 64, y: 150 };
  return <ComputerUseAgentCursor x={point().x} y={point().y} />;
}

export const AgentCursorMoving: Story = {
  render: () => (
    <main class="foundation-story">
      <MockWindow>
        <ComputerUseWindowHighlight windowTitle="Notes" />
        <TravellingCursor />
      </MockWindow>
    </main>
  ),
};

const USER_WINDOW = { x: 380, y: 200, width: 300, height: 220 };

function overlap(
  one: { x: number; y: number; width: number; height: number },
  other: { x: number; y: number; width: number; height: number },
) {
  const x = Math.max(one.x, other.x);
  const y = Math.max(one.y, other.y);
  const width = Math.min(one.x + one.width, other.x + other.width) - x;
  const height = Math.min(one.y + one.height, other.y + other.height) - y;
  return width > 0 && height > 0 ? [{ x, y, width, height }] : [];
}

function CursorPlayground() {
  const [frame, setFrame] = createSignal({ x: 120, y: 120 });
  const [size, setSize] = createSignal({ width: 0, height: 0 });
  const [point, setPoint] = createSignal({ x: 220, y: 260 });
  const [pressedAt, setPressedAt] = createSignal<number>();
  const [hidden, setHidden] = createSignal(false);
  const covered = createMemo(() => overlap({ ...frame(), ...size() }, USER_WINDOW));
  let notes!: HTMLDivElement;
  let drag: { x: number; y: number } | null = null;
  onSettled(() => {
    const observer = new ResizeObserver(() => setSize({ width: notes.offsetWidth, height: notes.offsetHeight }));
    observer.observe(notes);
    return () => observer.disconnect();
  });
  const aim = (event: PointerEvent) => {
    if (event.target instanceof Element && event.target.closest("button, .highlight-story-titlebar")) return;
    setPoint({ x: event.clientX, y: event.clientY });
    setPressedAt(event.timeStamp);
  };
  const grab = (event: PointerEvent) => {
    drag = { x: event.clientX, y: event.clientY };
    if (event.currentTarget instanceof Element) event.currentTarget.setPointerCapture(event.pointerId);
  };
  const pull = (event: PointerEvent) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag = { x: event.clientX, y: event.clientY };
    setFrame((current) => ({ x: current.x + dx, y: current.y + dy }));
    setPoint((current) => ({ x: current.x + dx, y: current.y + dy }));
  };
  return (
    <main class="highlight-story-stage" onPointerDown={aim}>
      <div
        ref={notes}
        class="highlight-story-window highlight-story-floating"
        style={{ left: `${frame().x}px`, top: `${frame().y}px` }}
      >
        <div
          class="highlight-story-titlebar"
          onPointerDown={grab}
          onPointerMove={pull}
          onPointerUp={() => {
            drag = null;
          }}
        >
          <span class="highlight-story-traffic" />
          <span class="highlight-story-traffic" />
          <span class="highlight-story-traffic" />
          <span class="highlight-story-window-title">Notes</span>
        </div>
        <div class="highlight-story-body">
          <p>Click anywhere to send the cursor there. Drag this title bar to move the window.</p>
          <div class="highlight-story-field">Type the summary here</div>
        </div>
        <ComputerUseWindowHighlight
          windowTitle="Notes"
          color="#3b93f0"
          width={size().width}
          height={size().height}
          covered={covered().map((area) => ({ ...area, x: area.x - frame().x, y: area.y - frame().y }))}
        />
      </div>
      <div
        class="highlight-story-user-window"
        style={{
          left: `${USER_WINDOW.x}px`,
          top: `${USER_WINDOW.y}px`,
          width: `${USER_WINDOW.width}px`,
          height: `${USER_WINDOW.height}px`,
        }}
      >
        Mail
      </div>
      <div class="highlight-story-controls">
        <Button size="sm" variant="secondary" onClick={() => setHidden((value) => !value)}>
          {hidden() ? "Show cursor" : "Hide cursor"}
        </Button>
      </div>
      <ComputerUseAgentCursor
        x={point().x}
        y={point().y}
        anchor={frame()}
        pressedAt={pressedAt()}
        covered={covered()}
        hidden={hidden()}
        name="Scout"
        color="#3b93f0"
      />
    </main>
  );
}

export const AgentCursorMotion: Story = {
  render: () => <CursorPlayground />,
};

export const AgentCursorOnDark: Story = {
  render: () => (
    <main class="foundation-story">
      <MockWindow dark title="Terminal">
        <ComputerUseWindowHighlight windowTitle="Terminal" />
        <ComputerUseAgentCursor x={64} y={150} />
      </MockWindow>
    </main>
  ),
};

export const TwoAgents: Story = {
  render: () => (
    <main class="foundation-story foundation-story-row">
      <MockWindow>
        <ComputerUseWindowHighlight windowTitle="Notes" color="#3b93f0" />
        <ComputerUseAgentCursor x={64} y={150} name="Scout" color="#3b93f0" />
      </MockWindow>
      <MockWindow dark title="Terminal">
        <ComputerUseWindowHighlight windowTitle="Terminal" color="#f0b429" name="Release manager for the mobile app" />
      </MockWindow>
    </main>
  ),
};

export const CoveredByAnotherWindow: Story = {
  render: () => (
    <main class="foundation-story">
      <MockWindow>
        <ComputerUseWindowHighlight
          windowTitle="Notes"
          width={420}
          height={300}
          covered={[{ x: 210, y: 150, width: 260, height: 200 }]}
        />
        <div class="highlight-story-cover">Mail</div>
      </MockWindow>
    </main>
  ),
};

export const WithAndWithout: Story = {
  render: () => (
    <main class="foundation-story foundation-story-row">
      <MockWindow />
      <MockWindow>
        <ComputerUseWindowHighlight windowTitle="Notes" />
      </MockWindow>
    </main>
  ),
};
