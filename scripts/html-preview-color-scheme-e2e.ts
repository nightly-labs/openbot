import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { AppAppearance, AppAppearancePreference, AppThemePalette } from "@openbot/contracts/app-appearance";
import solidPlugin from "@solidjs/vite-plugin";
import { _electron, type ElectronApplication, type Locator } from "playwright-core";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import { previewName } from "./html-preview-color-scheme/fixture";

const sources = ["workspace", "local", "remote", "web", "web-author"] as const;
type Source = (typeof sources)[number];
type Scheme = AppThemePalette["scheme"];
type Mode = "static" | "live";
const sourceUrls: Record<Source, string> = {
  workspace: "openbot-visual://preview/",
  local: "openbot-visual://file/",
  remote: "openbot-remote-visual://server/",
  web: "about:srcdoc",
  "web-author": "about:srcdoc",
};

interface PreviewColors {
  light: boolean;
  dark: boolean;
  color: string;
  controlColor: string;
  foreground: string;
}

interface PreviewResult {
  source: Source;
  mode: Mode;
  name: string;
  native: Scheme;
  expected: PreviewColors;
  preview: PreviewColors & { url: string; isolated: boolean };
}

declare global {
  interface Window {
    openPreview(source: Source): void;
    changePreviewAppearance(preference: AppAppearancePreference): void;
  }
}

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, ".openbot-build/html-preview-color-scheme");
const baseline = process.argv.includes("--baseline");
const resultDir = resolve(out, baseline ? "baseline" : "fixed");
const colors = { light: "rgb(40, 80, 100)", dark: "rgb(240, 210, 110)" };
const foregrounds = { light: "rgb(20, 20, 20)", dark: "rgb(255, 255, 255)" };
const host = `<!doctype html>
<meta name="color-scheme" content="dark">
<style>
  :root { color-scheme: dark }
  body { background: var(--openbot-bg-canvas); color: var(--openbot-text-primary) }
</style>
<script type="module" src="/scripts/html-preview-color-scheme/renderer.tsx"></script>`;
const fixture: Plugin = {
  name: "html-preview-color-scheme-fixture",
  configureServer(server) {
    server.middlewares.use("/preview-fixture", (_request, response) => {
      response.setHeader("Content-Type", "text/html");
      response.end(host);
    });
  },
};
let profile: string | undefined;
let server: ViteDevServer | undefined;
let electron: ElectronApplication | undefined;
const results: PreviewResult[] = [];
const pageErrors: string[] = [];
let passed = false;
let versions: NodeJS.ProcessVersions | undefined;

function preference(appearance: AppAppearance, scheme?: Scheme): AppAppearancePreference {
  const canvas = scheme === "dark" ? "#182334" : "#ecf3fa";
  const text = scheme === "dark" ? "#efddc8" : "#223344";
  const palette: AppThemePalette | null = scheme
    ? {
        id: scheme,
        name: scheme,
        scheme,
        colors: {
          canvas,
          frame: canvas,
          sidebar: canvas,
          surface: canvas,
          text,
          textMuted: text,
          border: "#6b8aa6",
          accent: "#5c82a8",
          accentForeground: text,
          success: "#467b5d",
          warning: "#94671d",
          danger: "#a64f4f",
        },
      }
    : null;
  return {
    appearance,
    palette: palette?.id ?? null,
    palettes: palette ? [palette] : [],
    transparentWindow: false,
    chatBackgroundLight: null,
    chatBackgroundDark: null,
    interfaceFont: null,
    codeFont: null,
  };
}

async function measure(sample: Locator) {
  return sample.evaluate((element) => ({
    url: location.href.split("#")[0] ?? location.href,
    light: matchMedia("(prefers-color-scheme: light)").matches,
    dark: matchMedia("(prefers-color-scheme: dark)").matches,
    color: getComputedStyle(element).color,
    controlColor: getComputedStyle(document.querySelector("button") ?? element).color,
    foreground: getComputedStyle(document.body).color,
    isolated: origin === "null" && !("openbot" in window) && !("require" in window),
  }));
}

