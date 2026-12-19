const MOBILE_LAN_PATHS = new Set([
  "/mcp-sign-in/app",
  "/v1/mobile-auth/redeem",
  "/v1/mobile-auth/session",
  "/v1/mobile-auth/devices",
  "/v1/me",
  "/v1/me/profile",
  "/v1/me/analytics",
  "/v1/me/chat-color",
  "/v1/me/follow-ups",
  "/v1/me/avatar",
  "/v1/me/billing/",
  "/v1/me/credits/",
  "/v1/me/credits/activity",
  "/v1/me/credits/transfer",
  "/v1/me/referrals",
  "/v1/extension-sign-in/requests/",
  "/v1/extension-sign-in/snooze",
  "/v1/mobile/features",
  "/v1/mobile/changelog",
  "/v1/plugins/catalog",
  "/v1/marketplace/community",
  "/v1/marketplace/community/mine",
  "/v2/remote/hosts/",
  "/v2/remote/sessions/",
  "/v2/remote/invites/preview",
  "/v2/remote/invites/accept",
  "/v2/remote/owner-transfers/",
  "/v2/remote/watch/sessions",
  "/v2/remote/watch/sessions/",
  "/v2/remote/watch/ticket",
  "/v2/hosting/plans",
  "/v2/hosting/servers/",
]);

function publicCatalogRead(segments: string[]): boolean {
  const [version, area, ...rest] = segments;
  if (version !== "v1") return false;
  if (area === "skills") return publicListingPath(rest, "icon");
  if (area === "marketplace" && rest[0] === "agents") return publicListingPath(rest.slice(1), "avatar");
  return false;
}

function publicListingPath(rest: string[], image: string): boolean {
  if (rest.length === 0) return true;
  const [id, part, ...more] = rest;
  if (!id || id === "mine" || id === "admin" || more.length > 0) return false;
  return part === undefined || part === image;
}

export function developmentNetworkRequestAllowed(remoteAddress: string | undefined, requestUrl: string): boolean {
  if (remoteAddress === "127.0.0.1" || remoteAddress === "::1" || remoteAddress === "::ffff:127.0.0.1") return true;
  const pathname = new URL(requestUrl, "http://openbot.local").pathname;
  if (MOBILE_LAN_PATHS.has(pathname)) return true;
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 3 && segments[0] === "v1" && segments[1] === "avatars" && segments[2]) return true;
  if (publicCatalogRead(segments)) return true;
  if (segments.length === 3 && segments[0] === "plugins" && segments[1] === "icon" && segments[2]) return true;
  if (
    (segments.length === 3 || (segments.length === 4 && segments[3] === "avatar")) &&
    segments[0] === "v1" &&
    segments[1] === "agent-templates" &&
    segments[2] &&
    segments[2] !== "mine"
  )
    return true;
  if (
    segments.length === 5 &&
    segments[0] === "v2" &&
    segments[1] === "hosting" &&
    segments[2] === "servers" &&
    segments[3] &&
    (segments[4] === "checkout" || segments[4] === "wake" || segments[4] === "restart")
  )
    return true;
  if (
    segments.length === 4 &&
    segments[0] === "v1" &&
    segments[1] === "mobile-auth" &&
    segments[2] === "devices" &&
    segments[3]
  )
    return true;
  if (
    segments.length === 5 &&
    segments[0] === "v2" &&
    segments[1] === "remote" &&
    segments[2] === "hosts" &&
    segments[3] &&
    (segments[4] === "logo" ||
      segments[4] === "appearance" ||
      segments[4] === "owner-transfer" ||
      segments[4] === "hidden")
  )
    return true;
  if (
    segments.length === 5 &&
    segments[0] === "v2" &&
    segments[1] === "remote" &&
    segments[2] === "owner-transfers" &&
    segments[3] &&
    (segments[4] === "accept" || segments[4] === "decline")
  )
    return true;
  if (
    segments.length === 4 &&
    segments[0] === "v2" &&
    segments[1] === "remote" &&
    segments[2] === "hosts" &&
    segments[3] &&
    segments[3] !== "register"
  )
    return true;
  if (
    segments.length === 5 &&
    segments[0] === "v2" &&
    segments[1] === "remote" &&
    segments[2] === "watch" &&
    segments[3] === "sessions" &&
    segments[4]
  )
    return true;
  if (
    segments.length === 6 &&
    segments[0] === "v2" &&
    segments[1] === "remote" &&
    segments[2] === "hosts" &&
    segments[3] &&
    segments[4] === "members" &&
    segments[5]
  )
    return true;
  if (
    segments.length === 5 &&
    segments[0] === "v1" &&
    segments[1] === "extension-sign-in" &&
    segments[2] === "requests" &&
    segments[3] &&
    (segments[4] === "answer" || segments[4] === "deny")
  )
    return true;
  return (
    segments.length === 5 &&
    segments[0] === "v2" &&
    segments[1] === "remote" &&
    segments[2] === "sessions" &&
    Boolean(segments[3]) &&
    (segments[4] === "ticket" || segments[4] === "end")
  );
}
