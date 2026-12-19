import { createMemo, createSignal, For } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { numericCell } from "../src/chart-format";
import { Sparkline, type SparklineProps } from "../src/Sparkline";
import { ChartFrame } from "./ChartFrame";
import {
  agentActivity,
  agentTokens,
  channelMessages,
  creditsSpent,
  routineRuns,
  type StatTile,
  statTiles,
  toolCalls,
} from "./compact-data";
import "./compact-stories.css";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1, signDisplay: "always" });
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

function SparklineBox(props: SparklineProps) {
  return (
    <div class="compact-story-box">
      <Sparkline {...props} />
    </div>
  );
}

const meta = {
  title: "Charts/Sparkline",
  component: Sparkline,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  render: (args) => <SparklineBox {...args} />,
  argTypes: {
    data: { control: false },
    formatValue: { control: false },
    formatX: { control: false },
    onHoverChange: { control: false },
  },
  args: {
    title: "Tokens per day for Research Scout",
    label: "Tokens",
    data: agentTokens,
    x: "day",
    xLabel: "Day",
    value: "tokens",
  },
} satisfies Meta<typeof Sparkline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Line: Story = {};

export const Area: Story = {
  args: {
    title: "Channel messages per day",
    label: "Messages",
    data: channelMessages,
    value: "messages",
    variant: "area",
    color: "var(--chart-2)",
  },
};

export const Bar: Story = {
  args: {
    title: "Routine runs per day",
    label: "Runs",
    data: routineRuns,
    value: "runs",
    variant: "bar",
    color: "var(--chart-4)",
  },
};

export const EndDot: Story = {
  args: {
    title: "Credits spent per day",
    label: "Credits",
    data: creditsSpent,
    value: "credits",
    endDot: true,
    color: "var(--chart-3)",
  },
};

export const HoverValue: Story = {
  args: {
    title: "Tool calls per hour",
    label: "Tool calls",
    data: toolCalls,
    x: "hour",
    xLabel: "Hour",
    value: "calls",
    hoverValue: true,
    height: 40,
  },
};

export const GradientCrosshair: Story = {
  args: { variant: "area", crosshair: "gradient", endDot: true },
};

export const StepCurve: Story = {
  args: {
    title: "Routine runs per day",
    label: "Runs",
    data: routineRuns,
    value: "runs",
    curve: "step",
    crosshair: "solid",
    color: "var(--chart-4)",
  },
};

export const StatTiles: Story = {
  render: () => (
    <div class="compact-story-tiles">
      <For each={statTiles} keyed={false}>
        {(tile) => <StatTileView tile={tile()} />}
      </For>
    </div>
  ),
};

export const DenseGrid: Story = {
  name: "200 sparklines",
  render: () => (
    <div class="compact-story-tiles">
      <For
        each={Array.from({ length: Math.ceil(200 / statTiles.length) }, () => statTiles)
          .flat()
          .slice(0, 200)}
        keyed={false}
      >
        {(tile) => <StatTileView tile={tile()} />}
      </For>
    </div>
  ),
};

export const AgentTable: Story = {
  render: () => (
    <table class="compact-story-table">
      <thead>
        <tr>
          <th scope="col">Agent</th>
          <th scope="col">Runs, last 14 days</th>
          <th scope="col" class="compact-story-number">
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        <For each={agentActivity} keyed={false}>
          {(entry) => (
            <tr>
              <th scope="row">{entry().agent}</th>
              <td class="compact-story-spark">
                <Sparkline
                  title={`Runs per day for ${entry().agent}`}
                  label="Runs"
                  data={entry().rows}
                  x="day"
                  value="runs"
                  height={24}
                  syncId="agent-table"
                />
              </td>
              <td class="compact-story-number">{whole.format(entry().runs)}</td>
            </tr>
          )}
        </For>
      </tbody>
    </table>
  ),
};

function StatTileView(props: { tile: StatTile }) {
  const [hovered, setHovered] = createSignal<number | null>(null);
  const values = createMemo(() => props.tile.rows.map((row) => numericCell(row[props.tile.key]) ?? 0));
  const total = createMemo(() => values().reduce((sum, value) => sum + value, 0));
  const change = createMemo(() => {
    const list = values();
    const half = Math.floor(list.length / 2);
    const before = list.slice(0, half).reduce((sum, value) => sum + value, 0);
    const after = list.slice(list.length - half).reduce((sum, value) => sum + value, 0);
    return before === 0 ? 0 : (after - before) / before;
  });
  const shownValue = () => {
    const index = hovered();
    return index === null ? total() : (values()[index] ?? 0);
  };
  const caption = () => {
    const index = hovered();
    const day = index === null ? undefined : props.tile.rows[index]?.day;
    return day instanceof Date ? dayFormat.format(day) : `Last ${props.tile.rows.length} days`;
  };
  const display = () => {
    const value = shownValue();
    const text = value >= 10_000 ? compact.format(value) : whole.format(value);
    return props.tile.unit === "credits" ? `${text} credits` : text;
  };
  return (
    <section class="compact-story-tile">
      <div class="compact-story-tile-head">
        <h3 class="compact-story-tile-title">{props.tile.title}</h3>
        <span class={["compact-story-change", { "is-down": change() < 0 }]}>{percent.format(change())}</span>
      </div>
      <div class="compact-story-tile-value">{display()}</div>
      <div class="compact-story-tile-caption">{caption()}</div>
      <Sparkline
        title={`${props.tile.title} per day`}
        label={props.tile.title}
        data={props.tile.rows}
        x="day"
        value={props.tile.key}
        variant={props.tile.variant}
        height={40}
        endDot={props.tile.variant !== "bar"}
        onHoverChange={setHovered}
      />
    </section>
  );
}
