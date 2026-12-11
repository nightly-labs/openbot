import { createHash } from "node:crypto";
import type { GoogleAppsStopEvent } from "@openbot/contracts/google-apps-stop-events";
import { type GoogleApp, googleAppsCharged } from "@openbot/contracts/google-apps-usage";
import {
  GOOGLE_MCP_DAILY_UNITS_HEADER,
  GOOGLE_MCP_FREE_DAILY_UNITS,
  GOOGLE_MCP_MAXIMUM_DAILY_UNITS,
  GOOGLE_MCP_UNITS_TODAY_HEADER,
  type GoogleAppsUsageReport,
  type GoogleMcpUsageReport,
  googleMcpDay,
} from "@openbot/contracts/signal-protocol/google-oauth";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";

interface GoogleMcpService {
  name: string;
  tenUnitTools: readonly string[];
  app?: GoogleApp;
}

const GOOGLE_MCP_SERVICES: Readonly<Record<string, GoogleMcpService>> = {
  "https://gmailmcp.googleapis.com/mcp/v1": {
    name: "Gmail",
    tenUnitTools: ["search_threads", "list_drafts"],
    app: "gmail",
  },
  "https://drivemcp.googleapis.com/mcp/v1": { name: "Google Drive", tenUnitTools: [], app: "drive" },
  "https://docsmcp.googleapis.com/mcp/v1": { name: "Google Docs", tenUnitTools: [] },
  "https://sheetsmcp.googleapis.com/mcp/v1": { name: "Google Sheets", tenUnitTools: [] },
  "https://slidesmcp.googleapis.com/mcp/v1": { name: "Google Slides", tenUnitTools: [] },
  "https://calendarmcp.googleapis.com/mcp/v1": { name: "Google Calendar", tenUnitTools: [], app: "calendar" },
};

interface McpToolRefusal {
  message: string;
  stop: GoogleAppsStopEvent | null;
}

export interface McpToolMeter {
  take: (tools: readonly string[]) => Effect.Effect<McpToolRefusal | null>;
  give: (tools: readonly string[]) => Effect.Effect<void>;
  readonly limitedMessage: string;
}

export type GoogleAppsRefusal = "limit" | "credits" | "unavailable";

export interface GoogleAppsMeter {
  take: (app: GoogleApp, calls: number) => Effect.Effect<GoogleAppsRefusal | null>;
  give: (app: GoogleApp, calls: number) => Effect.Effect<void>;
  report: () => GoogleAppsUsageReport;
}

const REFUSAL_MESSAGES = {
  limit: "error.backend.googleAppsLimitReached",
  credits: "error.backend.googleAppsNoCredits",
  unavailable: "error.backend.googleAppsCreditsUnavailable",
} as const;

function googleMcpService(url: string): GoogleMcpService | null {
  const parsed = URL.parse(url.trim());
  if (!parsed) return null;
  parsed.hash = "";
  const key = parsed.toString();
  return Object.hasOwn(GOOGLE_MCP_SERVICES, key) ? (GOOGLE_MCP_SERVICES[key] ?? null) : null;
}

function toolUnits(service: GoogleMcpService, tools: readonly string[]): number {
  return tools.reduce((sum, tool) => sum + (service.tenUnitTools.includes(tool) ? 10 : 1), 0);
}

function reportedAccount(account: string): string {
  return createHash("sha256").update(account).digest("hex").slice(0, 32);
}

function headerUnits(headers: Headers, name: string, minimum: number): number | null {
  const value = headers.get(name);
  if (value === null || !/^[0-9]{1,8}$/u.test(value)) return null;
  const units = Number(value);
  return units >= minimum && units <= GOOGLE_MCP_MAXIMUM_DAILY_UNITS ? units : null;
}

export class GoogleMcpUsage {
  readonly #now: () => Date;
  readonly #used = new Map<string, number>();
  #day = "";
  #dailyUnits = GOOGLE_MCP_FREE_DAILY_UNITS;
  #apps: GoogleAppsMeter | null = null;

  constructor(now: () => Date = () => new Date()) {
    this.#now = now;
  }

  useAppsMeter(apps: GoogleAppsMeter | null): void {
    this.#apps = apps;
  }

  get dailyUnits(): number {
    return this.#dailyUnits;
  }

  today(): string {
    const day = googleMcpDay(this.#now());
    if (day !== this.#day) {
      this.#day = day;
      this.#used.clear();
    }
    return day;
  }

  meter(url: string, account: string, sharedSignInApp: boolean): McpToolMeter | null {
    const service = googleMcpService(url);
    if (!service) return null;
    const limitedMessage = sourceText("error.backend.googleMcpLimited", { service: service.name });
    if (!sharedSignInApp) return { take: () => Effect.succeed(null), give: () => Effect.void, limitedMessage };
    const apps = this.#apps;
    const app = service.app;
    if (apps && app)
      return {
        take: (tools) =>
          apps.take(app, toolUnits(service, tools)).pipe(
            Effect.map((refusal) =>
              refusal
                ? {
                    message: sourceText(REFUSAL_MESSAGES[refusal], { service: service.name }),
                    stop: refusal === "unavailable" ? null : { stop: refusal, app },
                  }
                : null,
            ),
          ),
        give: (tools) => apps.give(app, toolUnits(service, tools)),
        limitedMessage,
      };
    return {
      take: (tools) =>
        Effect.sync(() =>
          this.#take(account, toolUnits(service, tools))
            ? null
            : { message: sourceText("error.backend.googleMcpDailyLimit", { service: service.name }), stop: null },
        ),
      give: (tools) => Effect.sync(() => this.#give(account, toolUnits(service, tools))),
      limitedMessage,
    };
  }

  report(account: string): GoogleMcpUsageReport {
    const day = this.today();
    return { account: reportedAccount(account), day, units: this.#used.get(account) ?? 0 };
  }

  appsReport(resource: string): GoogleAppsUsageReport | null {
    if (!this.#apps || !googleMcpService(resource)?.app) return null;
    return this.#apps.report();
  }

  sync(account: string, day: string, headers: Headers): void {
    const dailyUnits = headerUnits(headers, GOOGLE_MCP_DAILY_UNITS_HEADER, 1);
    if (dailyUnits === null) return;
    this.#dailyUnits = dailyUnits;
    const unitsToday = headerUnits(headers, GOOGLE_MCP_UNITS_TODAY_HEADER, 0);
    if (unitsToday === null || this.today() !== day) return;
    this.#used.set(account, Math.max(this.#used.get(account) ?? 0, unitsToday));
  }

  #take(account: string, units: number): boolean {
    const day = this.today();
    const used = this.#used.get(account) ?? 0;
    if (googleAppsCharged(day.slice(0, 7)) && used + units > this.#dailyUnits) return false;
    this.#used.set(account, used + units);
    return true;
  }

  #give(account: string, units: number): void {
    this.today();
    const used = this.#used.get(account);
    if (used !== undefined) this.#used.set(account, Math.max(0, used - units));
  }
}
