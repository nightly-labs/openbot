import type { MobileTextKey } from "@openbot/i18n/mobile";
import {
  ROUTINE_DRAFT_KIND_VALUES,
  ROUTINE_SAVED_DRAFT_KIND_VALUES,
  type RoutineDraftKind,
} from "@openbot/team-client/routine-schedule-draft";
import { Typography } from "heroui-native";
import AlarmClock from "lucide-react-native/icons/alarm-clock";
import Check from "lucide-react-native/icons/check";
import ChevronsDownUp from "lucide-react-native/icons/chevrons-down-up";
import ChevronsUpDown from "lucide-react-native/icons/chevrons-up-down";
import Webhook from "lucide-react-native/icons/webhook";
import { useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { SettingsRow } from "@/features/settings/components/settings-content";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export type RoutineTriggerChoice = RoutineDraftKind | "webhook";

export const TRIGGER_TEXT = {
  once: { title: "mobile.agent.record.repeat.once", description: "mobile.agent.trigger.onceDescription" },
  hourly: { title: "mobile.agent.record.repeat.hourly", description: "mobile.agent.trigger.hourlyDescription" },
  daily: { title: "mobile.agent.record.repeat.daily", description: "mobile.agent.trigger.dailyDescription" },
  weekly: { title: "mobile.agent.record.repeat.weekly", description: "mobile.agent.trigger.weeklyDescription" },
  monthly: { title: "mobile.agent.record.repeat.monthly", description: "mobile.agent.trigger.monthlyDescription" },
  yearly: { title: "mobile.agent.record.repeat.yearly", description: "mobile.agent.trigger.yearlyDescription" },
  custom: { title: "mobile.agent.trigger.custom", description: "mobile.agent.trigger.customDescription" },
  interval: { title: "mobile.agent.trigger.interval", description: "mobile.agent.trigger.intervalDescription" },
  webhook: { title: "mobile.agent.record.trigger.webhook", description: "mobile.agent.trigger.webhookDescription" },
} as const satisfies Record<RoutineTriggerChoice, { title: MobileTextKey; description: MobileTextKey }>;

function TriggerIcon({ choice, color }: { choice: RoutineTriggerChoice; color: string }) {
  const Icon = choice === "webhook" ? Webhook : AlarmClock;
  return <Icon size={20} color={color} />;
}

export function Divider() {
  return <View className="ml-4 h-px bg-grouped-border" />;
}

export function GroupLabel({ children }: { children: string }) {
  return (
    <View className="px-4 pb-1 pt-3">
      <Typography type="body-xs" className="text-grouped-secondary">
        {children}
      </Typography>
    </View>
  );
}

export function RoutineTriggerPicker({
  value,
  webhook,
  once = false,
  disabled,
  onSelect,
}: {
  value: RoutineTriggerChoice;
  webhook: boolean;
  once?: boolean;
  disabled: boolean;
  onSelect: (choice: RoutineTriggerChoice) => void;
}) {
  const { t } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const accent = String(useCSSVariable("--openbot-accent"));
  const [open, setOpen] = useState(false);
  const shown = open && !disabled;
  const Toggle = shown ? ChevronsDownUp : ChevronsUpDown;

  const option = (choice: RoutineTriggerChoice) => (
    <View key={choice}>
      <Divider />
      <SettingsRow
        checked={choice === value}
        disclosure={false}
        leading={<TriggerIcon choice={choice} color={muted} />}
        supportingText={t(TRIGGER_TEXT[choice].description)}
        trailing={choice === value ? <Check size={18} color={accent} /> : null}
        onPress={() => {
          setOpen(false);
          if (choice === value) return;
          void haptics.selection();
          onSelect(choice);
        }}
      >
        <Typography.Paragraph>{t(TRIGGER_TEXT[choice].title)}</Typography.Paragraph>
      </SettingsRow>
    </View>
  );

  return (
    <View>
      <SettingsRow
        disabled={disabled}
        expanded={shown}
        leading={<TriggerIcon choice={value} color={muted} />}
        supportingText={t(TRIGGER_TEXT[value].description)}
        trailing={<Toggle size={18} color={muted} />}
        onPress={() => setOpen((current) => !current)}
      >
        <Typography.Paragraph>{t(TRIGGER_TEXT[value].title)}</Typography.Paragraph>
      </SettingsRow>
      {shown ? (
        <>
          <Divider />
          <GroupLabel>{t("mobile.agent.record.schedule")}</GroupLabel>
          {(once ? ROUTINE_DRAFT_KIND_VALUES : ROUTINE_SAVED_DRAFT_KIND_VALUES).map(option)}
          {webhook ? (
            <>
              <Divider />
              <GroupLabel>{t("mobile.agent.trigger.groupAdvanced")}</GroupLabel>
              {option("webhook")}
            </>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
