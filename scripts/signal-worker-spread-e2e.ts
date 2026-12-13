import { type ChildProcess, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Schema } from "effect";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "signal-worker-spread");
const HOSTS_EACH_ROUND = 48;
const WORKER_IDS = ["us", "us2", "us3"] as const;
type WorkerId = (typeof WORKER_IDS)[number];

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const checks: Check[] = [];
const check = (name: string, passed: boolean, detail?: unknown) =>
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });

const IssuedTicket = Schema.Struct({ signalUrl: Schema.String });
const decodeIssued = Schema.decodeUnknownSync(Schema.fromJsonString(IssuedTicket));

const answering = new Map<WorkerId, boolean>(WORKER_IDS.map((id) => [id, true]));
const healthServers = WORKER_IDS.map((id) =>
  Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      if (new URL(request.url).pathname !== "/health/ready") return new Response("not found", { status: 404 });
      return new Response(answering.get(id) ? "ready" : "draining", { status: answering.get(id) ? 200 : 503 });
    },
  }),
);
const homeUrls = new Map<WorkerId, string>(
  WORKER_IDS.map((id, index) => [id, `ws://127.0.0.1:${healthServers[index]?.port}/v1/signal`]),
);
const homeUrl = (id: WorkerId) => homeUrls.get(id) ?? "";
const homeList = (ids: readonly WorkerId[]) => ids.map((id) => `${id}=${homeUrl(id)}`).join(",");

function homeOfUrl(url: string): WorkerId | "unknown" {
  for (const id of WORKER_IDS) if (homeUrl(id) === url) return id;
  return "unknown";
}

const output: string[] = [];
const shim: ChildProcess = spawn("bun", [resolve(ROOT, "apps/auth-api/scripts/ingress-tickets-worker.ts")], {
  cwd: ROOT,
  env: {
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    INGRESS_E2E_SIGNAL_URL: homeUrl("us"),
    INGRESS_E2E_TELEGRAM_BOT_ID: "777000444",
    INGRESS_E2E_SIGNAL_HOMES: homeList(["us"]),
  },
  stdio: ["ignore", "pipe", "pipe"],
});
shim.stderr?.on("data", (chunk: Buffer) => output.push(chunk.toString()));
const shimPort = await new Promise<number>((resolvePort, reject) => {
  if (!shim.stdout) return reject(new Error("No account service output."));
  createInterface({ input: shim.stdout }).once("line", (line) => resolvePort(JSON.parse(line).port));
  shim.once("exit", (code) => reject(new Error(`The account service shim exited with code ${code}.`)));
});
const accountUrl = `http://127.0.0.1:${shimPort}`;

interface SignalPlanChange {
  signalHomes: string;
  signalSpreadHomes: string;
  signalHomeCountries?: string;
  signalRebalanceHomes?: string;
}

