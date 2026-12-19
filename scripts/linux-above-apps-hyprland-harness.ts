import { appendFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Effect } from "effect";
import { app, BaseWindow, BrowserWindow, screen } from "electron";
import {
  hideHyprlandBrowserWindow,
  keepOverlayOnAllHyprlandWorkspaces,
  watchHyprlandWorkAreas,
} from "../src/main/linux-hyprland-overlay";
import {
  keepAboveAppsXWayland,
  restartOnXWaylandForAboveApps,
  takeXWaylandRestartMarker,
} from "../src/main/linux-wayland-output";

const reportFile = process.env.OPENBOT_E2E_REPORT ?? "";

function record(value: unknown): void {
  appendFileSync(reportFile, `${JSON.stringify(value)}\n`);
}

const restartedFor = takeXWaylandRestartMarker(process.env, process.argv);

async function checkRestart(): Promise<void> {
  if (restartedFor !== null) {
    const override = join(app.getPath("userData"), "above-apps-xwayland-over-launcher");
    rmSync(override, { force: true });
    await Effect.runPromise(keepAboveAppsXWayland(app.getPath("userData"), "dynamic-island"));
    record({
      overrideKept: existsSync(override),
      role: "child",
      pid: process.pid,
      reason: restartedFor,
      platform: app.commandLine.getSwitchValue("ozone-platform"),
      argv: process.argv.slice(2),
    });
    app.exit(0);
    return;
  }
  const restarted = await Effect.runPromise(restartOnXWaylandForAboveApps(process.env, app.getPath("userData")));
  record({ role: "parent", restarted, platform: app.commandLine.getSwitchValue("ozone-platform") });
  app.exit(0);
}

function watchWorkAreas(): void {
  const workAreas = watchHyprlandWorkAreas(process.env);
  if (!workAreas) return;
  const overlayScreen = workAreas.screen(screen);
  workAreas.onChange(() => {
    const { bounds, workArea } = overlayScreen.getPrimaryDisplay();
    process.stdout.write(`@@workarea ${JSON.stringify({ bounds, workArea })}\n`);
  });
}

async function showOverlay(): Promise<void> {
  await app.whenReady();
  const window = new BrowserWindow({
    x: 100,
    y: 100,
    width: 320,
    height: 240,
    show: false,
    transparent: true,
    frame: false,
    type: "splash",
  });
  keepOverlayOnAllHyprlandWorkspaces(window, process.env);
  await window.loadURL("about:blank");
  window.showInactive();
  const bounds = window.getBounds();
  process.stdout.write(`@@shown ${JSON.stringify({ pid: process.pid, width: bounds.width, height: bounds.height })}\n`);
  const input = createInterface({ input: process.stdin });
  let helper: BaseWindow | undefined;
  input.on("line", (line) => {
    if (line === "watch") watchWorkAreas();
    if (line === "background") {
      helper = new BaseWindow({ show: false, frame: false, transparent: true, focusable: false });
      hideHyprlandBrowserWindow(helper, process.env, "Browser");
      window.hide();
      helper.setSize(1, 1);
      helper.showInactive();
      process.stdout.write(`@@background ${helper.getTitle()}\n`);
    }
    if (line === "restore") {
      helper?.hide();
      window.showInactive();
      process.stdout.write("@@restored\n");
    }
    if (line === "hide") {
      window.hide();
      helper?.showInactive();
      process.stdout.write("@@hidden\n");
    }
    if (line === "destroy") helper?.destroy();
  });
  input.on("close", () => {
    window.destroy();
    app.exit(0);
  });
}

if (process.env.OPENBOT_E2E_SCENARIO === "restart") void checkRestart();
else void showOverlay();
