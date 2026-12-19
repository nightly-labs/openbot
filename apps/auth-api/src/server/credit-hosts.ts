import { billingCall } from "./billing-errors";
import { primaryD1 } from "./observed-d1";

const MAIN_OPEN = " AND EXISTS (SELECT 1 FROM host_d1_capture WHERE id = 1 AND closed = 0)";
const HOST_OPEN = " AND EXISTS (SELECT 1 FROM host_d1_state WHERE id = 1 AND truth = 'host' AND closed = 0)";

export function creditHosts(main: D1Database, database = main, checkFence = false) {
  const separate = database !== main;
  return {
    database,
    separate,
    primary: separate || checkFence ? primaryD1(database) : database,
    fence: separate ? HOST_OPEN : checkFence ? MAIN_OPEN : "",
  } as const;
}

export type CreditHosts = ReturnType<typeof creditHosts>;

export function creditServerMember(hosts: CreditHosts, serverId: string, userId: string) {
  return billingCall(() =>
    hosts.primary
      .prepare(`SELECT 1 AS member FROM remote_memberships
        WHERE host_id = ?1 AND user_id = ?2 AND status = 'active'${hosts.fence}`)
      .bind(serverId, userId)
      .first<{ member: number }>(),
  );
}
