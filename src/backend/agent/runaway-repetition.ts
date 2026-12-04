const FIRST_CHECK_CHARACTERS = 16_000;
const TAIL_CHARACTERS = 4 * FIRST_CHECK_CHARACTERS;
const REPEAT_WINDOW = 60;
const MIN_REPEATS = 5;
const DOMINANCE_RATIO = 0.5;
const DISTINCT_LINE_RATIO = 0.5;
const ANCHOR_SAMPLES = 32;
const ANCHOR_MATCHES = 8;

export class RunawayRepetitionWatch {
  #parts: string[] = [];
  #characters = 0;
  #nextCheck = FIRST_CHECK_CHARACTERS;

  feed(text: string): boolean {
    if (!text) return false;
    this.#parts.push(text);
    this.#characters += text.length;
    if (this.#characters < this.#nextCheck) return false;
    this.#nextCheck = this.#characters + Math.min(this.#characters, TAIL_CHARACTERS);
    const tail = this.#parts.join("").slice(-TAIL_CHARACTERS);
    this.#parts = [tail];
    return isRunawayRepetition(tail);
  }
}

function isRunawayRepetition(text: string): boolean {
  if (lineRepetitionDominated(text) && mostlyRepeatedLines(text)) return true;
  const run = dominantPeriodicRun(text);
  return run !== null && mostlyRepeatedLines(text.slice(run.left, run.right));
}

function nonEmptyLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function mostlyRepeatedLines(text: string): boolean {
  const lines = nonEmptyLines(text);
  if (lines.length < MIN_REPEATS) return true;
  return new Set(lines).size <= lines.length * DISTINCT_LINE_RATIO;
}

function lineRepetitionDominated(text: string): boolean {
  const counts = new Map<string, number>();
  for (const line of nonEmptyLines(text)) counts.set(line, (counts.get(line) ?? 0) + 1);
  for (const [line, count] of counts)
    if (count >= MIN_REPEATS && count * line.length >= text.length * DOMINANCE_RATIO) return true;
  return false;
}

function anchorStarts(lastStart: number): number[] {
  const step = Math.max(1, Math.floor((lastStart + ANCHOR_SAMPLES - 2) / (ANCHOR_SAMPLES - 1)));
  const starts: number[] = [];
  for (let start = 0; start <= lastStart; start += step) starts.push(start);
  if (starts[starts.length - 1] !== lastStart) starts.push(lastStart);
  return starts;
}

interface PeriodicRun {
  left: number;
  right: number;
  period: number;
}

function dominantPeriodicRun(text: string): PeriodicRun | null {
  const lastStart = text.length - REPEAT_WINDOW;
  if (lastStart < 1) return null;
  const rejected: PeriodicRun[] = [];
  for (const start of anchorStarts(lastStart)) {
    const anchor = text.slice(start, start + REPEAT_WINDOW);
    let searchFrom = start + 1;
    for (let attempt = 0; attempt < ANCHOR_MATCHES; attempt++) {
      const match = text.indexOf(anchor, searchFrom);
      if (match < 0) break;
      const period = match - start;
      searchFrom = match + 1;
      if (rejected.some((run) => run.left <= start && start < run.right && period % run.period === 0)) continue;
      const run = expandRun(text, start, period);
      const covered = run.right - run.left;
      if (covered >= MIN_REPEATS * period && covered >= text.length * DOMINANCE_RATIO) return run;
      rejected.push(run);
    }
  }
  return null;
}

function expandRun(text: string, start: number, period: number): PeriodicRun {
  let left = start;
  while (left > 0 && text[left - 1] === text[left - 1 + period]) left--;
  let right = start + REPEAT_WINDOW;
  while (right + period < text.length && text[right] === text[right + period]) right++;
  return { left, right: right + period, period };
}
