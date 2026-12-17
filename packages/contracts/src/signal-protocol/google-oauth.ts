export const GOOGLE_OAUTH_TOKEN_PATH = "/v1/google/oauth/token";

export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

export const GOOGLE_CLIENT_ID_PATTERN = /^[0-9]{1,30}-[a-z0-9]{1,64}\.apps\.googleusercontent\.com$/u;

export const GOOGLE_OAUTH_REDIRECT_PATTERN = /^http:\/\/127\.0\.0\.1:[0-9]{1,5}\/mcp-auth$/u;

export const GOOGLE_MCP_FREE_DAILY_UNITS = 500;

export const GOOGLE_MCP_MAXIMUM_DAILY_UNITS = 10_000_000;

export const GOOGLE_MCP_DAILY_UNITS_HEADER = "OpenBot-Google-Daily-Units";

export const GOOGLE_MCP_UNITS_TODAY_HEADER = "OpenBot-Google-Units-Today";

export const GOOGLE_MCP_ACCOUNT_PATTERN = /^[0-9a-f]{32}$/u;

export const GOOGLE_MCP_DAY_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/u;

const GOOGLE_MCP_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" });

export function googleMcpDay(now: Date): string {
  return GOOGLE_MCP_DAY.format(now);
}

export interface GoogleMcpUsageReport {
  account: string;
  day: string;
  units: number;
}

export const GOOGLE_APPS_RECEIPT_AUDIENCE = "openbot-google-apps-receipt";

export const GOOGLE_APPS_RECEIPT_TTL_SECONDS = 62 * 24 * 60 * 60;

export const GOOGLE_APPS_MAXIMUM_MONTHLY_CALLS = 1_000_000_000;

export interface GoogleAppsReceiptClaims {
  hid: string;
  month: string;
  paid: number;
}

export interface GoogleAppsUsageReport {
  month: string;
  calls: number;
  receipt?: string;
}

export type GoogleOAuthTokenRequest =
  | {
      grant: "authorization_code";
      clientId: string;
      code: string;
      codeVerifier: string;
      redirectUri: string;
      resource?: string;
      usage?: GoogleMcpUsageReport;
      apps?: GoogleAppsUsageReport;
    }
  | {
      grant: "refresh_token";
      clientId: string;
      refreshToken: string;
      resource?: string;
      usage?: GoogleMcpUsageReport;
      apps?: GoogleAppsUsageReport;
    };

export type GoogleOAuthBrokerErrorCode =
  | "unavailable"
  | "unauthorized"
  | "invalid_request"
  | "unknown_client"
  | "rate_limited"
  | "daily_limit"
  | "monthly_limit"
  | "upstream_failed";

export interface GoogleOAuthBrokerErrorBody {
  error: "openbot_broker";
  code: GoogleOAuthBrokerErrorCode;
}
