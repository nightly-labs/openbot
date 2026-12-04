import type { DashboardCard } from "@openbot/contracts/ipc";
import { currentText } from "@openbot/ui/text";

export function dashboardUpdatePrompt(card: DashboardCard): string {
  return currentText().t("dashboard.askUpdate.prompt", { title: card.title, id: card.id });
}
