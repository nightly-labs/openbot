import "../../web/reload-chunks";
import { createRouter } from "@tanstack/solid-router";
import { cspNonce } from "./lib/csp-nonce";
import { routeTree } from "./routeTree.gen";

function textCatalogOf(loaderData: unknown): string | undefined {
  if (typeof loaderData !== "object" || loaderData === null || !("textCatalog" in loaderData)) return undefined;
  return typeof loaderData.textCatalog === "string" ? loaderData.textCatalog : undefined;
}

export function getRouter() {
  const nonce = cspNonce();
  const router = createRouter({
    routeTree,
    defaultPreload: "intent",
    ssr: nonce === undefined ? {} : { nonce },
    dehydrate: (): { textCatalog: string | undefined } => ({
      textCatalog: router.state.matches.map((match) => textCatalogOf(match.loaderData)).find(Boolean),
    }),
    hydrate: async (data: { textCatalog?: string | undefined }) => {
      if (import.meta.env.SSR) return;
      const locale = data.textCatalog;
      if (!locale || locale === "en") return;
      const { loadLocale, TRANSLATED_LOCALES } = await import("@openbot/i18n");
      const translated = TRANSLATED_LOCALES.find((item) => item === locale);
      if (translated) await loadLocale(translated).catch(() => undefined);
    },
  });
  return router;
}

declare module "@tanstack/solid-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
