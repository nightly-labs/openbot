import type { WorkerBindings } from "./types";

export function billingD1(bindings: Pick<WorkerBindings, "DB">): D1Database {
  return bindings.DB;
}
