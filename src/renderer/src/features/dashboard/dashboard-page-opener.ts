import type { ServerSummary } from "@openbot/contracts/ipc";
import { currentText } from "@openbot/ui/text";
import { actionToast } from "../../action-toast";
import { appPort } from "../../app-port";
import { usePlatform } from "../../platform";
import { useUsage } from "../usage/usage-context";
import { serverHasDashboardPages } from "./dashboard-access";
import { requestDashboardPage } from "./dashboard-pages-store";
import { dashboardPort } from "./dashboard-port";

export type DashboardPageOpener = (pageId: string, trigger: HTMLElement | null) => void;

export function useDashboardPageOpener(server: () => ServerSummary | undefined): () => DashboardPageOpener | undefined {
  const platform = usePlatform();
  const usage = useUsage();
  return () => {
    const current = server();
    if (platform.landingPreview || !current || !serverHasDashboardPages(current)) return undefined;
    const serverId = current.id;
    return (pageId, trigger) => {
      if (platform.secondaryWindow) {
        void dashboardPort()
          .storage.getDashboardPage({ pageId }, serverId)
          .then((page) => {
            if (!page) {
              actionToast.error(currentText().t("dashboard.error.pageDeleted"));
              return;
            }
            requestDashboardPage(serverId, pageId);
            return appPort().openDashboardWindow({ serverId });
          })
          .catch(() => actionToast.error(currentText().t("dashboard.error.load")));
        return;
      }
      requestDashboardPage(serverId, pageId);
      usage.openDashboard(serverId, trigger);
    };
  };
}
