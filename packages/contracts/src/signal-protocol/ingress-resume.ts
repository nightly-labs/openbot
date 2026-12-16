import type { DiscordRouteGuild } from "./discord-route";
import type { GitHubRouteRepository } from "./github-route";
import type { SlackRouteTeam } from "./slack-route";
import type { TelegramRouteChat } from "./telegram-route";
import type { WebhookRoute } from "./webhook-route";

export const INGRESS_RESUME_CAPABILITY = "ingress-resume";

export const INGRESS_RESUME_AUDIENCE = "openbot-ingress-resume";

export const INGRESS_RESUME_TTL_SECONDS = 10 * 60;

export const INGRESS_RESUME_TOKEN_LENGTH_LIMIT = 48 * 1024;

export interface IngressResumeRoutes {
  slack?: SlackRouteTeam[];
  discord?: DiscordRouteGuild[];
  webhook?: WebhookRoute[];
  github?: GitHubRouteRepository[];
  telegram?: TelegramRouteChat[];
}

export type IngressResumeRouteKind = keyof IngressResumeRoutes;

export const INGRESS_RESUME_ROUTE_KINDS: readonly IngressResumeRouteKind[] = [
  "slack",
  "discord",
  "webhook",
  "github",
  "telegram",
];
