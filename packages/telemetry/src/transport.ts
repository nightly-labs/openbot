import { type ReportTransport, telemetryIO } from "./queue";

const MAX_RETRY_AFTER_MS = 60 * 60 * 1_000;

export function parseRetryAfterMs(header: string | null, nowMs: number = Date.now()): number | undefined {
  if (!header) return undefined;
  const trimmed = header.trim();
  if (!trimmed) return undefined;
  if (/^\d+(?:\.\d+)?$/u.test(trimmed)) {
    const seconds = Number(trimmed);
    if (!Number.isFinite(seconds)) return undefined;
    return Math.min(MAX_RETRY_AFTER_MS, Math.max(0, Math.ceil(seconds * 1_000)));
  }
  const timestamp = Date.parse(trimmed);
  if (!Number.isFinite(timestamp)) return undefined;
  return Math.min(MAX_RETRY_AFTER_MS, Math.max(0, timestamp - nowMs));
}

export type TelemetryFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export function openPanelTransport(options: {
  clientId: string;
  clientSecret?: string;
  origin?: string;
  endpoint?: string;
  fetch?: TelemetryFetch;
  now?: () => number;
}): ReportTransport {
  const send = options.fetch ?? globalThis.fetch;
  const now = options.now ?? Date.now;
  return (report, signal) =>
    telemetryIO(async () => {
      const response = await send(options.endpoint ?? "https://analytics.openbot.run/api/track", {
        method: "POST",
        signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: {
          "content-type": "application/json",
          "openpanel-client-id": options.clientId,
          ...(options.clientSecret ? { "openpanel-client-secret": options.clientSecret } : {}),
          ...(options.origin ? { origin: options.origin } : {}),
        },
        body: JSON.stringify({
          type: "track",
          payload: {
            name: report.name,
            ...(report.profileId ? { profileId: report.profileId } : {}),
            properties: {
              ...report.properties,
              report_id: report.id,
              __timestamp: report.timestamp,
              surface: report.surface,
              environment: "production",
              app_version: report.app_version,
              platform: report.platform,
              event_schema_version: report.event_schema_version,
              __path: "",
              __referrer: "",
            },
          },
        }),
      });
      await response.body?.cancel();
      if (response.status === 200 || response.status === 202) return { accepted: true };
      if (response.status === 429 || response.status === 503) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get("retry-after"), now());
        return { accepted: false, throttled: true, ...(retryAfterMs === undefined ? {} : { retryAfterMs }) };
      }
      return { accepted: false };
    });
}
