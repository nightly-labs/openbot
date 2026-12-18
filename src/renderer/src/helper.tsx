import { installPointerFocusGuard } from "@openbot/ui/pointer-focus";
import { render } from "@solidjs/web";
import { syncAppearance } from "./appearance-choice";
import "./dev-worktree";
import { AgentDockSurface } from "./features/agent-dock/AgentDockSurface";
import { BrowserDockSurface } from "./features/browser/BrowserDockSurface";
import { ComputerUseHighlightSurface } from "./features/computer-use/ComputerUseHighlightSurface";
import { ComputerUsePermissionGuide } from "./features/computer-use/ComputerUsePermissionGuide";
import { ComputerUsePermissionHelp, permissionFromQuery } from "./features/computer-use/ComputerUsePermissionHelp";
import { ChatChartProvider } from "./features/conversation/chat-chart";
import { DynamicIslandSurface } from "./features/dynamic-island/DynamicIslandSurface";
import { ScreenAskSurface } from "./features/screen-ask/ScreenAskSurface";
import { SelectionSpeechPopup } from "./features/speech/SelectionSpeechPopup";
import { I18nProvider } from "./i18n-context";
import { syncLogoColor } from "./logo-color";
import { markSoftwareRendering } from "./software-rendering";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Renderer root element was not found.");
}

installPointerFocusGuard();
markSoftwareRendering();

const query = new URLSearchParams(window.location.search);
const surface = query.get("surface");
if (surface) document.documentElement.dataset.surface = surface;
if (surface !== "dynamic-island") syncAppearance({ sweep: false });
syncLogoColor();
render(() => {
  if (surface === "dynamic-island")
    return (
      <I18nProvider waitForLanguage>
        <DynamicIslandSurface />
      </I18nProvider>
    );
  if (surface === "browser-dock")
    return (
      <I18nProvider waitForLanguage>
        <BrowserDockSurface />
      </I18nProvider>
    );
  if (surface === "agent-dock" || surface === "screen-ask")
    return (
      <I18nProvider waitForLanguage>
        <ChatChartProvider>{surface === "screen-ask" ? <ScreenAskSurface /> : <AgentDockSurface />}</ChatChartProvider>
      </I18nProvider>
    );
  if (surface === "selection-speech")
    return (
      <I18nProvider waitForLanguage>
        <SelectionSpeechPopup />
      </I18nProvider>
    );
  if (surface === "computer-use-highlight")
    return (
      <I18nProvider waitForLanguage>
        <ComputerUseHighlightSurface />
      </I18nProvider>
    );
  if (surface === "computer-use-permission-guide") return <ComputerUsePermissionGuide />;
  if (surface === "computer-use-permission-help")
    return (
      <I18nProvider waitForLanguage>
        <ComputerUsePermissionHelp
          permission={permissionFromQuery(window.location.search)}
          sunshine={query.get("application") === "sunshine"}
          screenAsk={query.get("application") === "screen-ask"}
        />
      </I18nProvider>
    );
  throw new Error(`Unknown helper surface: ${String(surface)}.`);
}, root);
