import { ServerRail } from "@openbot/ui/features/servers/ServerRail";
import { Show } from "solid-js";
import { playActionSound } from "../../action-sounds";
import { useLayout } from "../../layout";
import { usePlatform } from "../../platform";
import { createNumberedShortcuts } from "../window/workspace-shortcuts";
import { useServerActions } from "./server-actions";

export function WorkspaceServerRail() {
  const platform = usePlatform();
  const layout = useLayout();
  const {
    orderedServers,
    reorder,
    select,
    add,
    addMenuCreateLocal,
    addMenuInstallServer,
    addCreatesServer,
    hiddenServers,
    callbacks,
  } = useServerActions();

  createNumberedShortcuts("switchServer", (index) => {
    if (platform.landingPreview || !platform.appInfo()) return false;
    const server = orderedServers()[index];
    if (!server) return false;
    if (!server.active) {
      playActionSound("navigate");
      select(server.id);
    }
    return true;
  });

  return (
    <Show when={layout.serverRailVisible()}>
      <ServerRail
        servers={orderedServers()}
        onSelect={select}
        onReorder={reorder}
        onAdd={add}
        onCreateLocal={addMenuCreateLocal()}
        onInstallServer={addMenuInstallServer()}
        addCreatesServer={addCreatesServer()}
        hiddenServers={hiddenServers()}
        {...callbacks}
      />
    </Show>
  );
}
