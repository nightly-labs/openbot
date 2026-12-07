type WalletNotice = (userIds: readonly string[], changedAt: number) => void;

let notice: WalletNotice = () => undefined;

export function setBillingWalletNotice(next: WalletNotice): void {
  notice = next;
}

export function billingWalletChanged(...userIds: readonly (string | null | undefined)[]): void {
  const known = [...new Set(userIds.filter((userId): userId is string => typeof userId === "string" && userId !== ""))];
  if (known.length > 0) notice(known, Date.now());
}
