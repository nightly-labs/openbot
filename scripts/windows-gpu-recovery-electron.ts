import { writeFileSync } from "node:fs";
import { app, BrowserWindow } from "electron";
import {
  configureWindowsGpu,
  windowsGpuChoiceAtStart,
  windowsGpuRelaunchArguments,
} from "../src/main/windows-gpu-recovery";

function argument(name: string): string {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`));
  if (!value) throw new Error(`Missing --${name}=`);
  return value.slice(name.length + 3);
}

process.stdout.on("error", () => undefined);
process.stderr.on("error", () => undefined);
app.setPath("userData", argument("user-data"));
const withoutRecovery = process.argv.includes("--without-recovery");
const recovery = withoutRecovery
  ? null
  : configureWindowsGpu({ ownsInstance: true, platform: "win32", userDataPath: argument("user-data") });
const softwareMarkerLeft = process.argv.some((item) => item.startsWith("--openbot-software-rendering"));
void app.whenReady().then(async () => {
  recovery?.onSoftwareRestart({
    whenIdle: () =>
      writeFileSync(argument("restart-file"), JSON.stringify({ relaunchArguments: windowsGpuRelaunchArguments() })),
    now: () => {
      writeFileSync(argument("restart-now-file"), JSON.stringify({ relaunchArguments: windowsGpuRelaunchArguments() }));
      app.quit();
    },
  });
  const window = new BrowserWindow({ width: 480, height: 320 });
  await window.loadURL(`data:text/html,${encodeURIComponent("<body>Windows GPU recovery</body>")}`);
  const webglRenderer: string | null = await window.webContents.executeJavaScript(
    `(() => {
      const gl = document.createElement("canvas").getContext("webgl");
      return gl ? String(gl.getParameter(gl.RENDERER)) : null;
    })()`,
  );
  writeFileSync(
    argument("ready-file"),
    JSON.stringify({
      pid: process.pid,
      softwareSession: recovery?.softwareSession ?? false,
      softwareMarkerLeft,
      hardwareAccelerationEnabled: app.isHardwareAccelerationEnabled(),
      useGpuAtStart: windowsGpuChoiceAtStart(),
      crashLimitOff: app.commandLine.hasSwitch("disable-gpu-process-crash-limit"),
      webglRenderer,
    }),
  );
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk: string) => {
    if (chunk.includes("session-end")) {
      recovery?.setSessionEnding(true);
      writeFileSync(argument("session-end-file"), "ending");
    }
    if (chunk.includes("quit")) app.quit();
  });
  process.stdin.on("end", () => app.quit());
});
