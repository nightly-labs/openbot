import { BuyCreditsPage } from "@openbot/ui/features/credits/BuyCreditsPage";
import { createCreditsStore } from "@openbot/ui/features/credits/credits-store";
import { createEffect, untrack } from "solid-js";
import { appPort } from "../../app-port";
import { useCreditModels } from "../credits/credits-context";
import { useWindowPage } from "./window-page-context";

export function CreditsPage() {
  const windowPage = useWindowPage();
  const creditModels = useCreditModels();
  const store = createCreditsStore(
    () => appPort().credits,
    () => windowPage.page() === "credits",
    windowPage.adoptCredits,
  );
  createEffect(windowPage.creditsChanges, (changes) => {
    if (changes > 0 && untrack(windowPage.page) === "credits") void store.load();
  });
  return (
    <BuyCreditsPage
      store={store}
      initialServerId={windowPage.creditsServerId()}
      serverPictures={windowPage.creditServerPictures}
      headerFrame="window"
      billingDetails={appPort().billing}
      models={creditModels()}
      onClose={() => windowPage.showAgents()}
    />
  );
}
