export interface HostD1KeptStatement {
  readonly key: string;
  readonly reason: string;
  readonly writeModeTest?: string;
}

export interface HostD1PendingStatement {
  readonly key: string;
  readonly area: string;
}

const AUTH_EVENTS =
  "Writes a host row and its remote_auth_events row together. Before write mode, a host outbox row replaces the main event row.";
const MAIN_GUARD =
  "Writes a host row on a guard over a main row (auth_sessions or billing_subscriptions). Before write mode, read the main row first, then write with the read values.";
const MOBILE_READ_FIRST =
  "Reads a host row and writes main rows, or reads a main row and writes host rows. In write mode, read first, then write one batch on the other database.";
const MOBILE_REVOKE =
  "Revokes the mobile sessions and the mobile links together. In write mode, revoke the links on the host first, then the sessions on the main D1, with no undo; a retry completes it.";
const MOBILE_REDEEM =
  "Writes the mobile session and the link use together. In write mode, write a pending session that is already expired, then the link use on the host, then activate the session.";
const CLOSE_ACCOUNT =
  "Closes the account and revokes its mobile links together. In write mode, revoke the links on the host first, then run the main step; the deletion lease retries it.";
const COMPANY_USERS =
  "Writes the user and the company user together. In write mode, write the user first, then the company user; a retry completes it.";
const ORDERED_WRITES_TEST = "host-d1-ordered-writes";
const AUTH_EVENT_OUTBOX_TEST = "host-d1-auth-event-outbox";
const MOBILE_REVOKE_ORDER_TEST = "host-d1-mobile-revoke-order";
const MAIN_GUARD_TEST = "host-d1-main-guard";
const TRUTH_COPY =
  "Copies host truth with the auth state of each session. In write mode, read the auth state first, then write the copy with the read values.";
const TRUTH_COPY_EVENTS =
  "Writes the end events of the truth copy from the copied sessions. In write mode, the end events come from the copy result, with fixed event ids.";
const TRUTH_COPY_TEST = "host-d1-truth-copy-order";
const ACCOUNT_REVOKE =
  "Revokes the account session and ends its remote sessions together. In write mode, revoke on the main D1 first, then end the remote sessions on the host with host outbox rows; the cron sweep ends what a failed host step left open.";
const ACCOUNT_REVOKE_SWEEP_TEST = "host-d1-account-revoke-sweep";
const APPS_ROWS =
  "Writes Apps D1 rows from host rows. Before write mode, read the host rows first, then write the ids to Apps D1.";

