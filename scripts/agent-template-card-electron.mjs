import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, BrowserWindow } from "electron";

app.on("window-all-closed", () => app.quit());

main().then(
  () => app.exit(0),
  (error) => {
    console.error(`agent-template-card: ${error instanceof Error ? error.message : String(error)}`);
    app.exit(1);
  },
);

async function main() {
  const controlPath = process.argv.find((argument) => argument.endsWith("control.json"));
  if (!controlPath) throw new Error("Pass the path of control.json.");
  const control = JSON.parse(await readFile(controlPath, "utf8"));

  await app.whenReady();
  const window = new BrowserWindow({
    show: false,
    width: 1200,
    height: 630,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      paintWhenInitiallyHidden: true,
      backgroundThrottling: false,
    },
  });

  try {
    await window.loadURL("about:blank");
    await window.webContents.executeJavaScript(control.fontScript);
    await window.webContents.executeJavaScript(control.bundle);
    await mkdir(control.outputDirectory, { recursive: true });
    const counts = {};
    for (const item of control.items) {
      const base64 = await window.webContents.executeJavaScript(
        `window.openBotAgentTemplateCard.render(${JSON.stringify(item.request)})`,
      );
      if (typeof base64 !== "string") throw new Error(`The page drew nothing for ${item.fileName}.`);
      await writeFile(path.join(control.outputDirectory, item.fileName), Buffer.from(base64, "base64"));
      if (item.countColor) {
        counts[item.fileName] = await window.webContents.executeJavaScript(
          `window.openBotAgentTemplateCard.countColor(${JSON.stringify(base64)}, ${JSON.stringify(item.countColor)}, ${control.tolerance})`,
        );
      }
      console.log(`agent-template-card: drew ${item.fileName}`);
    }
    await writeFile(path.join(control.outputDirectory, "counts.json"), JSON.stringify(counts));
  } finally {
    window.destroy();
  }
}
