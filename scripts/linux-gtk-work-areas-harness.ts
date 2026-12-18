import { createInterface } from "node:readline";
import { Schema } from "effect";
import { app, type Display, screen } from "electron";
import { watchGtkWorkAreas } from "../src/main/linux-gtk-work-areas";
import type { OverlayScreen } from "../src/main/linux-hyprland-overlay";

const Rectangle = Schema.Struct({ x: Schema.Number, y: Schema.Number, width: Schema.Number, height: Schema.Number });
const decodeLayout = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({
        bounds: Rectangle,
        nativeOrigin: Schema.Struct({ x: Schema.Number, y: Schema.Number }),
        scaleFactor: Schema.Number,
      }),
    ),
  ),
);

function describe(displays: Display[]) {
  return displays.map(({ bounds, workArea, nativeOrigin, scaleFactor }) => ({
    bounds,
    workArea,
    nativeOrigin,
    scaleFactor,
  }));
}

function layoutScreen(layout: string): OverlayScreen {
  const real = screen.getPrimaryDisplay();
  const displays: Display[] = decodeLayout(layout).map((display, index) => ({
    ...real,
    ...display,
    id: index + 1,
    workArea: display.bounds,
    size: { width: display.bounds.width, height: display.bounds.height },
    workAreaSize: { width: display.bounds.width, height: display.bounds.height },
  }));
  const [primary = real] = displays;
  return {
    getAllDisplays: () => displays,
    getPrimaryDisplay: () => primary,
    getDisplayMatching: () => primary,
    getCursorScreenPoint: () => ({ x: 0, y: 0 }),
  };
}

async function main(): Promise<void> {
  await app.whenReady();
  const base = process.env.OPENBOT_E2E_LAYOUT ? layoutScreen(process.env.OPENBOT_E2E_LAYOUT) : screen;
  const workAreas = watchGtkWorkAreas();
  if (!workAreas) {
    process.stdout.write(`@@none ${JSON.stringify({ electron: describe(base.getAllDisplays()) })}\n`);
    app.exit(0);
    return;
  }
  const overlayScreen = workAreas.screen(base);
  workAreas.onChange(() => {
    const electron = describe(base.getAllDisplays());
    const overlay = describe(overlayScreen.getAllDisplays());
    process.stdout.write(`@@workareas ${JSON.stringify({ electron, overlay })}\n`);
  });
  createInterface({ input: process.stdin }).on("close", () => {
    workAreas.dispose();
    app.exit(0);
  });
}

void main();
