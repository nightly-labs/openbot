import { Show } from "solid-js";
import { appPort } from "../../app-port";
import { usePlatform } from "../../platform";
import { deviceSendShortcut } from "../../send-shortcut-preference";
import { useAgents } from "../agents/agents-context";
import { useServers } from "../servers/servers-context";
import { usePresence } from "../team/team-context";
import { useUsage } from "../usage/usage-context";
import { EmailScreen } from "./EmailScreen";
import {
  serverEmailFeatures,
  serverHasEmail,
  serverHasEmailDefaultMailbox,
  serverHasEmailDrafts,
  serverHasEmailMultiAccount,
  serverHasEmailTemplates,
  serverManagesEmail,
  serverOrdersEmail,
} from "./email-access";
import { desktopEmailHost, type EmailHost } from "./email-port";

const pageHosts = new Map<string, EmailHost>();

function pageHost(serverId: string): EmailHost {
  const known = pageHosts.get(serverId);
  if (known) return known;
  const created = desktopEmailHost(serverId);
  pageHosts.set(serverId, created);
  return created;
}

export function EmailPage(props: { serverId: string }) {
  const { servers, activeServerId } = useServers();
  const usage = useUsage();
  const platform = usePlatform();
  const { modelOptions } = useAgents();
  const { teamPresence } = usePresence();
  const server = () => servers().find((entry) => entry.id === props.serverId);
  const members = () => (activeServerId() === props.serverId ? teamPresence().members : []);
  const allowed = () => usage.emailEnabled() === true && serverHasEmail(server());
  const opensWindow = () => platform.appInfo() !== null && !platform.secondaryWindow;
  return (
    <Show when={allowed() ? props.serverId : null} keyed>
      {(serverId) => (
        <EmailScreen
          host={pageHost(serverId)}
          canManage={() => serverManagesEmail(server())}
          multiAccount={() => serverHasEmailMultiAccount(server())}
          defaultMailbox={() => serverHasEmailDefaultMailbox(server())}
          canReorder={() => serverOrdersEmail(server())}
          features={() => serverEmailFeatures(server())}
          drafts={() => serverHasEmailDrafts(server())}
          templates={() => serverHasEmailTemplates(server())}
          serverId={serverId}
          dictation={{}}
          models={modelOptions}
          sendShortcut={deviceSendShortcut(platform.appInfo()?.platform)}
          people={members}
          onOpenWindow={opensWindow() ? () => void appPort().openEmailWindow({ serverId }) : undefined}
        />
      )}
    </Show>
  );
}
