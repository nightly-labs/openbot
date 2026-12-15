import { isDynamicRecord, isValueArray } from "@openbot/contracts/runtime-values";

export function mcpLabel(identifier: string) {
  const words = identifier
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase();
  const label = words.replace(/\b(id|usd|mime)\b/g, (word) => word.toUpperCase());
  return label.charAt(0).toUpperCase() + label.slice(1);
}

type ApprovalLabels = {
  name: string;
  title: string;
  description: string;
  text: string;
  files: string;
  fileSize: (bytes: number) => string;
  on: string;
  off: string;
};

export function mcpApprovalFields(summary: string, labels: ApprovalLabels) {
  const fields: { label: string; value: string }[] = [];
  const { on, off, fileSize, ...names } = labels;
  const titles = new Map(Object.entries(names));
  function visit(label: string, value: unknown, depth: number): boolean {
    if (depth > 12 || fields.length >= 1000) return false;
    if (isValueArray(value) && value.length)
      return value.every((item, index) => visit(`${label} ${index + 1}`, item, depth + 1));
    if (isDynamicRecord(value) && Object.keys(value).length)
      return Object.entries(value).every(([key, item]) => {
        const name = titles.get(key) ?? mcpLabel(key);
        const detail = key === "size" && typeof item === "number" ? fileSize(item) : item;
        return visit(label ? `${label} · ${name}` : name, detail, depth + 1);
      });
    if (label) {
      const shown =
        typeof value === "boolean"
          ? value
            ? on
            : off
          : typeof value === "number" || typeof value === "string"
            ? String(value)
            : "";
      fields.push({ label, value: shown || "—" });
    }
    return true;
  }
  try {
    const input = JSON.parse(summary);
    return isDynamicRecord(input) && visit("", input, 0) ? fields : null;
  } catch {
    return null;
  }
}
