import { SettingsPicker } from "@/features/settings/components/settings-controls";
import { type MobileText, useText } from "@/shared/lib/text";

const PLAN_START_PRESETS: readonly number[] = [10_000, 30_000, 60_000, 300_000];

type PlanStartChoice = "wait" | `${number}`;

function planStartChoice(ms: number | null): PlanStartChoice {
  return ms === null ? "wait" : `${ms}`;
}

function planStartChoices(ms: number | null): PlanStartChoice[] {
  const custom = ms !== null && !PLAN_START_PRESETS.includes(ms) ? [ms] : [];
  return ["wait", ...[...PLAN_START_PRESETS, ...custom].map((value) => `${value}` as const)];
}

function delayText({ t, format }: MobileText, ms: number): string {
  const total = Math.round(ms / 1_000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return t("mobile.settings.agents.planStart.seconds", { seconds: format.number(seconds) });
  if (seconds === 0) return t("mobile.settings.agents.planStart.minutes", { minutes: format.number(minutes) });
  return t("mobile.settings.agents.planStart.minutesSeconds", {
    minutes: format.number(minutes),
    seconds: format.number(seconds),
  });
}

export function planStartNote(text: MobileText, ms: number | null): string {
  return ms === null
    ? text.t("mobile.settings.agents.planStart.waitNote")
    : text.t("mobile.settings.agents.planStart.afterNote", { time: delayText(text, ms) });
}

export function PlanStartPicker(props: {
  value: number | null;
  enabled: boolean;
  dark: boolean;
  onChange: (value: number | null) => void;
}) {
  const text = useText();
  const { t } = text;
  const selected = planStartChoice(props.value);
  return (
    <SettingsPicker<PlanStartChoice>
      value={selected}
      options={planStartChoices(props.value).map((choice) => ({
        value: choice,
        label:
          choice === "wait"
            ? t("mobile.settings.agents.planStart.wait")
            : t("mobile.settings.agents.planStart.after", { time: delayText(text, Number(choice)) }),
      }))}
      enabled={props.enabled}
      dark={props.dark}
      label={t("mobile.settings.agents.planStart.title")}
      onChange={(next) => {
        if (next !== selected) props.onChange(next === "wait" ? null : Number(next));
      }}
    />
  );
}
