import { Button, RefreshCw, TriangleAlert } from "@openbot/ui";
import { SettingsPanel, SettingsPanelHeader } from "@openbot/ui/components/SettingsPanel";
import { useText } from "@openbot/ui/text";

export interface AgentSettingsUnavailableProps {
  width: number;
  maxWidth: number | (() => number);
  onResize: (width: number) => void;
  onResizeEnd: (width: number) => void;
  preferredWidth?: (() => number) | undefined;
  onRetry: () => void;
  onClose: () => void;
}

export function AgentSettingsUnavailable(props: AgentSettingsUnavailableProps) {
  const { t } = useText();
  return (
    <SettingsPanel
      id="settings-side-panel"
      label={t("agentSettings.label")}
      width={props.width}
      maxWidth={props.maxWidth}
      onResize={props.onResize}
      onResizeEnd={props.onResizeEnd}
      preferredWidth={props.preferredWidth}
    >
      <SettingsPanelHeader
        title={t("agentSettings.title")}
        paneRoot
        onClose={props.onClose}
        closeLabel={t("agentSettings.closeDetails")}
      />
      <div class="settings-panel-load-failed" role="alert">
        <TriangleAlert class="settings-panel-load-failed-icon" aria-hidden="true" />
        <p class="settings-panel-load-failed-title">{t("agentSettings.loadFailed")}</p>
        <Button type="button" size="sm" variant="secondary" onClick={() => props.onRetry()}>
          <RefreshCw class="settings-panel-load-failed-button-icon" aria-hidden="true" />
          {t("common.tryAgain")}
        </Button>
      </div>
    </SettingsPanel>
  );
}
