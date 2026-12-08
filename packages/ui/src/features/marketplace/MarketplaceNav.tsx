import { Blocks, BookOpen, Bot, Button, TriangleAlert } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Dynamic } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { BrowseLists } from "./MarketplaceBrowse";
import { AppMark } from "./MarketplaceParts";
import { customServerOff } from "./marketplace-model";
import {
  findMarketplaceApp,
  MARKETPLACE_TAB_LABEL,
  MARKETPLACE_TABS,
  type MarketplaceScope,
  type MarketplaceTab,
  ownedApps,
} from "./marketplace-view";

const TAB_ICON = { apps: Blocks, agents: Bot, skills: BookOpen } as const;

export function MarketplaceNav(props: { scope: MarketplaceScope; lists: BrowseLists }) {
  const { t } = useText();
  const nav = () => props.scope.nav;
  const top = () => nav().state.stack.at(-1);
  const yours = () => ownedApps(props.scope.model.apps());
  const topAppId = () => {
    const view = top();
    if (view?.kind !== "app") return undefined;
    return findMarketplaceApp(props.scope.model.apps(), view.id)?.id ?? view.id;
  };
  const appCurrent = (id: string) => (topAppId() === id ? ("page" as const) : undefined);
  const kindCurrent = (tab: MarketplaceTab) => {
    const view = top();
    if (nav().state.tab !== tab || !view) return undefined;
    if (view.kind === "browse") return "page" as const;
    const currentId = topAppId();
    if (yours().some((app) => app.id === currentId)) return undefined;
    return "location" as const;
  };
  return (
    <aside class="marketplace-nav" aria-labelledby="marketplace-nav-title">
      <h2 id="marketplace-nav-title" class="marketplace-nav-title" tabindex={-1}>
        {t("marketplace.title")}
      </h2>
      <nav aria-label={t("marketplace.kinds")}>
        <ul class="settings-modal-nav marketplace-nav-list">
          <For each={MARKETPLACE_TABS}>
            {(tab) => (
              <li>
                <Button
                  type="button"
                  variant="ghost"
                  class="settings-modal-nav-item marketplace-nav-item"
                  data-cuelume-tap="select"
                  aria-current={kindCurrent(tab)}
                  onClick={() => nav().show(tab)}
                >
                  <Dynamic component={TAB_ICON[tab]} aria-hidden="true" />
                  <span>{t(MARKETPLACE_TAB_LABEL[tab])}</span>
                  <Show when={props.lists.searching()}>
                    <span class="marketplace-nav-count">{props.lists.countLabel(tab)}</span>
                  </Show>
                </Button>
              </li>
            )}
          </For>
        </ul>
      </nav>
      <Show when={yours().length > 0}>
        <section class="marketplace-nav-group" aria-labelledby="marketplace-nav-yours">
          <h3 id="marketplace-nav-yours" class="marketplace-nav-heading">
            {t("marketplace.app.yourApps")}
          </h3>
          <ul class="settings-modal-nav marketplace-nav-list">
            <For each={yours()} keyed={(app) => app.id}>
              {(app) => (
                <li>
                  <Button
                    type="button"
                    variant="ghost"
                    class="settings-modal-nav-item marketplace-nav-item marketplace-nav-app"
                    data-cuelume-tap="navigate"
                    aria-current={appCurrent(app().id)}
                    data-off={customServerOff(app()) ? "" : undefined}
                    onClick={() => nav().show("apps", { kind: "app", id: app().id })}
                  >
                    <span class="marketplace-nav-mark">
                      <AppMark app={app()} />
                    </span>
                    <span class="marketplace-nav-name">{app().name}</span>
                    <Show when={customServerOff(app())}>
                      <span class="marketplace-nav-off">{t("marketplace.app.off")}</span>
                    </Show>
                    <Show when={app().status === "attention"}>
                      <TriangleAlert class="marketplace-nav-warning" aria-hidden="true" />
                      <span class="marketplace-visually-hidden">{t("marketplace.app.attention")}</span>
                    </Show>
                  </Button>
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>
    </aside>
  );
}
