export const TEAM_CLIENT_KIND_HEADER = "OpenBot-Client-Kind";

export const TEAM_CLIENT_KINDS = ["desktop", "web", "phone", "watch", "extension"] as const;
export type TeamClientKind = (typeof TEAM_CLIENT_KINDS)[number];
export type TeamClientUseKind = TeamClientKind | "other";

export function readTeamClientKind(value: unknown): TeamClientUseKind {
  return TEAM_CLIENT_KINDS.find((kind) => kind === value) ?? "other";
}
