import { AppLoadingShell } from "@openbot/ui/features/account/AppLoadingShell";
import { Loading, lazy, onSettled } from "solid-js";
import { WebSlowLoadNotice } from "../../src/renderer/src/features/web-client/WebSlowLoadNotice";
import { showSavedAppearance } from "../../src/renderer/src/features/web-client/web-appearance-preference";
import { markSoftwareRendering } from "../../src/renderer/src/software-rendering";
import "../../src/renderer/src/features/web-client/web-client.css";

const WebApp = lazy(async () => {
  const app = await import("@openbot/renderer-web");
  await app.loadSavedLanguage().catch(() => undefined);
  return { default: app.WebApp };
});

const LoadingScreen = lazy(async () => ({
  default: (await import("@openbot/ui/features/account/AppLoadingScreen")).AppLoadingScreen,
}));

function StartingApp() {
  return (
    <div class="web-app">
      <Loading fallback={<AppLoadingShell />}>
        <LoadingScreen />
      </Loading>
      <WebSlowLoadNotice startsWait />
    </div>
  );
}

export function BrowserAppPage() {
  onSettled(showSavedAppearance);
  onSettled(markSoftwareRendering);
  return (
    <div id="root">
      <Loading fallback={<StartingApp />}>
        <WebApp />
      </Loading>
    </div>
  );
}
