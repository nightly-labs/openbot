import { createEffect, createMemo } from "solid-js";
import { createSimpleContext } from "../../simple-context";
import { useServers } from "../servers/servers-context";
import { localCustomAgentsApi } from "./custom-agents-port";
import { createCustomAgentsStore } from "./stores/custom-agents-store";

const CustomAgents = createSimpleContext({
  name: "Custom agents",
  init: () => {
    const store = createCustomAgentsStore(localCustomAgentsApi);
    const { servers } = useServers();
    const hasLocalServer = createMemo(() => servers().some((server) => server.kind === "local"));
    createEffect(hasLocalServer, (available) => {
      if (available) void store.refreshCustomAgents().catch(() => undefined);
    });
    return store;
  },
});

export const CustomAgentsProvider = CustomAgents.provider;
export const useCustomAgents = CustomAgents.use;
