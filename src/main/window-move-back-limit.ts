const MOVE_BACK_MAX = 3;
const MOVE_BACK_WINDOW_MS = 1_000;

export class WindowMoveBackLimit {
  #moveBacks: number[] = [];

  allow(): boolean {
    const now = Date.now();
    this.#moveBacks = this.#moveBacks.filter((time) => now - time < MOVE_BACK_WINDOW_MS);
    if (this.#moveBacks.length >= MOVE_BACK_MAX) return false;
    this.#moveBacks.push(now);
    return true;
  }

  reset(): void {
    this.#moveBacks = [];
  }
}
