import { AsyncLocalStorage } from "node:async_hooks";

const requestContinents = new AsyncLocalStorage<string | null>();

function continentOf(request: Request): string | null {
  const cf = "cf" in request ? request.cf : undefined;
  return typeof cf === "object" && cf !== null && "continent" in cf && typeof cf.continent === "string"
    ? cf.continent
    : null;
}

export function withRequestContinent<A>(request: Request, handle: () => Promise<A>): Promise<A> {
  return requestContinents.run(continentOf(request), handle);
}

export function currentRequestContinent(): string | null {
  return requestContinents.getStore() ?? null;
}
