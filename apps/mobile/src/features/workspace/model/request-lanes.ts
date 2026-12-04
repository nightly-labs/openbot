import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { AGENT_THREAD_BRANCHES_ROUTES } from "@openbot/contracts/team-protocol/agent-thread-branches-v1";
import { AGENT_THREAD_READS_ROUTES } from "@openbot/contracts/team-protocol/agent-thread-reads-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { MCP_ROUTES } from "@openbot/contracts/team-protocol/mcp-v1";
import { PROVIDER_ACCOUNTS_ROUTES } from "@openbot/contracts/team-protocol/provider-accounts-v1";
import { ROUTINES_ONCE_ROUTES } from "@openbot/contracts/team-protocol/routines-once-v1";
import { SKILLS_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/skills-admin-v1";
import { USAGE_CREDITS_ROUTES } from "@openbot/contracts/team-protocol/usage-credits-v1";

function exactRoute(method: string, path: string): { method: string; route: RegExp } {
  return { method, route: new RegExp(`^${path}$`) };
}

const BACKGROUND_READS: readonly { method: string; route: RegExp }[] = [
  exactRoute("POST", AGENT_TASKS_ROUTES.list),
  exactRoute("POST", AGENT_THREAD_READS_ROUTES.list),
  exactRoute("POST", AGENT_THREAD_BRANCHES_ROUTES.list),
  exactRoute("POST", ROUTINES_ONCE_ROUTES.list),
  exactRoute("POST", CHANNEL_ROUTES.routines),
  exactRoute("POST", PROVIDER_ACCOUNTS_ROUTES.list),
  exactRoute("POST", PROVIDER_ACCOUNTS_ROUTES.usage),
  exactRoute("POST", USAGE_CREDITS_ROUTES.list),
  exactRoute("POST", SKILLS_ADMIN_ROUTES.list),
  exactRoute("GET", TEAM_API_ROUTES.analytics),
  exactRoute("GET", TEAM_API_ROUTES.agents.usage),
  exactRoute("GET", TEAM_API_ROUTES.browser.tabs),
  exactRoute("GET", MCP_ROUTES.list),
  { method: "GET", route: /^\/v1\/agents\/[^/]+\/(avatar|routines|routines\/[^/]+\/runs|skills)$/ },
];

export const BACKGROUND_READS_IN_FLIGHT = 2;

export function isBackgroundRead(method: string, path: string): boolean {
  const route = path.split("?", 1)[0] ?? path;
  return BACKGROUND_READS.some((read) => read.method === method && read.route.test(route));
}

export const attachmentDownloadKey = (serverId: string, attachmentId: string) => `${serverId}\n${attachmentId}`;

export interface DownloadQueue {
  run<T>(key: string, task: () => Promise<T>, tapped?: boolean): Promise<T>;
  prioritize(key: string): void;
}

interface WaitingDownload {
  key: string;
  start: () => void;
}

export const SMALL_DOWNLOADS_IN_FLIGHT = 3;

export function createDownloadQueue(inFlight = 1): DownloadQueue {
  let running = 0;
  const tappedTasks: WaitingDownload[] = [];
  const otherTasks: WaitingDownload[] = [];
  const otherLimit = inFlight > 1 ? inFlight - 1 : inFlight;
  function startWaiting() {
    for (;;) {
      const next =
        running < inFlight && tappedTasks.length
          ? tappedTasks.shift()
          : running < otherLimit
            ? otherTasks.shift()
            : undefined;
      if (!next) return;
      running += 1;
      next.start();
    }
  }
  return {
    async run(key, task, tapped = false) {
      if (running >= (tapped ? inFlight : otherLimit))
        await new Promise<void>((start) => (tapped ? tappedTasks : otherTasks).push({ key, start }));
      else running += 1;
      try {
        return await task();
      } finally {
        running -= 1;
        startWaiting();
      }
    },
    prioritize(key) {
      const index = otherTasks.findIndex((waiting) => waiting.key === key);
      if (index < 0) return;
      tappedTasks.push(...otherTasks.splice(index, 1));
      startWaiting();
    },
  };
}

export function createRequestLimiter(limit: number) {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (running < limit) running += 1;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await task();
    } finally {
      const next = waiting.pop();
      if (next) next();
      else running -= 1;
    }
  };
}
