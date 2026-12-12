import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(projectRoot, ".openbot-build/wrapped-video-e2e");
const reportPath = join(outDir, "report.json");
const buildRoot = await mkdtemp(join(tmpdir(), "openbot-wrapped-video-"));
const runId = randomUUID();

try {
  await mkdir(outDir, { recursive: true });
  const pageEntry = join(buildRoot, "page.ts");
  await writeFile(
    pageEntry,
    `import { recordWrappedVideo, wrappedVideoFormat } from ${JSON.stringify(join(projectRoot, "packages/ui/src/features/wrapped/wrapped-video.ts"))};\nObject.assign(window, { wrappedVideo: { recordWrappedVideo, wrappedVideoFormat } });\n`,
  );
  const page = await Bun.build({ entrypoints: [pageEntry], outdir: buildRoot, naming: "page.js", target: "browser" });
  if (!page.success) throw new Error(page.logs.map(String).join("\n"));
  await writeFile(
    join(buildRoot, "index.html"),
    '<!doctype html><meta charset="utf-8"><script src="page.js"></script>\n',
  );
  const main = await Bun.build({
    entrypoints: [join(projectRoot, "scripts/wrapped-video-electron.ts")],
    outdir: buildRoot,
    naming: "main.mjs",
    target: "node",
    format: "esm",
    external: ["electron"],
  });
  if (!main.success) throw new Error(main.logs.map(String).join("\n"));
  await run(join(projectRoot, "node_modules/.bin/electron"), [
    ...(process.platform === "linux" ? ["--no-sandbox"] : []),
    join(buildRoot, "main.mjs"),
    `--page=${join(buildRoot, "index.html")}`,
    `--out-dir=${outDir}`,
    `--report-path=${reportPath}`,
    `--run-id=${runId}`,
  ]);
  const report = z
    .object({ status: z.literal("passed"), runId: z.literal(runId), cases: z.record(z.string(), z.unknown()) })
    .parse(JSON.parse(await readFile(reportPath, "utf8")));
  process.stdout.write(
    `${JSON.stringify({ status: report.status, cases: Object.keys(report.cases), report: reportPath })}\n`,
  );
} finally {
  await rm(buildRoot, { recursive: true, force: true });
}

async function run(command: string, args: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectRoot,
      stdio: "inherit",
      env: withoutElectronRuntimeFlags(process.env),
    });
    const timeout = setTimeout(() => child.kill("SIGKILL"), 180_000);
    child.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.once("exit", (code, signal) => {
      clearTimeout(timeout);
      if (code === 0 && signal === null) resolve();
      else reject(new Error(`Wrapped video fixture failed (${code ?? signal}); see ${reportPath}.`));
    });
  });
}
