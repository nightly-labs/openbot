import {
  Button,
  ConfirmDialog,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  SettingsSection,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, Show } from "solid-js";
import { RestoreServerButton } from "./EmptyWorkspace";
import { useServers } from "./servers-context";
import { serversPort } from "./servers-port";

export function DefaultServerRecovery(props: { compact?: boolean }) {
  const { t, errorMessage } = useText();
  const { recoveryAvailable, refreshRecovery } = useServers();
  const [operation, setOperation] = createSignal<"restore" | "discard" | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  const discard = () => operation() === "discard";
  const label = () => (discard() ? t("server.local.discard") : t("server.local.restore"));
  const description = () => (discard() ? t("server.local.discardDescription") : t("server.local.restoreDescription"));
  function close() {
    if (discard() && error()) refreshRecovery();
    setOperation(null);
    setError(null);
  }
  async function confirm() {
    setError(null);
    try {
      if (discard()) await serversPort().localServers.discardDefault();
      else await serversPort().localServers.restoreDefault();
      close();
      refreshRecovery();
    } catch (failure) {
      setError(errorMessage(failure, t("server.settings.actionFailed")));
    }
  }
  return (
    <Show when={recoveryAvailable()}>
      <Show
        when={props.compact}
        fallback={
          <SettingsSection title={t("server.local.deletedDefault")}>
            <ItemGroup class="settings-modal-card">
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("server.local.restore")}</ItemTitle>
                  <ItemDescription>{t("server.local.retention")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button size="sm" variant="outline" onClick={() => setOperation("restore")}>
                    {t("server.local.restore")}
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setOperation("discard")}>
                    {t("server.local.discard")}
                  </Button>
                </ItemActions>
              </Item>
            </ItemGroup>
          </SettingsSection>
        }
      >
        <RestoreServerButton onRestore={() => setOperation("restore")} />
      </Show>
      <ConfirmDialog
        open={operation() !== null}
        tone={discard() ? "destructive" : "default"}
        initialFocus="cancel"
        title={label()}
        confirmLabel={label()}
        description={description()}
        error={error() ?? undefined}
        onCancel={close}
        onConfirm={confirm}
      />
    </Show>
  );
}
