import { isDynamicRecord, isNumber } from "./runtime-values";

export const ACCOUNT_DELETION_DELAY_DAYS = 30;

export interface AccountDeletionBlockers {
  paidPlans: number;
  sharedServers: number;
}

export interface AccountDeletionStatus {
  scheduledAt: number | null;
  blockers: AccountDeletionBlockers;
}

function count(value: unknown): number | null {
  return isNumber(value) && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function parseAccountDeletionStatus(value: unknown): AccountDeletionStatus | null {
  if (!isDynamicRecord(value) || !isDynamicRecord(value.blockers)) return null;
  const { scheduledAt } = value;
  if (scheduledAt !== null && !(isNumber(scheduledAt) && Number.isFinite(scheduledAt))) return null;
  const paidPlans = count(value.blockers.paidPlans);
  const sharedServers = count(value.blockers.sharedServers);
  if (paidPlans === null || sharedServers === null) return null;
  return { scheduledAt, blockers: { paidPlans, sharedServers } };
}

export function accountDeletionBlocked(status: AccountDeletionStatus): boolean {
  return status.blockers.paidPlans > 0 || status.blockers.sharedServers > 0;
}
