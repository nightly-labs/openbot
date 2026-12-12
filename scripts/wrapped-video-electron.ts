import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { app, BrowserWindow } from "electron";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const pagePath = argument("page");
const outDir = argument("out-dir");
const reportPath = argument("report-path");
const runId = argument("run-id");

interface PageResult {
  format: { mimeType: string; extension: string };
  aborted?: string;
  seconds: number;
  duration?: number;
  width?: number;
  height?: number;
  distinctFrames?: number;
  visibility: string[];
  dataUrl?: string;
}

const pageRun = (abortAt: number | null) => `(async () => {
  const { recordWrappedVideo, wrappedVideoFormat } = window.wrappedVideo;
  const visibility = [];
  const started = performance.now();
  document.addEventListener("visibilitychange", () => visibility.push(document.visibilityState + "@" + ((performance.now() - started) / 1000).toFixed(2)));
  const format = wrappedVideoFormat();
  const input = {
    text: { kicker: "Your 2026", messagesLabel: "messages", weeks: "40 active weeks", revealKicker: "You are", title: "The Builder", line: "You build every week", facts: ["1,234 messages", "40 active weeks", "12 agents"], site: "openbot.run" },
    messages: 1234,
    formatCount: (value) => String(value),
    daily: Array.from({ length: 365 }, (_, index) => index % 7),
    weeks: Array.from({ length: 52 }, (_, index) => index % 3 !== 0),
    look: { start: "#1d3557", middle: "#457b9d", end: "#e63946", ink: "#ffffff", font: "sans-serif", direction: "ltr" },
  };
  const controller = new AbortController();
  const abortAt = ${JSON.stringify(abortAt)};
  let blob;
  try {
    blob = await recordWrappedVideo(input, format, {
      signal: controller.signal,
      onProgress: (progress) => { if (abortAt !== null && progress >= abortAt) controller.abort(); },
    });
  } catch (error) {
    return { format, aborted: error.name, seconds: (performance.now() - started) / 1000, visibility };
  }
  const seconds = (performance.now() - started) / 1000;
  const video = document.createElement("video");
  video.muted = true;
  video.src = URL.createObjectURL(blob);
  await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = () => reject(new Error("The video does not decode")); });
  const duration = video.duration;
  const canvas = document.createElement("canvas");
  canvas.width = 108;
  canvas.height = 192;
  const context = canvas.getContext("2d");
  const hashes = [];
  for (const time of [1, 4, 7, 10, 13, 14.9]) {
    video.currentTime = time;
    await new Promise((resolve) => { video.onseeked = resolve; });
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 0;
    for (let index = 0; index < pixels.length; index += 7) hash = (hash * 31 + pixels[index]) >>> 0;
    hashes.push(hash);
  }
  const dataUrl = await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob); });
  return { format, seconds, duration, width: video.videoWidth, height: video.videoHeight, distinctFrames: new Set(hashes).size, visibility, dataUrl };
})()`;

async function runCase(name: string, abortAt: number | null, hideAt: number | null): Promise<PageResult> {
  const page = new BrowserWindow({ width: 480, height: 640 });
  await page.loadFile(pagePath);
  const hide = hideAt === null ? undefined : setTimeout(() => page.hide(), hideAt);
  try {
    const result: PageResult = await page.webContents.executeJavaScript(pageRun(abortAt), true);
    if (result.dataUrl) {
      const base64 = result.dataUrl.slice(result.dataUrl.indexOf(",") + 1);
      await writeFile(join(outDir, `${name}.${result.format.extension}`), Buffer.from(base64, "base64"));
      delete result.dataUrl;
    }
    return result;
  } finally {
    clearTimeout(hide);
    page.destroy();
  }
}

app.on("window-all-closed", () => undefined);
void main();

async function main(): Promise<void> {
  const cases: Record<string, PageResult> = {};
  let status = "failed";
  let reason: string | null = null;
  try {
    await app.whenReady();
    cases.visible = await runCase("visible", null, null);
    cases.hidden = await runCase("hidden", null, 1_000);
    cases.aborted = await runCase("aborted", 0.3, null);
    for (const name of ["visible", "hidden"] as const) {
      const result = cases[name];
      if (result?.format.extension !== "mp4") throw new Error(`${name}: format ${result?.format.mimeType}`);
      if (Math.abs((result.duration ?? 0) - 15) > 0.05) throw new Error(`${name}: duration ${result.duration}`);
      if (result.width !== 1080 || result.height !== 1920)
        throw new Error(`${name}: size ${result.width}x${result.height}`);
      if (result.distinctFrames !== 6) throw new Error(`${name}: ${result.distinctFrames} distinct frames`);
      if (result.seconds >= 14.5) throw new Error(`${name}: took ${result.seconds} s, so it was not encoded offline`);
    }
    const hiddenVisibility = cases.hidden?.visibility ?? [];
    if (!hiddenVisibility.some((item) => item.startsWith("hidden@")))
      throw new Error("hidden: the page did not become hidden");
    if (hiddenVisibility.some((item) => item.startsWith("visible@")))
      throw new Error("hidden: the page became visible");
    if (cases.aborted?.aborted !== "AbortError") throw new Error(`aborted: ${cases.aborted?.aborted}`);
    status = "passed";
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  }
  await writeFile(reportPath, `${JSON.stringify({ status, runId, reason, cases }, null, 2)}\n`);
  app.exit(status === "passed" ? 0 : 1);
}
