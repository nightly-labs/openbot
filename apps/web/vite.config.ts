import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import solidPlugin from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";
import { lazyLanguageCatalogs } from "../../packages/i18n/src/vite-plugin";
import { WEB_APPEARANCE_BOOT_SCRIPT } from "../../src/renderer/src/features/web-client/web-appearance-boot";
import { rendererWebAlias } from "../auth-api/renderer-preview-alias";
import { OPENBOT_SECURITY_HEADERS } from "../auth-api/src/lib/site-metadata";
import { WEB_HEADERS, WEB_TITLE } from "./metadata";

function webShell(): Plugin {
  return {
    name: "openbot-web-shell",
    transformIndexHtml() {
      return [
        { tag: "title", children: WEB_TITLE },
        { tag: "meta", attrs: { name: "robots", content: WEB_HEADERS["X-Robots-Tag"] } },
        { tag: "script", children: WEB_APPEARANCE_BOOT_SCRIPT, injectTo: "head-prepend" },
      ];
    },
    generateBundle() {
      const headers = Object.entries({ ...OPENBOT_SECURITY_HEADERS, ...WEB_HEADERS })
        .map(([name, value]) => `  ${name}: ${value}`)
        .join("\n");
      this.emitFile({
        type: "asset",
        fileName: "_headers",
        source: `/app\n${headers}\n/app-assets/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`,
      });
      this.emitFile({
        type: "asset",
        fileName: "apple-touch-icon.png",
        source: readFileSync(new URL("../auth-api/public/apple-touch-icon.png", import.meta.url)),
      });
    },
  };
}

export default defineConfig({
  resolve: {
    dedupe: ["solid-js", "@solidjs/web", "@solidjs/signals"],
    alias: { "@openbot/renderer-web": rendererWebAlias },
  },
  build: {
    assetsDir: "app-assets/assets",
    assetsInlineLimit: (file) => (file.endsWith(".vtt") ? false : undefined),
    rolldownOptions: { input: fileURLToPath(new URL("./app.html", import.meta.url)) },
  },
  plugins: [webShell(), lazyLanguageCatalogs(), solidPlugin(), tailwindcss({ optimize: false })],
});
