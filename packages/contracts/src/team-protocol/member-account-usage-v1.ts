import { MAX_PROVIDER_ACCOUNTS } from "../ipc-agent-status";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  count,
  empty,
  fields,
  list,
  nullable,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";
import { PROVIDER_ACCOUNT_ID } from "./provider-accounts-v1";

export const MEMBER_ACCOUNT_USAGE_CAPABILITY = "member-account-usage-v1";

export const MEMBER_ACCOUNT_USAGE_ROUTES = {
  list: "/v1/usage/accounts/list",
} as const;

const PROVIDER_LIMIT = 64;

const finite: AdminDecoder = (value) => {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Invalid usage number.");
  return value;
};

const window = fields({ usedPercent: finite, windowDurationMins: nullable(count), resetsAt: nullable(finite) });

export const MEMBER_ACCOUNT_USAGE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    MEMBER_ACCOUNT_USAGE_ROUTES.list,
    adminRoute(
      empty,
      fields({
        limits: list(
          fields(
            {
              id: string(PROVIDER_LIMIT),
              accountId: PROVIDER_ACCOUNT_ID,
              primary: nullable(window),
              secondary: nullable(window),
            },
            { creditsAvailable: boolean },
          ),
          PROVIDER_LIMIT * MAX_PROVIDER_ACCOUNTS,
        ),
      }),
    ),
  ],
]);
