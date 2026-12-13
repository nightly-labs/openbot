import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TRANSLATED_LOCALES } from "@openbot/i18n";
import { appTranslation } from "@openbot/i18n/app-catalogs";
import { build } from "esbuild";
import { zipSync } from "fflate";
import manifest from "./manifest.json" with { type: "json" };

const root = join(import.meta.dirname, "../..");
const directory = join(import.meta.dirname, "dist", manifest.id);
mkdirSync(directory, { recursive: true });

const source = join(import.meta.dirname, "src");
const keys = new Set<string>();
for (const file of readdirSync(source, { recursive: true, encoding: "utf8" })) {
  if (!file.endsWith(".ts")) continue;
  const code = readFileSync(join(source, file), "utf8");
  for (const [, , key] of code.matchAll(/(["'`])([\w.-]+)(?=\1)/gu)) if (key) keys.add(key);
}
const catalogs = Object.fromEntries(
  TRANSLATED_LOCALES.map((locale) => [
    locale,
    Object.fromEntries(Object.entries(appTranslation(locale) ?? {}).filter(([key]) => keys.has(key))),
  ]),
);

writeFileSync(join(directory, "..", "catalogs.json"), `${JSON.stringify(catalogs, null, 2)}\n`);

const reactionPattern = readFileSync(
  new URL(import.meta.resolve("emoji-test-regex-pattern/dist/emoji-17.0/javascript.txt")),
  "utf8",
).trim();
const licenses = [
  "LICENSE",
  "node_modules/effect/LICENSE",
  "node_modules/@noble/ciphers/LICENSE",
  "node_modules/@noble/curves/LICENSE",
  "node_modules/@noble/ed25519/LICENSE",
  "node_modules/@noble/hashes/LICENSE",
  "node_modules/emoji-test-regex-pattern/LICENSE",
  "node_modules/fflate/LICENSE",
].map((path) => readFileSync(join(root, path), "utf8").trim());

await build({
  entryPoints: [join(source, "main.ts")],
  outfile: join(directory, "main.js"),
  bundle: true,
  format: "cjs",
  platform: "browser",
  target: ["es2022", "safari16.4"],
  external: ["obsidian"],
  banner: {
    js: `/*!
${licenses.join("\n\n")}
*/`,
  },
  alias: { "@openbot/i18n/source": "@openbot/i18n/source-english" },
  define: {
    OPENBOT_CATALOGS: JSON.stringify(catalogs),
    OPENBOT_REACTION_PATTERN: JSON.stringify(reactionPattern),
  },
  plugins: [
    {
      name: "obsidian-platform",
      setup(builder) {
        builder.onResolve({ filter: /^\.\/(client-runtime|reaction-pattern)$/ }, (args) => ({
          path: join(import.meta.dirname, "adapters", `${args.path}.ts`),
        }));
      },
    },
  ],
  minify: true,
});

copyFileSync(join(import.meta.dirname, "manifest.json"), join(directory, "manifest.json"));
copyFileSync(join(import.meta.dirname, "styles.css"), join(directory, "styles.css"));
const files = Object.fromEntries(
  ["manifest.json", "styles.css", "main.js"].map((file) => [file, readFileSync(join(directory, file))]),
);
writeFileSync(`${directory}.zip`, zipSync({ [manifest.id]: files }, { mtime: new Date(1980, 0, 1) }));
