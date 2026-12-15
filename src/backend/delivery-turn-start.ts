export interface DeliveryTurnStart {
  turnId: string;
  at: string;
}

export function turnStartedAt(
  start: DeliveryTurnStart | undefined,
  turnId: string | null | undefined,
): { turnStartedAt?: string } {
  return start !== undefined && start.turnId === turnId ? { turnStartedAt: start.at } : {};
}
