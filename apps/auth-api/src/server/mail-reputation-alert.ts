import { Effect } from "effect";
import type { HostedPoolAlert } from "./hosted-pool-alert";

const WINDOW_MS = 24 * 60 * 60_000;
const REMINDER_MS = 6 * 60 * 60_000;
const MIN_SENT = 50;
const NEAR_SHARE = 0.8;
const RECOVERY_SHARE = 0.9;

type Metric = "bounce" | "complaint";
type Level = "ok" | "near" | "warning" | "critical";

const LEVEL_RANK: Record<Level, number> = { ok: 0, near: 1, warning: 2, critical: 3 };

const THRESHOLDS: Record<Metric, { warning: number; critical: number; minEvents: number; label: string }> = {
  bounce: { warning: 0.03, critical: 0.05, minEvents: 5, label: "bounce" },
  complaint: { warning: 0.001, critical: 0.003, minEvents: 2, label: "spam complaint" },
};

export const MAIL_DELIVERY_COUNTS_SQL = `SELECT kind, COUNT(*) AS events FROM mail_delivery_events
  WHERE occurred_at > ?1 GROUP BY kind`;

const MAIL_ALERT_STATE_SQL = "SELECT metric, level, alerted_at FROM mail_reputation_alerts";

const SAVE_MAIL_ALERT_SQL = `INSERT INTO mail_reputation_alerts(metric, level, alerted_at) VALUES (?1, ?2, ?3)
  ON CONFLICT(metric) DO UPDATE SET level = excluded.level, alerted_at = excluded.alerted_at`;

interface MetricState {
  readonly level: Level;
  readonly alertedAt: number;
}

function nextLevel(metric: Metric, rate: number, events: number, previous: Level): Level {
  const threshold = THRESHOLDS[metric];
  const raw = levelFor(rate, events >= threshold.minEvents, threshold);
  if (LEVEL_RANK[raw] >= LEVEL_RANK[previous]) return raw;
  const kept = levelFor(rate / RECOVERY_SHARE, events >= threshold.minEvents, threshold);
  return LEVEL_RANK[kept] >= LEVEL_RANK[previous] ? previous : kept;
}

function levelFor(rate: number, enoughEvents: boolean, threshold: { warning: number; critical: number }): Level {
  if (enoughEvents && rate >= threshold.critical) return "critical";
  if (enoughEvents && rate >= threshold.warning) return "warning";
  if (rate >= threshold.warning * NEAR_SHARE) return "near";
  return "ok";
}

function isRecovery(previous: Level, next: Level): boolean {
  return LEVEL_RANK[previous] >= LEVEL_RANK.warning && LEVEL_RANK[next] < LEVEL_RANK.warning;
}

function shouldAlert(previous: MetricState, next: Level, now: number): boolean {
  const cooledDown = now - previous.alertedAt >= REMINDER_MS;
  if (isRecovery(previous.level, next)) return true;
  if (next === "near" && previous.level === "ok") return cooledDown;
  if (LEVEL_RANK[next] > LEVEL_RANK[previous.level]) return true;
  return LEVEL_RANK[next] >= LEVEL_RANK.warning && cooledDown;
}

function alertText(metric: Metric, previous: Level, level: Level, events: number, sent: number): string {
  const threshold = THRESHOLDS[metric];
  const rate = ((events / sent) * 100).toFixed(2);
  const head = isRecovery(previous, level)
    ? `Account email ${threshold.label} rate is below the warning level again`
    : `Account email ${threshold.label} rate is ${level}`;
  return `${head}: ${rate}% (${events} of ${sent} sends in 24 h). Warning at ${threshold.warning * 100}%, critical at ${threshold.critical * 100}%.`;
}

export const checkMailReputation = Effect.fn("MailReputation.check")(function* (
  database: D1Database,
  alert: HostedPoolAlert | null,
  now: number,
) {
  const [counts, states] = yield* Effect.tryPromise(() =>
    Promise.all([
      database
        .prepare(MAIL_DELIVERY_COUNTS_SQL)
        .bind(now - WINDOW_MS)
        .all<{ kind: string; events: number }>(),
      database.prepare(MAIL_ALERT_STATE_SQL).all<{ metric: string; level: Level; alerted_at: number }>(),
    ]),
  );
  const count = (kind: string) => counts.results.find((row) => row.kind === kind)?.events ?? 0;
  const sent = count("sent");
  if (sent < MIN_SENT) return;
  const metrics: readonly [Metric, number][] = [
    ["bounce", count("bounced")],
    ["complaint", count("complained")],
  ];
  for (const [metric, events] of metrics) {
    const stored = states.results.find((row) => row.metric === metric);
    const previous: MetricState = { level: stored?.level ?? "ok", alertedAt: stored?.alerted_at ?? 0 };
    const next = nextLevel(metric, events / sent, events, previous.level);
    const send = alert !== null && shouldAlert(previous, next, now);
    if (!send && next === previous.level) continue;
    if (send && alert) yield* alert(alertText(metric, previous.level, next, events, sent));
    yield* Effect.tryPromise(() =>
      database
        .prepare(SAVE_MAIL_ALERT_SQL)
        .bind(metric, next, send ? now : previous.alertedAt)
        .run(),
    );
  }
});
