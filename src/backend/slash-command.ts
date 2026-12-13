const SLASH_COMMAND = /^\/[^\s/]+(?:\s|$)/u;

export function isSlashCommandText(text: string): boolean {
  return SLASH_COMMAND.test(text);
}
