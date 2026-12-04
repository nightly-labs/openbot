import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { GanttChart } from "../src/GanttChart";
import { ChartFrame } from "./ChartFrame";
import { ganttToday, projectDeadline, projectGroups, projectPlan, routineRuns, runGroups } from "./gantt-data";

const meta = {
  title: "Charts/Gantt",
  component: GanttChart,
  decorators: [(Story) => <ChartFrame>{<Story />}</ChartFrame>],
  argTypes: {
    tasks: { control: false },
    groups: { control: false },
    deadline: { control: false },
    onScaleChange: { control: false },
    scale: { control: "inline-radio", options: ["day", "week", "month"] },
    links: { control: "inline-radio", options: ["solid", "dashed", "none"] },
  },
  args: {
    title: "Settings sync project plan",
    tasks: projectPlan,
    groups: projectGroups,
    today: ganttToday,
    deadline: projectDeadline,
    scale: "week",
  },
} satisfies Meta<typeof GanttChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ProjectPlan: Story = { args: { revealed: true, progressLabels: true } };

export const DashedLinks: Story = { args: { revealed: true, links: "dashed" } };

export const DayScale: Story = { args: { scale: "day", revealed: true } };

export const MonthScale: Story = { args: { scale: "month", revealed: true, progressLabels: true } };

export const StartLabels: Story = { args: { revealed: true, track: false, startLabels: true } };

export const RoutineRuns: Story = {
  args: {
    title: "Routine runs this week",
    labelTitle: "Routine",
    tasks: routineRuns,
    groups: runGroups,
    deadline: undefined,
    scale: "day",
    scales: ["day", "week"],
    revealed: true,
    links: "none",
    track: false,
    rowHeight: 40,
    barHeight: 16,
    barRadius: 4,
  },
};

export const Static: Story = { args: { revealed: true, animate: false } };

export const Loading: Story = { args: { loading: true } };
