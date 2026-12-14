import { router } from "expo-router";
import { Typography } from "heroui-native";
import { useEffect, useRef, useState } from "react";
import type { HostSettingQuery } from "@/features/servers/components/host-setting-pages";
import { SettingsContent } from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { RetryLine } from "@/shared/components/states/state-views";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";

const AMOUNT_MAX_LENGTH = 6;

export function wholeNumberOf(text: string, valid: (value: number) => boolean): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return valid(value) ? value : null;
}

interface AmountSetting<T> {
  saving: boolean;
  failure: SaveFailure | null;
  query: HostSettingQuery;
  loadFailed: string;
  save: (operation: () => Promise<T>) => void;
}

export function HostAmountForm<T>({
  label,
  unit,
  saved,
  parse,
  invalidMessage,
  setting,
  send,
}: {
  label: string;
  unit: string;
  saved: number | undefined;
  parse: (text: string) => number | null;
  invalidMessage: string;
  setting: AmountSetting<T>;
  send: (amount: number) => Promise<T>;
}) {
  const { errorMessage } = useText();
  const [draft, setDraft] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const finished = useRef(false);
  const text = draft ?? (saved === undefined ? "" : String(saved));
  const amount = parse(text);
  const dirty = draft !== null && amount !== saved;
  useDiscardGuard(dirty || setting.saving, { busy: () => setting.saving });

  useEffect(() => {
    if (!submitted || setting.saving) return;
    setSubmitted(false);
    if (setting.failure || finished.current) return;
    finished.current = true;
    router.back();
  }, [submitted, setting.saving, setting.failure]);

  function save() {
    if (amount === null || !dirty || setting.saving) return;
    setSubmitted(true);
    setting.save(async () => {
      const result = await send(amount);
      setDraft(null);
      return result;
    });
  }

  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={dirty}
        canSave={amount !== null && saved !== undefined}
        pending={setting.saving}
        onSave={save}
      />
      <SheetFormField
        label={label}
        value={text}
        editable={saved !== undefined && !setting.saving}
        inputMode="numeric"
        returnKeyType="done"
        maxLength={AMOUNT_MAX_LENGTH}
        autoFocus
        error={draft !== null && amount === null ? invalidMessage : undefined}
        trailing={<Typography.Paragraph className="pe-4 text-grouped-secondary">{unit}</Typography.Paragraph>}
        onChangeText={setDraft}
        onSubmitEditing={save}
      />
      {setting.query.isError ? (
        <RetryLine
          message={errorMessage(setting.query.error, setting.loadFailed)}
          retrying={setting.query.isFetching}
          onRetry={() => void setting.query.refetch()}
        />
      ) : null}
      <SaveError error={setting.failure?.message ?? null} cause={setting.failure?.cause} className="px-4" />
    </SettingsContent>
  );
}
