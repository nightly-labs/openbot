import type { ChartRow } from "../src/chart-types";

export const tokensByAgent: readonly ChartRow[] = [
  { agent: "Research agent", tokens: 1_284_000 },
  { agent: "Support triage", tokens: 862_400 },
  { agent: "Release notes", tokens: 431_900 },
  { agent: "Inbox digest", tokens: 297_300 },
  { agent: "Code review", tokens: 188_600 },
];

export const tokensByProvider: readonly ChartRow[] = [
  { provider: "Claude", tokens: 2_140_000 },
  { provider: "Codex", tokens: 1_310_000 },
  { provider: "Grok", tokens: 486_000 },
  { provider: "Other", tokens: 212_000 },
];

export const providerColors: Readonly<Record<string, string>> = {
  Claude: "var(--openbot-chart-series-claude)",
  Codex: "var(--openbot-chart-series-codex)",
  Grok: "var(--openbot-chart-series-grok)",
  Other: "var(--openbot-chart-series-other)",
};

export const toolCallsByTool: readonly ChartRow[] = [
  { tool: "Browser", calls: 1_842 },
  { tool: "Shell", calls: 1_315 },
  { tool: "File edit", calls: 966 },
  { tool: "Web search", calls: 604 },
  { tool: "MCP: Linear", calls: 288 },
  { tool: "MCP: Slack", calls: 141 },
];

export const creditBudgets: readonly ChartRow[] = [
  { agent: "Research agent", used: 418, budget: 600 },
  { agent: "Support triage", used: 362, budget: 400 },
  { agent: "Release notes", used: 96, budget: 250 },
  { agent: "Inbox digest", used: 71, budget: 100 },
];

export const routineCompletion: readonly ChartRow[] = [
  { routine: "Morning briefing", runs: 28 },
  { routine: "Inbox cleanup", runs: 22 },
  { routine: "Weekly report", runs: 17 },
];

const hourlyFailures = [0, 0, 1, 0, 0, 0, 1, 2, 3, 2, 4, 3, 2, 5, 3, 2, 4, 3, 1, 2, 1, 0, 1, 0];
const hourlySuccesses = [4, 3, 2, 2, 3, 6, 14, 26, 41, 52, 58, 61, 49, 55, 62, 57, 48, 39, 27, 21, 15, 11, 8, 6];

export const runsByHour: readonly ChartRow[] = hourlySuccesses.map((succeeded, hour) => ({
  hour: `${String(hour).padStart(2, "0")}:00`,
  succeeded,
  failed: hourlyFailures[hour] ?? 0,
}));

export const runsByWeekday: readonly ChartRow[] = [
  { day: "Mon", chats: 182, routines: 96, channels: 41 },
  { day: "Tue", chats: 205, routines: 102, channels: 58 },
  { day: "Wed", chats: 231, routines: 99, channels: 63 },
  { day: "Thu", chats: 214, routines: 108, channels: 52 },
  { day: "Fri", chats: 176, routines: 91, channels: 47 },
  { day: "Sat", chats: 64, routines: 38, channels: 12 },
  { day: "Sun", chats: 51, routines: 36, channels: 9 },
];

export const tokensByAgentType: readonly ChartRow[] = [
  { agent: "Code review", input: 92_000, output: 41_000, cached: 55_600 },
  { agent: "Inbox digest", input: 141_000, output: 38_300, cached: 118_000 },
  { agent: "Release notes", input: 188_000, output: 96_900, cached: 147_000 },
  { agent: "Support triage", input: 402_000, output: 151_400, cached: 309_000 },
  { agent: "Research agent", input: 611_000, output: 224_000, cached: 449_000 },
];