try {
  await mkdir(resultDir, { recursive: true });
  profile = await mkdtemp(resolve(out, "profile-"));
  server = await createServer({
    root,
    configFile: false,
    cacheDir: resolve(profile, "vite"),
    plugins: [fixture, solidPlugin({ performanceTracks: false })],
    resolve: { dedupe: ["solid-js", "@solidjs/web"] },
    server: { host: "127.0.0.1", port: 0, ws: false, strictPort: true },
  });
  const entry = resolve(profile, "main.cjs");
  const build = await Bun.build({
    entrypoints: [resolve(import.meta.dirname, "html-preview-color-scheme/main.ts")],
    outdir: profile,
    target: "node",
    format: "cjs",
    naming: "main.cjs",
    external: ["electron"],
  });
  assert.ok(build.success, build.logs.join("\n"));
  await server.listen();
  const address = server.httpServer?.address();
  assert.ok(address && typeof address !== "string");
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[0] !== "ELECTRON_RUN_AS_NODE" && entry[1] !== undefined,
    ),
  );
  const sandboxFlags = process.platform === "linux" ? ["--disable-setuid-sandbox"] : [];
  const instance = await _electron.launch({
    executablePath: String(createRequire(import.meta.url)("electron")),
    args: [...sandboxFlags, entry, profile, `http://127.0.0.1:${address.port}/preview-fixture`],
    chromiumSandbox: true,
    artifactsDir: profile,
    env,
  });
  electron = instance;
  versions = await instance.evaluate(() => process.versions);
  const page = await instance.firstWindow({ timeout: 15_000 });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.setDefaultTimeout(15_000);
  await page.emulateMedia({ colorScheme: null });
  await page.waitForFunction(() => typeof window.openPreview === "function");

  const frame = page.locator(`iframe[title="${previewName}"]`);
  const sample = frame.contentFrame().locator("#sample");
  const button = frame.contentFrame().getByRole("button");
  const run = page.getByRole("button", { name: "Run page", exact: true });
  const native = async (scheme: Scheme) => {
    await instance.evaluate(({ nativeTheme }, next) => {
      nativeTheme.themeSource = next;
    }, scheme);
    await page.waitForFunction((next) => matchMedia(`(prefers-color-scheme: ${next})`).matches, scheme);
  };
  const cases = [
    { name: "system light", appearance: preference("system"), native: "light", expected: "light" },
    { name: "system dark", appearance: preference("system"), native: "dark", expected: "dark" },
    { name: "light on dark", appearance: preference("light"), native: "dark", expected: "light" },
    { name: "dark on light", appearance: preference("dark"), native: "light", expected: "dark" },
    { name: "light palette on dark", appearance: preference("dark", "light"), native: "dark", expected: "light" },
    { name: "dark palette on light", appearance: preference("light", "dark"), native: "light", expected: "dark" },
    { name: "return to system light", appearance: preference("system"), native: "light", expected: "light" },
  ] as const;
  for (const source of sources) {
    await page.evaluate((next) => window.openPreview(next), source);
    await run.waitFor();
    for (const mode of ["static", "live"] as const) {
      if (mode === "live") {
        const initialForeground = await page.evaluate(() => getComputedStyle(document.body).color);
        await run.click();
        await button.press("Enter");
        await frame.contentFrame().getByRole("button", { name: "Count: 1" }).waitFor();
        assert.equal(
          await frame.contentFrame().locator("body").getAttribute("data-initial-foreground"),
          initialForeground,
        );
      }
      for (const test of source === "web-author" ? cases.slice(0, 1) : cases) {
        await native(test.native);
        await page.evaluate((next) => window.changePreviewAppearance(next), test.appearance);
        await page.waitForFunction(
          (next) => document.documentElement.dataset.openbotColorScheme === next,
          test.expected,
        );
        const hostTheme = await page.evaluate(() => ({
          token: getComputedStyle(document.documentElement).getPropertyValue("--openbot-text-primary").trim(),
          color: getComputedStyle(document.body).color,
        }));
        const srcdoc = source === "web" || source === "web-author";
        const handle = await frame.elementHandle();
        const child = await handle.contentFrame();
        await handle.dispose();
        assert.ok(child);
        if (mode === "static") {
          await child.waitForFunction(
            ({ scheme, token, srcdoc }) => {
              if (document.readyState !== "complete" || !document.getElementById("sample")) return false;
              if (!srcdoc) return new URL(location.href).searchParams.get("appearance") === scheme;
              const style = document.getElementById("openbot-visual-base")?.textContent ?? "";
              return style.includes(`color-scheme:${scheme};`) && style.includes(`--foreground:${token};`);
            },
            { scheme: test.expected, token: hostTheme.token, srcdoc },
            { timeout: 15_000 },
          );
        } else {
          await frame.contentFrame().locator(`body[data-host-theme="${test.expected}"]`).waitFor();
        }
        if (!baseline) {
          await child.waitForFunction(
            (scheme) => matchMedia(`(prefers-color-scheme: ${scheme})`).matches,
            test.expected,
            { timeout: 15_000 },
          );
        }
        const expected = {
          light: test.expected === "light",
          dark: test.expected === "dark",
          color: colors[test.expected],
          controlColor: colors[source === "web-author" ? "dark" : test.expected],
          foreground: mode === "static" && !srcdoc ? foregrounds[test.expected] : hostTheme.color,
        };
        const preview = await measure(sample);
        results.push({ source, mode, name: test.name, native: test.native, expected, preview });
        if (source === "workspace" && test.name.startsWith("system"))
          await frame.screenshot({ path: resolve(resultDir, `${mode}-${test.expected}.png`) });
        if (source === "web" && mode === "static" && test.name.startsWith("system"))
          await frame.screenshot({ path: resolve(resultDir, `web-static-${test.expected}.png`) });
        const { url, isolated, ...shown } = preview;
        assert.deepEqual(shown, expected, `${source} ${mode} ${test.name}`);
        assert.ok(url.startsWith(sourceUrls[source]), url);
        assert.ok(isolated);
        assert.equal(await button.textContent(), mode === "live" ? "Count: 1" : "Count: 0");
      }
    }
  }
  assert.deepEqual(pageErrors, []);
  passed = true;
} finally {
  const cleanup = [
    () => electron?.close(),
    () => server?.close(),
    () => profile && rm(profile, { recursive: true, force: true }),
    () =>
      writeFile(
        resolve(resultDir, "report.json"),
        `${JSON.stringify({ versions, passed, results, pageErrors }, null, 2)}\n`,
      ),
  ];
  for (const step of cleanup) {
    try {
      await step();
    } catch (error) {
      process.stderr.write(`${String(error)}\n`);
      process.exitCode = 1;
    }
  }
}
