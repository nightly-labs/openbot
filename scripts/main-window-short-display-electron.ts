import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { app, BrowserWindow, type Rectangle, screen } from "electron";
import { fitMainWindowToDisplay, mainWindowPlacement } from "../src/main/main-window-state";

const PREFERRED_MINIMUM_SIZE = { minWidth: 960, minHeight: 640 };
const SAVED_ON_TALLER_SCREEN = { x: 0, y: 0, width: 1920, height: 1110 };

function argument(name: string): string {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`));
  if (!value) throw new Error(`Missing --${name}=`);
  return value.slice(name.length + 3);
}

function insideWorkArea(bounds: Rectangle, workArea: Rectangle): boolean {
  return (
    bounds.x >= workArea.x &&
    bounds.y >= workArea.y &&
    bounds.x + bounds.width <= workArea.x + workArea.width &&
    bounds.y + bounds.height <= workArea.y + workArea.height
  );
}

async function shownWindow(options: Electron.BrowserWindowConstructorOptions): Promise<BrowserWindow> {
  const window = new BrowserWindow({ ...options, show: false });
  const shown = once(window, "show");
  window.show();
  await shown;
  return window;
}

process.stdout.on("error", () => undefined);
process.stderr.on("error", () => undefined);
app.setPath("userData", argument("user-data"));
void app
  .whenReady()
  .then(async () => {
    const workArea = screen.getPrimaryDisplay().workArea;
    const placements = [];
    for (const [name, stored] of [
      ["first start", null],
      ["saved on a taller screen", SAVED_ON_TALLER_SCREEN],
    ] as const) {
      const { bounds, minimumSize } = mainWindowPlacement(stored, screen, PREFERRED_MINIMUM_SIZE);
      const window = await shownWindow({ ...bounds, ...minimumSize });
      const actual = window.getBounds();
      placements.push({
        name,
        bounds: actual,
        minimumSize: window.getMinimumSize(),
        fits: insideWorkArea(actual, workArea),
      });
      window.destroy();
    }

    const fixedMinimum = await shownWindow({ ...workArea, ...PREFERRED_MINIMUM_SIZE });
    const beforeFit = fixedMinimum.getBounds();
    const resized = once(fixedMinimum, "resize");
    fitMainWindowToDisplay(fixedMinimum, screen, PREFERRED_MINIMUM_SIZE);
    await resized;
    const afterFit = fixedMinimum.getBounds();
    fixedMinimum.destroy();

    writeFileSync(
      argument("report-file"),
      JSON.stringify({
        workArea,
        placements,
        displayChange: {
          beforeFit,
          beforeFitFits: insideWorkArea(beforeFit, workArea),
          afterFit,
          afterFitFits: insideWorkArea(afterFit, workArea),
        },
      }),
    );
    app.quit();
  })
  .catch((caught: unknown) => {
    process.stderr.write(`${caught instanceof Error ? caught.stack : String(caught)}\n`);
    app.exit(1);
  });
