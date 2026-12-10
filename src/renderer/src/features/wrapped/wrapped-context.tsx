import { SERVER_RECAP_EDITION } from "@openbot/contracts/ipc";
import { SERVER_RECAP_CAPABILITY } from "@openbot/contracts/team-protocol/server-recap-v1";
import { untrack } from "solid-js";
import { usePlatform } from "../../platform";
import { createSimpleContext } from "../../simple-context";
import { useServers } from "../servers/servers-context";
import { createWrappedController } from "./wrapped-controller";
import { wrappedPort } from "./wrapped-port";

export const { provider: WrappedProvider, use: useWrapped } = createSimpleContext({
  name: "WrappedContext",
  init: () => {
    const platform = usePlatform();
    const { activeServerId, activeServerSupportsCapability } = useServers();
    const serverId = untrack(activeServerId) ?? undefined;
    return createWrappedController({
      serverId: () => (platform.secondaryWindow ? undefined : serverId),
      supported: () => activeServerSupportsCapability(SERVER_RECAP_CAPABILITY),
      load: (id) => wrappedPort().agent.getServerRecap({ year: SERVER_RECAP_EDITION.year }, id),
    });
  },
});
