import type { ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { MOCK_DASHBOARD_ALL_CHARTS } from "../src/preview/mock-dashboard";
import { STORY_SNAPSHOTS } from "./fixtures";

function reply(finding: string, id: string): string {
  const chart = MOCK_DASHBOARD_ALL_CHARTS.cards.find((card) => card.id === id)?.body;
  if (chart?.kind !== "chart") throw new Error(`Missing chart for ${id}`);
  return [finding, "", "```chart", chart.source, "```"].join("\n");
}

function message(id: string, author: "user" | "assistant", text: string, minute: number): ConversationMessage {
  return {
    id,
    author,
    source: author,
    text,
    createdAt: new Date(Date.UTC(2026, 10, 30, 9, minute)).toISOString(),
    status: "completed",
  };
}

function chartSnapshots(messages: ConversationMessage[]): Record<string, ConversationSnapshot> {
  const chief = STORY_SNAPSHOTS.chief;
  if (!chief) throw new Error("Story snapshots need the Chief agent.");
  return {
    ...STORY_SNAPSHOTS,
    chief: { ...chief, messages },
  };
}

export function usageSnapshots() {
  return chartSnapshots([
    message("chart-question-runs", "user", "How much did our agents work over the last 12 weeks?", 10),
    message(
      "chart-reply-runs",
      "assistant",
      reply("Weekly runs rose from 139 to 231. Research had the largest increase.", "line"),
      11,
    ),
    message("chart-question-tokens", "user", "Which providers used the most tokens this month?", 14),
    message(
      "chart-reply-tokens",
      "assistant",
      reply("Claude used the most tokens this month. Codex was second.", "bar-horizontal"),
      15,
    ),
  ]);
}

export function forecastSnapshots() {
  return chartSnapshots([
    message("chart-question-balance", "user", "Why did our cash balance fall?", 10),
    message(
      "chart-reply-balance",
      "assistant",
      reply("Parts and rent cost $650. Sales brought in $600, so the balance fell by $50.", "waterfall"),
      11,
    ),
    message("chart-question-forecast", "user", "How do the weekend estimates compare with this week?", 14),
    message(
      "chart-reply-forecast",
      "assistant",
      reply("Both weekend estimates are below Friday’s 93 deliveries and in the usual range.", "forecast"),
      15,
    ),
  ]);
}
