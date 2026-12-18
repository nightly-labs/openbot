import type { KnipConfig } from "knip";

const CSS_IMPORT = /@import\s+["']([^"']+)["']/g;

function compileCss(text: string): string {
  return [...text.matchAll(CSS_IMPORT)].map(([, specifier]) => `import "${specifier}";`).join("\n");
}

const config: KnipConfig = {
  compilers: { css: compileCss },
  ignoreIssues: {
    "packages/contracts/src/team-protocol/v*.ts": ["exports", "types"],
    "packages/contracts/src/team-protocol/*-v*.ts": ["exports", "types"],
    "packages/contracts/src/team-protocol/provider-aware-codec.ts": ["exports", "types"],
    "src/backend/migrations/[0-9]*.ts": ["exports"],
    "apps/auth-api/src/lib/plugin-catalog.generated.ts": ["exports", "types"],
  },
  ignoreBinaries: [
    "java",
    "xterm",
    "ssh-keygen",
    "openssl",
    "ssh-keyscan",
    "ssh-add",
    "cmake",
    "ccache",
    "otool",
    "install_name_tool",
    "ldd",
    "taskkill.exe",
    "tasklist",
    "cloudflared",
    "sqlite3",
    "ditto",
    "say",
    "pgrep",
    "screencapture",
    "osascript",
    "mkfifo",
    "browser-harness",
    "vm_stat",
    "dbus-run-session",
    "dbus-daemon",
    "xcode-select",
    "sips",
    "iconutil",
    "swiftc",
    "Xvfb",
    "xdpyinfo",
    "openbox",
    "wmctrl",
    "picom",
    "ffmpeg",
    "gdbus",
    "import",
    "systemd-run",
    "unshare",
  ],
  workspaces: {
    ".": {
      entry: [
        "apps/web/main.tsx",
        "apps/web/vite.config.ts",
        "scripts/**/*.ts",
        "tools/**/*.ts",
        "src/renderer/stories/agent-template-card-e2e-page.ts",
        "src/renderer/stories/prototype-support.tsx",
      ],
      project: ["apps/web/*.{ts,tsx}", "src/**/*.{ts,tsx,css}", "scripts/**/*.ts", "tools/**/*.ts"],
      paths: { "@openbot/renderer-web": ["./src/renderer/src/features/web-client/WebApp.tsx"] },
      ignoreDependencies: [
        "@speed-highlight/core",
        "class-variance-authority",
        "solid-recharts",
        "solid-sonner",
        "expo",
        "pdfjs-dist",
        "@noble/hashes",
        "@cacheable/node-cache",
        "@hapi/boom",
        "@noble/curves",
        "async-mutex",
        "long",
        "lru-cache",
        "music-metadata",
        "p-queue",
        "pino",
        "protobufjs",
      ],
      ignoreUnresolved: ["scripts/.+\\.ts"],
    },
    "apps/auth-api": {
      entry: [
        "*.ts",
        "src/email-relay-entry.ts",
        "src/objects-entry.ts",
        "src/account-entry.ts",
        "src/routes/-account-root.ts",
        "scripts/*.ts",
      ],
      project: ["src/**/*.{ts,tsx,css}", "test/**/*.ts", "scripts/**/*.ts", "*.ts"],
      ignoreDependencies: ["cloudflare"],
    },
    "apps/browser-extension": {
      entry: ["src/x-content.ts"],
    },
    "apps/obsidian-plugin": {
      entry: ["src/main.ts", "styles.css", "adapters/**/*.ts"],
    },
    "apps/site-router": {
      project: ["src/**/*.ts"],
    },
    "apps/mobile-updates": {
      entry: ["scripts/*.ts"],
      project: ["src/**/*.ts", "scripts/**/*.ts"],
    },
    "apps/mobile": {
      entry: [
        "src/app/**/*.{ts,tsx}",
        "plugins/**/*.{js,ts}",
        "src/shims/*.{ts,js}",
        "global.css",
        "src/features/share/extension/share-sender.ts",
      ],
      project: ["src/**/*.{ts,tsx}", "plugins/**/*.{js,ts}"],
      ignoreDependencies: [
        "openbot-original-react-native",
        "@expo/config-plugins",
        "expo-device-hub",
        "@expo/plist",
        "expo-symbols",
      ],
    },
    "remote/api": {
      entry: ["src/capacity-report.ts"],
      project: ["src/**/*.ts"],
    },
    "packages/i18n": {
      entry: ["src/lazy-catalogs.ts", "src/mobile-catalogs.native.ts", "src/source-catalogs.native.ts"],
      project: ["src/**/*.{ts,tsx,css}"],
    },
    "packages/whatsapp": {
      entry: ["src/*.ts", "scripts/*.ts"],
      project: ["src/**/*.ts", "scripts/*.ts"],
      ignoreDependencies: [
        "@cacheable/node-cache",
        "@hapi/boom",
        "async-mutex",
        "long",
        "lru-cache",
        "music-metadata",
        "p-queue",
        "pino",
        "protobufjs",
        "ws",
        "@types/ws",
      ],
    },
    "packages/charts": {
      entry: ["mobile-view/main.tsx"],
      project: ["src/**/*.{ts,tsx,css}", "mobile-view/**/*.{ts,tsx,css}"],
    },
    "packages/*": {
      project: ["src/**/*.{ts,tsx,css}"],
    },
  },
};

export default config;