const control = async (path: string, body: Host | SignalPlanChange) => {
  const response = await fetch(`${accountUrl}${path}`, { method: "POST", body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${path} answered ${response.status}.`);
};

const setPlan = (homes: readonly WorkerId[], spread: string, countries = "", rebalance = "") =>
  control("/__signal-plan", {
    signalHomes: homeList(homes),
    signalSpreadHomes: spread,
    signalHomeCountries: countries,
    signalRebalanceHomes: rebalance,
  });

interface Host {
  hostId: string;
  machineToken: string;
}

async function seedHosts(prefix: string): Promise<Host[]> {
  const hosts: Host[] = [];
  for (let index = 0; index < HOSTS_EACH_ROUND; index += 1) {
    const host = { hostId: `${prefix}-${index}`, machineToken: randomBytes(24).toString("base64url") };
    await control("/__host", host);
    hosts.push(host);
  }
  return hosts;
}

interface TicketPlace {
  country?: string;
  failedSignalUrl?: string;
}

async function place(
  hosts: readonly Host[],
  ticketPlace: TicketPlace = {},
): Promise<Map<string, WorkerId | "unknown">> {
  const homes = new Map<string, WorkerId | "unknown">();
  for (const host of hosts) {
    const response = await fetch(`${accountUrl}/v2/remote/hosts/${host.hostId}/ticket`, {
      method: "POST",
      body: JSON.stringify({ machineToken: host.machineToken, signalHome: true, ...ticketPlace }),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`The ticket for ${host.hostId} answered ${response.status}: ${text}`);
    homes.set(host.hostId, homeOfUrl(decodeIssued(text).signalUrl));
  }
  return homes;
}

function counts(homes: ReadonlyMap<string, string>): Record<string, number> {
  const result: Record<string, number> = Object.fromEntries(WORKER_IDS.map((id) => [id, 0]));
  for (const home of homes.values()) result[home] = (result[home] ?? 0) + 1;
  return result;
}

function moved(before: ReadonlyMap<string, string>, after: ReadonlyMap<string, string>): string[] {
  return [...after].filter(([hostId, home]) => before.get(hostId) !== home).map(([hostId]) => hostId);
}

async function rendezvous(hostId: string, candidates: readonly WorkerId[]): Promise<WorkerId | null> {
  let chosen: { id: WorkerId; score: bigint } | null = null;
  for (const id of candidates) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${id}\n${hostId}`));
    const score = new DataView(digest).getBigUint64(0);
    if (!chosen || score > chosen.score) chosen = { id, score };
  }
  return chosen?.id ?? null;
}

async function rendezvousMisses(homes: ReadonlyMap<string, string>, candidates: readonly WorkerId[]) {
  const misses: string[] = [];
  for (const [hostId, home] of homes) if ((await rendezvous(hostId, candidates)) !== home) misses.push(hostId);
  return misses;
}

const rounds: Record<string, Record<string, number>> = {};

async function run() {
  const old = await seedHosts("old");
  const first = await place(old);
  rounds.oneHome = counts(first);
  check("With one home, each host goes to us", rounds.oneHome.us === HOSTS_EACH_ROUND, rounds.oneHome);

  await setPlan(WORKER_IDS, "");
  const kept = await place(old);
  rounds.workersAddedOld = counts(kept);
  check("With the setting off, no host leaves its home when workers are added", moved(first, kept).length === 0, {
    homes: rounds.workersAddedOld,
  });

  const fresh = await seedHosts("new");
  const freshHomes = await place(fresh);
  rounds.workersAddedNew = counts(freshHomes);
  check(
    "New hosts go to each worker of the place",
    WORKER_IDS.every((id) => (rounds.workersAddedNew?.[id] ?? 0) > 0),
    rounds.workersAddedNew,
  );
  const freshMisses = await rendezvousMisses(freshHomes, WORKER_IDS);
  check("Each new host goes to its rendezvous worker", freshMisses.length === 0, { misses: freshMisses });

  answering.set("us3", false);
  await setPlan(WORKER_IDS, "us");
  const spreadWhileDown = await place(old);
  rounds.spreadUs3Down = counts(spreadWhileDown);
  const toUs3 = old.filter((host) => spreadWhileDown.get(host.hostId) === "us3").length;
  check("With spread on us, hosts of us move to us2", (rounds.spreadUs3Down.us2 ?? 0) > 0, rounds.spreadUs3Down);
  check("No host moves to a worker that does not answer /health/ready", toUs3 === 0, rounds.spreadUs3Down);
  const newAfterSpread = await place(fresh);
  check(
    "Spread on us does not move the hosts of the other workers",
    moved(freshHomes, newAfterSpread).length === 0,
    counts(newAfterSpread),
  );

  answering.set("us3", true);
  const spread = await place(old);
  rounds.spread = counts(spread);
  check(
    "When us3 answers, hosts of us move to each worker",
    WORKER_IDS.every((id) => (rounds.spread?.[id] ?? 0) > 0),
    rounds.spread,
  );
  const spreadMisses = await rendezvousMisses(spread, WORKER_IDS);
  check("Each moved host is on its rendezvous worker", spreadMisses.length === 0, { misses: spreadMisses });

  const again = await place(old);
  check("A second ticket does not move a host again", moved(spread, again).length === 0, counts(again));

  await setPlan(WORKER_IDS, "");
  const off = await place([...old, ...fresh]);
  const before = new Map([...spread, ...freshHomes]);
  check("Setting off again keeps each host on its home", moved(before, off).length === 0, counts(off));

  await rebalanceDrain();
}

