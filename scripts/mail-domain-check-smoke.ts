import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Option } from "effect";
import { createMailDomainCheck } from "../apps/auth-api/src/server/mail-domain";

const logger = createOpenBotLogger("mail-domain-check-smoke");
const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const reportPath = join(projectRoot, ".openbot-build", "mail-domain-check", "report.json");

const missingDomain = `openbot-no-such-domain-${crypto.randomUUID().slice(0, 8)}.com`;

const liveCases = [
  { email: "person@gmial.com", expected: false, reason: "mistyped domain" },
  { email: "person@hotmial.com", expected: false, reason: "mistyped domain" },
  { email: "person@gmail.com", expected: true, reason: "known mail domain" },
  { email: "person@openbot.run", expected: true, reason: "domain with MX records" },
  { email: "person@nvidia.com", expected: true, reason: "domain with MX records" },
  { email: "person@example.com", expected: false, reason: "null MX record" },
  { email: `person@${missingDomain}`, expected: false, reason: "domain does not exist" },
];

const failingLookup = createMailDomainCheck(() => Effect.succeed(Option.none()));

const results = await Effect.runPromise(
  Effect.gen(function* () {
    const check = createMailDomainCheck();
    const rows = [];
    for (const item of liveCases) {
      const receives = yield* check(item.email);
      rows.push({ ...item, receives, passed: receives === item.expected });
    }
    const failOpen = yield* failingLookup("person@unknown-mail-host.example");
    rows.push({
      email: "person@unknown-mail-host.example",
      expected: true,
      reason: "DNS lookup fails, so the check lets the email go",
      receives: failOpen,
      passed: failOpen,
    });
    return rows;
  }),
);

mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, `${JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2)}\n`);
const failed = results.filter((row) => !row.passed);
logger.info("Mail domain check smoke", { report: reportPath, total: results.length, failed: failed.length });
if (failed.length > 0) {
  logger.error("Mail domain check gave a wrong result", { failed });
  process.exitCode = 1;
}
