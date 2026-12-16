import type { WidgetValue } from "@openbot/contracts/custom-widget-design";
import type { CustomWidget, CustomWidgetHealthSource } from "@openbot/contracts/custom-widgets";
import { HEALTH_UNITS, parseHealthReadAnswer } from "@openbot/contracts/health";
import { nativeHealth } from "@/features/chat/model/health-native";
import { healthAvailable } from "@/features/chat/model/health-request";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import {
  customWidgetDataLocked,
  saveCustomWidgetHealthValues,
  useSavedCustomWidgets,
} from "@/features/widgets/model/custom-widget-cache";
import { customWidgetKey } from "@/features/widgets/model/custom-widget-props";
import type { MobileText } from "@/shared/lib/text";

export const HEALTH_WIDGET_AUTO_REFRESH_MS = 15 * 60_000;

export type HealthWidgetRefresh = "refreshed" | "needsPermission" | "unavailable" | "failed";

const DAY_MS = 86_400_000;
const running = new Map<string, Promise<HealthWidgetRefresh>>();

function startOfDay(at: number): number {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

function shown(source: CustomWidgetHealthSource, value: number): number {
  return HEALTH_UNITS[source.type] === "m" ? Math.round(value / 100) / 10 : Math.round(value);
}

function bucketDate(bucket: string): Date {
  const [year = 1970, month = 1, day = 1] = bucket.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function healthValues(
  source: CustomWidgetHealthSource,
  buckets: readonly string[],
  totals: readonly (number | null)[],
  text: MobileText,
): Record<string, WidgetValue> {
  const daily = buckets.map((_bucket, index) => shown(source, totals[index] ?? 0));
  const amount = daily.at(-1) ?? 0;
  const values: Record<string, WidgetValue> = {};
  const { total, amount: amountKey, daily: dailyKey, labels } = source.keys;
  if (total)
    values[total] = text.format.number(amount, {
      maximumFractionDigits: HEALTH_UNITS[source.type] === "m" ? 1 : 0,
    });
  if (amountKey) values[amountKey] = amount;
  if (dailyKey) values[dailyKey] = daily;
  if (labels) values[labels] = buckets.map((bucket) => text.format.date(bucketDate(bucket), { weekday: "narrow" }));
  return values;
}

async function readHealthWidget(
  dir: string,
  key: string,
  source: CustomWidgetHealthSource,
  text: MobileText,
  mayAsk: boolean,
): Promise<HealthWidgetRefresh> {
  if (!nativeHealth || !healthAvailable() || customWidgetDataLocked()) return "unavailable";
  try {
    const types = [source.type];
    if (await nativeHealth.needsAuthorization(types, [])) {
      if (!mayAsk) return "needsPermission";
      await nativeHealth.requestAuthorization(types, []);
    }
    const now = Date.now();
    const raw = await nativeHealth.read({
      types,
      start: startOfDay(now - (source.days - 1) * DAY_MS),
      end: now,
      interval: "day",
    });
    const answer = parseHealthReadAnswer(JSON.parse(raw));
    if (!answer) return "failed";
    saveCustomWidgetHealthValues(
      dir,
      key,
      healthValues(source, answer.buckets, answer.totals[source.type] ?? [], text),
    );
    return "refreshed";
  } catch (error) {
    supportLog.add("warn", "app", `Widget health values not read: ${supportLogValue(error)}`);
    return "failed";
  }
}

export function refreshHealthWidget(
  dir: string,
  serverId: string,
  widget: CustomWidget,
  text: MobileText,
  mayAsk: boolean,
): Promise<HealthWidgetRefresh> {
  if (widget.refresh?.source !== "health") return Promise.resolve("unavailable");
  const key = customWidgetKey(serverId, widget.id);
  const current = running.get(key);
  if (current) return current;
  const next = readHealthWidget(dir, key, widget.refresh.health, text, mayAsk).finally(() => running.delete(key));
  running.set(key, next);
  return next;
}

export function healthWidgetRefreshedAt(serverId: string, widgetId: string): number | null {
  return useSavedCustomWidgets.getState().health[customWidgetKey(serverId, widgetId)]?.at ?? null;
}
