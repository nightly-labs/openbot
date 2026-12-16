export function mcpLabel(identifier: string) {
  const words = identifier
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase();
  const label = words.replace(/\b(id|usd|mime)\b/g, (word) => word.toUpperCase());
  return label.charAt(0).toUpperCase() + label.slice(1);
}
