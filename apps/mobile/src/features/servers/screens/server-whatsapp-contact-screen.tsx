import { MESSAGING_LIMITS, parseWhatsAppPhoneNumber } from "@openbot/contracts/ipc";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import { useConnectorAction, useServerConnectors } from "@/features/servers/model/use-server-connectors";
import { SettingsContent, SettingsNote } from "@/features/settings/components/settings-content";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { useText } from "@/shared/lib/text";

const PHONE_PLACEHOLDER = "+44 7700 900123";

export function ServerWhatsAppContactScreen() {
  const { t, errorMessage } = useText();
  const { serverId, workspaceId } = useLocalSearchParams<{ serverId: string; workspaceId: string }>();
  const { server, whatsappAvailable, whatsapp } = useServerConnectors(serverId, null);
  const { addWhatsAppSender } = useMobileWorkspaceActions();
  const whatsappCause = useServerUnavailableCause(serverId, (checks) => checks.canManageWhatsAppConnector(serverId));
  const action = useConnectorAction(whatsapp.refetch);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [invalid, setInvalid] = useState(false);
  if (!server || !whatsappAvailable || !workspaceId)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        cause={workspaceId ? whatsappCause : null}
        message={whatsappCause === "permission" ? t("mobile.server.connectors.unavailable") : undefined}
      />
    );
  const add = () => {
    const id = parseWhatsAppPhoneNumber(phone);
    if (!id) {
      setInvalid(true);
      return;
    }
    void action
      .perform(async () => {
        await addWhatsAppSender({ workspaceId, sender: { kind: "contact", id, name: name.trim() } }, server.id);
      })
      .then((done) => {
        if (done && router.canGoBack()) router.back();
      });
  };
  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={phone.trim().length > 0}
        canSave
        pending={action.busy}
        label={t("mobile.server.connectors.whatsapp.add")}
        onSave={add}
      />
      <SettingsNote>{t("mobile.server.connectors.whatsapp.contactDescription")}</SettingsNote>
      <SaveError
        error={
          action.error
            ? errorMessage(
                action.error,
                t("mobile.server.connectors.actionFailed", { name: t("mobile.server.connectors.whatsapp.title") }),
              )
            : null
        }
        cause={action.error ?? undefined}
        className="-mt-4 px-4"
      />
      <SheetFormField
        label={t("mobile.server.connectors.whatsapp.phoneLabel")}
        placeholder={PHONE_PLACEHOLDER}
        inputMode="tel"
        autoCorrect={false}
        autoFocus
        isRequired
        editable={!action.busy}
        value={phone}
        hint={t(
          invalid
            ? "mobile.server.connectors.whatsapp.phoneInvalid"
            : "mobile.server.connectors.whatsapp.phoneDescription",
        )}
        onChangeText={(value) => {
          setPhone(value);
          setInvalid(false);
          action.reset();
        }}
      />
      <SheetFormField
        label={t("mobile.server.connectors.whatsapp.contactName")}
        autoCorrect={false}
        maxLength={MESSAGING_LIMITS.name}
        editable={!action.busy}
        value={name}
        hint={t("mobile.server.connectors.whatsapp.contactNameDescription")}
        returnKeyType="done"
        onChangeText={setName}
        onSubmitEditing={() => {
          if (phone.trim()) add();
        }}
      />
    </SettingsContent>
  );
}
