import { Button, ChevronRight, Cloud, Heading, History, Link2, Monitor, ServerPlushLogo, Settings } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

interface EmptyWorkspaceProps {
  onCreate: () => void;
  onJoin: () => void;
  hostedAvailable: boolean;
  onHosted: () => void;
  onSettings: () => void;
  recovery?: JSX.Element;
}

function ServerChoice(props: { icon: JSX.Element; label: string; onClick: () => void }) {
  return (
    <Button class="workspace-server-choice" variant="ghost" onClick={props.onClick}>
      {props.icon}
      <span>{props.label}</span>
      <ChevronRight class="workspace-server-chevron" aria-hidden="true" />
    </Button>
  );
}

export function RestoreServerButton(props: { onRestore: () => void }) {
  const { t } = useText();
  return (
    <Button variant="ghost" size="sm" onClick={props.onRestore}>
      <History aria-hidden="true" />
      {t("server.local.restore")}
    </Button>
  );
}

export function EmptyWorkspace(props: EmptyWorkspaceProps) {
  const { t } = useText();
  return (
    <div class="workspace-no-servers">
      <div class="workspace-server-start">
        <div class="workspace-server-logos" aria-hidden="true" dir="ltr">
          <ServerPlushLogo seed="start" />
          <ServerPlushLogo seed="local" />
          <ServerPlushLogo seed="join" />
        </div>
        <Heading as="h1" size="lg" class="workspace-server-title">
          {t("server.rail.add")}
        </Heading>
        <div class="workspace-server-choices">
          <ServerChoice
            icon={<Monitor aria-hidden="true" />}
            label={t("server.local.createTitle")}
            onClick={props.onCreate}
          />
          <ServerChoice icon={<Link2 aria-hidden="true" />} label={t("server.join.title")} onClick={props.onJoin} />
          <Show when={props.hostedAvailable}>
            <ServerChoice
              icon={<Cloud aria-hidden="true" />}
              label={t("settings.tab.hostedServers.title")}
              onClick={props.onHosted}
            />
          </Show>
        </div>
        <div class="workspace-server-utilities">
          {props.recovery}
          <Button variant="ghost" size="sm" onClick={props.onSettings}>
            <Settings aria-hidden="true" />
            {t("app.settingsPage.title")}
          </Button>
        </div>
      </div>
    </div>
  );
}
