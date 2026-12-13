import type { EmailOverview, EmailSyncStatus, EmailTemplateLibrary } from "@openbot/contracts/ipc";
import { EMAIL_MULTI_ACCOUNT_CAPABILITY } from "@openbot/contracts/team-protocol/email-v1";

export function seesEveryMailbox(capabilities: ReadonlySet<string>): boolean {
  return capabilities.has(EMAIL_MULTI_ACCOUNT_CAPABILITY);
}

export function singleMailboxOverview(overview: EmailOverview): EmailOverview {
  const { defaultAccountId = null, ...rest } = overview;
  const kept = (entry: { accountId: string }) => entry.accountId === defaultAccountId;
  return {
    ...rest,
    accounts: overview.accounts.filter((account) => account.id === defaultAccountId),
    folders: overview.folders.filter(kept),
    rules: overview.rules.filter(kept),
    ...(overview.domainRules ? { domainRules: overview.domainRules.filter(kept) } : {}),
    ...(overview.order ? { order: { ...overview.order, folders: overview.order.folders.filter(kept) } } : {}),
    ...(overview.sync ? { sync: overview.sync.filter(kept) } : {}),
  };
}

export function singleMailboxTemplates(
  library: EmailTemplateLibrary,
  defaultAccountId: string | null,
): EmailTemplateLibrary {
  return { ...library, defaults: library.defaults.filter((entry) => entry.accountId === defaultAccountId) };
}

export function singleMailboxSync(
  accounts: readonly EmailSyncStatus[],
  defaultAccountId: string | null,
): EmailSyncStatus[] {
  return accounts.filter((status) => status.accountId === defaultAccountId);
}
