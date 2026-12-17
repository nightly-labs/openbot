import type { BrowserElement, BrowserSnapshot } from "@openbot/contracts/ipc";

const TEXT_CONTEXT_WORDS = 6;
const MAX_TEXT_EDITS = 600;

export interface SnapshotReader {
  threadId: string;
  turnId: string;
  full: boolean;
}

interface DeliveredElement {
  ref: string;
  body: string;
}

export interface DeliveredSnapshot {
  threadId: string;
  turnId: string;
  revision: number;
  url: string;
  elements: ReadonlyMap<string, DeliveredElement>;
  text: string;
}

interface TextChange {
  before: string;
  removed?: string;
  added?: string;
}

interface SnapshotDiff {
  since: number;
  unchanged: number;
  added?: string[];
  changed?: string[];
  removed?: string[];
  textChanges?: TextChange[];
}

export type FullSnapshotPayload = Omit<BrowserSnapshot, "elements"> & { elements: string[] };
type DiffSnapshotPayload = Omit<BrowserSnapshot, "elements" | "text"> & { text?: string; diff: SnapshotDiff };
export type DeliveredSnapshotPayload = FullSnapshotPayload | DiffSnapshotPayload;

const ROLE_TAGS: Readonly<Record<string, readonly string[]>> = {
  button: ["button"],
  link: ["a"],
  textbox: ["input", "textarea"],
  searchbox: ["input"],
  combobox: ["input"],
  checkbox: ["input"],
  radio: ["input"],
  slider: ["input"],
  spinbutton: ["input"],
  option: ["option"],
  img: ["img"],
};

function elementLine(element: BrowserElement): string {
  return `${element.ref} ${elementBody(element)}`;
}

export function elementBody(element: BrowserElement): string {
  const tokens: string[] = [];
  if (element.role) tokens.push(element.role);
  tokens.push(JSON.stringify(element.name));
  if (!element.role || !ROLE_TAGS[element.role]?.includes(element.tag)) tokens.push(`<${element.tag}>`);
  if (element.value !== null) tokens.push(`value=${JSON.stringify(element.value)}`);
  if (element.description) tokens.push(`description=${JSON.stringify(element.description)}`);
  tokens.push(...element.states);
  const { bounds, frame } = element;
  if (bounds) tokens.push(`bounds=${bounds.x},${bounds.y},${bounds.width},${bounds.height}`);
  if (frame) tokens.push(`frame=${frame.id}`, `frameUrl=${JSON.stringify(frame.url)}`);
  return tokens.join(" ");
}

export function fullSnapshotPayload(snapshot: BrowserSnapshot): FullSnapshotPayload {
  return { ...snapshot, elements: snapshot.elements.map(elementLine) };
}

function elementKey(ref: string): string {
  return ref.slice(ref.indexOf(":") + 1);
}

function lineBody(line: string, ref: string): string {
  return line.slice(ref.length + 1);
}

function deliveredState(
  snapshot: BrowserSnapshot,
  reader: SnapshotReader,
  lines: readonly string[],
  knownRefs?: ReadonlyMap<string, string>,
): DeliveredSnapshot {
  const elements = new Map<string, DeliveredElement>();
  snapshot.elements.forEach((element, index) => {
    const key = elementKey(element.ref);
    const body = lineBody(lines[index] ?? "", element.ref);
    elements.set(key, { ref: knownRefs?.get(key) ?? element.ref, body });
  });
  return {
    threadId: reader.threadId,
    turnId: reader.turnId,
    revision: snapshot.revision,
    url: snapshot.url,
    elements,
    text: snapshot.text,
  };
}

function baseFor(
  snapshot: BrowserSnapshot,
  base: DeliveredSnapshot | undefined,
  reader: SnapshotReader,
  referenceFloor: number | null,
): DeliveredSnapshot | null {
  if (reader.full || !base || referenceFloor === null) return null;
  if (base.threadId !== reader.threadId || base.turnId !== reader.turnId) return null;
  if (base.revision < referenceFloor || base.revision >= snapshot.revision) return null;
  return base.url === snapshot.url ? base : null;
}

