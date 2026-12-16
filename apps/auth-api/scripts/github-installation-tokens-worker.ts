import { Cause, Effect, Exit } from "effect";
import { GitHubInstallationTokens, GitHubInstallationTokensError } from "../src/server/github-installation-tokens";
import { edgeGitHubResponseCache } from "../src/server/github-response-cache";

interface ProbeEnv {
  GITHUB_ORIGIN: string;
  GITHUB_APP_CLIENT_ID: string;
  GITHUB_APP_PRIVATE_KEY: string;
}

export interface ProbeRequest {
  userToken: string;
  cache: boolean;
}

export type ProbeAnswer =
  | {
      ok: true;
      installations: {
        installationId: number;
        account: string;
        token: string;
        expiresAt: string;
        repositories: readonly string[];
      }[];
    }
  | { ok: false; status: number; code: string };

const storedEntries: string[] = [];
const openCache = caches.open.bind(caches);
Object.defineProperty(caches, "open", {
  value: async (name: string) => {
    const cache = await openCache(name);
    return {
      match: (request: Request) => cache.match(request),
      put: async (request: Request, response: Response) => {
        storedEntries.push(await response.clone().text());
        return cache.put(request, response);
      },
    };
  },
});

const services = new Map<boolean, GitHubInstallationTokens>();

function service(env: ProbeEnv, cache: boolean): GitHubInstallationTokens {
  const known = services.get(cache);
  if (known) return known;
  const created = new GitHubInstallationTokens({
    clientId: env.GITHUB_APP_CLIENT_ID,
    privateKey: env.GITHUB_APP_PRIVATE_KEY,
    fetch: (input, init) => fetch(input.replace("https://api.github.com", env.GITHUB_ORIGIN), init),
    ...(cache ? { responseCache: edgeGitHubResponseCache() } : {}),
  });
  services.set(cache, created);
  return created;
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    if (new URL(request.url).pathname === "/stored") return Response.json(storedEntries);
    const body = await request.json<ProbeRequest>();
    const exit = await Effect.runPromiseExit(service(env, body.cache).issue(body.userToken));
    if (Exit.isSuccess(exit)) return Response.json({ ok: true, installations: exit.value } satisfies ProbeAnswer);
    const failure = Cause.squash(exit.cause);
    if (failure instanceof GitHubInstallationTokensError)
      return Response.json({ ok: false, status: failure.status, code: failure.code } satisfies ProbeAnswer);
    return Response.json({ ok: false, status: 500, code: String(failure) } satisfies ProbeAnswer);
  },
};
