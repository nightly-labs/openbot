import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { set } from "@dotenvx/dotenvx";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";

const logger = createOpenBotLogger("set-auth-smtp-secret");

const scriptsRoot = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(scriptsRoot, "..");
const envKeysFile = join(projectRoot, ".env.keys");
const environmentFiles = [join(projectRoot, "apps", "auth-api", ".env.production")];

async function main(): Promise<void> {
  let smtpPassword = (await readStandardInput()).trim();
  try {
    if (!/^B[A-Za-z0-9+/]{43}$/u.test(smtpPassword)) {
      throw new Error("Expected an Amazon SES SMTP password: 44 base64 characters that start with B.");
    }

    for (const path of environmentFiles) {
      await set("EMAIL_SMTP_PASSWORD", smtpPassword, { path, envKeysFile });
      await set("AUTH_EXPOSE_DEVELOPMENT_CODE", "false", { path, envKeysFile });
    }
    logger.info("Encrypted EMAIL_SMTP_PASSWORD for production.");
  } finally {
    smtpPassword = "";
  }
}

async function readStandardInput(): Promise<string> {
  process.stdin.setEncoding("utf8");
  let input = "";
  for await (const chunk of process.stdin) input += String(chunk);
  return input;
}

void main().catch((error) => {
  logger.error("Could not encrypt the SMTP secret.", toLogValue(error));
  process.exitCode = 1;
});
