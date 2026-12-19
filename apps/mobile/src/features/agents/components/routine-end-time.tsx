import type { RoutineEnded } from "@openbot/contracts/ipc";
import { Typography } from "heroui-native";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { localDay } from "@/shared/lib/local-day";
import { type MobileText, useText } from "@/shared/lib/text";
import { RoutineDatePicker, RoutineTimePicker } from "./routine-schedule-time";

interface RoutineEndState {
  active: boolean;
  endsAt?: string;
  ended?: RoutineEnded;
}

const END_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

export function routineEndText(routine: RoutineEndState, { t, format }: Pick<MobileText, "t" | "format">) {
  const time = (value: string) => format.date(Date.parse(value), END_TIME_FORMAT);
  if (routine.ended)
    return t(routine.ended.reason === "done" ? "mobile.agent.record.endedDone" : "mobile.agent.record.endedCutoff", {
      time: time(routine.ended.at),
    });
  if (routine.active && routine.endsAt) return t("mobile.agent.record.endsAt", { time: time(routine.endsAt) });
  return null;
}

export function routineEndTimePassed(routine: RoutineEndState, now = Date.now()): boolean {
  return !routine.active && routine.endsAt !== undefined && Date.parse(routine.endsAt) <= now;
}

export function sameRoutineEndTime(left: string | null, right: string | null): boolean {
  return left === right || (left !== null && right !== null && Date.parse(left) === Date.parse(right));
}

function clockOf(value: Date): string {
  return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
}

function endTimeAt(day: string, clock: string): string {
  const [year = 1970, month = 1, date = 1] = day.split("-").map(Number);
  const [hour = 0, minute = 0] = clock.split(":").map(Number);
  return new Date(year, month - 1, date, hour, minute).toISOString();
}

function nextDayEndTime(): string {
  const next = new Date();
  next.setDate(next.getDate() + 1);
  next.setMinutes(0, 0, 0);
  return next.toISOString();
}

export function RoutineEndTimeSection({
  routine,
  value,
  editable,
  disabled,
  onChange,
}: {
  routine: RoutineEndState;
  value: string | null;
  editable: boolean;
  disabled: boolean;
  onChange: (endsAt: string | null) => void;
}) {
  const text = useText();
  const { t } = text;
  const status = editable && !routine.ended ? null : routineEndText(routine, text);
  if (!editable && !status) return null;
  const shown = value === null ? null : new Date(value);
  const day = shown ? localDay(shown) : "";
  const clock = shown ? clockOf(shown) : "";
  return (
    <SettingsSection
      title={t("mobile.agent.record.endTime")}
      footer={
        editable
          ? t(
              routine.ended || routineEndTimePassed(routine)
                ? "mobile.agent.record.endTime.resumeHint"
                : "mobile.agent.record.endTime.help",
            )
          : null
      }
    >
      {status ? (
        <SettingsRow>
          <Typography.Paragraph className="text-grouped-secondary">{status}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {shown && editable ? (
        <>
          <RoutineDatePicker
            date={day}
            disabled={disabled}
            onChange={(nextDay) => onChange(endTimeAt(nextDay, clock))}
          />
          <RoutineTimePicker
            time={clock}
            disabled={disabled}
            onChange={(nextClock) => onChange(endTimeAt(day, nextClock))}
          />
          <SettingsRow disclosure={false} disabled={disabled} onPress={() => onChange(null)}>
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.agent.record.endTime.remove")}
            </Typography.Paragraph>
          </SettingsRow>
        </>
      ) : null}
      {!shown && editable ? (
        <SettingsRow disclosure={false} disabled={disabled} onPress={() => onChange(nextDayEndTime())}>
          <Typography.Paragraph className="text-accent">{t("mobile.agent.record.endTime.set")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
}
