import { LIBRARY_SKILL_ICON_MAX_LENGTH } from "../ipc-skills";
import { adminRoute, empty, fields, identifier, list, type OptionalRouteCodec, string } from "./admin-wire";

export const SKILL_LIBRARY_CAPABILITY = "skill-library-v1";

export const SKILL_LIBRARY_ROUTES = {
  list: "/v1/admin/skills/library/list",
  delete: "/v1/admin/skills/library/delete",
} as const;

const skillId = string(256);
const librarySkill = fields(
  {
    id: skillId,
    name: string(256),
    description: string(1024),
    agentIds: list(identifier, 10_000),
  },
  { iconUrl: string(LIBRARY_SKILL_ICON_MAX_LENGTH) },
);

export const SKILL_LIBRARY_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [SKILL_LIBRARY_ROUTES.list, adminRoute(empty, fields({ skills: list(librarySkill, 1_000) }))],
  [SKILL_LIBRARY_ROUTES.delete, adminRoute(fields({ skillIds: list(skillId, 100) }), empty)],
]);
