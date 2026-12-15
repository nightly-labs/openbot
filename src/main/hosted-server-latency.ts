import { Effect } from "effect";

const testSites = new Map([
  ["AMS-01", "ams1.nl"],
  ["LON-01", "lon1.uk"],
  ["LAX-12", "lax12.us"],
  ["MTL-02", "mtl2.ca"],
  ["SFO-12", "sfo12.us"],
  ["SYD-12", "syd12.au"],
  ["TYO-11", "tyo11.jp"],
  ["WDC-02", "wdc2.us"],
]);

export function parseTestSite(code: unknown) {
  const site = typeof code === "string" && testSites.get(code);
  if (!site) throw new Error("Invalid server location.");
  return site;
}

export const measureServerLatency = Effect.fn("HostedServer.measureLatency")(function* (site: string) {
  const url = `http://speedtest.${site}.leaseweb.net/10mb.bin`;
  const deadline = AbortSignal.timeout(6000);
  const probe = Effect.tryPromise(async (signal) => {
    const start = performance.now();
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.any([signal, deadline]),
    });
    if (!response.ok) throw new Error("Server latency check failed.");
    return Math.max(1, Math.round(performance.now() - start));
  });
  const samples = yield* Effect.gen(function* () {
    yield* probe;
    return [yield* probe, yield* probe, yield* probe];
  }).pipe(Effect.orElseSucceed(() => []));
  return samples.sort((a, b) => a - b)[1] ?? null;
});