const onlyOn = (homes: ReadonlyMap<string, string>, id: WorkerId) => [...homes.values()].every((home) => home === id);
const noneOn = (homes: ReadonlyMap<string, string>, id: WorkerId) => [...homes.values()].every((home) => home !== id);

async function rebalanceDrain() {
  const countries = "JP=us3,SG=us";
  const jp = { country: "JP" };
  const sg = { country: "SG" };
  const drainOfUs = { failedSignalUrl: homeUrl("us") };
  await setPlan(["us"], "");
  const nearHosts = await seedHosts("rebalance-sg");
  const farHosts = await seedHosts("rebalance-jp");
  const plainDrainHosts = await seedHosts("rebalance-plain");
  const downHosts = await seedHosts("rebalance-down");
  await place([...nearHosts, ...plainDrainHosts, ...downHosts], sg);
  await place(farHosts, jp);

  await setPlan(WORKER_IDS, "", countries);
  const plainDrain = await place(plainDrainHosts, { ...sg, ...drainOfUs });
  rounds.drainWithoutRebalance = counts(plainDrain);
  check(
    "Without rebalance, a drain of us moves each of its hosts off us",
    noneOn(plainDrain, "us"),
    rounds.drainWithoutRebalance,
  );

  await setPlan(WORKER_IDS, "", countries, "us");
  const nearDrain = await place(nearHosts, { ...sg, ...drainOfUs });
  rounds.rebalanceNear = counts(nearDrain);
  check(
    "With rebalance on us, a drain keeps the hosts for which us is near on us",
    onlyOn(nearDrain, "us"),
    rounds.rebalanceNear,
  );
  const farDrain = await place(farHosts, { ...jp, ...drainOfUs });
  rounds.rebalanceFar = counts(farDrain);
  check(
    "With rebalance on us, a drain moves the far hosts to their near home",
    onlyOn(farDrain, "us3"),
    rounds.rebalanceFar,
  );
  const nearAgain = await place(nearHosts, sg);
  check("After the rebalance, the next ticket keeps the hosts of us on us", onlyOn(nearAgain, "us"), counts(nearAgain));

  answering.set("us", false);
  const downDrain = await place(downHosts, { ...sg, ...drainOfUs });
  rounds.rebalanceHomeDown = counts(downDrain);
  answering.set("us", true);
  check(
    "With rebalance on us, a drain moves the hosts off us when us does not answer /health/ready",
    noneOn(downDrain, "us"),
    rounds.rebalanceHomeDown,
  );

  const otherFailure = await place(farHosts, { ...jp, failedSignalUrl: homeUrl("us3") });
  rounds.rebalanceOtherHomeFailed = counts(otherFailure);
  check(
    "Rebalance on us does not keep hosts on another home that failed",
    noneOn(otherFailure, "us3"),
    rounds.rebalanceOtherHomeFailed,
  );
  await setPlan(WORKER_IDS, "");
}

let failure: string | null = null;
try {
  await run();
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
}
shim.kill("SIGTERM");
for (const server of healthServers) server.stop(true);
const passed = failure === null && checks.length > 0 && checks.every((entry) => entry.passed);
await mkdir(OUT, { recursive: true });
const report = join(OUT, "report.json");
await writeFile(
  report,
  `${JSON.stringify(
    {
      status: passed ? "passed" : "failed",
      failure,
      hostsEachRound: HOSTS_EACH_ROUND,
      rounds,
      checks,
      note: "The real RemoteControlPlane runs on a local SQLite D1 in apps/auth-api/scripts/ingress-tickets-worker.ts. The homes are local /health/ready servers; no Signal process runs.",
    },
    null,
    2,
  )}\n`,
);
for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
if (failure) process.stdout.write(`FAIL ${failure}\n${output.join("")}`);
process.stdout.write(`${report}\n`);
process.exit(passed ? 0 : 1);
