export function completeLines(text: string): string[] {
  return text.split("\n").slice(0, -1);
}
