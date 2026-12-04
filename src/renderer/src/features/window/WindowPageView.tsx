import { JevonianPanel } from "@openbot/ui/features/jevonian/JevonianPanel";
import { useText } from "@openbot/ui/text";
import { Loading, Match, Show, Switch } from "solid-js";
import { AgentUsagePanel, CrmPage, EmailPage, LibraryPanel, WorkflowsPage } from "../../lazy-views";
import { SkillsMarketplace } from "../../WorkspaceOverlays";
import { useAgents } from "../agents/agents-context";
import { desktopJevonianCalls } from "../jevonian/desktop-jevonian";
import { SchedulePanel } from "../schedule/SchedulePanel";
import { useServers } from "../servers/servers-context";
import { UsageMachine } from "../usage/UsageMachine";
import { useUsage } from "../usage/usage-context";
import { CreditsPage } from "./CreditsPage";
import { SettingsPage } from "./SettingsPage";
import { type SettingsKind, useWindowPage } from "./window-page-context";

export function WindowPageView() {
  const { t } = useText();
  const windowPage = useWindowPage();
  const usage = useUsage();
  const { servers } = useServers();
  const { agentList, modelOptions } = useAgents();
  const settingsKind = (): SettingsKind | null => {
    const page = windowPage.page();
    if (page === "settings") return "personal";
    return page === "server-settings" ? "server" : null;
  };
  const hostName = (serverId: string) =>
    servers().find((server) => server.id === serverId)?.name ?? t("app.page.serverFallback");
  return (
    <Show
      when={windowPage.page() !== "pricing"}
      fallback={<div class="window-page-portal" ref={windowPage.setPricingMount} />}
    >
      <Show when={windowPage.page() !== "credits"} fallback={<CreditsPage />}>
        <Show
          when={settingsKind() ? null : usage.state.serverId}
          fallback={
            <Show when={settingsKind()} keyed fallback={<SkillsMarketplace />}>
              {(kind) => <SettingsPage kind={kind} />}
            </Show>
          }
        >
          {(serverId) => (
            <Switch
              fallback={
                <Loading>
                  <AgentUsagePanel
                    serverId={serverId()}
                    hostName={hostName(serverId())}
                    agentId={usage.state.agentId}
                    onBack={usage.closeUsage}
                    machine={<UsageMachine serverId={serverId()} />}
                  />
                </Loading>
              }
            >
              <Match when={usage.state.view === "schedule"}>
                <SchedulePanel serverId={serverId()} hostName={hostName(serverId())} onBack={usage.closeUsage} />
              </Match>
              <Match when={usage.state.view === "workflows"}>
                <Loading>
                  <WorkflowsPage serverId={serverId()} />
                </Loading>
              </Match>
              <Match when={usage.state.view === "library"}>
                <Loading>
                  <LibraryPanel serverId={serverId()} />
                </Loading>
              </Match>
              <Match when={usage.state.view === "crm"}>
                <Loading>
                  <CrmPage serverId={serverId()} />
                </Loading>
              </Match>
              <Match when={usage.state.view === "email"}>
                <Loading>
                  <EmailPage serverId={serverId()} />
                </Loading>
              </Match>
              <Match when={usage.state.view === "jevonian"}>
                <JevonianPanel
                  api={desktopJevonianCalls(serverId())}
                  modelOptions={modelOptions()}
                  agents={agentList()}
                  hostName={hostName(serverId())}
                  navigationRequest={usage.jevonianRequest()}
                  onBack={usage.closeUsage}
                />
              </Match>
            </Switch>
          )}
        </Show>
      </Show>
    </Show>
  );
}
