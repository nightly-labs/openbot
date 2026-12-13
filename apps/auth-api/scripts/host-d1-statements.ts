export interface HostD1KeptStatement {
  readonly key: string;
  readonly reason: string;
}

export interface HostD1PendingStatement {
  readonly key: string;
  readonly area: string;
}

const AUTH_EVENTS =
  "Writes a host row and its remote_auth_events row together. Before write mode, a host outbox row replaces the main event row.";
const MAIN_GUARD =
  "Writes a host row on a guard over a main row (auth_sessions or billing_subscriptions). Before write mode, read the main row first, then write with the read values.";
const MOBILE_SIGN_IN =
  "Writes the account session and the mobile link rows together. Before write mode, write in order and undo the first write when the second fails.";
const COMPANY_USERS =
  "Writes the user and the company user together. Before write mode, write the user first, then the company user; a retry completes it.";
const TRUTH_COPY =
  "Copies host truth with the auth state of each session. Before write mode, read the auth state first, then write the copy with the read values.";
const APPS_ROWS =
  "Writes Apps D1 rows from host rows. Before write mode, read the host rows first, then write the ids to Apps D1.";
const PR2_AREA = "host list, membership, owner transfers and entitlement";
const PR3_AREA = "hosted servers, billing and company sign-in";

export const HOST_D1_KEPT_STATEMENTS: readonly HostD1KeptStatement[] = [
  { key: "src/server/auth-event-push.ts#statement:14c2da4a20d3", reason: AUTH_EVENTS },
  { key: "src/server/billing-service.ts#statement:9a6d3d687bb4", reason: MAIN_GUARD },
  { key: "src/server/company-sign-in.ts#batch:b01a8eed0e01", reason: COMPANY_USERS },
  { key: "src/server/company-sign-in.ts#statement:0724295dc88f", reason: COMPANY_USERS },
  { key: "src/server/d1-auth-repository.ts#batch:8656cbb36968", reason: MOBILE_SIGN_IN },
  { key: "src/server/d1-auth-repository.ts#batch:93c2ffa9163d", reason: MOBILE_SIGN_IN },
  { key: "src/server/d1-auth-repository.ts#batch:e2c79e686c62", reason: AUTH_EVENTS },
  { key: "src/server/d1-auth-repository.ts#batch:fa748f1b8878", reason: MOBILE_SIGN_IN },
  { key: "src/server/d1-auth-repository.ts#statement:70e3cd209239", reason: MOBILE_SIGN_IN },
  { key: "src/server/d1-auth-repository.ts#statement:b0c9c51a459c", reason: MOBILE_SIGN_IN },
  { key: "src/server/d1-auth-repository.ts#statement:ed2d11c105c6", reason: MOBILE_SIGN_IN },
  { key: "src/server/d1-auth-repository.ts#statement:f14230ccf9ae", reason: MOBILE_SIGN_IN },
  { key: "src/server/discord-app.ts#batch:cb78a7b0ff8a", reason: AUTH_EVENTS },
  { key: "src/server/host-truth-outbox.ts#statement:1abbaacbced2", reason: TRUTH_COPY },
  { key: "src/server/host-truth-outbox.ts#statement:4df21b1ff778", reason: AUTH_EVENTS },
  { key: "src/server/host-truth-outbox.ts#statement:730a85f21afb", reason: AUTH_EVENTS },
  { key: "src/server/hosted-server-service.ts#batch:6c966d45d35e", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#batch:d2acb4053fd6", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:04ea549985c2", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:1771d4fed6a3", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:1bcf18c74f56", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:363eb9b43d4c", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:4e4f4e052a6e", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:5007ab3e21aa", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:5ad68476f316", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:6be69b5b02f0", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:6dde1ccdf6eb", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:7ca0c5b45e6f", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:b1353e72509a", reason: MAIN_GUARD },
  { key: "src/server/hosted-server-service.ts#statement:ebd5adf1b3b5", reason: MAIN_GUARD },
  { key: "src/server/hosted-site-server.ts#statement:f57c2e318318", reason: APPS_ROWS },
  { key: "src/server/remote-control-plane.ts#batch:0ff19bcde675", reason: MAIN_GUARD },
  { key: "src/server/remote-control-plane.ts#batch:135d339e0068", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:3396fc055d53", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:47104fb47488", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:53dc0aaf9fc7", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:738caa332829", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:814cb3ec72e4", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:82ef641b0346", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:83cd919a797e", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:956255f9a08a", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:985a4cad85fb", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:a59f1a2aa085", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:c4ac1d8c6a2d", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:c946a6092051", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:ceed8d2c917f", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:d10e88b5b484", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:d9f4ea785c89", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:e22b531789ae", reason: APPS_ROWS },
  { key: "src/server/remote-control-plane.ts#batch:e2c79e686c62", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#batch:fb479a422474", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#statement:4ad9a1c7f537", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#statement:9bae39c7eb61", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#statement:a3cc43c1275f", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#statement:aaacacb671f6", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#statement:b6753fa7bb68", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#statement:c406d0830806", reason: MAIN_GUARD },
  { key: "src/server/remote-control-plane.ts#statement:cae82adaa177", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#statement:cc7b7a166125", reason: AUTH_EVENTS },
  { key: "src/server/remote-control-plane.ts#statement:e5c43f5c49e4", reason: AUTH_EVENTS },
  { key: "src/server/slack-app.ts#batch:df5d2e8f5187", reason: AUTH_EVENTS },
];

export const HOST_D1_PENDING_STATEMENTS: readonly HostD1PendingStatement[] = [
  { key: "src/server/account-deletion.ts#statement:329045c4beac", area: PR3_AREA },
  { key: "src/server/billing-entitlement.ts#statement:5e5544cc6335", area: PR2_AREA },
  { key: "src/server/billing-entitlement.ts#statement:84ed2b2e268f", area: PR2_AREA },
  { key: "src/server/billing-entitlement.ts#statement:873851a7fe85", area: PR2_AREA },
  { key: "src/server/billing-entitlement.ts#statement:b19692c643f3", area: PR2_AREA },
  { key: "src/server/billing-entitlement.ts#statement:cfe7705f7d8d", area: PR2_AREA },
  { key: "src/server/billing-entitlement.ts#statement:e0145d2e553e", area: PR2_AREA },
  { key: "src/server/billing-service.ts#statement:05098a8e9d51", area: PR3_AREA },
  { key: "src/server/billing-service.ts#statement:2bfd79f495af", area: PR3_AREA },
  { key: "src/server/billing-service.ts#statement:7f4a5d1bebc4", area: PR3_AREA },
  { key: "src/server/billing-service.ts#statement:daba8efe20d0", area: PR3_AREA },
  { key: "src/server/company-sign-in.ts#statement:4fa199af7f75", area: PR3_AREA },
  { key: "src/server/credit-codes.ts#statement:6cb7815a2224", area: PR2_AREA },
  { key: "src/server/credit-service.ts#statement:9aeeacdc8267", area: PR2_AREA },
  { key: "src/server/credit-spending.ts#statement:561d62d2f85d", area: PR2_AREA },
  { key: "src/server/credit-spending.ts#statement:fb501d69840e", area: PR2_AREA },
  { key: "src/server/hosted-pool-snapshot.ts#statement:0ac9ea0b23b3", area: PR3_AREA },
  { key: "src/server/hosted-server-service.ts#statement:2c3975f2fed2", area: PR3_AREA },
  { key: "src/server/hosted-server-service.ts#statement:6d5645c326c2", area: PR3_AREA },
  { key: "src/server/hosted-server-service.ts#statement:88a327571e61", area: PR3_AREA },
  { key: "src/server/hosted-server-service.ts#statement:923a28341c23", area: PR3_AREA },
  { key: "src/server/hosted-server-service.ts#statement:eaf3a339ed2b", area: PR3_AREA },
  { key: "src/server/hosted-site-server.ts#statement:2bc0a2c6e34a", area: PR3_AREA },
  { key: "src/server/hosted-site-server.ts#statement:b1dbe11e0f52", area: PR3_AREA },
  { key: "src/server/hosted-site-server.ts#statement:e34e0c3de1c7", area: PR3_AREA },
  { key: "src/server/license-service.ts#statement:2e609785490e", area: PR2_AREA },
  { key: "src/server/license-service.ts#statement:bccb40fdd816", area: PR2_AREA },
  { key: "src/server/remote-control-plane.ts#statement:24f93531cc91", area: PR2_AREA },
  { key: "src/server/remote-control-plane.ts#statement:50ba65d55594", area: PR2_AREA },
  { key: "src/server/remote-control-plane.ts#statement:5ff9ad7bcd31", area: PR2_AREA },
  { key: "src/server/remote-control-plane.ts#statement:6a2e364555d6", area: PR2_AREA },
  { key: "src/server/remote-control-plane.ts#statement:9fc3efd6f767", area: PR2_AREA },
  { key: "src/server/remote-control-plane.ts#statement:c0727f8ecb5c", area: PR2_AREA },
  { key: "src/server/remote-control-plane.ts#statement:c0d44b3a17d9", area: PR2_AREA },
  { key: "src/server/remote-control-plane.ts#statement:dfe6ec41a71c", area: PR2_AREA },
  { key: "src/server/server-usage.ts#statement:9dff5b4324a1", area: PR2_AREA },
];
