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
  | "ingress";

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
