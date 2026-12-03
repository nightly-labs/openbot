import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  CUSTOMER_EMAIL_DIRECTIONS,
  CUSTOMER_EMAIL_LOCALES,
  CUSTOMER_EMAIL_MESSAGES,
  type CustomerEmailInput,
  customerEmailFileName,
  renderCustomerEmail,
} from "../src/server/customer-emails";
import { escapeHtml } from "../src/server/email-templates";

const DIRECTION_NAMES = {
  banner: "Banner",
  card: "Card",
  letter: "Letter",
  editorial: "Editorial",
} as const;

const { values } = parseArgs({
  options: {
    out: { type: "string", default: resolve(import.meta.dirname, "../../../.openbot-build/emails/customer") },
    assets: { type: "string" },
  },
});

const outDir = resolve(values.out);
const inputs: CustomerEmailInput[] = CUSTOMER_EMAIL_DIRECTIONS.flatMap((direction) =>
  CUSTOMER_EMAIL_MESSAGES.flatMap((message) =>
    CUSTOMER_EMAIL_LOCALES.map((locale) => ({ direction, message, locale })),
  ),
);

await rm(outDir, { recursive: true, force: true });
for (const input of inputs) {
  const email = renderCustomerEmail(input, { assetBaseUrl: values.assets });
  const file = join(outDir, customerEmailFileName(input));
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, email.html);
  await writeFile(file.replace(/\.html$/, ".txt"), `Subject: ${email.subject}\nFrom: ${email.from}\n\n${email.text}`);
}
await writeFile(join(outDir, "index.html"), gallery(inputs, values.assets));
console.log(`Wrote ${inputs.length} emails to ${outDir}`);

function gallery(all: CustomerEmailInput[], assets: string | undefined): string {
  const sections = CUSTOMER_EMAIL_DIRECTIONS.map((direction) => {
    const cards = all
      .filter((input) => input.direction === direction)
      .map((input) => {
        const email = renderCustomerEmail(input, { assetBaseUrl: assets });
        const path = customerEmailFileName(input);
        return `<figure><figcaption><strong>${escapeHtml(email.subject)}</strong><span>${input.message} · ${input.locale.toUpperCase()} · ${escapeHtml(email.from)}</span><a href="${path}">${path}</a></figcaption><iframe src="${path}" title="${escapeHtml(email.subject)}" loading="lazy"></iframe></figure>`;
      })
      .join("");
    return `<section><h2>${DIRECTION_NAMES[direction]}</h2><div class="grid">${cards}</div></section>`;
  }).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Customer emails</title>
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
<h1>Customer emails</h1>
${sections}
</body>
</html>`;
}
