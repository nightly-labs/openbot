import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { MarketplacePluginDetail } from "@openbot/ui/features/settings/marketplace-plugins";

export const T3_CODE_SLUG = "t3-code";
export const T3_CODE_APP_ID = "app-t3-code-mcp";
export const T3_CODE_SERVER_NAME = "t3-code";
export const T3_CODE_NAME = "T3 Code";
const T3_CODE_DEFAULT_URL = "http://127.0.0.1:3773/mcp";

export const T3_CODE_ICON = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="18" fill="#111"/><text x="40" y="44" text-anchor="middle" dominant-baseline="middle" font-family="ui-monospace,monospace" font-weight="700" font-size="30" fill="#fff">T3</text></svg>',
)}`;

export function isT3CodeRow(row: Pick<McpServerConfig, "name" | "transport">): boolean {
  return row.name === T3_CODE_SERVER_NAME && row.transport === "http";
}

export function t3CodePlugin(url: string | undefined): MarketplacePluginDetail {
  return {
    id: "plugin-t3-code",
    slug: T3_CODE_SLUG,
    name: T3_CODE_NAME,
    tagline: "Start and follow T3 Code threads",
    description:
      "Let agents start T3 Code threads in your projects, wait for them and read their results. T3 Code decides what OpenBot may do: Read only, Supervised or Full access.",
    category: "coding",
    creatorName: "pingdotgg",
    creatorAvatarUrl: null,
    iconUrl: T3_CODE_ICON,
    version: "1.0.0",
    installs: 0,
    featured: false,
    updatedAt: "2026-12-15T00:00:00.000Z",
    shareUrl: "https://github.com/pingdotgg/t3code",
    prompts: [
      { id: "prompt-launch", text: "Start a T3 Code thread in my project that fixes the failing test." },
      { id: "prompt-wait", text: "Wait for my T3 Code threads to finish and tell me which ones need a reply." },
      { id: "prompt-list", text: "Which T3 Code threads are running now?" },
    ],
    apps: [
      {
        id: T3_CODE_APP_ID,
        name: T3_CODE_NAME,
        description: "Threads, projects and models of a T3 Code environment.",
        iconUrl: T3_CODE_ICON,
        server: {
          name: T3_CODE_SERVER_NAME,
          transport: "http",
          url: url ?? T3_CODE_DEFAULT_URL,
          auth: [{ id: "oauth", kind: "link", label: "Sign in" }],
        },
      },
    ],
    skills: [],
    websiteUrl: "https://github.com/pingdotgg/t3code",
    privacyPolicyUrl: null,
    termsUrl: null,
  };
}
