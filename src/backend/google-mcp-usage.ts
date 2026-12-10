import { createHash } from "node:crypto";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import {
  GOOGLE_MCP_DAILY_UNITS_HEADER,
  GOOGLE_MCP_FREE_DAILY_UNITS,
  GOOGLE_MCP_MAXIMUM_DAILY_UNITS,
  GOOGLE_MCP_UNITS_TODAY_HEADER,
  type GoogleMcpUsageReport,
  googleMcpDay,
} from "@openbot/contracts/signal-protocol/google-oauth";
import { sourceText } from "@openbot/i18n/source";

interface GoogleMcpService {
  name: string;
  tenUnitTools: readonly string[];
  policyRefusals?: true;
}

const GOOGLE_MCP_SERVICES: Readonly<Record<string, GoogleMcpService>> = {
  "https://gmailmcp.googleapis.com/mcp/v1": { name: "Gmail", tenUnitTools: ["search_threads", "list_drafts"] },
  "https://drivemcp.googleapis.com/mcp/v1": { name: "Google Drive", tenUnitTools: [] },
  "https://docsmcp.googleapis.com/mcp/v1": { name: "Google Docs", tenUnitTools: [] },
  "https://sheetsmcp.googleapis.com/mcp/v1": { name: "Google Sheets", tenUnitTools: [] },
  "https://slidesmcp.googleapis.com/mcp/v1": { name: "Google Slides", tenUnitTools: [] },
  "https://calendarmcp.googleapis.com/mcp/v1": {
    name: "Google Calendar",
    tenUnitTools: [],
    policyRefusals: true,
  },
};

export interface McpToolMeter {
  take: (tools: readonly string[]) => string | null;
  give: (tools: readonly string[]) => void;
  readonly limitedMessage: string;
  readonly withheldMessage: string | null;
}

const GOOGLE_POLICY_REFUSAL = /restricted by dlp|grounding polic/iu;

export function isGooglePolicyRefusal(result: unknown): boolean {
  if (!isDynamicRecord(result) || result.isError !== true || !Array.isArray(result.content)) return false;
  return result.content.some(
    (part) => isDynamicRecord(part) && isString(part.text) && GOOGLE_POLICY_REFUSAL.test(part.text),
  );
}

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

  constructor(now: () => Date = () => new Date()) {
    this.#now = now;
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
    const withheldMessage = service.policyRefusals ? sourceText("error.backend.googleCalendarWithheld") : null;
    if (!sharedSignInApp) return { take: () => null, give: () => undefined, limitedMessage, withheldMessage };
    return {
      take: (tools) =>
        this.#take(account, toolUnits(service, tools))
          ? null
          : sourceText("error.backend.googleMcpDailyLimit", { service: service.name }),
      give: (tools) => this.#give(account, toolUnits(service, tools)),
      limitedMessage,
      withheldMessage,
    };
  }

  report(account: string): GoogleMcpUsageReport {
    const day = this.today();
    return { account: reportedAccount(account), day, units: this.#used.get(account) ?? 0 };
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
    this.today();
    const used = this.#used.get(account) ?? 0;
    if (used + units > this.#dailyUnits) return false;
    this.#used.set(account, used + units);
    return true;
  }

  #give(account: string, units: number): void {
    this.today();
    const used = this.#used.get(account);
    if (used !== undefined) this.#used.set(account, Math.max(0, used - units));
  }
}
