import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseLinuxProcStat, parsePsOutput } from "../src/main/resource-summary";

const reportDirectory = join(process.cwd(), ".openbot-build", "linux-process-list");
mkdirSync(reportDirectory, { recursive: true });
const reportPath = join(reportDirectory, "report.json");

if (process.platform !== "linux") {
  writeFileSync(reportPath, `${JSON.stringify({ platform: process.platform, skipped: true }, null, 2)}\n`);
  process.stdout.write(`skipped: needs Linux (${process.platform})\n`);
  process.exit(0);
}

const busy = spawn(
  process.execPath,
  ["-e", 'process.stdout.write("ready\\n"); const end = Date.now() + 30000; while (Date.now() < end) {}'],
  { stdio: ["ignore", "pipe", "ignore"] },
);
await once(busy.stdout, "data");

const ownPages = parseLinuxProcStat(readFileSync(`/proc/${process.pid}/stat`, "utf8"), 1)?.rssKb ?? 0;
const pageKb = 2 ** Math.round(Math.log2(process.memoryUsage.rss() / 1024 / ownPages));
const fromProc = new Map(
  readdirSync("/proc")
    .filter((name) => /^\d+$/u.test(name))
    .flatMap((name) => {
      try {
        const parsed = parseLinuxProcStat(readFileSync(`/proc/${name}/stat`, "utf8"), pageKb);
        return parsed ? [[parsed.pid, parsed] as const] : [];
      } catch {
        return [];
      }
    }),
);
const fromPs = parsePsOutput(execFileSync("ps", ["-A", "-o", "pid=,ppid=,rss=,time=,comm="], { encoding: "utf8" }));
busy.kill();

const compared = fromPs.filter((row) => fromProc.has(row.pid));
const mismatches = compared.flatMap((row) => {
  const proc = fromProc.get(row.pid);
  if (!proc) return [];
  const problems: string[] = [];
  if (proc.ppid !== row.ppid) problems.push("ppid");
  if (proc.command !== row.command) problems.push("command");
  if (Math.abs(proc.cpuSeconds - row.cpuSeconds) > 1) problems.push("cpuSeconds");
  if (Math.abs(proc.rssKb - row.rssKb) > Math.max(512, row.rssKb * 0.05)) problems.push("rssKb");
  return problems.length > 0 ? [{ pid: row.pid, problems }] : [];
});
const busyRow = busy.pid === undefined ? undefined : fromProc.get(busy.pid);

const report = {
  platform: process.platform,
  pageKb,
  psRows: fromPs.length,
  procRows: fromProc.size,
  compared: compared.length,
  mismatches,
  busyChild: busyRow ? { ppid: busyRow.ppid, cpuSeconds: busyRow.cpuSeconds, rssKb: busyRow.rssKb } : null,
};
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

assert.ok(compared.length >= Math.min(fromPs.length, fromProc.size) * 0.9, "most ps rows have a /proc row");
assert.ok(mismatches.length <= Math.ceil(compared.length * 0.02), `values differ: ${JSON.stringify(mismatches)}`);
assert.equal(busyRow?.ppid, process.pid, "the child process has this process as parent");
assert.ok((busyRow?.rssKb ?? 0) > 1024, "the child process has resident memory");
process.stdout.write(`ok: ${compared.length} processes match ps (page ${pageKb} KB); report ${reportPath}\n`);
