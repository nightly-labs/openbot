import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { app, BrowserWindow, protocol } from "electron";
import { chatVisualResponse, staticChatVisualOptions } from "../../src/main/chat-visual-protocol";
import { FilePreviewPages } from "../../src/main/file-preview-pages";
import { previewHtml, previewMime } from "./fixture";

const [profile, rendererUrl] = process.argv.slice(-2);
assert.ok(profile && rendererUrl);
const sessionData = join(profile, "session");
mkdirSync(sessionData);
app.setPath("userData", profile);
app.setPath("sessionData", sessionData);
protocol.registerSchemesAsPrivileged(
  ["openbot-visual", "openbot-remote-visual"].map((scheme) => ({
    scheme,
    privileges: { standard: true, secure: true },
  })),
);

void app.whenReady().then(async () => {
  const bytes = new TextEncoder().encode(previewHtml);
  const pages = new FilePreviewPages();
  const workspaceUrl = pages.add(previewMime, bytes, pages.generation);
  assert.ok(workspaceUrl);
  const attachment = (url: URL) => chatVisualResponse(bytes, {}, staticChatVisualOptions(url));
  protocol.handle("openbot-visual", (request) => {
    const url = new URL(request.url);
    return url.hostname === "preview" ? pages.response(request) : attachment(url);
  });
  protocol.handle("openbot-remote-visual", (request) => attachment(new URL(request.url)));
  const window = new BrowserWindow({
    width: 1160,
    height: 680,
    webPreferences: { sandbox: true, contextIsolation: true },
  });
  const url = new URL(rendererUrl);
  url.searchParams.set("workspace", workspaceUrl);
  await window.loadURL(url.href);
});
