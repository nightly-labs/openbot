import { graphemes } from "./graphemes";

export function nameInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/u)
      .slice(0, 2)
      .map((part) => graphemes(part)[0]?.toUpperCase())
      .join("") || "O"
  );
}
