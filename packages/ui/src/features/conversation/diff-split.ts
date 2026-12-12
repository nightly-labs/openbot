export type DiffSplitRow =
  | { kind: "meta"; text: string }
  | {
      kind: "row";
      oldNo: number | null;
      oldText: string | null;
      newNo: number | null;
      newText: string | null;
    };

const NUMBERED_HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/u;
const PLAIN_HUNK = /^@@/u;

/**
 * Converts a unified diff patch into aligned side-by-side rows: context lines
 * appear on both sides, and runs of removed/added lines are paired row by row
 * (left = before, right = after), like split diff views.
 */
export function splitDiffRows(patch: string): DiffSplitRow[] {
  const rows: DiffSplitRow[] = [];
  let oldNo: number | null = null;
  let newNo: number | null = null;
  let dels: string[] = [];
  let ins: string[] = [];

  const flush = (): void => {
    const pairs = Math.min(dels.length, ins.length);
    for (let index = 0; index < pairs; index += 1) {
      rows.push({
        kind: "row",
        oldNo: oldNo == null ? null : oldNo + index,
        oldText: dels[index] ?? null,
        newNo: newNo == null ? null : newNo + index,
        newText: ins[index] ?? null,
      });
    }
    if (oldNo != null) oldNo += pairs;
    if (newNo != null) newNo += pairs;
    for (let index = pairs; index < dels.length; index += 1) {
      rows.push({
        kind: "row",
        oldNo: oldNo == null ? null : oldNo + (index - pairs),
        oldText: dels[index] ?? null,
        newNo: null,
        newText: null,
      });
    }
    if (oldNo != null) oldNo += dels.length - pairs;
    for (let index = pairs; index < ins.length; index += 1) {
      rows.push({
        kind: "row",
        oldNo: null,
        oldText: null,
        newNo: newNo == null ? null : newNo + (index - pairs),
        newText: ins[index] ?? null,
      });
    }
    if (newNo != null) newNo += ins.length - pairs;
    dels = [];
    ins = [];
  };

  for (const line of patch.split("\n")) {
    if (
      line.startsWith("--- ") ||
      line.startsWith("+++ ") ||
      line.startsWith("diff ") ||
      line.startsWith("index ") ||
      line.startsWith("new file") ||
      line.startsWith("deleted file") ||
      line.startsWith("rename ") ||
      line.startsWith("similarity")
    ) {
      continue;
    }
    const numbered = NUMBERED_HUNK.exec(line);
    if (numbered) {
      flush();
      rows.push({ kind: "meta", text: line });
      oldNo = Number(numbered[1]);
      newNo = Number(numbered[2]);
      continue;
    }
    if (line.startsWith("-")) {
      dels.push(line.slice(1));
      continue;
    }
    if (line.startsWith("+")) {
      ins.push(line.slice(1));
      continue;
    }
    if (PLAIN_HUNK.test(line)) {
      flush();
      rows.push({ kind: "meta", text: line });
      oldNo = null;
      newNo = null;
      continue;
    }
    flush();
    if (line.startsWith("…")) {
      rows.push({ kind: "meta", text: line });
      continue;
    }
    rows.push({ kind: "row", oldNo, oldText: line.slice(1), newNo, newText: line.slice(1) });
    if (oldNo != null) oldNo += 1;
    if (newNo != null) newNo += 1;
  }
  flush();
  return rows;
}

export function splitCellKind(row: DiffSplitRow, side: "old" | "new"): "context" | "del" | "ins" | "empty" {
  if (row.kind !== "row") return "empty";
  const { oldText, newText } = row;
  if (side === "old") {
    if (oldText == null) return "empty";
    return newText != null && newText === oldText ? "context" : "del";
  }
  if (newText == null) return "empty";
  return oldText != null && oldText === newText ? "context" : "ins";
}
