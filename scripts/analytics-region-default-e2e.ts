import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { analyticsOnByDefault } from "@openbot/telemetry";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "analytics-region-default-e2e");

type Case = [country: string | undefined, timeZone: string | undefined, expected: boolean, reason: string];

const CASES: readonly Case[] = [
  ["US", "America/New_York", true, "United States"],
  ["BR", "America/Sao_Paulo", true, "Brazil"],
  ["IN", "Asia/Kolkata", true, "India"],
  ["NG", "Africa/Lagos", true, "Nigeria"],
  ["AU", "Australia/Sydney", true, "Australia"],
  ["CA", "America/Toronto", true, "Canada"],
  [undefined, "America/Chicago", true, "browser language with no region, time zone outside Europe"],
  ["", "Asia/Tokyo", true, "desktop with no system region, time zone outside Europe"],
  ["us", "America/Los_Angeles", true, "lower-case region"],
  ["PL", "Europe/Warsaw", false, "Poland"],
  ["DE", "Europe/Berlin", false, "Germany"],
  ["GB", "Europe/London", false, "United Kingdom"],
  ["CH", "Europe/Zurich", false, "Switzerland"],
  ["NO", "Europe/Oslo", false, "Norway (EEA)"],
  ["ES", "Atlantic/Canary", false, "Canary Islands"],
  [undefined, "Africa/Ceuta", false, "Ceuta and Melilla (Spain)"],
  ["PT", "Atlantic/Madeira", false, "Madeira"],
  ["CY", "Asia/Nicosia", false, "Cyprus"],
  ["FR", "Indian/Reunion", false, "Reunion (France)"],
  ["GF", "America/Cayenne", false, "French Guiana"],
  ["US", "Europe/Paris", false, "English (US) system language in France"],
  [undefined, "Europe/Dublin", false, "browser language with no region in Ireland"],
  ["DE", "America/New_York", false, "German region with a time zone outside Europe"],
  ["US", undefined, true, "unknown time zone, region outside Europe"],
  ["US", "UTC", true, "time zone not tied to a place"],
  ["US", "Etc/GMT+5", true, "Etc time zone"],
  ["PL", "UTC", false, "Polish region with a time zone not tied to a place"],
  [undefined, "Poland", false, "legacy Polish time zone name"],
  [undefined, undefined, true, "nothing known"],
  ["", "", true, "empty region and time zone"],
];

async function main() {
  const checks = CASES.map(([country, timeZone, expected, reason]) => {
    const actual = analyticsOnByDefault(country, timeZone);
    return { name: `${reason}: ${expected ? "on" : "off"}`, passed: actual === expected, country, timeZone, actual };
  });
  await mkdir(OUT, { recursive: true });
  const passed = checks.every((entry) => entry.passed);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
  for (const entry of checks) process.stdout.write(`${entry.passed ? "ok" : "FAIL"} ${entry.name}\n`);
  if (!passed) process.exit(1);
}

await main();
