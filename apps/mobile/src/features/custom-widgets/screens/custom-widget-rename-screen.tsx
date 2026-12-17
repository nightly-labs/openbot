import { CUSTOM_WIDGET_LIMITS, customWidgetText } from "@openbot/contracts/custom-widgets";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useEffect, useRef, useState } from "react";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";
import { useCustomWidgetChange, useCustomWidgetServers } from "../model/use-custom-widgets";

export function CustomWidgetRenameScreen() {
  const { t, errorMessage } = useText();
  const { serverId, widgetId } = useLocalSearchParams<{ serverId: string; widgetId: string }>();
  const groups = useCustomWidgetServers();
  const group = groups.find((item) => item.server.id === serverId);
  const widget = group?.widgets?.find((item) => item.id === widgetId);
  const change = useCustomWidgetChange(serverId);
  const [initialName, setInitialName] = useState(widget?.name ?? "");
  const [name, setName] = useState(initialName);
  const touched = useRef(false);
  const loadedName = widget?.name;
  useEffect(() => {
    if (loadedName === undefined || touched.current) return;
    setInitialName(loadedName);
    setName(loadedName);
  }, [loadedName]);
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCause, setErrorCause] = useState<unknown>();
  const pending = useRef(false);
  const trimmed = customWidgetText(name);
  const dirty = trimmed !== customWidgetText(initialName);
  const available = Boolean(group?.online && group.supported && widget);
  const valid = trimmed.length > 0 && trimmed.length <= CUSTOM_WIDGET_LIMITS.name;
  useDiscardGuard(!finished && (dirty || saving), { busy: () => pending.current });
  useEffect(() => {
    if (finished) router.back();
  }, [finished]);

  async function save() {
    if (!available || !valid || !dirty || pending.current || finished) return;
    pending.current = true;
    setSaving(true);
    setError(null);
    try {
      await change({ type: "rename", widgetId, name: trimmed });
      void haptics.notification("success");
      setFinished(true);
    } catch (cause) {
      void haptics.notification("error");
      setError(errorMessage(cause, t("mobile.widget.custom.settings.renameFailed")));
      setErrorCause(cause);
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <SheetScrollView
      className="bg-sheet"
      contentContainerClassName="gap-5 px-5 pb-safe-offset-5 pt-5"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
    >
      <SheetSaveAction
        dirty={dirty}
        canSave={available && valid && !finished}
        pending={saving}
        label={t("mobile.widget.custom.settings.renameSave")}
        onSave={() => void save()}
      />
      <SheetFormField
        label={t("mobile.widget.custom.settings.name")}
        value={name}
        onChangeText={(value) => {
          touched.current = true;
          setName(value);
          if (error) setError(null);
        }}
        editable={!saving}
        maxLength={CUSTOM_WIDGET_LIMITS.name}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void save()}
      />
      {!available ? (
        <Typography.Paragraph className="text-muted">
          {t("mobile.widget.custom.settings.renameUnavailable")}
        </Typography.Paragraph>
      ) : null}
      <SaveError error={error} cause={errorCause} />
    </SheetScrollView>
  );
}
