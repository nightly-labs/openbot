import { decodeMarketplaceSkillDetail, decodeMarketplaceSkillPage } from "../ipc-skills";
import { adminRoute, boolean, count, fields, identifier, type OptionalRouteCodec, string } from "./admin-wire";
import { installedSkill } from "./skills-admin-v1";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const HOST_SKILLMD_MARKETPLACE_CAPABILITY = "host-skillmd-marketplace-v1";
export const SKILLMD_SKILLS_CAPABILITY = "skillmd-skills-v1";

export const HOST_SKILLMD_MARKETPLACE_ROUTES = {
  settings: "/v1/admin/host/skillmd-marketplace",
  update: "/v1/admin/host/skillmd-marketplace/update",
} as const;

export const SKILLMD_SKILLS_ROUTES = {
  search: "/v1/admin/skills/skillmd/search",
  detail: "/v1/admin/skills/skillmd/detail",
  install: "/v1/admin/skills/skillmd/install",
} as const;

const slug = string(200);

const hostSettingRequest = fields({ enabled: boolean });
const hostSettingResponse = fields({ version: count, enabled: boolean });

const skillPage = (value: unknown): TeamProtocolV2Json => JSON.parse(JSON.stringify(decodeMarketplaceSkillPage(value)));

const skillDetail = (value: unknown): TeamProtocolV2Json =>
  JSON.parse(JSON.stringify(decodeMarketplaceSkillDetail(value)));

export const HOST_SKILLMD_MARKETPLACE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [HOST_SKILLMD_MARKETPLACE_ROUTES.settings, adminRoute(fields({}), hostSettingResponse)],
  [HOST_SKILLMD_MARKETPLACE_ROUTES.update, adminRoute(hostSettingRequest, hostSettingResponse)],
]);

export const SKILLMD_SKILLS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    SKILLMD_SKILLS_ROUTES.search,
    adminRoute(fields({}, { query: string(200), offset: count, limit: count }), skillPage),
  ],
  [SKILLMD_SKILLS_ROUTES.detail, adminRoute(fields({ slug }), skillDetail)],
  [SKILLMD_SKILLS_ROUTES.install, adminRoute(fields({ agentId: identifier, slug }), installedSkill)],
]);