export function deliverSnapshot(
  snapshot: BrowserSnapshot,
  previous: DeliveredSnapshot | undefined,
  reader: SnapshotReader,
  referenceFloor: number | null,
  isCurrentReference: (ref: string) => boolean,
): { payload: DeliveredSnapshotPayload; delivered: DeliveredSnapshot } {
  const full = fullSnapshotPayload(snapshot);
  const base = snapshot.elementsNote === undefined ? baseFor(snapshot, previous, reader, referenceFloor) : null;
  if (!base) return { payload: full, delivered: deliveredState(snapshot, reader, full.elements) };
  const added: string[] = [];
  const changed: string[] = [];
  const knownRefs = new Map<string, string>();
  const present = new Set<string>();
  snapshot.elements.forEach((element, index) => {
    const key = elementKey(element.ref);
    const line = full.elements[index] ?? "";
    present.add(key);
    const known = base.elements.get(key);
    if (!known) added.push(line);
    else if (known.body !== lineBody(line, element.ref) || !isCurrentReference(known.ref)) changed.push(line);
    else knownRefs.set(key, known.ref);
  });
  const removed = [...base.elements].filter(([key]) => !present.has(key)).map(([, element]) => element.ref);
  const textChanges = snapshot.text === base.text ? [] : textEdits(base.text, snapshot.text);
  const fullText =
    textChanges === null || (textChanges.length > 0 && JSON.stringify(textChanges).length >= snapshot.text.length);
  const { elements: _elements, text: _text, ...rest } = snapshot;
  const diff: SnapshotDiff = {
    since: base.revision,
    unchanged: knownRefs.size,
    ...(added.length > 0 ? { added } : {}),
    ...(changed.length > 0 ? { changed } : {}),
    ...(removed.length > 0 ? { removed } : {}),
    ...(!fullText && textChanges && textChanges.length > 0 ? { textChanges } : {}),
  };
  const payload: DiffSnapshotPayload = { ...rest, ...(fullText ? { text: snapshot.text } : {}), diff };
  if (JSON.stringify(payload).length >= JSON.stringify(full).length)
    return { payload: full, delivered: deliveredState(snapshot, reader, full.elements) };
  return { payload, delivered: deliveredState(snapshot, reader, full.elements, knownRefs) };
}

type WordEdit = { kind: "same" | "removed" | "added"; word: string };

function textEdits(before: string, after: string): TextChange[] | null {
  const edits = wordEdits(before ? before.split(" ") : [], after ? after.split(" ") : [], MAX_TEXT_EDITS);
  if (!edits) return null;
  const changes: TextChange[] = [];
  let index = 0;
  while (index < edits.length) {
    if (edits[index]?.kind === "same") {
      index++;
      continue;
    }
    const context: string[] = [];
    for (let back = index - 1; back >= 0 && context.length < TEXT_CONTEXT_WORDS; back--) {
      const edit = edits[back];
      if (edit?.kind !== "same") break;
      context.unshift(edit.word);
    }
    const removed: string[] = [];
    const added: string[] = [];
    while (index < edits.length) {
      const edit = edits[index];
      if (!edit) break;
      if (edit.kind === "removed") removed.push(edit.word);
      else if (edit.kind === "added") added.push(edit.word);
      else {
        let run = 0;
        while (edits[index + run]?.kind === "same") run++;
        if (run >= TEXT_CONTEXT_WORDS || index + run >= edits.length) break;
        for (let offset = 0; offset < run; offset++) {
          const word = edits[index + offset]?.word ?? "";
          removed.push(word);
          added.push(word);
        }
        index += run;
        continue;
      }
      index++;
    }
    changes.push({
      before: context.join(" "),
      ...(removed.length > 0 ? { removed: removed.join(" ") } : {}),
      ...(added.length > 0 ? { added: added.join(" ") } : {}),
    });
  }
  return changes;
}

function wordEdits(before: readonly string[], after: readonly string[], limit: number): WordEdit[] | null {
  const max = Math.min(before.length + after.length, limit);
  const offset = max + 1;
  const frontier = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  for (let distance = 0; distance <= max; distance++) {
    trace.push(frontier.slice());
    for (let diagonal = -distance; diagonal <= distance; diagonal += 2) {
      const down =
        diagonal === -distance ||
        (diagonal !== distance && (frontier[offset + diagonal - 1] ?? 0) < (frontier[offset + diagonal + 1] ?? 0));
      let x = down ? (frontier[offset + diagonal + 1] ?? 0) : (frontier[offset + diagonal - 1] ?? 0) + 1;
      let y = x - diagonal;
      while (x < before.length && y < after.length && before[x] === after[y]) {
        x++;
        y++;
      }
      frontier[offset + diagonal] = x;
      if (x >= before.length && y >= after.length) return editPath(trace, offset, before, after);
    }
  }
  return null;
}

function editPath(
  trace: readonly Int32Array[],
  offset: number,
  before: readonly string[],
  after: readonly string[],
): WordEdit[] {
  const edits: WordEdit[] = [];
  let x = before.length;
  let y = after.length;
  for (let distance = trace.length - 1; distance >= 0; distance--) {
    const frontier = trace[distance];
    if (!frontier) break;
    const diagonal = x - y;
    const down =
      diagonal === -distance ||
      (diagonal !== distance && (frontier[offset + diagonal - 1] ?? 0) < (frontier[offset + diagonal + 1] ?? 0));
    const previousDiagonal = down ? diagonal + 1 : diagonal - 1;
    const previousX = frontier[offset + previousDiagonal] ?? 0;
    const previousY = previousX - previousDiagonal;
    while (x > previousX && y > previousY) {
      x--;
      y--;
      edits.push({ kind: "same", word: before[x] ?? "" });
    }
    if (distance > 0) {
      if (x === previousX) edits.push({ kind: "added", word: after[previousY] ?? "" });
      else edits.push({ kind: "removed", word: before[previousX] ?? "" });
    }
    x = previousX;
    y = previousY;
  }
  return edits.reverse();
}