export const HOST_D1_KEPT_STATEMENTS: readonly HostD1KeptStatement[] = [
  {
    key: "src/server/auth-event-push.ts#statement:14c2da4a20d3",
    reason: AUTH_EVENTS,
    writeModeTest: ACCOUNT_REVOKE_SWEEP_TEST,
  },
  {
    key: "src/server/auth-event-push.ts#batch:5cb8e056bd8b",
    reason: ACCOUNT_REVOKE,
    writeModeTest: ACCOUNT_REVOKE_SWEEP_TEST,
  },
  { key: "src/server/billing-service.ts#statement:cf418d41c94f", reason: MAIN_GUARD, writeModeTest: MAIN_GUARD_TEST },
  {
    key: "src/server/company-sign-in.ts#batch:b01a8eed0e01",
    reason: COMPANY_USERS,
    writeModeTest: ORDERED_WRITES_TEST,
  },
  {
    key: "src/server/company-sign-in.ts#statement:0724295dc88f",
    reason: COMPANY_USERS,
    writeModeTest: ORDERED_WRITES_TEST,
  },
  {
    key: "src/server/d1-auth-repository.ts#batch:8656cbb36968",
    reason: MOBILE_REVOKE,
    writeModeTest: MOBILE_REVOKE_ORDER_TEST,
  },
  {
    key: "src/server/d1-auth-repository.ts#batch:93c2ffa9163d",
    reason: CLOSE_ACCOUNT,
    writeModeTest: MOBILE_REVOKE_ORDER_TEST,
  },
  {
    key: "src/server/d1-auth-repository.ts#batch:a983f407a799",
    reason: ACCOUNT_REVOKE,
    writeModeTest: ACCOUNT_REVOKE_SWEEP_TEST,
  },
  {
    key: "src/server/d1-auth-repository.ts#batch:fa748f1b8878",
    reason: MOBILE_REDEEM,
    writeModeTest: MOBILE_REVOKE_ORDER_TEST,
  },
  {
    key: "src/server/d1-auth-repository.ts#statement:70e3cd209239",
    reason: MOBILE_REDEEM,
    writeModeTest: MOBILE_REVOKE_ORDER_TEST,
  },
  {
    key: "src/server/d1-auth-repository.ts#statement:b0c9c51a459c",
    reason: MOBILE_READ_FIRST,
    writeModeTest: ORDERED_WRITES_TEST,
  },
  {
    key: "src/server/d1-auth-repository.ts#statement:ed2d11c105c6",
    reason: MOBILE_READ_FIRST,
    writeModeTest: ORDERED_WRITES_TEST,
  },
  {
    key: "src/server/d1-auth-repository.ts#statement:f14230ccf9ae",
    reason: MOBILE_REDEEM,
    writeModeTest: MOBILE_REVOKE_ORDER_TEST,
  },
  {
    key: "src/server/discord-app.ts#batch:71a2e742773e",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/host-truth-outbox.ts#statement:1abbaacbced2",
    reason: TRUTH_COPY,
    writeModeTest: TRUTH_COPY_TEST,
  },
  {
    key: "src/server/host-truth-outbox.ts#statement:4df21b1ff778",
    reason: TRUTH_COPY_EVENTS,
    writeModeTest: TRUTH_COPY_TEST,
  },
  {
    key: "src/server/host-truth-outbox.ts#statement:730a85f21afb",
    reason: TRUTH_COPY_EVENTS,
    writeModeTest: TRUTH_COPY_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#batch:819834fae364",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#batch:d2acb4053fd6",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:04ea549985c2",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:1771d4fed6a3",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:1bcf18c74f56",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:bd3a88c9359b",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:4e4f4e052a6e",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:5007ab3e21aa",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:5ad68476f316",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:6be69b5b02f0",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:6dde1ccdf6eb",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:7ca0c5b45e6f",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:b1353e72509a",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/hosted-server-service.ts#statement:ebd5adf1b3b5",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:0c696c9e23e3",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  { key: "src/server/remote-control-plane.ts#batch:0ff19bcde675", reason: MAIN_GUARD, writeModeTest: MAIN_GUARD_TEST },
  {
    key: "src/server/remote-control-plane.ts#batch:1a06a4ef26da",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:3243395a70d7",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:3550fcad4b35",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:3d70a1b72bad",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:4d4f5ebbe36a",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:5cb8e056bd8b",
    reason: ACCOUNT_REVOKE,
    writeModeTest: ACCOUNT_REVOKE_SWEEP_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:63fada59c690",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:7eb59c13813d",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:88aae9f9523d",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:8cbc16daf1c8",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:90f99e0bd04f",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:a983f407a799",
    reason: ACCOUNT_REVOKE,
    writeModeTest: ACCOUNT_REVOKE_SWEEP_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:ba8d5055fecd",
    reason: APPS_ROWS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:c460185acda9",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:d806ff576a9b",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:dd1927f1183a",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:dfabe89c3465",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:e2e624c9c516",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#batch:fd4e147adf03",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:4ad9a1c7f537",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:9bae39c7eb61",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:a3cc43c1275f",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:aaacacb671f6",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:b6753fa7bb68",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:c406d0830806",
    reason: MAIN_GUARD,
    writeModeTest: MAIN_GUARD_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:cae82adaa177",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:cc7b7a166125",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/remote-control-plane.ts#statement:e5c43f5c49e4",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
  {
    key: "src/server/slack-app.ts#batch:d75cf4c60a4b",
    reason: AUTH_EVENTS,
    writeModeTest: AUTH_EVENT_OUTBOX_TEST,
  },
];

export const HOST_D1_PENDING_STATEMENTS: readonly HostD1PendingStatement[] = [];
