export type TruthAddBackCut =
  | "ticket"
  | "flush"
  | "notices"
  | "start"
  | "owner"
  | "batch"
  | "activity"
  | "list"
  | "members"
  | "list-store"
  | "hosted-list"
  | "claim"
  | "hosted-lifecycle"
  | "credits"
  | "register"
  | "ingress"
  | "ticket-host";

const CUTS: readonly TruthAddBackCut[] = [
  "ticket",
  "flush",
  "notices",
  "start",
  "owner",
  "batch",
  "activity",
  "list",
  "members",
  "list-store",
  "hosted-list",
  "claim",
  "hosted-lifecycle",
  "credits",
  "register",
  "ingress",
  "ticket-host",
];

export interface TruthAddBackCutBindings {
  readonly TRUTH_ADD_BACK_CUTS?: string | undefined;
}

export function truthAddBackCuts(bindings: TruthAddBackCutBindings): ReadonlySet<TruthAddBackCut> {
  const value = bindings.TRUTH_ADD_BACK_CUTS?.trim() ?? "";
  if (value === "on") return new Set(CUTS);
  const named = new Set(value.split(",").map((name) => name.trim()));
  return new Set(CUTS.filter((cut) => named.has(cut)));
}

export type TruthAddBackHostD1Mode = "shadow" | "compare" | "read" | "write";

const HOST_D1_MEMBERS: ReadonlyMap<string, TruthAddBackHostD1Mode> = new Map([
  ["host-d1-shadow", "shadow"],
  ["host-d1-compare", "compare"],
  ["host-d1-read", "read"],
  ["host-d1-write", "write"],
]);

export function truthAddBackHostD1Mode(bindings: TruthAddBackCutBindings): TruthAddBackHostD1Mode | null {
  const named = (bindings.TRUTH_ADD_BACK_CUTS ?? "").split(",").map((name) => name.trim());
  const modes = new Set(named.flatMap((name) => HOST_D1_MEMBERS.get(name) ?? []));
  const [mode, other] = [...modes];
  return mode !== undefined && other === undefined ? mode : null;
}
