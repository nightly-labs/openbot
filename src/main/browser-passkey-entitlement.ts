import { readFileSync } from "node:fs";
import { join } from "node:path";

const BROWSER_PASSKEY_ENTITLEMENT = "com.apple.developer.web-browser.public-key-credential";

export function hasBrowserPasskeyEntitlement(
  platform: NodeJS.Platform,
  packaged: boolean,
  resourcesPath: string,
): boolean {
  if (platform !== "darwin" || !packaged) return false;
  try {
    return readFileSync(join(resourcesPath, "..", "embedded.provisionprofile")).includes(BROWSER_PASSKEY_ENTITLEMENT);
  } catch {
    return false;
  }
}
