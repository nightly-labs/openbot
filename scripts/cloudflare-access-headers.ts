import { execFileSync } from "node:child_process";

const ACCESS_PROTECTED_HOST = "api.openbot.run";
const ACCESS_APPLICATION_URL = "https://api.openbot.run/v2/admin/";

export function cloudflareAccessHeaders(
  target: string | URL,
  environment: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  if (new URL(target).hostname !== ACCESS_PROTECTED_HOST) return {};
  const token = environment.CF_ACCESS_TOKEN?.trim() || cloudflaredAccessToken();
  return { "cf-access-token": token };
}

function cloudflaredAccessToken(): string {
  let token = "";
  try {
    token = execFileSync("cloudflared", ["access", "token", `-app=${ACCESS_APPLICATION_URL}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    token = "";
  }
  if (token.split(".").length !== 3) {
    throw new Error(
      `The admin routes need a Cloudflare Access sign-in with MFA. Run: cloudflared access login ${ACCESS_APPLICATION_URL}`,
    );
  }
  return token;
}
