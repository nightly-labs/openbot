import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type BrowserDockPresentation, IPC_ENDPOINTS } from "@openbot/contracts/ipc";
import { redactText } from "@openbot/logging";
import { app, BrowserWindow, ipcMain, type WebContents, WebContentsView, webContents } from "electron";
import { z } from "zod";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { BrowserDockOverlay } from "../src/main/browser-dock-overlay";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");

const PAGE = { tabId: "fixture-tab", bounds: { x: 0, y: 40, width: 1000, height: 700 }, zoomFactor: 1 };
const PRELOAD = `const { contextBridge, ipcRenderer } = require("electron");
const received = [];
const keep = (value) => received.push(value === null ? null : value.notes.map((note) => note.text));
ipcRenderer.on(${JSON.stringify(IPC_ENDPOINTS.browserDock.presentation.channel)}, (_event, value) => keep(value));
ipcRenderer.invoke(${JSON.stringify(IPC_ENDPOINTS.browserDock.getPresentation.channel)}).then((value) => {
  if (received.length === 0) keep(value);
});
contextBridge.exposeInMainWorld("dockFixture", { received: () => received });`;
const DOCK_PAGE = "data:text/html;charset=utf-8,<!doctype html><title>dock</title><body></body>";

const cases: string[] = [];
let currentPhase = "entry";
let overlay: BrowserDockOverlay | undefined;
let window: BrowserWindow | undefined;

