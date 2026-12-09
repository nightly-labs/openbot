import { sourceText } from "@openbot/i18n/source";

export const GOOGLE_MCP_DAILY_UNITS = 1_000;

const GOOGLE_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" });

interface GoogleMcpService {
  name: string;
  tenUnitTools: readonly string[];
}

const GOOGLE_MCP_SERVICES: Readonly<Record<string, GoogleMcpService>> = {
  "https://gmailmcp.googleapis.com/mcp/v1": { name: "Gmail", tenUnitTools: ["search_threads", "list_drafts"] },
  "https://drivemcp.googleapis.com/mcp/v1": { name: "Google Drive", tenUnitTools: [] },
  "https://docsmcp.googleapis.com/mcp/v1": { name: "Google Docs", tenUnitTools: [] },
  "https://sheetsmcp.googleapis.com/mcp/v1": { name: "Google Sheets", tenUnitTools: [] },
  "https://slidesmcp.googleapis.com/mcp/v1": { name: "Google Slides", tenUnitTools: [] },
  "https://calendarmcp.googleapis.com/mcp/v1": { name: "Google Calendar", tenUnitTools: [] },
};

export interface McpToolMeter {
  take: (tools: readonly string[]) => string | null;
  readonly limitedMessage: string;
}

function googleMcpService(url: string): GoogleMcpService | null {
  const parsed = URL.parse(url.trim());
  if (!parsed) return null;
  parsed.hash = "";
  const key = parsed.toString();
  return Object.hasOwn(GOOGLE_MCP_SERVICES, key) ? (GOOGLE_MCP_SERVICES[key] ?? null) : null;
}

export class GoogleMcpUsage {
  readonly #now: () => Date;
  readonly #used = new Map<string, number>();
  #day = "";

  constructor(now: () => Date = () => new Date()) {
    this.#now = now;
  }

  meter(url: string, sharedSignInApp: boolean): McpToolMeter | null {
    const service = googleMcpService(url);
    if (!service) return null;
    const limitedMessage = sourceText("error.backend.googleMcpLimited", { service: service.name });
    if (!sharedSignInApp) return { take: () => null, limitedMessage };
    return {
      take: (tools) => {
        const units = tools.reduce((sum, tool) => sum + (service.tenUnitTools.includes(tool) ? 10 : 1), 0);
        return this.#take(url, units)
          ? null
          : sourceText("error.backend.googleMcpDailyLimit", { service: service.name });
      },
      limitedMessage,
    };
  }

  #take(account: string, units: number): boolean {
    const day = GOOGLE_DAY.format(this.#now());
    if (day !== this.#day) {
      this.#day = day;
      this.#used.clear();
    }
    const used = this.#used.get(account) ?? 0;
    if (used + units > GOOGLE_MCP_DAILY_UNITS) return false;
    this.#used.set(account, used + units);
    return true;
  }
}
