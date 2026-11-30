import { type BillingPlanId, type BillingState, billingListPrices } from "@openbot/contracts/billing";
import type { HostedServerList, HostedServerSummary } from "@openbot/contracts/hosted-servers";

const MOCK_SUBSCRIPTION_ID = "sub_devmockplan";
const MOCK_SERVER_ID = "dev-mock-cloud-server";
const MOCK_SERVER_NAME = "Dev cloud server";
const MOCK_CURRENCY = "usd";
const MOCK_INTERVAL = "month";
const DAY_MS = 24 * 60 * 60_000;
const RENEWS_IN_DAYS = 18;
const CREATED_DAYS_AGO = 12;

export function mockBillingState(plan: BillingPlanId, real: BillingState): BillingState {
  if (real.servers.some((server) => server.subscriptionId === MOCK_SUBSCRIPTION_ID)) return real;
  return {
    ...real,
    available: true,
    hasCustomer: true,
    servers: [
      ...real.servers,
      {
        subscriptionId: MOCK_SUBSCRIPTION_ID,
        serverId: MOCK_SERVER_ID,
        serverName: MOCK_SERVER_NAME,
        plan,
        interval: MOCK_INTERVAL,
        currency: MOCK_CURRENCY,
        amount: billingListPrices(plan, MOCK_INTERVAL)[MOCK_CURRENCY],
        status: "active",
        currentPeriodEnd: Date.now() + RENEWS_IN_DAYS * DAY_MS,
        cancelAtPeriodEnd: false,
      },
    ],
  };
}

export function mockHostedServerList(plan: BillingPlanId, real: HostedServerList): HostedServerList {
  if (real.servers.some((server) => server.serverId === MOCK_SERVER_ID)) return real;
  const now = Date.now();
  const server: HostedServerSummary = {
    serverId: MOCK_SERVER_ID,
    name: MOCK_SERVER_NAME,
    size: "default",
    plan,
    interval: MOCK_INTERVAL,
    currency: MOCK_CURRENCY,
    state: "running",
    error: null,
    createdAt: new Date(now - CREATED_DAYS_AGO * DAY_MS).toISOString(),
    updatedAt: new Date(now).toISOString(),
  };
  return { ...real, servers: [...real.servers, server] };
}
