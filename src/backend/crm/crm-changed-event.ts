import type { AgentEvent } from "@openbot/contracts/ipc";

type CrmChangedEvent = Extract<AgentEvent, { type: "crm-changed" }>;

const changedCustomerIds = new WeakMap<CrmChangedEvent, readonly string[]>();

export function crmChangedEvent(customerIds: readonly string[] | null): CrmChangedEvent {
  const event: CrmChangedEvent = { type: "crm-changed" };
  if (customerIds) changedCustomerIds.set(event, [...customerIds]);
  return event;
}

export function crmChangedCustomerIds(event: CrmChangedEvent): readonly string[] | null {
  return changedCustomerIds.get(event) ?? null;
}