function presentation(notes: string[]): BrowserDockPresentation {
  return {
    agent: {
      id: "fixture-agent",
      name: "Chief",
      title: "",
      description: "",
      avatarSeed: "chief",
      avatarHue: null,
      avatarUrl: null,
    },
    agents: [],
    skills: [],
    mcpServers: [],
    draft: { text: "", revision: 0 },
    focusRequest: 0,
    sendShortcut: "enter",
    working: false,
    deliveries: [],
    hold: null,
    editingDeliveryId: null,
    canSteer: false,
    steerSupported: false,
    canRunAsTask: false,
    island: null,
    handoffPending: false,
    canHandoff: false,
    notes: notes.map((text, index) => ({ id: `note-${index}`, text })),
    error: null,
  };
}

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  phase("entry-start");
  try {
    const preloadPath = join(fixtureRoot, "dock-preload.cjs");
    await writeFile(preloadPath, PRELOAD);
    await app.whenReady();
    phase("electron-ready");
    window = new BrowserWindow({
      show: false,
      width: 1000,
      height: 760,
      focusable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    const dock = new BrowserDockOverlay({
      mainWindow: window,
      preloadPath,
      load: (contents) => contents.loadURL(DOCK_PAGE),
      forwardShortcut: () => false,
    });
    overlay = dock;
    ipcMain.handle(IPC_ENDPOINTS.browserDock.getPresentation.channel, (event) =>
      dock.overlayRendererIds.has(event.sender.id) ? dock.presentation : null,
    );
    const mainWindow = window;
    const shownView = () => {
      const [id] = dock.overlayRendererIds;
      if (id === undefined) return undefined;
      return mainWindow.contentView.children.find(
        (child): child is WebContentsView => child instanceof WebContentsView && child.webContents.id === id,
      );
    };
    const received = async (contents: WebContents) =>
      z.array(z.array(z.string()).nullable()).parse(await contents.executeJavaScript("window.dockFixture.received()"));
    let seen = "nothing";
    const until = async <T>(label: string, read: () => Promise<T | undefined> | T | undefined): Promise<T> => {
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        const value = await read();
        if (value !== undefined) return value;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`Timed out waiting for ${label}. Last seen: ${seen}`);
    };
    const shownWithNotes = (notes: string[], previousId?: number) =>
      until("the shown dock layer with its notes", async () => {
        const view = shownView();
        seen = view
          ? `layer ${view.webContents.id}, visible ${view.getVisible()}`
          : `no layer (${dock.overlayRendererIds.size})`;
        if (!view?.getVisible() || view.webContents.id === previousId) return undefined;
        const last = (await received(view.webContents)).at(-1);
        seen = `${seen}, last presentation ${JSON.stringify(last)}`;
        return JSON.stringify(last) === JSON.stringify(notes) ? view : undefined;
      });

    phase("cases");
    dock.setPage(PAGE);
    await runCauseEffect(dock.publish(presentation(["Make this bold"])));
    const first = await shownWithNotes(["Make this bold"]);
    const firstHeight = first.getBounds().height;
    assert.ok(firstHeight > 0, "The dock layer opened with no height.");
    cases.push("shows the dock layer with its notes");

    dock.setFrame({ seq: 1, height: 200, glass: [] });
    const openHeight = first.getBounds().height;
    assert.equal(openHeight, 200, "The dock layer did not grow to its frame height.");
    dock.setFrame({ seq: 2, height: 120, glass: [] });
    dock.setFrame({ seq: 3, height: 0, glass: [] });
    const shrunk = await until("the dock layer to shrink", () => {
      const height = first.getBounds().height;
      return height === openHeight ? undefined : height;
    });
    assert.equal(shrunk, 120, "An empty frame shrank the dock layer to no height.");
    cases.push("keeps the last height after an empty frame");

    const tabWidth = 248;
    const layerAt = (label: string, x: number) =>
      until(label, () => {
        const bounds = first.getBounds();
        seen = JSON.stringify(bounds);
        return bounds.x === x && bounds.width === tabWidth ? bounds : undefined;
      });
    dock.setFrame({ seq: 4, height: 120, glass: [], anchor: { width: tabWidth, side: "left" } });
    await layerAt("the hidden tab layer at the bottom left corner", PAGE.bounds.x);
    dock.setFrame({ seq: 5, height: 120, glass: [], anchor: { width: tabWidth, side: "right" } });
    await layerAt("the hidden tab layer at the bottom right corner", PAGE.bounds.x + PAGE.bounds.width - tabWidth);
    dock.setFrame({ seq: 6, height: 120, glass: [], anchor: { width: tabWidth } });
    await layerAt("the dock layer at the bottom centre", PAGE.bounds.x + (PAGE.bounds.width - tabWidth) / 2);
    cases.push("puts the hidden tab layer at the bottom corner of its side, and the open box at the centre");

    let previous = first.webContents.id;
    for (let restart = 1; restart <= 3; restart += 1) {
      const gone = webContents.fromId(previous);
      assert(gone, "The dock layer contents are missing.");
      const stopped = new Promise<void>((resolve) => gone.once("render-process-gone", () => resolve()));
      gone.forcefullyCrashRenderer();
      await stopped;
      assert.equal(dock.overlayRendererIds.size, 1, "The dock layer did not start again when it stopped.");
      const next = await shownWithNotes(["Make this bold"], previous);
      assert.ok(next.getBounds().height > 0, "The dock layer opened again with no height.");
      previous = next.webContents.id;
      cases.push(`opens the dock layer again with its notes after stop ${restart}`);
    }

    const last = webContents.fromId(previous);
    assert(last, "The dock layer contents are missing.");
    const stopped = new Promise<void>((resolve) => last.once("render-process-gone", () => resolve()));
    last.forcefullyCrashRenderer();
    await stopped;
    assert.equal(dock.overlayRendererIds.size, 0, "The dock layer opened again past its limit.");
    cases.push("stops opening the dock layer again after 3 stops in a minute");

    await runCauseEffect(dock.publish(presentation(["Make this bold", "Make this red"])));
    await shownWithNotes(["Make this bold", "Make this red"]);
    cases.push("opens the dock layer when the notes change after the limit");

    await writeReport("passed");
    phase("report-written");
    overlay = undefined;
    dock.destroy();
    app.exit(0);
  } catch (error) {
    await writeReport("failed", error);
    throw error;
  } finally {
    overlay?.destroy();
    if (window && !window.isDestroyed()) window.destroy();
  }
}

function phase(name: string): void {
  currentPhase = name;
}

async function writeReport(status: "passed" | "failed", error?: unknown): Promise<void> {
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(
    reportPath,
    `${JSON.stringify(
      {
        status,
        runId,
        sourceSha: argument("source-sha"),
        harness: {
          runtime: argument("harness-runtime"),
          bun: argument("bun-version"),
          electron: process.versions.electron,
          platform: process.platform,
        },
        phase: currentPhase,
        cases,
        ...(error === undefined ? {} : { error: redactText(String(error)) }),
      },
      null,
      2,
    )}\n`,
  );
}
