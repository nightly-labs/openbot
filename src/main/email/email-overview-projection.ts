import type { EmailOverview, EmailSyncStatus } from "@openbot/contracts/ipc";

export function emailOverviewForClient(overview: EmailOverview, multiMailbox: boolean): EmailOverview {
  if (multiMailbox) return overview;
  const [first] = overview.accounts;
  if (first === undefined) return overview;
  const accountId = first.id;
  return {
    ...overview,
    accounts: [first],
    folders: overview.folders.filter((folder) => folder.accountId === accountId),
    rules: overview.rules.filter((rule) => rule.accountId === accountId),
    ...(overview.domainRules === undefined
      ? {}
      : { domainRules: overview.domainRules.filter((rule) => rule.accountId === accountId) }),
    ...(overview.order === undefined
      ? {}
      : {
          order: {
            ...overview.order,
            folders: overview.order.folders.filter((place) => place.accountId === accountId),
          },
        }),
    ...(overview.sync === undefined ? {} : { sync: overview.sync.filter((status) => status.accountId === accountId) }),
  };
}

export function emailSyncStatusesForClient(
  statuses: readonly EmailSyncStatus[],
  multiMailbox: boolean,
  firstAccountId: string | null,
): EmailSyncStatus[] {
  if (multiMailbox) return [...statuses];
  const status = statuses.find((entry) => entry.accountId === firstAccountId);
  if (status !== undefined) return [status];
  return firstAccountId === null ? statuses.slice(0, 1) : [];
}
