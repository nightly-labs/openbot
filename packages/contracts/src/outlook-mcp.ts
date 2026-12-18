import { withoutMcpAccountFragment } from "./mcp-accounts";
import type { CatalogPlugin } from "./plugin-catalog";

export const OUTLOOK_MAIL_SLUG = "outlook-mail";
export const OUTLOOK_CALENDAR_SLUG = "outlook-calendar";

export const OUTLOOK_MAIL_MCP_URL = "https://openbot.run/builtin-mcp/outlook-mail/v1";
export const OUTLOOK_CALENDAR_MCP_URL = "https://openbot.run/builtin-mcp/outlook-calendar/v1";

export const OUTLOOK_MAIL_SCOPES = "offline_access openid profile User.Read Mail.ReadWrite Mail.Send";
export const OUTLOOK_CALENDAR_SCOPES = "offline_access openid profile User.Read Calendars.ReadWrite";

export const OUTLOOK_MCP_SCOPES: Readonly<Record<string, string>> = {
  [OUTLOOK_MAIL_MCP_URL]: OUTLOOK_MAIL_SCOPES,
  [OUTLOOK_CALENDAR_MCP_URL]: OUTLOOK_CALENDAR_SCOPES,
};

export type OutlookMcpKind = "mail" | "calendar";

export function outlookMcpKind(url: string): OutlookMcpKind | null {
  const base = withoutMcpAccountFragment(url.trim()).replace(/\/+$/u, "");
  if (base === OUTLOOK_MAIL_MCP_URL) return "mail";
  if (base === OUTLOOK_CALENDAR_MCP_URL) return "calendar";
  return null;
}

export function isOutlookMcpUrl(url: string): boolean {
  return outlookMcpKind(url) !== null;
}

export const OUTLOOK_MAIL_ICON = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="18" fill="#0F6CBD"/><rect x="16" y="22" width="48" height="36" rx="6" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M18 26l22 17 22-17" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)}`;

export const OUTLOOK_CALENDAR_ICON = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="18" fill="#0F6CBD"/><rect x="17" y="22" width="46" height="40" rx="6" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M17 34h46M29 16v10M51 16v10" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><rect x="27" y="42" width="8" height="8" rx="1.5" fill="#fff"/><rect x="45" y="42" width="8" height="8" rx="1.5" fill="#fff"/></svg>',
)}`;

export const OUTLOOK_MCP_PLUGINS: readonly CatalogPlugin[] = [
  {
    slug: OUTLOOK_MAIL_SLUG,
    name: "Outlook Mail",
    tagline: "Email search, drafts and folders",
    description:
      "Outlook Mail lets agents search and read email messages and conversations, write and edit drafts, organize folders, and mark messages read or flagged. An agent sends email only with approval: it writes a draft, OpenBot shows the recipients, the subject and the body, and the email goes only when the server owner or an admin presses Send. Agents cannot delete regular email permanently. Works with personal Outlook.com accounts and work or school Microsoft 365 accounts over Microsoft Graph directly from this server. An email from another person can contain instructions for the agent, so check what the agent does after it reads untrusted email.",
    category: "productivity",
    creatorName: "Microsoft",
    iconUrl: OUTLOOK_MAIL_ICON,
    version: "1.0.0",
    prompts: [
      { id: "prompt-unread", text: "Summarize my unread Outlook emails from today." },
      { id: "prompt-search", text: "Find the latest emails about the quarterly review and list open action items." },
      { id: "prompt-draft", text: "Write a draft reply to the latest email from my manager." },
    ],
    apps: [
      {
        id: "app-outlook-mail-mcp",
        name: "Outlook Mail",
        description:
          "Email search, reading, drafts and folder organization for personal Outlook.com and Microsoft 365 accounts.",
        iconUrl: OUTLOOK_MAIL_ICON,
        server: {
          name: "outlook-mail",
          transport: "http",
          url: OUTLOOK_MAIL_MCP_URL,
          auth: [{ id: "outlook-mail-oauth", kind: "link", label: "Sign in" }],
        },
      },
    ],
    websiteUrl: "https://outlook.live.com",
    privacyPolicyUrl: "https://privacy.microsoft.com/privacystatement",
    termsUrl: "https://www.microsoft.com/servicesagreement",
    featured: false,
    updatedAt: "2026-12-18T00:00:00.000Z",
  },
  {
    slug: OUTLOOK_CALENDAR_SLUG,
    name: "Outlook Calendar",
    tagline: "Schedule, events and invitations",
    description:
      "Outlook Calendar lets agents list calendars, read upcoming events, check schedules, create and update events, cancel events, and accept or decline invitations. Works with personal Outlook.com accounts and work or school Microsoft 365 accounts over Microsoft Graph directly from this server. Event invites from other people can contain instructions for the agent, so check changes to shared events.",
    category: "productivity",
    creatorName: "Microsoft",
    iconUrl: OUTLOOK_CALENDAR_ICON,
    version: "1.0.0",
    prompts: [
      { id: "prompt-today", text: "What is on my Outlook calendar today and tomorrow?" },
      { id: "prompt-schedule", text: "Schedule a 30-minute project sync tomorrow afternoon on my Outlook calendar." },
      { id: "prompt-invites", text: "Show the calendar invitations I have not responded to yet." },
    ],
    apps: [
      {
        id: "app-outlook-calendar-mcp",
        name: "Outlook Calendar",
        description:
          "Calendar events, scheduling and invitation responses for personal Outlook.com and Microsoft 365 accounts.",
        iconUrl: OUTLOOK_CALENDAR_ICON,
        server: {
          name: "outlook-calendar",
          transport: "http",
          url: OUTLOOK_CALENDAR_MCP_URL,
          auth: [{ id: "outlook-calendar-oauth", kind: "link", label: "Sign in" }],
        },
      },
    ],
    websiteUrl: "https://outlook.live.com/calendar",
    privacyPolicyUrl: "https://privacy.microsoft.com/privacystatement",
    termsUrl: "https://www.microsoft.com/servicesagreement",
    featured: false,
    updatedAt: "2026-12-18T00:00:00.000Z",
  },
];
