import type { D1SplitMode } from "./d1-split-mode";
import { routedD1Split } from "./d1-split-route";

export function routedBillingD1(main: D1Database, billing: D1Database, mode: D1SplitMode): D1Database {
  return routedD1Split("billing", main, billing, mode);
}
