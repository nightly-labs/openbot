export type DeliveryTurnStarts = Record<string, string>;

export function turnStartedAt(
  starts: DeliveryTurnStarts | undefined,
  turnId: string | null | undefined,
): { turnStartedAt?: string } {
  if (starts === undefined || !turnId || !Object.hasOwn(starts, turnId)) return {};
  const at = starts[turnId];
  return at === undefined ? {} : { turnStartedAt: at };
}
