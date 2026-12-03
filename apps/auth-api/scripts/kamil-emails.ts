import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { escapeHtml } from "../src/server/email-templates";
import {
  KAMIL_EMAIL_DIRECTIONS,
  KAMIL_EMAIL_LOCALES,
  KAMIL_EMAIL_MESSAGES,
  type KamilEmailInput,
  type KamilEmailOptions,
  kamilEmailFileName,
  renderKamilEmail,
} from "../src/server/kamil-emails";

const DIRECTION_NAMES = {
  banner: "Banner",
  card: "Card",
  letter: "Letter",
  editorial: "Editorial",
} as const;

const { values } = parseArgs({
  options: {
    out: { type: "string", default: resolve(import.meta.dirname, "../../../.openbot-build/emails/kamil") },
    assets: { type: "string" },
  },
});

const outDir = resolve(values.out);
const inputs: KamilEmailInput[] = KAMIL_EMAIL_DIRECTIONS.flatMap((direction) =>
  KAMIL_EMAIL_MESSAGES.flatMap((message) => KAMIL_EMAIL_LOCALES.map((locale) => ({ direction, message, locale }))),
);

await rm(outDir, { recursive: true, force: true });
for (const input of inputs) {
  const email = renderKamilEmail(input, assetOptions(values.assets));
  const file = join(outDir, kamilEmailFileName(input));
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, email.html);
  await writeFile(file.replace(/\.html$/, ".txt"), `Subject: ${email.subject}\nFrom: ${email.from}\n\n${email.text}`);
}
await writeFile(join(outDir, "index.html"), gallery(inputs, values.assets));
console.log(`Wrote ${inputs.length} emails to ${outDir}`);

function assetOptions(assets: string | undefined): KamilEmailOptions {
  return assets === undefined ? {} : { assetBaseUrl: assets };
}

function gallery(all: KamilEmailInput[], assets: string | undefined): string {
  const sections = KAMIL_EMAIL_DIRECTIONS.map((direction) => {
    const cards = all
      .filter((input) => input.direction === direction)
      .map((input) => {
        const email = renderKamilEmail(input, assetOptions(assets));
        const path = kamilEmailFileName(input);
        return `<figure><figcaption><strong>${escapeHtml(email.subject)}</strong><span>${input.message} · ${input.locale.toUpperCase()} · ${escapeHtml(email.from)}</span><a href="${path}">${path}</a></figcaption><iframe src="${path}" title="${escapeHtml(email.subject)}" loading="lazy"></iframe></figure>`;
      })
      .join("");
    return `<section><h2>${DIRECTION_NAMES[direction]}</h2><div class="grid">${cards}</div></section>`;
  }).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Emails from Kamil</title>
<style>
  body { margin: 0; padding: 40px; background: #17161b; color: #f2f1f4; font-family: system-ui, sans-serif; }
  h1 { margin: 0 0 32px; font-size: 28px; }
  h2 { margin: 40px 0 16px; font-size: 18px; color: #d6c6e6; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, 620px); gap: 24px; }
  figure { margin: 0; }
  figcaption { display: grid; gap: 4px; margin-bottom: 8px; font-size: 13px; }
  figcaption span, figcaption a { color: #9c98a3; }
  iframe { width: 620px; height: 720px; border: 0; border-radius: 8px; background: #fff; }
</style>
</head>
<body>
<h1>Emails from Kamil</h1>
${sections}
</body>
</html>`;
}
