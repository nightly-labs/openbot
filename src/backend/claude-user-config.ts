import { homedir } from "node:os";
import { join } from "node:path";

export const CLAUDE_USER_CONFIG_DIR_VARIABLE = "OPENBOT_CLAUDE_USER_CONFIG_DIR";

export function claudeUserConfigDirectory(environment: NodeJS.ProcessEnv = process.env): string {
  return environment[CLAUDE_USER_CONFIG_DIR_VARIABLE] || (environment.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"));
}
