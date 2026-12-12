import { createLazyFileRoute } from "@tanstack/solid-router";
import { createClientOnlyFn } from "@tanstack/solid-start";
import { createBrowserAppPage } from "../../../web/BrowserAppPage";

const loadWebApp = createClientOnlyFn(() => import("@openbot/renderer-web"));

export const Route = createLazyFileRoute("/app")({ component: createBrowserAppPage(loadWebApp) });
