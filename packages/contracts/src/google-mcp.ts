const GOOGLE_SCOPE = "https://www.googleapis.com/auth/";

function scopes(...names: string[]): string {
  return names.map((name) => `${GOOGLE_SCOPE}${name}`).join(" ");
}

export const GOOGLE_MCP_SCOPES: Readonly<Record<string, string>> = {
  "https://gmailmcp.googleapis.com/mcp/v1": scopes("gmail.readonly", "gmail.compose", "gmail.modify"),
  "https://drivemcp.googleapis.com/mcp/v1": scopes("drive.readonly", "drive.file"),
  "https://docsmcp.googleapis.com/mcp/v1": scopes("drive.readonly", "drive.file", "documents.readonly", "documents"),
  "https://sheetsmcp.googleapis.com/mcp/v1": scopes(
    "drive.readonly",
    "drive.file",
    "spreadsheets.readonly",
    "spreadsheets",
  ),
  "https://slidesmcp.googleapis.com/mcp/v1": scopes(
    "drive.readonly",
    "drive.file",
    "presentations.readonly",
    "presentations",
  ),
  "https://calendarmcp.googleapis.com/mcp/v1": scopes(
    "calendar.calendarlist.readonly",
    "calendar.events.freebusy",
    "calendar.events.readonly",
    "calendar.events",
  ),
};
