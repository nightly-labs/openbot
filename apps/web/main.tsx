import "./reload-chunks";
import { rememberPromotionCode } from "@openbot/contracts/promotion-code";
import { rememberReferralCode } from "@openbot/contracts/referral";
import { Button } from "@openbot/ui/button";
import { installPointerFocusGuard } from "@openbot/ui/pointer-focus";
import { useText } from "@openbot/ui/text";
import { render } from "@solidjs/web";
import { Errored } from "solid-js";
import { createBrowserAppPage } from "./BrowserAppPage";

const BrowserAppPage = createBrowserAppPage(() => import("@openbot/renderer-web"));

function ReloadApp() {
  const { t } = useText();
  return (
    <main class="app-loading" role="alert">
      <Button onClick={() => window.location.reload()}>{t("webClient.slowLoad.reload")}</Button>
    </main>
  );
}

installPointerFocusGuard();
rememberPromotionCode(() => window.localStorage, window.location.href, Date.now());
rememberReferralCode(() => window.localStorage, window.location.href, Date.now());

render(
  () => (
    <Errored fallback={() => <ReloadApp />}>
      <BrowserAppPage />
    </Errored>
  ),
  document.body,
);
